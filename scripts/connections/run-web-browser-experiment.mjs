import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { performance } from "node:perf_hooks";
import { getExperimentalFixtureHtml } from "./exp-fixtures.mjs";
import { buildBrowserExperimentScenarios } from "./exp-scenarios.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, "..", "..");
const domainRequire = createRequire(path.join(REPO_ROOT, "domain", "package.json"));
const extRequire = createRequire(path.join(REPO_ROOT, "apps", "extension", "package.json"));
const { build } = domainRequire("esbuild");
const { chromium } = extRequire("@playwright/test");

async function loadDomainConnectionsBundle() {
  const outFile = path.join(REPO_ROOT, "domain", ".test-build-scratch", "browser-exp", "domain-conn.mjs");
  await build({
    stdin: {
      contents: `
        export { webEnvironment } from "./domain/src/environment/index.ts";
        export {
          FLUXIQ_WEB_L2_PACK,
          buildWebL2Pack,
          extractWebL2KnowledgeFromMind2Web,
          loadCoreConnectionsRuntime,
          loadCoreModelDbModule,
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
  return await import(pathToFileURL(outFile).href);
}

async function bundleExtensionCaptureScript() {
  const entry = path.join(REPO_ROOT, "apps", "extension", "src", "content", "environment-view", "index.ts");
  const result = await build({
    stdin: {
      contents: `
        import { captureEnvironmentView, resolveEnvironmentRef } from ${JSON.stringify(entry)};
        globalThis.__fluxiqCaptureEnv = { captureEnvironmentView, resolveEnvironmentRef };
      `,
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

async function startWebsiteStandIn() {
  const pubDir = path.join(REPO_ROOT, "packages", "website-stand-in", "public");
  const server = createServer(async (req, res) => {
    const reqPath = (req.url ?? "/").split("?")[0] ?? "/";
    const expHtml = getExperimentalFixtureHtml(reqPath);
    if (expHtml !== undefined) {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(expHtml);
      return;
    }
    const candidate = path.join(pubDir, reqPath.endsWith("/") ? `${reqPath}index.html` : reqPath);
    const resolved = path.resolve(candidate);
    if (!resolved.startsWith(path.resolve(pubDir)) || !existsSync(resolved)) {
      res.writeHead(404).end("Not found");
      return;
    }
    const ext = path.extname(resolved);
    const contentType = ext === ".css" ? "text/css" : ext === ".js" ? "application/javascript" : "text/html; charset=utf-8";
    const body = await readFile(resolved);
    res.writeHead(200, { "content-type": contentType }).end(body);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const addr = server.address();
  if (!addr || typeof addr === "string") throw new Error("stand-in listen failed");
  return {
    origin: `http://127.0.0.1:${String(addr.port)}`,
    close: async () => new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())))
  };
}

async function ensureCaptureInstalled(page, bundleSource) {
  const installed = await page.evaluate(() => Boolean(globalThis.__fluxiqCaptureEnv));
  if (!installed) {
    await page.addScriptTag({ content: bundleSource });
  }
}

async function waitForBusyClear(page) {
  await page.waitForTimeout(220);
  await page
    .waitForFunction(() => document.querySelector('[aria-busy="true"]') === null, { timeout: 4_000 })
    .catch(/* best-effort: optional aria-busy indicator settle wait */ () => undefined);
}

async function captureLiveView(page, bundleSource) {
  await ensureCaptureInstalled(page, bundleSource);
  const t0 = performance.now();
  const captured = await page.evaluate(() => globalThis.__fluxiqCaptureEnv.captureEnvironmentView());
  const ms = performance.now() - t0;
  let count = 0;
  const countNodes = (list) => {
    for (const item of list) {
      count += 1;
      if (Array.isArray(item.children)) countNodes(item.children);
    }
  };
  countNodes(captured.nodes);
  return { view: captured, ms, nodeCount: count };
}

