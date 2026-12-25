import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";
import { buildHtmlPages, startFixtureServer } from "./visual-fixtures.mjs";
import {
  bundleVisualAndCore,
  capturePixelFrame,
  runOfflineVisualTraining
} from "./visual-training.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EXT_REPO_ROOT = path.resolve(HERE, "..", "..");
const CORE_REPO_ROOT = path.resolve(EXT_REPO_ROOT, "..", "FluxIQ_Connections_Experimental");

const extRequire = createRequire(path.join(EXT_REPO_ROOT, "apps", "extension", "package.json"));
const { chromium } = extRequire("@playwright/test");

const VIEWPORT = { width: 1280, height: 720 };

function percentile(values, p) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

function stats(values) {
  if (values.length === 0) return { min: 0, avg: 0, p50: 0, p95: 0, max: 0 };
  const sum = values.reduce((a, b) => a + b, 0);
  return {
    min: Number(Math.min(...values).toFixed(3)),
    avg: Number((sum / values.length).toFixed(3)),
    p50: Number(percentile(values, 50).toFixed(3)),
    p95: Number(percentile(values, 95).toFixed(3)),
    max: Number(Math.max(...values).toFixed(3))
  };
}

function pointInBox(px, py, box) {
  return px >= box.x && px <= box.x + box.width && py >= box.y && py <= box.y + box.height;
}

function runCoreDecisionOnFrameRes({ mod, frameRes, kb, env, goal, nowMs }) {
  const tIngest0 = performance.now();
  const workingMemory = mod.ingestEnvironmentView({
    environment: env,
    view: frameRes.view,
    observedAtMs: nowMs
  });
  const ingestMs = performance.now() - tIngest0;

  let leakedField = null;
  for (const node of workingMemory.nodes.values()) {
    if (
      node.attributes.entity_key !== undefined ||
      node.attributes.bounds !== undefined ||
      node.attributes.centerX !== undefined ||
      node.attributes.centerY !== undefined
    ) {
      leakedField = Object.keys(node.attributes).join(",");
      break;
    }
  }
  if (leakedField) {
    throw new Error(`Private attribute leaked into Core WorkingMemory: ${leakedField}`);
  }

  const tInfer0 = performance.now();
  const coreTopologyFacts = frameRes.buildCoreTopologyFacts(
    workingMemory.resolveRef,
    workingMemory.nodes.keys()
  );
  const inferenceState = mod.runStratifiedInference({
    kb,
    workingMemory,
    extraFacts: coreTopologyFacts.map((atom, idx) => ({
      id: `topo_${String(idx)}`,
      predicate: atom.predicate,
      args: [...atom.args],
      layer: "l3_task",
      evidenceGrade: "observed_fact",
      source: "visual_adapter.topology"
    }))
  });
  const inferenceMs = performance.now() - tInfer0;

  const tPlan0 = performance.now();
  const decision = mod.decideNextSymbolicStep({
    kb,
    workingMemory,
    inferenceState,
    goal,
    environment: env,
    nowMs
  });
  const plannerMs = performance.now() - tPlan0;

  let geom = null;
  let chosenEntity = null;
  if (decision.action?.targetNodeId) {
    const ref = workingMemory.resolveRef(decision.action.targetNodeId);
    if (ref) {
      geom = frameRes.resolveGeometry(ref) ?? null;
      if (geom) {
        chosenEntity = frameRes.entities.find((e) => e.entityId === geom.entityId) ?? null;
      }
    }
  }

  return {
    frameRes,
    workingMemory,
    inferenceState,
    decision,
    geom,
    chosenEntity,
    ingestMs,
    inferenceMs,
    plannerMs,
    coreDecideMs: ingestMs + inferenceMs + plannerMs
  };
}

// PURE ZERO-DOM PIXEL-ONLY runtime step: receives ONLY RgbaFrame + KB + Goal (never Playwright Page!).
function runZeroDomSymbolicDecision({ mod, adapter, frame, kb, env, goal, nowMs }) {
  const frameRes = adapter.processFrame(frame);
  return runCoreDecisionOnFrameRes({ mod, frameRes, kb, env, goal, nowMs });
}

