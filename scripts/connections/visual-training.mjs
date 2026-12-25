import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { performance } from "node:perf_hooks";
import { decodePngToRgba } from "./png-rgba.mjs";

/**
 * Bundles `@fluxiq/visual-adapter`, Core connections, and `@fluxiq/contracts/connections`
 * into an ephemeral `os.tmpdir()` ESM bundle so the experiment runs cleanly under Node.
 */
export async function bundleVisualAndCore(extRepoRoot, coreRepoRoot) {
  const domainRequire = createRequire(path.join(extRepoRoot, "domain", "package.json"));
  const { build } = domainRequire("esbuild");
  const tmpDir = await mkdtemp(path.join(os.tmpdir(), "fluxiq-visual-exp-"));
  const outFile = path.join(tmpDir, "visual-core-bundle.mjs");
  const contractsSrc = path.join(coreRepoRoot, "packages", "contracts", "src");
  const visualEntry = path.join(coreRepoRoot, "packages", "flux-visual-adapter", "src", "index.ts");
  const coreConnEntry = path.join(coreRepoRoot, "packages", "fluxiq", "src", "runtime", "connections", "index.ts");

  const contractAliasPlugin = {
    name: "fluxiq-contracts-src",
    setup(buildCtx) {
      buildCtx.onResolve({ filter: /^@fluxiq\/contracts(\/.*)?$/ }, (args) => {
        const sub = args.path.slice("@fluxiq/contracts".length);
        if (!sub || sub === "/") {
          return { path: path.join(contractsSrc, "index.ts") };
        }
        const name = sub.slice(1);
        const tsFile = path.join(contractsSrc, `${name}.ts`);
        if (existsSync(tsFile)) return { path: tsFile };
        const dirIndex = path.join(contractsSrc, name, "index.ts");
        if (existsSync(dirIndex)) return { path: dirIndex };
        return undefined;
      });
    }
  };

  await build({
    stdin: {
      contents: `
        export * from ${JSON.stringify(visualEntry)};
        export {
          compileKnowledgeBase,
          decideNextSymbolicStep,
          induceRelationalRule,
          ingestEnvironmentView,
          runStratifiedInference,
          verifyKnowledgeBase
        } from ${JSON.stringify(coreConnEntry)};
        export {
          computeKnowledgePackDigest,
          contrastiveProofTreeSchema,
          knowledgePackSchema
        } from "@fluxiq/contracts/connections";
      `,
      resolveDir: coreRepoRoot,
      loader: "ts"
    },
    outfile: outFile,
    bundle: true,
    platform: "node",
    target: ["node22"],
    format: "esm",
    nodePaths: [
      path.join(coreRepoRoot, "node_modules"),
      path.join(coreRepoRoot, "packages", "contracts", "node_modules"),
      path.join(coreRepoRoot, "packages", "fluxiq", "node_modules")
    ],
    plugins: [contractAliasPlugin],
    logLevel: "error"
  });

  const mod = await import(pathToFileURL(outFile).href);
  return {
    mod,
    cleanup: async () => {
      await rm(tmpDir, { recursive: true, force: true });
    }
  };
}

/** Captures a Playwright PNG screenshot and decodes it to RGBA bytes via `png-rgba.mjs`. */
export async function capturePixelFrame(page, frameIndex, timestampMs) {
  const tShot0 = performance.now();
  const pngBuffer = await page.screenshot({ type: "png", animations: "disabled" });
  const screenshotMs = performance.now() - tShot0;
  const tDecode0 = performance.now();
  const decoded = decodePngToRgba(pngBuffer);
  const decodeMs = performance.now() - tDecode0;
  return {
    frame: {
      width: decoded.width,
      height: decoded.height,
      data: decoded.data,
      frameIndex,
      timestampMs
    },
    pngBytes: pngBuffer.length,
    screenshotMs,
    decodeMs
  };
}

// Used ONLY during offline training on Pages A, B, and train-modal.
async function extractOfflinePrivilegedLabels(page) {
  return page.evaluate(() => {
    const els = [...document.querySelectorAll("[data-label]")];
    return els.map((el) => {
      const r = el.getBoundingClientRect();
      const privilegedAttributes = {};
      if (el.dataset.privKind !== undefined) privilegedAttributes.host_kind = el.dataset.privKind;
      if (el.dataset.privDisabled !== undefined) {
        privilegedAttributes.host_disabled = el.dataset.privDisabled === "true";
      }
      if (el.dataset.privPrice !== undefined) privilegedAttributes.price_cents = Number(el.dataset.privPrice);
      if (el.dataset.privSku !== undefined) privilegedAttributes.sku = el.dataset.privSku;
      return {
        labelId: el.dataset.label,
        bounds: {
          x: Math.round(r.x),
          y: Math.round(r.y),
          width: Math.round(r.width),
          height: Math.round(r.height)
        },
        visualRole: el.dataset.role,
        ...(el.dataset.affordance ? { affordance: el.dataset.affordance } : {}),
        ...(el.dataset.affordance === "primary_activate" ? { isTarget: true } : {}),
        ...(Object.keys(privilegedAttributes).length > 0 ? { privilegedAttributes } : {})
      };
    });
  });
}

