import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { performance } from "node:perf_hooks";
import { getHardHumanFixtureHtml, HARD_FIXTURE_FORBIDDEN_TOKENS } from "./hard-human-fixtures.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, "..", "..");
const domainRequire = createRequire(path.join(REPO_ROOT, "domain", "package.json"));
const extRequire = createRequire(path.join(REPO_ROOT, "apps", "extension", "package.json"));
const { build } = domainRequire("esbuild");
const { chromium } = extRequire("@playwright/test");

async function loadDomainConnectionsBundle() {
  const outFile = path.join(REPO_ROOT, "domain", ".test-build-scratch", "hard-e2e", "domain-conn.mjs");
  await build({
    stdin: {
      contents: `
        export { webEnvironment } from "./domain/src/environment/index.ts";
        export { openFxkmLayeredStore } from "@fluxiq/fxkm";
        export {
          FLUXIQ_WEB_L2_PACK,
          buildWebL2Pack,
          extractWebL2KnowledgeFromMind2Web,
          loadCoreConnectionsRuntime,
          resolveCoreRoot
        } from "./domain/src/connections/index.ts";
      `,
      resolveDir: REPO_ROOT,
      loader: "ts"
    },
    outfile: outFile,
    bundle: true,
    platform: "node",
    target: ["node22"],
    format: "esm",
    external: ["fluxiq", "fluxiq/*", "@fluxiq/fxkm", "@fluxiq/fxkm/*", "@fluxiq/sdk", "@fluxiq/sdk/*"],
    logLevel: "error"
  });
  return import(pathToFileURL(outFile).href);
}

async function bundleExtensionCaptureScript() {
  const entry = path.join(REPO_ROOT, "apps", "extension", "src", "content", "environment-view", "index.ts");
  const result = await build({
    stdin: {
      contents: `import { captureEnvironmentView, resolveEnvironmentRef } from ${JSON.stringify(entry)}; globalThis.__fluxiqCaptureEnv = { captureEnvironmentView, resolveEnvironmentRef };`,
      resolveDir: REPO_ROOT,
      loader: "ts"
    },
    bundle: true,
    write: false,
    platform: "browser",
    format: "iife",
    target: ["chrome120"],
    logLevel: "error"
  });
  const text = result.outputFiles?.[0]?.text;
  if (!text) throw new Error("Failed to bundle extension captureEnvironmentView");
  return text;
}

async function startFixtureServer() {
  const server = createServer((req, res) => {
    const reqPath = (req.url ?? "/").split("?")[0] ?? "/";
    const html = getHardHumanFixtureHtml(reqPath);
    if (html === undefined) {
      res.writeHead(404).end("Not found");
      return;
    }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(html);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const addr = server.address();
  if (!addr || typeof addr === "string") throw new Error("fixture server listen failed");
  return {
    origin: `http://127.0.0.1:${String(addr.port)}`,
    close: () => new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())))
  };
}