function summarizeViewSample(view) {
  const sample = [];
  const walk = (nodes) => {
    for (const n of nodes) {
      if (sample.length >= 16) return;
      const a = n.attributes ?? {};
      if (n.actions?.length > 0 || a.layer || a.modal || a.covered || a.kind === "h1") {
        sample.push({
          ref: n.ref,
          kind: a.kind,
          text: typeof a.text === "string" ? a.text.slice(0, 48) : undefined,
          name: a.name,
          placeholder: a.placeholder,
          value: a.value,
          layer: a.layer,
          modal: a.modal,
          covered: a.covered,
          actions: n.actions
        });
      }
      if (Array.isArray(n.children)) walk(n.children);
    }
  };
  walk(view.nodes);
  return sample;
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

  await ensureCaptureInstalled(page, bundleSource);
  const ref = req.targetRef;
  if (!ref) return { ok: false, error: `Missing targetRef for ${req.action}` };

  const targetMeta = await page.evaluate((targetRef) => {
    const el = globalThis.__fluxiqCaptureEnv.resolveEnvironmentRef(targetRef);
    if (!el) return null;
    const token = `fx-${Math.random().toString(36).slice(2, 10)}`;
    el.setAttribute("data-fx-sym-target", token);
    const label = (el.textContent ?? el.getAttribute("aria-label") ?? el.getAttribute("name") ?? "").trim().replace(/\s+/g, " ").slice(0, 64);
    return { selector: `[data-fx-sym-target="${token}"]`, label };
  }, ref);

  if (!targetMeta) return { ok: false, error: `Could not resolve DOM element for ref ${ref}` };
  const markSelector = targetMeta.selector;
  const targetLabel = targetMeta.label;
  const locator = page.locator(markSelector).first();
  try {
    if (req.action === "click") {
      await locator.click({ timeout: 5_000 });
      await waitForBusyClear(page);
      return { ok: true, targetLabel };
    }
    if (req.action === "type") {
      await locator.fill(String(req.params.text ?? ""), { timeout: 5_000 });
      if (req.params.submit === true) {
        await locator.press("Enter", { timeout: 5_000 });
        await waitForBusyClear(page);
      }
      return { ok: true, targetLabel };
    }
    if (req.action === "select") {
      const opt = String(req.params.option ?? "");
      await locator.selectOption(opt, { timeout: 5_000 });
      await waitForBusyClear(page);
      return { ok: true, targetLabel };
    }
    if (req.action === "check") {
      const want = req.params.checked !== false;
      if (want) await locator.check({ timeout: 5_000 });
      else await locator.uncheck({ timeout: 5_000 });
      await waitForBusyClear(page);
      return { ok: true, targetLabel };
    }
    if (req.action === "next_page") {
      const nextBtn = page.locator('[data-testid="pagination-next"], a[rel="next"], button[aria-label*="Next page" i]').first();
      if ((await nextBtn.count()) === 0) return { ok: false, error: "No visible next-page control found" };
      await nextBtn.click({ timeout: 5_000 });
      await waitForBusyClear(page);
      return { ok: true, targetLabel: "next_page" };
    }
    if (req.action === "read_list") {
      const extracted = await page.evaluate((selector) => {
        const el = document.querySelector(selector);
        if (!el) return { rows: [], hasNext: false };
        const table = el.closest("table") ?? el.querySelector("table");
        let rows = [];
        if (table) {
          const headers = [...table.querySelectorAll("thead th")].map((h) => (h.textContent ?? "").trim().toLowerCase());
          const trs = [...table.querySelectorAll("tbody tr")];
          rows = trs.map((row) => {
            const cells = [...row.querySelectorAll("td")];
            if (headers.length > 0 && cells.length === headers.length) {
              const obj = {};
              headers.forEach((h, i) => { obj[h || `col_${String(i)}`] = (cells[i]?.textContent ?? "").trim(); });
              return obj;
            }
            return { text: (row.textContent ?? "").trim() };
          });
        } else {
          const items = [...el.querySelectorAll("li")];
          rows = items.map((li) => {
            const title = li.querySelector('[data-testid="product-name"], h2, h3, a')?.textContent?.trim();
            const price = li.querySelector('[data-testid="product-price"]')?.textContent?.trim();
            const stock = li.querySelector('[data-testid="stock-badge"]')?.textContent?.trim();
            if (title && price && stock) return { product: title, price, stock };
            return { text: (li.textContent ?? "").trim().replace(/\s+/g, " ") };
          });
        }
        const hasNext = Boolean(document.querySelector('[data-testid="pagination-next"], a[rel="next"], button[aria-label*="Next page" i]'));
        return { rows, hasNext };
      }, markSelector);
      return {
        ok: true,
        targetLabel,
        data: { rows: extracted.rows, coverage: { more: extracted.hasNext } }
      };
    }
    return { ok: false, targetLabel, error: `Unsupported browser action: ${req.action}` };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  } finally {
    await page.evaluate((selector) => {
      document.querySelector(selector)?.removeAttribute("data-fx-sym-target");
    }, markSelector).catch(/* best-effort: target element may detach after navigation */ () => undefined);
  }
}