async function runScenario1StoreC({ browser, origin, mod, kb, env, goalActivate }) {
  const ctx = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  try {
    await page.goto(`${origin}/unseen-store-c`, { waitUntil: "load" });
    const adapter = mod.createFluxVisualAdapter();
    const cap = await capturePixelFrame(page, 0, 10_000);
    const step = runZeroDomSymbolicDecision({
      mod, adapter, frame: cap.frame, kb, env, goal: goalActivate, nowMs: 10_000
    });
    mod.contrastiveProofTreeSchema.parse(step.decision.proofTree);

    let clicked = null;
    if (step.decision.status === "act" && step.geom) {
      clicked = { x: Math.round(step.geom.centerX), y: Math.round(step.geom.centerY) };
      await page.mouse.click(clicked.x, clicked.y);
    }
    const probe = await page.evaluate(() => window.__testProbe);
    const passed =
      step.decision.status === "act" &&
      step.decision.action?.action === "activate" &&
      probe.enabledClicks === 1 &&
      probe.disabledClicks === 0 &&
      probe.lastClickedId === "order-now-card-2";

    return {
      scenario: "1. Unseen Storefront Page C (different layout/color/text)",
      passed,
      domQueriesAtRuntime: 0,
      llmCallsAtRuntime: 0,
      decisionStatus: step.decision.status,
      winnerRuleId: step.decision.proofTree.winner?.ruleId ?? null,
      chosenAction: step.decision.action?.action ?? null,
      chosenEntityShape: step.chosenEntity?.attributes.shapeClass ?? null,
      chosenEntityPolarity: step.chosenEntity?.attributes.contrastPolarity ?? null,
      clickedPx: clicked,
      entitiesDetected: step.frameRes.entities.length,
      pngBytes: cap.pngBytes,
      screenshotMs: Number(cap.screenshotMs.toFixed(2)),
      pngDecodeMs: Number(cap.decodeMs.toFixed(2)),
      adapterColdMs: Number(step.frameRes.totalMs.toFixed(2)),
      coreDecideMs: Number(step.coreDecideMs.toFixed(3)),
      postClickProbe: probe
    };
  } finally {
    await ctx.close();
  }
}