// Helper for training the dismiss rule (trainSymbolicVisualPack hardcodes afterObservations to workflow_status("completed")).
function buildEntityObservationsForTraining(entities, topologyFacts, actionName, stepIndex, observedAtMs) {
  const facts = [];
  for (const entity of entities) {
    const idTerm = { kind: "nodeId", nodeId: entity.entityId };
    const pushAttr = (name, value) => {
      facts.push({ predicate: "node_attr", args: [idTerm, { kind: "literal", value: name }, { kind: "literal", value }] });
    };
    pushAttr("shape_class", entity.attributes.shapeClass);
    pushAttr("aspect_bucket", entity.attributes.aspectBucket);
    pushAttr("size_bucket", entity.attributes.sizeBucket);
    pushAttr("contrast_polarity", entity.attributes.contrastPolarity);
    pushAttr("border_style", entity.attributes.borderStyle);
    pushAttr("text_bearing", entity.attributes.textBearing);
    pushAttr("has_icon_cue", entity.attributes.hasIconCue);
    pushAttr("depth_layer", entity.attributes.depthLayer);
    pushAttr("reference_frame", entity.attributes.referenceFrame);
    pushAttr("vproto_id", entity.attributes.vprotoId);
    facts.push({ predicate: "offers_action", args: [idTerm, { kind: "literal", value: actionName }] });
  }
  facts.push(...topologyFacts);
  const obs = facts.map((atom, idx) => ({
    id: `dm_${String(stepIndex)}_${String(idx)}`,
    predicate: atom.predicate,
    args: [...atom.args],
    truth: "true",
    stepIndex,
    observedAtMs,
    ...(atom.args[0]?.kind === "nodeId" ? { nodeId: atom.args[0].nodeId } : {}),
    evidenceGrade: "observed_fact",
    source: "visual_exp.offline_dismiss_trainer"
  }));
  return { facts, obs };
}

function formatAtom(atom) {
  return `${atom.predicate}(${atom.args.map((a) => (a.kind === "variable" ? a.name : JSON.stringify(a.value))).join(", ")})`;
}

function formatRuleSummary(rule) {
  if (!rule) return null;
  return {
    id: rule.id,
    action: rule.do?.action ?? null,
    target: rule.do?.target?.kind === "variable" ? rule.do.target.name : (rule.do?.target?.value ?? null),
    safety: rule.safety,
    when: (rule.when ?? []).map((c) => `${c.expectedTruth === "false" ? "NOT " : ""}${formatAtom(c.atom)}`),
    expect: (rule.expect ?? []).map((e) => {
      if (e.kind === "fact") return `${e.truth === "false" ? "NOT " : ""}${formatAtom(e.atom)}`;
      return e.kind;
    })
  };
}

/**
 * Runs offline privileged training on `/train-a`, `/train-b`, and `/train-modal`,
 * verifies the observability projection gate and Core KB verifier, and compiles the runtime KBs.
 */