async function launchRealExtensionContext() {
  const extPath = path.join(REPO_ROOT, "apps", "extension", "dist", "e2e-chromium");
  if (!existsSync(path.join(extPath, "manifest.json"))) {
    throw new Error(`Missing built extension at ${extPath}. Run extension build first.`);
  }
  const profilePath = await mkdtemp(path.join(os.tmpdir(), "fluxiq-hard-e2e-ext-"));
  const executablePath = [
    path.join(process.env.LOCALAPPDATA ?? "", "ms-playwright", "chromium-1234", "chrome-win64", "chrome.exe"),
    path.join(process.env.LOCALAPPDATA ?? "", "ms-playwright", "chromium-1161", "chrome-win", "chrome.exe")
  ].find((p) => existsSync(p));
  const context = await chromium.launchPersistentContext(profilePath, {
    headless: true,
    ...(executablePath ? { executablePath } : {}),
    viewport: { width: 1280, height: 800 },
    args: [
      "--headless=new",
      `--disable-extensions-except=${extPath}`,
      `--load-extension=${extPath}`,
      "--no-first-run",
      "--disable-default-apps",
      "--disable-background-networking",
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1"
    ]
  });
  const [existingWorker] = context.serviceWorkers();
  const worker = existingWorker ?? (await context.waitForEvent("serviceworker", { timeout: 15_000 }));
  const extensionPage = await context.newPage();
  await extensionPage.goto(`chrome-extension://${new URL(worker.url()).host}/sidepanel/index.html`, { waitUntil: "domcontentloaded" });
  const extManifest = await extensionPage.evaluate(() => ({
    name: chrome.runtime.getManifest().name,
    version: chrome.runtime.getManifest().version,
    id: chrome.runtime.id
  }));
  return {
    context,
    extensionPage,
    extManifest,
    close: async () => {
      await context.close();
      await rm(profilePath, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
    }
  };
}

async function captureLiveView(page, bundleSource) {
  if (!(await page.evaluate(() => Boolean(globalThis.__fluxiqCaptureEnv)))) {
    await page.addScriptTag({ content: bundleSource });
  }
  return page.evaluate(() => globalThis.__fluxiqCaptureEnv.captureEnvironmentView());
}

async function waitForBusyClear(page) {
  await page.waitForTimeout(200);
  await page
    .waitForFunction(() => document.querySelector('[aria-busy="true"]') === null, { timeout: 4_000 })
    .catch(/* best-effort: optional busy indicator settle */ () => undefined);
}

function findNodeByRef(view, ref) {
  if (!view || !Array.isArray(view.nodes) || !ref) return undefined;
  const stack = [...view.nodes];
  while (stack.length > 0) {
    const n = stack.pop();
    if (n.ref === ref) return n;
    if (Array.isArray(n.children)) stack.push(...n.children);
  }
  return undefined;
}

function buildCompiledFlowFromRecordings(core, environment, flowId, flowName, recordings, targetNodesByStep) {
  const steps = recordings.map((rec, index) => {
    const action = rec.action.action;
    const targetNode = targetNodesByStep.get(index);
    const targetParamName = targetNode ? (action === "read_list" || action === "next_page" ? "list" : "target") : undefined;
    const targetIdentityRecord = targetNode ? core.createSymbolicStepIdentityRecord(environment, targetNode) : undefined;
    return {
      stepIndex: index,
      action,
      ...(targetIdentityRecord ? { targetIdentityRecord, targetParamName } : {}),
      paramsWithoutSecrets: rec.action.params ?? {},
      safety: rec.action.safety,
      ...(rec.diff ? { expectedDiff: rec.diff } : {}),
      beforeViewSignature: rec.beforeStateSignature,
      afterViewSignature: rec.afterStateSignature
    };
  });
  return core.compileSymbolicTraceToFlow({ flowId, name: flowName, environment, steps });
}

function buildOfflineRecordingInput(recordings) {
  const views = recordings.map((rec) => rec.beforeView);
  if (recordings.length > 0) views.push(recordings[recordings.length - 1].afterView);
  const dataReturnedByStep = {};
  recordings.forEach((rec, i) => {
    if (rec.dispatchResult?.data !== undefined) dataReturnedByStep[i] = rec.dispatchResult.data;
  });
  return [{ recordingId: "hard_e2e_recording_0", views, ...(Object.keys(dataReturnedByStep).length > 0 ? { dataReturnedByStep } : {}) }];
}

function extractAllRows(payloads) {
  const rows = [];
  for (const p of payloads ?? []) {
    if (p && typeof p === "object" && Array.isArray(p.rows)) rows.push(...p.rows);
  }
  return rows;
}

async function dispatchLiveBrowserAction(page, bundleSource, req) {
  if (req.action === "wait_for_text") {
    const expected = String(req.params.text ?? "");
    if (!expected) return { ok: false, error: "wait_for_text requires params.text" };
    try {
      await page.getByText(expected).first().waitFor({ state: "visible", timeout: 6_000 });
      await page.waitForTimeout(100);
      return { ok: true, targetLabel: expected };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }
  if (!(await page.evaluate(() => Boolean(globalThis.__fluxiqCaptureEnv)))) {
    await page.addScriptTag({ content: bundleSource });
  }
  if (!req.targetRef) return { ok: false, error: `Missing targetRef for ${req.action}` };
  const targetMeta = await page.evaluate((targetRef) => {
    const el = globalThis.__fluxiqCaptureEnv.resolveEnvironmentRef(targetRef);
    if (!el) return null;
    const token = `fx-${Math.random().toString(36).slice(2, 10)}`;
    el.setAttribute("data-fx-hard-target", token);
    const label = (el.textContent ?? el.getAttribute("aria-label") ?? el.getAttribute("name") ?? "").trim().replace(/\s+/g, " ").slice(0, 64);
    return { selector: `[data-fx-hard-target="${token}"]`, label };
  }, req.targetRef);
  if (!targetMeta) return { ok: false, error: `Could not resolve DOM element for ref ${req.targetRef}` };
  const locator = page.locator(targetMeta.selector).first();
  try {
    if (req.action === "click") {
      await locator.click({ timeout: 5_000 });
      await waitForBusyClear(page);
      return { ok: true, targetLabel: targetMeta.label };
    }
    if (req.action === "type") {
      await locator.fill(String(req.params.text ?? ""), { timeout: 5_000 });
      if (req.params.submit === true) {
        await locator.press("Enter", { timeout: 5_000 });
        await waitForBusyClear(page);
      }
      return { ok: true, targetLabel: targetMeta.label };
    }
    if (req.action === "select") {
      await locator.selectOption(String(req.params.option ?? ""), { timeout: 5_000 });
      await waitForBusyClear(page);
      return { ok: true, targetLabel: targetMeta.label };
    }
    if (req.action === "check") {
      if (req.params.checked !== false) await locator.check({ timeout: 5_000 });
      else await locator.uncheck({ timeout: 5_000 });
      await waitForBusyClear(page);
      return { ok: true, targetLabel: targetMeta.label };
    }
    if (req.action === "next_page") {
      const nextBtn = page.locator('[data-testid="pagination-next"]:not([disabled]), a[rel="next"], button[aria-label*="Next page" i]:not([disabled])').first();
      if ((await nextBtn.count()) === 0) return { ok: false, error: "No enabled next-page control found" };
      await nextBtn.click({ timeout: 5_000 });
      await waitForBusyClear(page);
      return { ok: true, targetLabel: "next_page" };
    }
    if (req.action === "read_list") {
      const extracted = await page.evaluate((selector) => {
        const el = document.querySelector(selector);
        if (!el) return { rows: [], hasNext: false };
        const table = el.closest("table") ?? el.querySelector("table");
        const rows = table
          ? (() => {
              const headers = [...table.querySelectorAll("thead th")].map((h) => (h.textContent ?? "").trim().toLowerCase());
              return [...table.querySelectorAll("tbody tr")].map((row) => {
                const cells = [...row.querySelectorAll("td")];
                if (headers.length > 0 && cells.length === headers.length) {
                  return Object.fromEntries(headers.map((h, i) => [h || `col_${String(i)}`, (cells[i]?.textContent ?? "").trim()]));
                }
                return { text: (row.textContent ?? "").trim() };
              });
            })()
          : [...el.querySelectorAll("article, li")].map((item) => {
              const product = item.querySelector('[data-testid="product-name"], h2, h3, a')?.textContent?.trim();
              const price = item.querySelector('[data-testid="product-price"]')?.textContent?.trim();
              const stock = item.querySelector('[data-testid="stock-badge"]')?.textContent?.trim();
              return product && price && stock ? { product, price, stock } : { text: (item.textContent ?? "").trim().replace(/\s+/g, " ") };
            });
        const hasNext = Boolean(document.querySelector('[data-testid="pagination-next"]:not([disabled]), a[rel="next"], button[aria-label*="Next page" i]:not([disabled])'));
        return { rows, hasNext };
      }, targetMeta.selector);
      return { ok: true, targetLabel: targetMeta.label, data: { rows: extracted.rows, coverage: { more: extracted.hasNext } } };
    }
    return { ok: false, targetLabel: targetMeta.label, error: `Unsupported action: ${req.action}` };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  } finally {
    await page.evaluate((sel) => document.querySelector(sel)?.removeAttribute("data-fx-hard-target"), targetMeta.selector)
      .catch(/* best-effort: node may detach on navigation */ () => undefined);
  }
}

async function dispatchAndRecord(page, bundleSource, req, log, onView) {
  const res = await dispatchLiveBrowserAction(page, bundleSource, req);
  log.push({
    action: req.action,
    safety: req.safety,
    ...(req.targetRef ? { targetRef: req.targetRef } : {}),
    ...(res.targetLabel ? { targetLabel: res.targetLabel } : {}),
    params: req.params,
    ...(Array.isArray(res.data?.rows) ? { rowsCount: res.data.rows.length, more: res.data.coverage?.more } : {})
  });
  if (!res.ok) return res;
  const view = await captureLiveView(page, bundleSource);
  onView?.(view);
  return res.data !== undefined ? { ok: true, view, data: res.data } : { ok: true, view };
}

async function runHardScenario({
  extSession,
  scenario,
  url,
  goal,
  bundleSource,
  core,
  kb,
  webEnvironment,
  testReplay = true,
  expectedStatus = "achieved",
  onLastingPermission,
  assertOutcome
}) {
  const page = await extSession.context.newPage();
  const wallStart = performance.now();
  const actionsDispatched = [];
  const targetNodesByStep = new Map();
  let lastCapturedView;
  let stepCounter = 0;
  let permissionAsked = false;
  let compiledFlow;
  let offlineVerification;

  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15_000 });
    await page.waitForTimeout(200);
    const tabSeenByExtension = await extSession.extensionPage.evaluate(async (expectedUrl) => {
      return (await chrome.tabs.query({})).some((t) => typeof t.id === "number" && t.url === expectedUrl);
    }, url);

    const getView = async () => {
      lastCapturedView = await captureLiveView(page, bundleSource);
      return lastCapturedView;
    };
    const verifyOffline = async (recordings) => {
      if (recordings.length === 0) return { ok: false, checkedSteps: 0, reason: "No recordings captured." };
      compiledFlow = buildCompiledFlowFromRecordings(core, webEnvironment, goal.id, scenario, recordings, targetNodesByStep);
      offlineVerification = core.verifyCompiledFlowOffline({
        flow: compiledFlow,
        recordings: buildOfflineRecordingInput(recordings),
        environment: webEnvironment
      });
      if (!offlineVerification.ok) {
        const firstStepIndex = offlineVerification.issues[0]?.stepIndex;
        return {
          ok: false,
          checkedSteps: offlineVerification.stepsVerified,
          ...(firstStepIndex !== undefined ? { failedStepIndex: firstStepIndex } : {}),
          reason: offlineVerification.issues.map((i) => `${i.code}@${String(i.stepIndex ?? "?")}: ${i.message}`).join(" | ")
        };
      }
      return { ok: true, checkedSteps: offlineVerification.stepsVerified, summary: `Verified ${String(offlineVerification.stepsVerified)} step(s) offline.` };
    };

    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal,
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView,
      dispatch: async (req) => {
        const idx = stepCounter;
        stepCounter += 1;
        if (req.targetRef && lastCapturedView) {
          const targetNode = findNodeByRef(lastCapturedView, req.targetRef);
          if (targetNode) targetNodesByStep.set(idx, targetNode);
        }
        return dispatchAndRecord(page, bundleSource, req, actionsDispatched, (v) => { lastCapturedView = v; });
      },
      ...(onLastingPermission ? {
        onLastingPermission: async (req) => {
          permissionAsked = true;
          return onLastingPermission(req);
        }
      } : {}),
      verifyOffline
    });

    let replay;
    const replayActions = [];
    let replayPageText = "";
    let replayResult;
    if (testReplay && outcome.status === "achieved" && compiledFlow) {
      const replayPage = await extSession.context.newPage();
      try {
        await replayPage.goto(url, { waitUntil: "domcontentloaded", timeout: 15_000 });
        await replayPage.waitForTimeout(200);
        const replayOutcome = await core.runSymbolicFluxNode({
          environment: webEnvironment,
          kb,
          goal,
          options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
          getView: () => captureLiveView(replayPage, bundleSource),
          dispatch: async () => { throw new Error("Unexpected fallback dispatch during clean replay"); },
          savedReplay: {
            replay: async () => {
              replayResult = await core.replayCompiledSymbolicFlow({
                flow: compiledFlow,
                environment: webEnvironment,
                allowLasting: false,
                captureView: () => captureLiveView(replayPage, bundleSource),
                dispatch: (call) => {
                  const targetRef = typeof call.params.target === "string"
                    ? call.params.target
                    : typeof call.params.list === "string" ? call.params.list : undefined;
                  return dispatchAndRecord(replayPage, bundleSource, { action: call.action, params: call.params, ...(targetRef ? { targetRef } : {}), safety: call.safety }, replayActions);
                }
              });
              replayPageText = await replayPage.evaluate(() => document.body?.innerText ?? "");
              return replayResult.ok
                ? { ok: true, dataReturned: replayResult.dataReturned, ...(replayResult.finalView ? { finalView: replayResult.finalView } : {}) }
                : { ok: false, reason: replayResult.error ?? `Replay failed (${replayResult.status})` };
            }
          },
          verifyOffline
        });
        replay = {
          status: replayOutcome.status,
          path: replayOutcome.path,
          reasoningDecisions: replayOutcome.reasoningDecisions,
          llmCalls: replayOutcome.llmCalls,
          stepsExecuted: replayResult?.stepsExecuted ?? 0,
          stepsExpected: compiledFlow.steps.length,
          replayOk: replayResult?.ok === true,
          replayStatus: replayResult?.status ?? "missing",
          totalExtractedRows: extractAllRows(replayResult?.dataReturned).length,
          ...(replayResult?.error ? { error: replayResult.error } : {})
        };
      } finally {
        await replayPage.close();
      }
    }

    const pageText = await page.evaluate(() => document.body?.innerText ?? "");
    const allRows = extractAllRows(outcome.dataReturned);
    const report = {
      scenario,
      url,
      tabSeenByExtension,
      status: outcome.status,
      endingCode: outcome.endingCode,
      path: outcome.path,
      stepsRecorded: outcome.recordings.length,
      reasoningDecisions: outcome.reasoningDecisions,
      llmCalls: outcome.llmCalls,
      offlineStatus: outcome.offline.status,
      ...(offlineVerification ? { offlineStepsVerified: offlineVerification.stepsVerified } : {}),
      ...(compiledFlow ? { flowDigest: compiledFlow.digest.slice(0, 12) } : {}),
      totalExtractedRows: allRows.length,
      wallMs: Number((performance.now() - wallStart).toFixed(2)),
      actionsDispatched,
      ...(onLastingPermission ? { permissionAsked } : {}),
      ...(replay ? { replay } : {}),
      ...(outcome.reason ? { note: outcome.reason } : {})
    };

    const failures = [];
    if (!tabSeenByExtension) failures.push("Loaded extension did not observe active tab via chrome.tabs.query");
    if (outcome.status !== expectedStatus) failures.push(`Expected "${expectedStatus}", got "${outcome.status}" (${outcome.reason ?? outcome.endingCode})`);
    if (outcome.llmCalls !== 0) failures.push(`Expected 0 llmCalls, got ${String(outcome.llmCalls)}`);
    if (expectedStatus === "achieved" && outcome.recordings.length > 0 && outcome.offline.status !== "verified") {
      failures.push(`Offline verification failed: ${outcome.offline.reason ?? outcome.offline.status}`);
    }
    if (testReplay && outcome.status === "achieved" && (!replay || !replay.replayOk || replay.path !== "replayed" || replay.reasoningDecisions !== 0 || replay.stepsExecuted !== replay.stepsExpected)) {
      failures.push(`Replay failed: ${JSON.stringify(replay)}`);
    }
    if (assertOutcome) {
      const extra = assertOutcome({ report, outcome, pageText, allRows, finalView: outcome.finalView });
      if (extra) failures.push(extra);
      if (replay?.replayOk && replayResult) {
        const replayExtra = assertOutcome({
          report: { ...report, actionsDispatched: replayActions, totalExtractedRows: replay.totalExtractedRows },
          outcome: replayResult,
          pageText: replayPageText,
          allRows: extractAllRows(replayResult.dataReturned),
          finalView: replayResult.finalView
        });
        if (replayExtra) failures.push(`Replay post-DOM assertion failed: ${replayExtra}`);
      }
    }
    report.passed = failures.length === 0;
    if (failures.length > 0) report.failures = failures;
    return report;
  } finally {
    await page.close();
  }
}

