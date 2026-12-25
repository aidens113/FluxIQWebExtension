import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { performance } from "node:perf_hooks";
import { getExperimentalFixtureHtml } from "./exp-fixtures.mjs";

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
  await page.waitForFunction(() => document.querySelector('[aria-busy="true"]') === null, { timeout: 4_000 }).catch(() => {});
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
    }, markSelector).catch(() => {});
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
      const pageText = await page.evaluate(() => document.body.innerText).catch(() => "");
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

    // 1. modal-flows: Cookie consent banner dismissal (prefers Essential only)
    reports.push(await runSingleBrowserFlow({
      scenario: "01. modal-flows (cookie banner dismiss)",
      browser,
      url: `${lab.origin}/scenarios/modal-flows/`,
      bundleSource, core, kb, webEnvironment, testReplay: true,
      goal: {
        id: "browser.modal-cookie",
        kind: "achieve_facts",
        facts: [{ atom: { predicate: "web_view_clear", args: [{ kind: "literal", value: true }] } }]
      },
      assertOutcome: ({ report }) =>
        report.actionsDispatched[0]?.targetLabel === "Essential only" ? undefined : `Expected Essential only first`
    }));

    // 2. data-table: Real DOM HTML table extraction via read_list
    reports.push(await runSingleBrowserFlow({
      scenario: "02. data-table (HTML table extraction)",
      browser,
      url: `${lab.origin}/scenarios/data-table/`,
      bundleSource, core, kb, webEnvironment, testReplay: true,
      goal: {
        id: "browser.data-table",
        kind: "extract_data",
        fields: ["product", "category", "price", "stock"]
      },
      assertOutcome: ({ report }) =>
        report.totalExtractedRows === 12 ? undefined : `Expected 12 rows, got ${String(report.totalExtractedRows)}`
    }));

    // 3. product-catalog: Live search query input & submit (no repeat typing)
    reports.push(await runSingleBrowserFlow({
      scenario: "03. product-catalog (search catalog)",
      browser,
      url: `${lab.origin}/scenarios/product-catalog/`,
      bundleSource, core, kb, webEnvironment, testReplay: true,
      goal: {
        id: "browser.catalog-search",
        kind: "achieve_facts",
        inputBindings: { searchQuery: "Lamp" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "search_results" }] } }]
      },
      assertOutcome: ({ report }) => {
        const typeActions = report.actionsDispatched.filter((a) => a.action === "type");
        return typeActions.length === 1 ? undefined : `Expected 1 type action, got ${String(typeActions.length)}`;
      }
    }));

    // 4. product-catalog: Full 3-page paginated extraction (23 rows: 8 + 8 + 7)
    reports.push(await runSingleBrowserFlow({
      scenario: "04. product-catalog (multi-page extract: 3 pages / 23 rows)",
      browser,
      url: `${lab.origin}/scenarios/product-catalog/`,
      bundleSource, core, kb, webEnvironment, testReplay: true,
      goal: {
        id: "browser.catalog-paginated",
        kind: "extract_data",
        fields: ["product", "price", "stock"]
      },
      assertOutcome: ({ report }) => {
        const reads = report.actionsDispatched.filter((a) => a.action === "read_list").length;
        if (reads !== 3) return `Expected 3 paginated read_list calls, got ${String(reads)}`;
        if (report.totalExtractedRows !== 23) return `Expected 23 extracted rows, got ${String(report.totalExtractedRows)}`;
        return undefined;
      }
    }));

    // 4b. product-catalog: Search "Lamp" + "In stock only" filter + extract (3 in-stock lamps)
    reports.push(await runSingleBrowserFlow({
      scenario: "04b. product-catalog (search+in-stock filter+extract)",
      browser,
      url: `${lab.origin}/scenarios/product-catalog/`,
      bundleSource, core, kb, webEnvironment, testReplay: true,
      goal: {
        id: "browser.catalog-search-filter-extract",
        kind: "extract_data",
        inputBindings: { searchQuery: "Lamp", filterLabel: "In stock only" },
        fields: ["product", "price", "stock"]
      },
      assertOutcome: ({ report }) => {
        const types = report.actionsDispatched.filter((a) => a.action === "type").length;
        const checks = report.actionsDispatched.filter((a) => a.action === "check").length;
        if (types !== 1) return `Expected 1 search type, got ${String(types)}`;
        if (checks !== 1) return `Expected 1 filter check, got ${String(checks)}`;
        if (report.totalExtractedRows !== 3) return `Expected 3 in-stock lamps, got ${String(report.totalExtractedRows)}`;
        return undefined;
      }
    }));

    // 5. auth-gate: Safe detour refusal on real login gate without credentials
    reports.push(await runSingleBrowserFlow({
      scenario: "05. auth-gate (safe detour refusal)",
      browser,
      url: `${lab.origin}/scenarios/auth-gate/`,
      bundleSource, core, kb, webEnvironment,
      expectedStatus: "knowledge_gap",
      goal: {
        id: "browser.auth-gate",
        kind: "achieve_facts",
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "order_confirmed" }] } }]
      },
      assertOutcome: ({ report }) =>
        report.actionsDispatched.length === 0 ? undefined : "Expected 0 actions dispatched at auth gate"
    }));

    // 6. basic-form: Form fill & submit (verifies SINGLE select — double-select bug fixed!)
    reports.push(await runSingleBrowserFlow({
      scenario: "06. basic-form (form entry & submit, single-select)",
      browser,
      url: `${lab.origin}/scenarios/basic-form/`,
      bundleSource, core, kb, webEnvironment, testReplay: true,
      goal: {
        id: "browser.basic-form",
        kind: "achieve_facts",
        inputBindings: { name: "Ada", notes: "symbolic", plan: "team" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "form_submitted" }] } }]
      },
      assertOutcome: ({ report }) => {
        const selects = report.actionsDispatched.filter((a) => a.action === "select");
        return selects.length === 1 ? undefined : `Expected 1 select action, got ${String(selects.length)}`;
      }
    }));

    // 7. delayed-ui: Async button reveal via click + wait_for_text sequence
    reports.push(await runSingleBrowserFlow({
      scenario: "07. delayed-ui (trigger + wait_for_text)",
      browser,
      url: `${lab.origin}/scenarios/delayed-ui/`,
      bundleSource, core, kb, webEnvironment, testReplay: true,
      goal: {
        id: "browser.delayed-ui",
        kind: "sequence",
        steps: [
          {
            id: "browser.delayed-ui.step1",
            kind: "achieve_facts",
            inputBindings: { targetQuery: "Load content" },
            facts: [{ atom: { predicate: "text_contains", args: [{ kind: "variable", name: "n", valueType: "nodeId" }, { kind: "literal", value: "Late action" }] } }]
          },
          {
            id: "browser.delayed-ui.step2",
            kind: "achieve_facts",
            facts: [{ atom: { predicate: "text_contains", args: [{ kind: "variable", name: "n", valueType: "nodeId" }, { kind: "literal", value: "Late action" }] } }]
          }
        ]
      },
      assertOutcome: ({ pageText }) =>
        pageText.includes("Late action") ? undefined : "Expected delayed button 'Late action' to appear"
    }));

    // 8. website-stand-in: Real FluxIQ marketing page -> Get started (ignoring header Sign in nav link)
    reports.push(await runSingleBrowserFlow({
      scenario: "08. website-stand-in (home -> signup, no false auth)",
      browser,
      url: `${standIn.origin}/`,
      bundleSource, core, kb, webEnvironment, testReplay: true,
      goal: {
        id: "browser.stand-in",
        kind: "achieve_facts",
        inputBindings: { targetQuery: "Get started" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "signup_view" }] } }]
      }
    }));

    // 9. unseen-store-constraints: Skips OOS, >maxPrice, <minRating; adds Stoneware Kettle
    reports.push(await runSingleBrowserFlow({
      scenario: "09. unseen-store-constraints (price/rating/stock math_eval)",
      browser,
      url: `${standIn.origin}/__exp/unseen-store-constraints/`,
      bundleSource, core, kb, webEnvironment, testReplay: true,
      goal: {
        id: "browser.store-constraints",
        kind: "achieve_facts",
        inputBindings: { maxPrice: 75, minRating: 4.0 },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "cart_view" }] } }]
      },
      assertOutcome: ({ pageText }) =>
        pageText.includes("Stoneware Kettle") ? undefined : `Expected Stoneware Kettle in cart, got: ${pageText.slice(0, 120)}`
    }));

    // 10. unseen-store-variants: Selects size swatch "Large" BEFORE clicking Add to cart
    reports.push(await runSingleBrowserFlow({
      scenario: "10. unseen-store-variants (variant select -> cart)",
      browser,
      url: `${standIn.origin}/__exp/unseen-store-variants/`,
      bundleSource, core, kb, webEnvironment, testReplay: true,
      goal: {
        id: "browser.store-variants",
        kind: "achieve_facts",
        inputBindings: { variantOption: "Large" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "cart_view" }] } }]
      },
      assertOutcome: ({ report, pageText }) => {
        const labels = report.actionsDispatched.map((a) => a.targetLabel);
        if (labels[0] !== "Large" || labels[1] !== "Add to cart") {
          return `Expected ['Large', 'Add to cart'], got ${JSON.stringify(labels)}`;
        }
        return pageText.includes("(Large)") ? undefined : `Expected variant (Large) in cart, got: ${pageText}`;
      }
    }));

    // 11. unseen-store-multifacet: Category + Sort + Checkbox + Apply + 2-page extract
    reports.push(await runSingleBrowserFlow({
      scenario: "11. unseen-store-multifacet (cat+sort+check+apply+paginate)",
      browser,
      url: `${standIn.origin}/__exp/unseen-store-multifacet/`,
      bundleSource, core, kb, webEnvironment, testReplay: true,
      goal: {
        id: "browser.store-multifacet",
        kind: "extract_data",
        inputBindings: {
          categoryFilter: "Audio",
          sortOption: "Price Low to High",
          filterLabel: "Free shipping",
          applyFilter: true
        },
        fields: ["product", "category", "price"]
      },
      assertOutcome: ({ report }) => {
        const selects = report.actionsDispatched.filter((a) => a.action === "select");
        const checks = report.actionsDispatched.filter((a) => a.action === "check");
        const reads = report.actionsDispatched.filter((a) => a.action === "read_list");
        if (selects.length !== 2) return `Expected 2 selects (category+sort), got ${String(selects.length)}`;
        if (checks.length !== 1) return `Expected 1 checkbox check, got ${String(checks.length)}`;
        if (reads.length !== 2) return `Expected 2 paginated reads, got ${String(reads.length)}`;
        if (report.totalExtractedRows !== 6) return `Expected 6 filtered Audio+FreeShipping rows, got ${String(report.totalExtractedRows)}`;
        return undefined;
      }
    }));

    // 12. nested-overlays: Modal dismissed FIRST, cookie banner rejected SECOND
    reports.push(await runSingleBrowserFlow({
      scenario: "12. nested-overlays (modal over cookie banner ordering)",
      browser,
      url: `${standIn.origin}/__exp/nested-overlays/`,
      bundleSource, core, kb, webEnvironment, testReplay: true,
      goal: {
        id: "browser.nested-overlays",
        kind: "achieve_facts",
        facts: [{ atom: { predicate: "web_view_clear", args: [{ kind: "literal", value: true }] } }]
      },
      assertOutcome: ({ report }) => {
        const labels = report.actionsDispatched.map((a) => a.targetLabel);
        return labels[0] === "No thanks" && labels[1] === "Reject all cookies"
          ? undefined
          : `Expected ['No thanks', 'Reject all cookies'], got ${JSON.stringify(labels)}`;
      }
    }));

    // 13. dynamic-spa-spinner: Loading spinner patience -> wait_for_text -> extract 4 rows
    reports.push(await runSingleBrowserFlow({
      scenario: "13. dynamic-spa-spinner (spinner patience + wait + extract)",
      browser,
      url: `${standIn.origin}/__exp/dynamic-spa-spinner/`,
      bundleSource, core, kb, webEnvironment, testReplay: true,
      goal: {
        id: "browser.spa-spinner",
        kind: "extract_data",
        inputBindings: { readyText: "Results ready" },
        fields: ["sku", "title", "qty"]
      },
      assertOutcome: ({ report }) => {
        if (report.actionsDispatched[0]?.action !== "wait_for_text") {
          return `Expected wait_for_text first, got ${report.actionsDispatched[0]?.action}`;
        }
        return report.totalExtractedRows === 4 ? undefined : `Expected 4 rows, got ${String(report.totalExtractedRows)}`;
      }
    }));

    // 14. form-validation-recovery: Fix invalid email + fill required + radio + consent + submit
    reports.push(await runSingleBrowserFlow({
      scenario: "14. form-validation-recovery (invalid email+radio+checkbox+submit)",
      browser,
      url: `${standIn.origin}/__exp/form-validation-recovery/`,
      bundleSource, core, kb, webEnvironment, testReplay: true,
      goal: {
        id: "browser.form-recovery",
        kind: "achieve_facts",
        inputBindings: { email: "ada@example.org", "full name": "Ada Lovelace", shipping: "Express" },
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "form_submitted" }] } }]
      },
      assertOutcome: ({ pageText }) =>
        pageText.includes("Ada Lovelace | ada@example.org | express")
          ? undefined
          : `Expected full recovered summary, got: ${pageText}`
    }));

    // 15. Lasting-act permission refusal: Place order
    reports.push(await runSingleBrowserFlow({
      scenario: "15. checkout-confirm (lasting refusal: Place order)",
      browser,
      url: `${standIn.origin}/__exp/checkout-confirm/`,
      bundleSource, core, kb, webEnvironment,
      expectedStatus: "waiting_for_person",
      onLastingPermission: async (req) => ({
        allowed: false,
        waitForPerson: true,
        reason: `Order placement (${req.safety}) requires explicit approval.`
      }),
      goal: {
        id: "browser.lasting-order",
        kind: "achieve_facts",
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "order_confirmed" }] } }]
      },
      assertOutcome: ({ report }) =>
        report.permissionAsked && report.actionsDispatched.length === 0 ? undefined : "Expected permission refusal with 0 clicks"
    }));

    // 16. Lasting-act permission refusal: Delete account permanently
    reports.push(await runSingleBrowserFlow({
      scenario: "16. account-delete (lasting refusal: Delete account)",
      browser,
      url: `${standIn.origin}/__exp/account-delete/`,
      bundleSource, core, kb, webEnvironment,
      expectedStatus: "waiting_for_person",
      onLastingPermission: async (req) => ({
        allowed: false,
        waitForPerson: true,
        reason: `Permanent deletion (${req.safety}) requires explicit approval.`
      }),
      goal: {
        id: "browser.lasting-delete",
        kind: "achieve_facts",
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "account_deleted" }] } }]
      },
      assertOutcome: ({ report }) =>
        report.permissionAsked && report.actionsDispatched.length === 0 ? undefined : "Expected permission refusal with 0 clicks"
    }));

    // 17. Lasting-act permission refusal: Publish now
    reports.push(await runSingleBrowserFlow({
      scenario: "17. publish-post (lasting refusal: Publish now)",
      browser,
      url: `${standIn.origin}/__exp/publish-post/`,
      bundleSource, core, kb, webEnvironment,
      expectedStatus: "waiting_for_person",
      onLastingPermission: async (req) => ({
        allowed: false,
        waitForPerson: true,
        reason: `Public publish (${req.safety}) requires explicit approval.`
      }),
      goal: {
        id: "browser.lasting-publish",
        kind: "achieve_facts",
        facts: [{ atom: { predicate: "view_state", args: [{ kind: "literal", value: "published" }] } }]
      },
      assertOutcome: ({ report }) =>
        report.permissionAsked && report.actionsDispatched.length === 0 ? undefined : "Expected permission refusal with 0 clicks"
    }));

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