async function runScenario2ModalToCta({ browser, origin, mod, kb, kbDismissOnly, env, goalActivate, goalDismissOverlay, knownFindings }) {
  const ctx = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  try {
    await page.goto(`${origin}/unseen-modal-cta`, { waitUntil: "load" });
    const adapter = mod.createFluxVisualAdapter({ tracker: { archiveAfterMissedFrames: 1 } });

    const cap0 = await capturePixelFrame(page, 0, 20_000);
    const baseRes = adapter.processFrame(cap0.frame);

    await page.evaluate(() => window.__openModal());
    const cap1 = await capturePixelFrame(page, 1, 20_500);

    // Probe combined KB (activate + dismiss) to transparently expose Core planner behavior.
    const combinedStep1 = runZeroDomSymbolicDecision({
      mod, adapter, frame: cap1.frame, kb, env, goal: goalDismissOverlay, nowMs: 20_500
    });
    if (combinedStep1.decision.action?.action !== "dismiss") {
      knownFindings.push({
        area: "packages/fluxiq/src/runtime/connections/planner/resolve.ts",
        summary:
          "decideNextSymbolicStep matches MethodRule.goal against goal.facts, but does not filter TransitionRule.expect against activeGoal.facts. With both visual_activate (workflow_status) and visual_dismiss (overlay_cleared) in one KB, visual_activate outranked visual_dismiss on supportCount even for goal overlay_cleared(true).",
        observedCombinedAction: combinedStep1.decision.action?.action ?? null,
        observedCombinedWinner: combinedStep1.decision.proofTree.winner?.ruleId ?? null
      });
    }

    // Run step 1 against the goal-relevant dismiss KB on the SAME frameRes (no double frame count).
    const step1 = runCoreDecisionOnFrameRes({
      mod, frameRes: combinedStep1.frameRes, kb: kbDismissOnly, env, goal: goalDismissOverlay, nowMs: 20_500
    });
    mod.contrastiveProofTreeSchema.parse(step1.decision.proofTree);

    const modalEntity = step1.frameRes.entities.find((e) => e.attributes.shapeClass === "modal_overlay");
    const occludesRels = step1.frameRes.relations.filter((r) => r.kind === "occludes");
    const modalOccludesDetected = Boolean(
      modalEntity && occludesRels.some((r) => r.fromEntityId === modalEntity.entityId)
    );

    let dismissClickedPx = null;
    if (step1.decision.status === "act" && step1.chosenEntity) {
      const modalChildCta = step1.frameRes.entities.find(
        (e) =>
          e.parentEntityId === step1.chosenEntity.entityId &&
          (e.attributes.shapeClass === "pill" || e.attributes.shapeClass === "rect_button") &&
          e.attributes.contrastPolarity === "high_contrast_cta"
      );
      if (modalChildCta) {
        dismissClickedPx = {
          x: Math.round(modalChildCta.bounds.x + modalChildCta.bounds.width * 0.5),
          y: Math.round(modalChildCta.bounds.y + modalChildCta.bounds.height * 0.5)
        };
      } else if (step1.geom) {
        dismissClickedPx = { x: Math.round(step1.geom.centerX), y: Math.round(step1.geom.centerY) };
      }
      await page.mouse.click(dismissClickedPx.x, dismissClickedPx.y);
    }

    const cap2 = await capturePixelFrame(page, 2, 21_000);
    const step2 = runZeroDomSymbolicDecision({
      mod, adapter, frame: cap2.frame, kb, env, goal: goalActivate, nowMs: 21_000
    });
    mod.contrastiveProofTreeSchema.parse(step2.decision.proofTree);

    const modalStillActive = step2.frameRes.entities.some((e) => e.attributes.shapeClass === "modal_overlay");
    const frame2Incremental =
      !step2.frameRes.diff.isColdFrame &&
      step2.frameRes.diff.dirtyTileCount < step2.frameRes.diff.totalTiles;

    let ctaClickedPx = null;
    if (step2.decision.status === "act" && step2.geom) {
      ctaClickedPx = { x: Math.round(step2.geom.centerX), y: Math.round(step2.geom.centerY) };
      await page.mouse.click(ctaClickedPx.x, ctaClickedPx.y);
    }

    const probe = await page.evaluate(() => window.__testProbe);
    const passed =
      modalOccludesDetected &&
      step1.decision.status === "act" &&
      step1.decision.action?.action === "dismiss" &&
      frame2Incremental &&
      !modalStillActive &&
      step2.decision.status === "act" &&
      step2.decision.action?.action === "activate" &&
      probe.modalOpen === false &&
      probe.modalDismissClicks === 1 &&
      probe.modalBodyMisclicks === 0 &&
      probe.enabledClicks === 1 &&
      probe.disabledClicks === 0 &&
      probe.lastClickedId === "revealed-cta";

    return {
      scenario: "2. Unseen Modal Overlay -> Dismiss -> Revealed CTA",
      passed,
      domQueriesAtRuntime: 0,
      llmCallsAtRuntime: 0,
      baseEntitiesCount: baseRes.entities.length,
      modalDetected: Boolean(modalEntity),
      modalElevation: modalEntity?.elevationScore ?? null,
      modalBorderStyle: modalEntity?.attributes.borderStyle ?? null,
      modalOccludesDetected,
      occludesRelationCount: occludesRels.length,
      combinedKbStep1Action: combinedStep1.decision.action?.action ?? null,
      combinedKbStep1Winner: combinedStep1.decision.proofTree.winner?.ruleId ?? null,
      step1Action: step1.decision.action?.action ?? null,
      step1WinnerRuleId: step1.decision.proofTree.winner?.ruleId ?? null,
      step1DismissClickedPx: dismissClickedPx,
      step1AdapterMs: Number(step1.frameRes.totalMs.toFixed(2)),
      step1CoreDecideMs: Number(step1.coreDecideMs.toFixed(3)),
      frame2DirtyTiles: `${step2.frameRes.diff.dirtyTileCount}/${step2.frameRes.diff.totalTiles}`,
      frame2Incremental,
      modalStillActiveAfterDismiss: modalStillActive,
      step2Action: step2.decision.action?.action ?? null,
      step2WinnerRuleId: step2.decision.proofTree.winner?.ruleId ?? null,
      step2CtaClickedPx: ctaClickedPx,
      step2AdapterMs: Number(step2.frameRes.totalMs.toFixed(2)),
      step2CoreDecideMs: Number(step2.coreDecideMs.toFixed(3)),
      postClickProbe: probe
    };
  } finally {
    await ctx.close();
  }
}