export async function runOfflineVisualTraining({ browser, origin, viewport, mod, env }) {
  const trainCtx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const trainPage = await trainCtx.newPage();

  let capTrainA;
  let capTrainB;
  let capTrainModal;
  let labelsA;
  let labelsB;
  let labelsModal;
  try {
    await trainPage.goto(`${origin}/train-a`, { waitUntil: "load" });
    capTrainA = await capturePixelFrame(trainPage, 0, 1000);
    labelsA = await extractOfflinePrivilegedLabels(trainPage);

    await trainPage.goto(`${origin}/train-b`, { waitUntil: "load" });
    capTrainB = await capturePixelFrame(trainPage, 1, 2000);
    labelsB = await extractOfflinePrivilegedLabels(trainPage);

    await trainPage.goto(`${origin}/train-modal`, { waitUntil: "load" });
    capTrainModal = await capturePixelFrame(trainPage, 2, 3000);
    labelsModal = await extractOfflinePrivilegedLabels(trainPage);
  } finally {
    await trainCtx.close();
  }

  const episodes = [
    {
      episodeId: "ep_a_pos",
      contextKey: "train_page_a",
      beforeFrame: capTrainA.frame,
      privilegedLabels: labelsA,
      action: "activate",
      targetLabelId: "cta_0",
      outcome: "matched",
      observedAtMs: 1000
    },
    {
      episodeId: "ep_b_pos",
      contextKey: "train_page_b",
      beforeFrame: capTrainB.frame,
      privilegedLabels: labelsB,
      action: "activate",
      targetLabelId: "cta_1",
      outcome: "matched",
      observedAtMs: 2000
    },
    {
      episodeId: "ep_a_disabled_neg",
      contextKey: "train_page_a",
      beforeFrame: capTrainA.frame,
      privilegedLabels: labelsA,
      action: "activate",
      targetLabelId: "cta_1",
      outcome: "unexpected",
      observedAtMs: 1500
    },
    {
      episodeId: "ep_b_disabled_neg",
      contextKey: "train_page_b",
      beforeFrame: capTrainB.frame,
      privilegedLabels: labelsB,
      action: "activate",
      targetLabelId: "cta_0",
      outcome: "unexpected",
      observedAtMs: 2200
    },
    {
      episodeId: "ep_b_fault",
      contextKey: "train_page_b",
      beforeFrame: capTrainB.frame,
      privilegedLabels: labelsB,
      action: "activate",
      targetLabelId: "cta_1",
      outcome: "transport_error",
      errorKind: "timeout",
      observedAtMs: 2500
    }
  ];

  const trained = mod.trainSymbolicVisualPack({
    packId: "flux-visual-browser-activate-l2",
    version: "1.0.0",
    name: "Live Chromium Visual Activate Pack",
    environment: env,
    episodes,
    induceRelationalRule: (input) => mod.induceRelationalRule(input)
  });

  const serializedActivatePack = JSON.stringify(trained.pack);
  const leakedPrivileged = ["host_kind", "host_disabled", "price_cents", "sku", "SKU-", "edgeBins", "dHashHi"]
    .filter((needle) => serializedActivatePack.includes(needle));
  mod.knowledgePackSchema.parse(trained.pack);

  const modalTrainAdapter = mod.createFluxVisualAdapter();
  const modalTrainFrameRes = modalTrainAdapter.processFrame(capTrainModal.frame);
  const modalEntityTrain = modalTrainFrameRes.entities.find((e) => e.attributes.shapeClass === "modal_overlay");
  if (!modalEntityTrain) {
    throw new Error(
      `Offline training failed to detect modal_overlay in /train-modal. Detected: ${JSON.stringify(
        modalTrainFrameRes.entities.map((e) => ({
          id: e.entityId,
          shape: e.attributes.shapeClass,
          size: e.attributes.sizeBucket,
          elev: e.elevationScore,
          border: e.attributes.borderStyle,
          children: e.childEntityIds.length,
          bounds: e.bounds
        }))
      )}`
    );
  }

  const negTrainAdapter = mod.createFluxVisualAdapter();
  const negTrainFrameRes = negTrainAdapter.processFrame(capTrainA.frame);
  const nonModalCardTrain = negTrainFrameRes.entities.find((e) => e.attributes.shapeClass === "card");
  if (!nonModalCardTrain) {
    throw new Error("Offline training failed to detect non-modal card in /train-a for dismiss counterexample.");
  }

  const modalObs = buildEntityObservationsForTraining(
    modalTrainFrameRes.entities,
    modalTrainFrameRes.topologyFacts,
    "dismiss",
    0,
    3000
  );
  const negObs = buildEntityObservationsForTraining(
    negTrainFrameRes.entities,
    negTrainFrameRes.topologyFacts,
    "dismiss",
    1,
    3500
  );

  const dismissIlp = mod.induceRelationalRule({
    ruleId: "flux-visual-browser-dismiss-l2.visual_dismiss",
    action: "dismiss",
    positiveSamples: [
      {
        sampleId: "ep_modal_dismiss_pos",
        contextKey: "train_modal",
        beforeObservations: modalObs.obs,
        beforeFacts: modalObs.facts,
        action: "dismiss",
        targetNodeId: modalEntityTrain.entityId,
        afterObservations: [
          {
            id: "dm_after_0",
            predicate: "overlay_cleared",
            args: [{ kind: "literal", value: true }],
            truth: "true",
            stepIndex: 1,
            observedAtMs: 3016,
            evidenceGrade: "observed_fact",
            source: "visual_exp.offline_dismiss_trainer"
          }
        ],
        stateDiff: {
          beforeSnapshotId: "dm_before_0",
          afterSnapshotId: "dm_after_0",
          nodesAdded: [],
          nodesRemoved: [],
          attrsChanged: [],
          contextChanged: [],
          actionId: "dismiss",
          targetNodeId: modalEntityTrain.entityId,
          recordedAtMs: 3016
        },
        outcome: "matched",
        observedAtMs: 3000
      }
    ],
    counterexamples: [
      {
        sampleId: "ep_card_dismiss_neg",
        contextKey: "train_page_a",
        beforeObservations: negObs.obs,
        beforeFacts: negObs.facts,
        action: "dismiss",
        targetNodeId: nonModalCardTrain.entityId,
        afterObservations: [],
        stateDiff: {
          beforeSnapshotId: "dm_before_1",
          afterSnapshotId: "dm_after_1",
          nodesAdded: [],
          nodesRemoved: [],
          attrsChanged: [],
          contextChanged: [],
          actionId: "dismiss",
          targetNodeId: nonModalCardTrain.entityId,
          recordedAtMs: 3516
        },
        outcome: "unexpected",
        observedAtMs: 3500
      }
    ],
    environment: env,
    layer: "l2_environment",
    maxBodyLiterals: 4,
    maxVariables: 3,
    allowedPredicates: ["depth_layer", "occludes", "node_attr", "child_of", "inside"],
    name: "Visual symbolic rule for modal dismiss",
    description: "Induced via Popper-inspired ILP on Chromium modal pixels.",
    source: "visual_exp.offline_dismiss_trainer",
    nowMs: 3000
  });

  const unsignedDismissPack = {
    schemaVersion: "1.0.0",
    id: "flux-visual-browser-dismiss-l2",
    version: "1.0.0",
    name: "Live Chromium Visual Dismiss Pack",
    description: "Induced modal dismiss rule over Tier 1 qualitative attributes. Zero raw pixels.",
    layer: "l2_environment",
    environmentId: env.id,
    license: "Apache-2.0",
    createdAtMs: 3000,
    facts: [],
    lexicon: [],
    rules: dismissIlp.ok && dismissIlp.rule ? [dismissIlp.rule] : []
  };
  const dismissPack = mod.knowledgePackSchema.parse({
    ...unsignedDismissPack,
    digest: mod.computeKnowledgePackDigest(unsignedDismissPack)
  });

  const verification = mod.verifyKnowledgeBase([trained.pack, dismissPack], env);
  const errorIssues = verification.issues.filter((i) => i.severity === "error");
  const ok =
    trained.ok &&
    dismissIlp.ok &&
    verification.ok &&
    errorIssues.length === 0 &&
    leakedPrivileged.length === 0;

  const kb = mod.compileKnowledgeBase([trained.pack, dismissPack], env);
  const kbDismissOnly = mod.compileKnowledgeBase([dismissPack], env);
  const knownFindings = [
    {
      area: "packages/flux-visual-adapter/src/symbolic-trainer.ts",
      summary:
        "trainSymbolicVisualPack hardcodes afterObservations to workflow_status(\"completed\") for every matched episode regardless of episode.action, so the dismiss rule (overlay_cleared(true)) was induced via Core induceRelationalRule directly from Chromium modal pixels."
    }
  ];

  const trainingSummary = {
    activatePackOk: trained.ok,
    dismissIlpOk: dismissIlp.ok,
    dismissIlpReasons: dismissIlp.reasons,
    activateIlpReasons: trained.reasons,
    verifyOk: verification.ok,
    verifyErrorCount: errorIssues.length,
    verifyIssues: verification.issues,
    rejectedPrivilegedAttributes: trained.observabilityReport.rejectedPrivilegedAttributes,
    matchedLabelCount: trained.observabilityReport.matchedLabelCount,
    unmatchedLabelCount: trained.observabilityReport.unmatchedLabelCount,
    vprotoClustersLearned: trained.observabilityReport.vprotoClustersLearned,
    leakedPrivilegedInSerializedPack: leakedPrivileged,
    modalLabelDetectedInTrain: Boolean(labelsModal.find((l) => l.labelId === "modal_dialog")),
    inducedRules: [
      ...trained.inducedTransitionRules.map(formatRuleSummary),
      ...(dismissIlp.rule ? [formatRuleSummary(dismissIlp.rule)] : [])
    ],
    activatePackBytes: serializedActivatePack.length,
    dismissPackBytes: JSON.stringify(dismissPack).length
  };

  return { ok, kb, kbDismissOnly, knownFindings, trainingSummary };
}