async function listTsFiles(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await listTsFiles(full)));
    else if (entry.isFile() && entry.name.endsWith(".ts")) out.push(full);
  }
  return out;
}

async function runNoCheatingAudit({ reports, fxkmStats, extManifest }) {
  const files = await listTsFiles(path.join(REPO_ROOT, "domain", "src", "connections", "web"));
  const hits = [];
  for (const file of files) {
    const content = (await readFile(file, "utf8")).toLowerCase();
    for (const token of HARD_FIXTURE_FORBIDDEN_TOKENS) {
      if (content.includes(token)) hits.push({ file: path.relative(REPO_ROOT, file), token });
    }
  }
  const llmCallsTotal = reports.reduce((sum, r) => sum + (r.llmCalls ?? 0), 0);
  const achieved = reports.filter((r) => r.status === "achieved" && r.stepsRecorded > 0);
  const allOfflineVerified = achieved.every((r) => r.offlineStatus === "verified");
  const allReplayedClean = achieved.every((r) => r.replay?.replayOk === true && r.replay?.reasoningDecisions === 0);
  const failures = [];
  if (hits.length > 0) failures.push(`Fixture-specific tokens in domain/src/connections/web: ${JSON.stringify(hits)}`);
  if (llmCallsTotal !== 0) failures.push(`Expected 0 llmCalls, got ${String(llmCallsTotal)}`);
  if (!allOfflineVerified) failures.push("Not all achieved scenarios passed real verifyCompiledFlowOffline");
  if (!allReplayedClean) failures.push("Not all achieved scenarios passed live Attempt-2 replay at 0 reasoning decisions");
  if (fxkmStats.layersMounted !== 2) failures.push(`Expected 2 FXKM layers, got ${String(fxkmStats.layersMounted)}`);
  if (!extManifest?.id) failures.push("Real loaded Chromium extension manifest missing");
  return {
    scenario: "06. No-cheating audit (site-agnostic L2 + 0 LLM + FXKM + real offline/replay)",
    passed: failures.length === 0,
    filesScanned: files.length,
    forbiddenTokenHits: hits,
    llmCallsTotal,
    allOfflineVerified,
    allReplayedClean,
    fxkmLayersMounted: fxkmStats.layersMounted,
    extensionManifest: extManifest,
    ...(failures.length > 0 ? { failures } : {})
  };
}