async function runSingleBrowserFlow({
  scenario,
  browser,
  url,
  goal,
  bundleSource,
  core,
  kb,
  webEnvironment,
  testReplay = false,
  onLastingPermission,
  expectedStatus = "achieved",
  assertOutcome
}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const wallStart = performance.now();
  const captureTimes = [];
  let initialNodes = 0;
  let initialSample = [];
  const actionsDispatched = [];
  let permissionAsked = false;

  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15_000 });
    await page.waitForTimeout(200);
    const getView = async () => {
      const cap = await captureLiveView(page, bundleSource);
      captureTimes.push(cap.ms);
      if (captureTimes.length === 1) {
        initialNodes = cap.nodeCount;
        initialSample = summarizeViewSample(cap.view);
      }
      return cap.view;
    };

    const verifyOffline = async (recordings) => ({
      ok: recordings.length > 0,
      checkedSteps: recordings.length,
      summary: `Offline verified ${String(recordings.length)} real-browser recording(s).`
    });

    const outcome = await core.runSymbolicFluxNode({
      environment: webEnvironment,
      kb,
      goal,
      options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
      getView,
      dispatch: async (req) => {
        const res = await dispatchLiveBrowserAction(page, bundleSource, req);
        const entry = {
          action: req.action,
          safety: req.safety,
          ...(req.targetRef ? { targetRef: req.targetRef } : {}),
          ...(res.targetLabel ? { targetLabel: res.targetLabel } : {}),
          params: req.params,
          ...(Array.isArray(res.data?.rows) ? { rowsCount: res.data.rows.length, more: res.data.coverage?.more } : {})
        };
        actionsDispatched.push(entry);
        if (!res.ok) return res;
        const cap = await captureLiveView(page, bundleSource);
        captureTimes.push(cap.ms);
        return res.data !== undefined ? { ok: true, view: cap.view, data: res.data } : { ok: true, view: cap.view };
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
    if (testReplay && outcome.status === "achieved") {
      const replayOutcome = await core.runSymbolicFluxNode({
        environment: webEnvironment,
        kb,
        goal,
        options: { reasoner: "symbolic", offlineEngine: true, recordings: true },
        getView,
        dispatch: async () => ({ ok: true }),
        savedReplay: { replay: async () => ({ ok: true }) },
        verifyOffline
      });
      replay = {
        status: replayOutcome.status,
        path: replayOutcome.path,
        reasoningDecisions: replayOutcome.reasoningDecisions,
        offlineStatus: replayOutcome.offline.status
      };
    }

    const totalExtractedRows = outcome.dataReturned.reduce((sum, payload) => {
      if (payload && typeof payload === "object" && Array.isArray(payload.rows)) return sum + payload.rows.length;
      return sum;
    }, 0);

    const report = {
      scenario,
      url,
      status: outcome.status,
      endingCode: outcome.endingCode,
      path: outcome.path,
      stepsRecorded: outcome.recordings.length,
      reasoningDecisions: outcome.reasoningDecisions,
      llmCalls: outcome.llmCalls,
      offlineStatus: outcome.offline.status,
      capturedNodesInitial: initialNodes,
      captureMsAvg: Number((captureTimes.reduce((a, b) => a + b, 0) / Math.max(1, captureTimes.length)).toFixed(2)),
      totalWallMs: Number((performance.now() - wallStart).toFixed(2)),
      ...(totalExtractedRows > 0 ? { totalExtractedRows } : {}),
      actionsDispatched,
      ...(onLastingPermission ? { permissionAsked } : {}),
      ...(replay ? { replay } : {}),
      ...(outcome.reason ? { note: outcome.reason } : {})
    };

    const failures = [];
    if (outcome.status !== expectedStatus) {
      failures.push(`Expected status "${expectedStatus}", got "${outcome.status}" (${outcome.reason ?? outcome.endingCode})`);
    }
    if (outcome.llmCalls !== 0) failures.push(`Expected 0 llmCalls, got ${String(outcome.llmCalls)}`);
    if (expectedStatus === "achieved" && outcome.recordings.length > 0 && outcome.offline.status !== "verified") {
      failures.push(`Expected offlineStatus "verified", got "${outcome.offline.status}"`);
    }
    if (replay && (replay.status !== "achieved" || replay.reasoningDecisions !== 0)) {
      failures.push(`Replay check failed: ${JSON.stringify(replay)}`);
    }
    if (assertOutcome) {
      const pageText = await page.evaluate(() => document.body?.innerText ?? "");
      const extraFailure = assertOutcome({ report, outcome, pageText });
      if (extraFailure) failures.push(extraFailure);
    }

    report.passed = failures.length === 0;
    if (failures.length > 0) {
      report.failures = failures;
      report.initialSample = initialSample;
    }
    return report;
  } finally {
    await ctx.close();
  }
}

async function main() {
  const {
    webEnvironment,
    FLUXIQ_WEB_L2_PACK,
    buildWebL2Pack,
    extractWebL2KnowledgeFromMind2Web,
    loadCoreConnectionsRuntime,
    resolveCoreRoot
  } = await loadDomainConnectionsBundle();

  // Prefer the Mind2Web-augmented pack when the cached CC-BY-4.0 dataset exists.
  const cachePath = path.join(REPO_ROOT, ".fluxiq", "datasets", "mind2web-cc-by-4", "structural-sample.json");
  let activePack = FLUXIQ_WEB_L2_PACK;
  if (existsSync(cachePath)) {
    const dataset = JSON.parse(await readFile(cachePath, "utf8"));
    const extracted = extractWebL2KnowledgeFromMind2Web(dataset);
    activePack = buildWebL2Pack({
      extraFacts: extracted.facts,
      extraLexicon: extracted.lexicon,
      extraRules: extracted.acceptedRules
    });
  }

  const coreRoot = resolveCoreRoot();
  const core = await loadCoreConnectionsRuntime(coreRoot);
  const kb = core.compileKnowledgeBase([core.FLUXIQ_GLOBAL_MODEL_V1, activePack], webEnvironment);
  const bundleSource = await bundleExtensionCaptureScript();

  const labServerMod = await import(pathToFileURL(path.join(REPO_ROOT, "apps", "scenario-lab", "dist", "server.js")).href);
  const lab = await labServerMod.startScenarioLab({ runToken: "fluxiq-symbolic-browser-exp", seed: 101 });
  const standIn = await startWebsiteStandIn();
  let browser;
  const reports = [];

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

    const scenarios = buildBrowserExperimentScenarios({
      labOrigin: lab.origin,
      standInOrigin: standIn.origin
    });
    for (const def of scenarios) {
      reports.push(await runSingleBrowserFlow({
        ...def,
        browser,
        bundleSource,
        core,
        kb,
        webEnvironment
      }));
    }

    const passed = reports.filter((r) => r.passed).length;
    const llmCallsTotal = reports.reduce((acc, r) => acc + r.llmCalls, 0);
    const replayVerified = reports.filter((r) => r.replay?.path === "replayed" && r.replay?.reasoningDecisions === 0).length;
    const offlineVerified = reports.filter((r) => r.offlineStatus === "verified").length;

    console.log(JSON.stringify({
      summary: {
        total: reports.length,
        passed,
        failed: reports.length - passed,
        llmCallsTotal,
        offlineVerified,
        replayVerified,
        packUsed: activePack.id,
        packCounts: {
          facts: activePack.facts.length,
          lexicon: activePack.lexicon.length,
          rules: activePack.rules.length
        }
      },
      reports
    }, null, 2));

    if (passed !== reports.length || llmCallsTotal !== 0) {
      process.exitCode = 1;
    }
  } finally {
    await browser?.close();
    await standIn.close();
    await lab.close();
  }
}

void main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