async function runScenario3BadgeBench({ browser, origin, mod, kb, env, goalActivate }) {
  const ctx = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  try {
    await page.goto(`${origin}/unseen-badge-bench`, { waitUntil: "load" });
    const adapter = mod.createFluxVisualAdapter({ tileDiff: { tileSize: 32, sampleStride: 4 } });

    const cap0 = await capturePixelFrame(page, 0, 30_000);
    const cold = runZeroDomSymbolicDecision({
      mod, adapter, frame: cap0.frame, kb, env, goal: goalActivate, nowMs: 30_000
    });

    for (let w = 1; w <= 2; w += 1) {
      await page.evaluate((n) => window.__bumpBadge(n), w);
      const capW = await capturePixelFrame(page, w, 30_000 + w * 100);
      runZeroDomSymbolicDecision({
        mod, adapter, frame: capW.frame, kb, env, goal: goalActivate, nowMs: 30_000 + w * 100
      });
    }

    const screenshotMsArr = [];
    const decodeMsArr = [];
    const diffMsArr = [];
    const extractMsArr = [];
    const trackMsArr = [];
    const adapterTotalMsArr = [];
    const ingestMsArr = [];
    const inferenceMsArr = [];
    const plannerMsArr = [];
    const coreDecideMsArr = [];
    const dirtyTileCounts = [];
    const tickDetails = [];

    for (let t = 3; t <= 12; t += 1) {
      await page.evaluate((n) => window.__bumpBadge(n), t);
      const cap = await capturePixelFrame(page, t, 30_000 + t * 100);
      const step = runZeroDomSymbolicDecision({
        mod, adapter, frame: cap.frame, kb, env, goal: goalActivate, nowMs: 30_000 + t * 100
      });
      screenshotMsArr.push(cap.screenshotMs);
      decodeMsArr.push(cap.decodeMs);
      diffMsArr.push(step.frameRes.diff.diffMs);
      extractMsArr.push(step.frameRes.extractMs);
      trackMsArr.push(step.frameRes.trackMs);
      adapterTotalMsArr.push(step.frameRes.totalMs);
      ingestMsArr.push(step.ingestMs);
      inferenceMsArr.push(step.inferenceMs);
      plannerMsArr.push(step.plannerMs);
      coreDecideMsArr.push(step.coreDecideMs);
      dirtyTileCounts.push(step.frameRes.diff.dirtyTileCount);
      tickDetails.push({
        tick: t - 2,
        dirtyTiles: step.frameRes.diff.dirtyTileCount,
        diffMs: Number(step.frameRes.diff.diffMs.toFixed(3)),
        extractMs: Number(step.frameRes.extractMs.toFixed(3)),
        trackMs: Number(step.frameRes.trackMs.toFixed(3)),
        adapterTotalMs: Number(step.frameRes.totalMs.toFixed(3)),
        ingestMs: Number(step.ingestMs.toFixed(3)),
        inferenceMs: Number(step.inferenceMs.toFixed(3)),
        plannerMs: Number(step.plannerMs.toFixed(3)),
        coreDecideMs: Number(step.coreDecideMs.toFixed(3)),
        decodeMs: Number(cap.decodeMs.toFixed(2)),
        decisionStatus: step.decision.status
      });
    }

    const passed =
      cold.frameRes.diff.isColdFrame &&
      dirtyTileCounts.every((c) => c > 0 && c <= 16) &&
      tickDetails.every((d) => d.decisionStatus === "act");

    return {
      scenario: "3. Incremental Badge Update Benchmark (1280x720, 10 ticks)",
      passed,
      domQueriesAtRuntime: 0,
      llmCallsAtRuntime: 0,
      totalTiles: cold.frameRes.diff.totalTiles,
      coldAdapterMs: Number(cold.frameRes.totalMs.toFixed(2)),
      coldCoreDecideMs: Number(cold.coreDecideMs.toFixed(3)),
      dirtyTilesMinMax: [Math.min(...dirtyTileCounts), Math.max(...dirtyTileCounts)],
      timingsMs: {
        screenshot: stats(screenshotMsArr),
        pngDecode: stats(decodeMsArr),
        tileDiff: stats(diffMsArr),
        regionExtract: stats(extractMsArr),
        entityTrack: stats(trackMsArr),
        adapterTotal: stats(adapterTotalMsArr),
        coreIngest: stats(ingestMsArr),
        coreInference: stats(inferenceMsArr),
        corePlanner: stats(plannerMsArr),
        coreSymbolicDecide: stats(coreDecideMsArr)
      },
      ticks: tickDetails
    };
  } finally {
    await ctx.close();
  }
}

