// Pre-main extension hygiene QA check against Pixelscan in pure unmodified Stock Chrome v159.
// Never uses stealth flags, `--enable-automation`, or CAPTCHA bypasses.
// Reports verdict: "clean" | "flagged" | "captcha_gated".

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { REPO_ROOT } from "./cli.mjs";
import { createCdpClient, launchStockChrome } from "./chrome-launcher.mjs";

const DEFAULT_PIXELSCAN_URL = "https://pixelscan.net/bot-check";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const CAPTCHA_RE = /\b(?:verify you are human|confirm you are human|i['’]m not a robot|cloudflare ray id|attention required! \| cloudflare|checking your browser before accessing|just a moment\.{0,3}|recaptcha|hcaptcha|turnstile)\b/iu;
const SCANNING_RE = /\b(?:checking|scanning|analyzing|loading results|please wait)\b/iu;
const SETTLED_RE = /\b(?:consistent|inconsistent|automated|bot\s+detected|no\s+masking|masking\s+detected|fingerprint|webdriver|browser\s+is\s+not\s+automated|your\s+browser)\b/iu;
const FLAGGED_TEXT_RE = /\b(?:inconsistent|bot\s+detected|automation\s+detected|automated\s+browser|masking\s+detected|webdriver\s+detected|headless\s+detected|suspicious)\b/iu;

function parseCliArgs(argv) {
  const opts = {
    chromeExe: undefined,
    chromeProfile: undefined,
    extPath: path.join(REPO_ROOT, "apps", "extension", "dist", "chrome"),
    url: DEFAULT_PIXELSCAN_URL,
    timeoutMs: 45_000,
    jsonOut: undefined
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--chrome-exe" && argv[i + 1]) { opts.chromeExe = argv[++i]; }
    else if (token.startsWith("--chrome-exe=")) { opts.chromeExe = token.slice("--chrome-exe=".length); }
    else if (token === "--chrome-profile" && argv[i + 1]) { opts.chromeProfile = argv[++i]; }
    else if (token.startsWith("--chrome-profile=")) { opts.chromeProfile = token.slice("--chrome-profile=".length); }
    else if (token === "--ext-path" && argv[i + 1]) { opts.extPath = path.resolve(argv[++i]); }
    else if (token.startsWith("--ext-path=")) { opts.extPath = path.resolve(token.slice("--ext-path=".length)); }
    else if (token === "--url" && argv[i + 1]) { opts.url = argv[++i]; }
    else if (token.startsWith("--url=")) { opts.url = token.slice("--url=".length); }
    else if (token === "--timeout-ms" && argv[i + 1]) {
      const n = Number(argv[++i]);
      if (Number.isFinite(n) && n >= 5_000) opts.timeoutMs = Math.trunc(n);
    } else if (token === "--json" && argv[i + 1]) { opts.jsonOut = path.resolve(argv[++i]); }
    else if (token.startsWith("--json=")) { opts.jsonOut = path.resolve(token.slice("--json=".length)); }
  }
  return opts;
}

const PROBE_EXPR = `(() => {
  const suspectRe = /fluxiq|__playwright|__pw_|__puppeteer|__selenium|_phantom|callPhantom|domAutomation|cdc_|\\$cdc_/i;
  const windowLeaks = [];
  for (const key of Object.getOwnPropertyNames(window)) {
    if (suspectRe.test(key)) windowLeaks.push(key);
  }
  const documentLeaks = [];
  for (const key of Object.getOwnPropertyNames(document)) {
    if (suspectRe.test(key)) documentLeaks.push(key);
  }
  const challengeSelectors = [
    'iframe[src*="challenges.cloudflare.com" i]',
    'iframe[src*="turnstile" i]',
    'iframe[src*="hcaptcha" i]',
    'iframe[src*="recaptcha" i]',
    '.cf-turnstile',
    '.h-captcha',
    '#challenge-running'
  ];
  const challengeWidgets = challengeSelectors.filter((sel) => {
    const el = document.querySelector(sel);
    return Boolean(el && el.getClientRects().length > 0);
  });
  const bodyText = (document.body?.innerText ?? '').replace(/[ \\t]+/g, ' ').replace(/\\n{3,}/g, '\\n\\n').trim();
  return {
    href: location.href,
    title: document.title,
    readyState: document.readyState,
    webdriver: navigator.webdriver,
    webdriverType: typeof navigator.webdriver,
    windowLeaks,
    documentLeaks,
    challengeWidgets,
    bodyLength: bodyText.length,
    bodyText: bodyText.slice(0, 6000)
  };
})()`;

function extractSummaryLines(bodyText) {
  const interesting = /consistent|inconsistent|bot|automated|automation|masking|webdriver|fingerprint|user[- ]agent|navigator|timezone|webrtc|canvas|webgl|proxy|status/iu;
  const seen = new Set();
  const out = [];
  for (const rawLine of String(bodyText ?? "").split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (!line || line.length < 3 || line.length > 220) continue;
    if (interesting.test(line) && !seen.has(line)) {
      seen.add(line);
      out.push(line);
    }
    if (out.length >= 25) break;
  }
  return out;
}

export async function runPixelscanCheck(options = {}) {
  const opts = {
    chromeExe: options.chromeExe,
    chromeProfile: options.chromeProfile,
    extPath: options.extPath ?? path.join(REPO_ROOT, "apps", "extension", "dist", "chrome"),
    url: options.url ?? DEFAULT_PIXELSCAN_URL,
    timeoutMs: options.timeoutMs ?? 45_000
  };

  let chrome;
  let cdp;
  const startedAt = Date.now();
  try {
    chrome = await launchStockChrome({
      chromeExe: opts.chromeExe,
      profileDir: opts.chromeProfile,
      extPath: opts.extPath,
      openSidePanel: false,
      initialUrl: "about:blank"
    });
    cdp = await createCdpClient(chrome.cdpWsUrl, 15_000);
    const created = await cdp.send("Target.createTarget", { url: opts.url }, undefined, 10_000);
    const attached = await cdp.send("Target.attachToTarget", { targetId: created.targetId, flatten: true }, undefined, 10_000);
    const sessionId = attached.sessionId;

    // Deliberately avoid Runtime.enable / Page.enable so we don't leak extra CDP hooks.
    const deadline = Date.now() + opts.timeoutMs;
    let probe = null;
    let captchaDetected = false;
    let settled = false;
    let stableCount = 0;
    let lastBodyLen = -1;

    while (Date.now() < deadline) {
      await sleep(1_500);
      try {
        probe = await cdp.evaluate(sessionId, PROBE_EXPR, { awaitPromise: false, timeoutMs: 8_000 });
      } catch {
        continue;
      }
      if (!probe || probe.href === "about:blank") continue;
      const isTitleCaptcha = CAPTCHA_RE.test(probe.title ?? "");
      const hasWidgetWall = Array.isArray(probe.challengeWidgets) && probe.challengeWidgets.length > 0 && probe.bodyLength < 3_500;
      const isBodyCaptcha = probe.bodyLength < 2_500 && CAPTCHA_RE.test(probe.bodyText ?? "");
      if (isTitleCaptcha || hasWidgetWall || isBodyCaptcha) {
        captchaDetected = true;
        break;
      }
      if (probe.readyState === "complete" && SETTLED_RE.test(probe.bodyText ?? "") && !SCANNING_RE.test((probe.bodyText ?? "").slice(0, 600))) {
        stableCount = probe.bodyLength === lastBodyLen ? stableCount + 1 : 1;
        lastBodyLen = probe.bodyLength;
        if (stableCount >= 2) {
          settled = true;
          break;
        }
      }
    }

    const windowLeaks = probe?.windowLeaks ?? [];
    const documentLeaks = probe?.documentLeaks ?? [];
    const summaryLines = extractSummaryLines(probe?.bodyText ?? "");
    const reasons = [];

    let verdict = "clean";
    if (captchaDetected) {
      verdict = "captcha_gated";
      reasons.push(
        probe?.challengeWidgets?.length
          ? `challenge_widgets=${JSON.stringify(probe.challengeWidgets)}`
          : `challenge_page_title=${JSON.stringify(probe?.title ?? "")}`
      );
    } else {
      if (probe?.webdriver === true) reasons.push("navigator.webdriver is true");
      if (windowLeaks.length > 0) reasons.push(`window_leaks=${JSON.stringify(windowLeaks)}`);
      if (documentLeaks.length > 0) reasons.push(`document_leaks=${JSON.stringify(documentLeaks)}`);
      const flaggedLines = summaryLines.filter((l) => FLAGGED_TEXT_RE.test(l));
      if (flaggedLines.length > 0) reasons.push(`pixelscan_flagged=${JSON.stringify(flaggedLines.slice(0, 5))}`);
      if (!settled) reasons.push("scan_incomplete_or_unreachable");
      if (reasons.length > 0) verdict = "flagged";
    }

    return {
      verdict,
      reasons,
      scanSettled: settled,
      captchaDetected,
      checkedUrl: opts.url,
      finalUrl: probe?.href ?? null,
      pageTitle: probe?.title ?? null,
      chromeExecutable: chrome.chromeExecutable,
      extensionId: chrome.extensionId,
      extManifest: chrome.extManifest,
      navigatorWebdriver: probe?.webdriver ?? null,
      navigatorWebdriverType: probe?.webdriverType ?? null,
      windowLeaks,
      documentLeaks,
      diagnosticSummary: summaryLines,
      rawBodySnippet: String(probe?.bodyText ?? "").slice(0, 1_500),
      wallMs: Date.now() - startedAt
    };
  } finally {
    await cdp?.close().catch(/* best-effort: CDP connection may already be closed on exit */ () => undefined);
    await chrome?.close().catch(/* best-effort: Chrome process may already be closed on exit */ () => undefined);
  }
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2));
  const report = await runPixelscanCheck(args);
  const text = JSON.stringify(report, null, 2);
  if (args.jsonOut) {
    await mkdir(path.dirname(args.jsonOut), { recursive: true });
    await writeFile(args.jsonOut, text, "utf8");
    console.error(`[pixelscan-check] Wrote JSON report to ${args.jsonOut}`);
  }
  console.log(text);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  void main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