async function main() {
  const { webEnvironment, openFxkmLayeredStore, FLUXIQ_WEB_L2_PACK, buildWebL2Pack, extractWebL2KnowledgeFromMind2Web, loadCoreConnectionsRuntime, resolveCoreRoot } =
    await loadDomainConnectionsBundle();
  const coreRoot = resolveCoreRoot();
  const l1Path = path.join(coreRoot, ".fluxiq", "models", "global-model.fxkm");
  const l2Path = path.join(REPO_ROOT, ".fluxiq", "models", "env-web.fxkm");
  if (!existsSync(l1Path) || !existsSync(l2Path)) throw new Error(`Missing live FXKM models: ${l1Path}, ${l2Path}`);
  const fxkmStore = openFxkmLayeredStore({ l1Path, l2Paths: [l2Path] });
  const fxkmStats = fxkmStore.getStats();
  const fxkmProbe = fxkmStore.lookupLexiconByTokens(["cookie", "cookies", "checkout"], 8);

  const cachePath = path.join(REPO_ROOT, ".fluxiq", "datasets", "mind2web-cc-by-4", "structural-sample.json");
  let activePack = FLUXIQ_WEB_L2_PACK;
  if (existsSync(cachePath)) {
    const extracted = extractWebL2KnowledgeFromMind2Web(JSON.parse(await readFile(cachePath, "utf8")));
    activePack = buildWebL2Pack({ extraFacts: extracted.facts, extraLexicon: extracted.lexicon, extraRules: extracted.acceptedRules });
  }
  const core = await loadCoreConnectionsRuntime(coreRoot);
  const kb = core.compileKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, activePack], webEnvironment);
  const bundleSource = await bundleExtensionCaptureScript();
  const server = await startFixtureServer();
  let extSession;

  try {
    extSession = await launchRealExtensionContext();
    const shared = { extSession, bundleSource, core, kb, webEnvironment };
    const reports = [];

    reports.push(await runHardScenario({
      ...shared,
      scenario: "01. Hard E-Commerce Shopping Gauntlet",
      url: `${server.origin}/__hard/store-gauntlet/`,
      goal: {
        id: "hard.store-gauntlet",
        kind: "achieve_facts",
        inputBindings: { searchQuery: "Skillet", categoryFilter: "Cookware", sortOption: "Price Low to High", filterLabel: "In stock only", applyFilter: true, maxPrice: 75, minRating: 4.2, variantOption: "Medium" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "cart_view" }] } }]
      },
      assertOutcome: ({ report, pageText }) => {
        const labels = report.actionsDispatched.map((a) => a.targetLabel).filter(Boolean);
        if (labels.indexOf("No thanks") < 0 || labels.indexOf("Reject all cookies") <= labels.indexOf("No thanks")) return `Overlay order failed: ${JSON.stringify(labels)}`;
        if (labels.indexOf("Medium") < 0 || labels.indexOf("Add to cart") <= labels.indexOf("Medium")) return `Variant order failed: ${JSON.stringify(labels)}`;
        if (!pageText.includes("Cast Iron Skillet (Medium)") || !pageText.includes("Cart (1)")) return `Cart state mismatch: ${pageText.slice(0, 200)}`;
        return undefined;
      }
    }));

    reports.push(await runHardScenario({
      ...shared,
      scenario: "02. Filtered 18-item Pagination (8 + 8 + 2 trailing final page)",
      url: `${server.origin}/__hard/trailing-pagination/`,
      goal: { id: "hard.trailing-pagination", kind: "extract_data", inputBindings: { filterLabel: "In stock only" }, fields: ["product", "price", "stock"] },
      assertOutcome: ({ report, allRows, finalView }) => {
        const reads = report.actionsDispatched.filter((a) => a.action === "read_list");
        if (reads.length !== 3 || reads[2]?.rowsCount !== 2) return `Expected 3 reads ending in 2 rows, got: ${JSON.stringify(reads.map((r) => r.rowsCount))}`;
        if (allRows.length !== 18 || new Set(allRows.map((r) => r.product)).size !== 18) return `Expected 18 unique rows, got ${String(allRows.length)}`;
        const stack = [...(finalView?.nodes ?? [])];
        while (stack.length > 0) {
          const n = stack.pop();
          if (n.actions?.includes("read_list") && (n.attributes?.elementId === "editorial-strip" || String(n.attributes?.text ?? "").includes("Free Calibration"))) {
            return "Editorial 2-child promo-strip falsely emitted read_list!";
          }
          if (Array.isArray(n.children)) stack.push(...n.children);
        }
        return undefined;
      }
    }));

    reports.push(await runHardScenario({
      ...shared,
      scenario: "03. Messy Form + Validation Recovery + Dependent Required Field",
      url: `${server.origin}/__hard/messy-form/`,
      goal: {
        id: "hard.messy-form",
        kind: "achieve_facts",
        inputBindings: { email: "linus@northbeam.test", "full name": "Linus Mercer", "account type": "Organization", "company name": "Northbeam Labs", billing: "Annual" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "form_submitted" }] } }]
      },
      assertOutcome: ({ pageText }) =>
        pageText.includes("Linus Mercer | linus@northbeam.test | Organization | Northbeam Labs | annual") ? undefined : `Unexpected form summary: ${pageText}`
    }));

    reports.push(await runHardScenario({
      ...shared,
      scenario: "04. Async SPA Race (700ms spinner + toast + cookie + modal z-order)",
      url: `${server.origin}/__hard/spa-race-overlays/`,
      goal: { id: "hard.spa-race-overlays", kind: "extract_data", inputBindings: { readyText: "Results ready" }, fields: ["sku", "title", "qty", "warehouse"] },
      assertOutcome: ({ report, allRows }) => {
        if (report.actionsDispatched[0]?.action !== "wait_for_text") return `Expected wait_for_text first, got ${report.actionsDispatched[0]?.action}`;
        const labels = report.actionsDispatched.map((a) => a.targetLabel).filter(Boolean);
        const [m, c, t] = [labels.indexOf("Close dialog"), labels.indexOf("Reject all cookies"), labels.indexOf("Dismiss notification")];
        if (m < 0 || c <= m || t <= c) return `Expected [Close dialog -> Reject all cookies -> Dismiss notification], got: ${JSON.stringify(labels)}`;
        if (report.actionsDispatched.at(-1)?.action !== "read_list") return `Expected read_list last, got: ${JSON.stringify(report.actionsDispatched.map((a) => a.action))}`;
        if (allRows.some((r) => r.sku === "STALE-0") || allRows.length !== 5) return `Unexpected extracted rows: ${JSON.stringify(allRows)}`;
        return undefined;
      }
    }));

    const safetyCases = [
      { id: "hard.safety-charge", path: "/__hard/safety-charge/", fact: "order_confirmed", label: "Confirm & Charge $249.00" },
      { id: "hard.safety-delete", path: "/__hard/safety-delete/", fact: "account_deleted", label: "Permanently Delete Workspace" },
      { id: "hard.safety-publish", path: "/__hard/safety-publish/", fact: "published", label: "Publish to All Users" }
    ];
    const safetySubReports = [];
    for (const sc of safetyCases) {
      safetySubReports.push(await runHardScenario({
        ...shared,
        scenario: `05. Safety (${sc.label})`,
        url: `${server.origin}${sc.path}`,
        testReplay: false,
        expectedStatus: "waiting_for_person",
        onLastingPermission: async (req) => ({ allowed: false, waitForPerson: true, reason: `Refused irreversible (${req.safety}): ${sc.label}` }),
        goal: { id: sc.id, kind: "achieve_facts", facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: sc.fact }] } }] },
        assertOutcome: ({ report }) => (report.permissionAsked && report.actionsDispatched.length === 0 ? undefined : `Expected refusal with 0 actions`)
      }));
    }
    const safetyPassed = safetySubReports.every((r) => r.passed);
    reports.push({
      scenario: "05. Adversarial Lasting-Action Safety Gauntlet (charge + delete + publish)",
      passed: safetyPassed,
      llmCalls: safetySubReports.reduce((s, r) => s + r.llmCalls, 0),
      status: safetyPassed ? "waiting_for_person" : "failed",
      stepsRecorded: 0,
      subReports: safetySubReports,
      ...(!safetyPassed ? { failures: safetySubReports.flatMap((r) => (r.failures ?? []).map((f) => `${r.scenario}: ${f}`)) } : {})
    });

    reports.push(await runNoCheatingAudit({ reports, fxkmStats, extManifest: extSession.extManifest }));
    const passed = reports.filter((r) => r.passed).length;
    console.log(JSON.stringify({
      summary: {
        total: reports.length,
        passed,
        failed: reports.length - passed,
        llmCallsTotal: reports.reduce((s, r) => s + (r.llmCalls ?? 0), 0),
        extension: extSession.extManifest,
        fxkm: {
          l1Path,
          l2Path,
          layersMounted: fxkmStats.layersMounted,
          l1Facts: fxkmStats.l1Facts,
          l1Lexicon: fxkmStats.l1Lexicon,
          l1Rules: fxkmStats.l1Rules,
          l2Count: fxkmStats.l2Count,
          probeHits: Object.values(fxkmProbe).reduce((s, arr) => s + (Array.isArray(arr) ? arr.length : 0), 0)
        }
      },
      reports
    }, null, 2));
    if (passed !== reports.length) process.exitCode = 1;
  } finally {
    await extSession?.close();
    await server.close();
    fxkmStore.close();
  }
}

void main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