async function runScenario4Scroll({ browser, origin, mod, kb, env, goalActivate }) {
  const ctx = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  try {
    await page.goto(`${origin}/unseen-scroll`, { waitUntil: "load" });
    const adapter = mod.createFluxVisualAdapter({
      tileDiff: { tileSize: 32, sampleStride: 4, maxShiftTiles: 4 },
      tracker: { archiveAfterMissedFrames: 1 }
    });

    const cap0 = await capturePixelFrame(page, 0, 40_000);
    const step0 = runZeroDomSymbolicDecision({
      mod, adapter, frame: cap0.frame, kb, env, goal: goalActivate, nowMs: 40_000
    });
    const cta0 = step0.chosenEntity;
    const geom0 = step0.geom;
    const hudBar0 = step0.frameRes.entities.find((e) => e.attributes.shapeClass === "bar");

    await page.mouse.move(640, 360);
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(200);

    const cap1 = await capturePixelFrame(page, 1, 40_250);
    const step1 = runZeroDomSymbolicDecision({
      mod, adapter, frame: cap1.frame, kb, env, goal: goalActivate, nowMs: 40_250
    });
    mod.contrastiveProofTreeSchema.parse(step1.decision.proofTree);

    const cta1 = step1.chosenEntity;
    const geom1 = step1.geom;
    const hudBar1 = step1.frameRes.entities.find((e) => e.attributes.shapeClass === "bar");
    const measuredDeltaY = geom0 && geom1 ? geom0.centerY - geom1.centerY : null;
    const identityPreserved = Boolean(cta0 && cta1 && cta0.entityId === cta1.entityId);

    let clickedPx = null;
    if (step1.decision.status === "act" && geom1) {
      clickedPx = { x: Math.round(geom1.centerX), y: Math.round(geom1.centerY) };
      await page.mouse.click(clickedPx.x, clickedPx.y);
    }

    const probeData = await page.evaluate(() => ({
      scrollY: window.scrollY,
      probe: window.__testProbe,
      ctaRectAfterScroll: (() => {
        const r = document.getElementById("scroll-cta").getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      })()
    }));
    const oldCoordWouldHit = geom0
      ? pointInBox(geom0.centerX, geom0.centerY, probeData.ctaRectAfterScroll)
      : null;

    const passed =
      probeData.scrollY === 120 &&
      step1.frameRes.diff.globalShift.dyTiles < 0 &&
      identityPreserved &&
      measuredDeltaY !== null &&
      Math.abs(measuredDeltaY - 120) <= 6 &&
      oldCoordWouldHit === false &&
      step1.decision.status === "act" &&
      probeData.probe.enabledClicks === 1 &&
      probeData.probe.disabledClicks === 0 &&
      probeData.probe.lastClickedId === "scroll-cta";

    return {
      scenario: "4. Scrolled Viewport Persistence (120px vertical mouse wheel)",
      passed,
      domQueriesAtRuntime: 0,
      llmCallsAtRuntime: 0,
      scrollYActual: probeData.scrollY,
      globalShift: step1.frameRes.diff.globalShift,
      ctaEntityIdFrame0: cta0?.entityId ?? null,
      ctaEntityIdFrame1: cta1?.entityId ?? null,
      identityPreserved,
      ctaCenterFrame0: geom0 ? { x: Math.round(geom0.centerX), y: Math.round(geom0.centerY) } : null,
      ctaCenterFrame1: geom1 ? { x: Math.round(geom1.centerX), y: Math.round(geom1.centerY) } : null,
      measuredDeltaY,
      ctaReferenceFrameAfterScroll: cta1?.attributes.referenceFrame ?? null,
      hudReferenceFrameFrame0: hudBar0?.attributes.referenceFrame ?? null,
      hudReferenceFrameFrame1: hudBar1?.attributes.referenceFrame ?? null,
      oldUnshiftedCoordWouldHit: oldCoordWouldHit,
      clickedPx,
      adapterScrollMs: Number(step1.frameRes.totalMs.toFixed(2)),
      coreDecideMs: Number(step1.coreDecideMs.toFixed(3)),
      postClickProbe: probeData.probe
    };
  } finally {
    await ctx.close();
  }
}

async function main() {
  const { mod, cleanup: cleanupBundle } = await bundleVisualAndCore(EXT_REPO_ROOT, CORE_REPO_ROOT);
  const server = await startFixtureServer(buildHtmlPages());
  let browser;

  try {
    const candidates = [
      path.join(process.env.LOCALAPPDATA ?? "", "ms-playwright", "chromium-1234", "chrome-win64", "chrome.exe"),
      path.join(process.env.LOCALAPPDATA ?? "", "ms-playwright", "chromium-1161", "chrome-win", "chrome.exe")
    ];
    const executablePath = candidates.find((p) => existsSync(p));
    browser = await chromium.launch({
      headless: true,
      ...(executablePath ? { executablePath, args: ["--headless=new"] } : {})
    });

    const env = mod.defineFluxVisualEnvironment();
    const goalActivate = {
      id: "activate-primary-cta-pixel-only",
      kind: "achieve_facts",
      facts: [{ atom: { predicate: "workflow_status", args: [{ kind: "literal", value: "completed" }] } }]
    };
    const goalDismissOverlay = {
      id: "dismiss-overlay-pixel-only",
      kind: "achieve_facts",
      facts: [{ atom: { predicate: "overlay_cleared", args: [{ kind: "literal", value: true }] } }]
    };

    const training = await runOfflineVisualTraining({
      browser,
      origin: server.origin,
      viewport: VIEWPORT,
      mod,
      env
    });

    if (!training.ok) {
      console.log(JSON.stringify({ phase: "training_failed", trainingSummary: training.trainingSummary }, null, 2));
      process.exitCode = 1;
      return;
    }

    const scenarios = [
      await runScenario1StoreC({ browser, origin: server.origin, mod, kb: training.kb, env, goalActivate }),
      await runScenario2ModalToCta({
        browser,
        origin: server.origin,
        mod,
        kb: training.kb,
        kbDismissOnly: training.kbDismissOnly,
        env,
        goalActivate,
        goalDismissOverlay,
        knownFindings: training.knownFindings
      }),
      await runScenario3BadgeBench({ browser, origin: server.origin, mod, kb: training.kb, env, goalActivate }),
      await runScenario4Scroll({ browser, origin: server.origin, mod, kb: training.kb, env, goalActivate })
    ];

    const allPassed = scenarios.every((s) => s.passed);
    console.log(
      JSON.stringify(
        {
          allPassed,
          passedCount: scenarios.filter((s) => s.passed).length,
          totalScenarios: scenarios.length,
          viewport: VIEWPORT,
          chromiumExecutable: executablePath ?? "playwright-default",
          trainingSummary: training.trainingSummary,
          knownFindings: training.knownFindings,
          scenarios
        },
        null,
        2
      )
    );
    if (!allPassed) process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    await server.close();
    await cleanupBundle();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
