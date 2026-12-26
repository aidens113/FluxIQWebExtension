import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { REPO_ROOT } from "./cli.mjs";

const extRequire = createRequire(path.join(REPO_ROOT, "apps", "extension", "package.json"));
const { chromium } = extRequire("@playwright/test");

export async function launchRealExtensionContext(repoRoot = REPO_ROOT, { headless = true } = {}) {
  const extPath = path.join(repoRoot, "apps", "extension", "dist", "chrome");
  if (!existsSync(path.join(extPath, "manifest.json"))) {
    throw new Error(`Missing built Chrome extension at ${extPath}. Run extension build first.`);
  }
  const profilePath = await mkdtemp(path.join(os.tmpdir(), "fluxiq-real-web-lab-ext-"));
  const executablePath = [
    path.join(process.env.LOCALAPPDATA ?? "", "ms-playwright", "chromium-1234", "chrome-win64", "chrome.exe"),
    path.join(process.env.LOCALAPPDATA ?? "", "ms-playwright", "chromium-1161", "chrome-win", "chrome.exe")
  ].find((p) => existsSync(p));

  const context = await chromium.launchPersistentContext(profilePath, {
    headless,
    ...(executablePath ? { executablePath } : {}),
    ...(headless ? { viewport: { width: 1280, height: 800 } } : { viewport: null }),
    args: [
      ...(headless ? ["--headless=new"] : ["--start-maximized"]),
      `--disable-extensions-except=${extPath}`,
      `--load-extension=${extPath}`,
      "--no-first-run",
      "--disable-default-apps",
      "--disable-background-networking"
    ]
  });

  let extensionPage;
  let extManifest;
  try {
    const [existingWorker] = context.serviceWorkers();
    const worker = existingWorker ?? (await context.waitForEvent("serviceworker", { timeout: 15_000 }));
    const extId = new URL(worker.url()).host;
    extensionPage = context.pages()[0] ?? (await context.newPage());
    await extensionPage.goto(`chrome-extension://${extId}/popup/index.html`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000
    });
    extManifest = await extensionPage.evaluate(() => ({
      name: chrome.runtime.getManifest().name,
      version: chrome.runtime.getManifest().version,
      id: chrome.runtime.id
    }));
    if (!headless) {
      // Dock the real FluxIQ Chrome Extension Side Panel on the right side of the maximized browser window.
      try {
        await extensionPage.evaluate(async () => {
          const win = await chrome.windows.getCurrent();
          const btn = document.createElement("button");
          btn.id = "fluxiq-lab-open-sidepanel";
          btn.style.cssText = "position:fixed;top:0;left:0;z-index:2147483647;width:160px;height:32px;opacity:0.01";
          btn.onclick = () => {
            if (typeof win.id === "number") {
              void chrome.sidePanel.open({ windowId: win.id }).catch(
                /* best-effort: side panel docking is visual-only */ () => undefined
              );
            }
          };
          document.body.append(btn);
        });
        await extensionPage.locator("#fluxiq-lab-open-sidepanel").click({ force: true });
        await extensionPage.waitForTimeout(400);
      } catch {
        /* best-effort: side panel docking is visual-only and never blocks lab runs */
      }
    }
  } catch (error) {
    await context.close().catch(/* best-effort: close browser context after failed startup */ () => undefined);
    await rm(profilePath, { recursive: true, force: true }).catch(
      /* best-effort: remove temporary profile after failed startup */ () => undefined
    );
    throw error;
  }

  const listTabs = () => extensionPage.evaluate(() => chrome.tabs.query({}));
  const sendToTab = (tabId, message) =>
    extensionPage.evaluate(
      ({ tabId: targetTabId, message: payload }) =>
        new Promise((resolve, reject) => {
          chrome.tabs.sendMessage(targetTabId, payload, { frameId: 0 }, (reply) => {
            const err = chrome.runtime.lastError;
            if (err) reject(new Error(err.message));
            else resolve(reply);
          });
        }),
      { tabId, message }
    );

  return {
    context,
    extensionPage,
    extManifest,
    extPath,
    listTabs,
    sendToTab,
    close: async () => {
      await context.close();
      await rm(profilePath, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
    }
  };
}

export async function openFreshRealTab(extSession, url) {
  const beforeTabs = await extSession.listTabs();
  const beforeIds = new Set(beforeTabs.map((t) => t.id));
  const page = await extSession.context.newPage();
  let httpStatus = null;
  let gotoError = null;
  try {
    const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20_000 });
    httpStatus = response ? response.status() : null;
  } catch (err) {
    gotoError = err instanceof Error ? err.message : String(err);
  }
  const afterTabs = await extSession.listTabs();
  const createdTab = afterTabs.find((t) => typeof t.id === "number" && !beforeIds.has(t.id));
  const tabId = createdTab?.id;
  return { page, tabId, httpStatus, gotoError };
}

export async function closeTabBestEffort(page) {
  if (!page) return;
  try {
    await page.close();
  } catch {
    /* best-effort: tab may already be closed or detached during cleanup */
  }
}

export async function readPageTitle(page) {
  try {
    return { ok: true, title: await page.title() };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function waitForContentScriptPing(extSession, tabId, timeoutMs = 6_000) {
  const deadline = Date.now() + timeoutMs;
  let lastErr;
  while (Date.now() < deadline) {
    try {
      const reply = await extSession.sendToTab(tabId, { type: "fluxiq.ping" });
      if (reply && reply.ok === true && reply.active === true) return { ok: true, reply };
      lastErr = `unexpected ping reply: ${JSON.stringify(reply)}`;
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return { ok: false, error: lastErr ?? "content script ping timed out" };
}

export async function waitForRealPageSettle(page) {
  try {
    await page.waitForLoadState("load", { timeout: 5_000 });
  } catch {
    /* best-effort: live pages with slow assets may exceed settle load timeout */
  }
  try {
    await page.waitForFunction(() => (document.body?.innerText?.trim().length ?? 0) > 80, { timeout: 5_000 });
  } catch {
    /* best-effort: sparse or interstitial pages may remain below text threshold */
  }
  try {
    await page.evaluate(
      ({ quietWindowMs, maxQuietWaitMs, maxBusyWaitMs }) =>
        new Promise((resolve) => {
          const root = document.body ?? document.documentElement;
          const startedAt = Date.now();
          let quietTimer = null;
          let maxTimer = null;
          let busyPoll = null;
          let done = false;

          const finish = () => {
            if (done) return;
            done = true;
            if (quietTimer !== null) clearTimeout(quietTimer);
            if (maxTimer !== null) clearTimeout(maxTimer);
            if (busyPoll !== null) clearInterval(busyPoll);
            observer?.disconnect();
            resolve();
          };

          const isBusy = () => document.querySelector('[aria-busy="true"]') !== null;

          const armQuiet = () => {
            if (done) return;
            if (quietTimer !== null) clearTimeout(quietTimer);
            quietTimer = setTimeout(() => {
              if (!isBusy() || Date.now() - startedAt >= maxBusyWaitMs) {
                finish();
              } else {
                armQuiet();
              }
            }, quietWindowMs);
          };

          const observer = root && typeof MutationObserver === "function"
            ? new MutationObserver(() => {
                armQuiet();
              })
            : null;
          observer?.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-busy", "hidden"] });

          armQuiet();
          maxTimer = setTimeout(() => {
            if (!isBusy()) {
              finish();
              return;
            }
            busyPoll = setInterval(() => {
              if (!isBusy() || Date.now() - startedAt >= maxBusyWaitMs) finish();
            }, 100);
          }, maxQuietWaitMs);
        }),
      { quietWindowMs: 150, maxQuietWaitMs: 600, maxBusyWaitMs: 2_500 }
    );
  } catch {
    /* best-effort: SPA hydration wait may fail if page navigates or closes during settle */
  }
}

export const CAPTCHA_FALSE_FLAG_BUFFER_MS = 10_000;
export const CAPTCHA_POLL_INTERVAL_MS = 500;

export async function probeCaptchaOrAntiBotOnce(extSession, tabId, page, httpStatus) {
  let extensionChallenge = null;
  try {
    extensionChallenge = await extSession.sendToTab(tabId, { type: "fluxiq.pageChallenge", topFrameOnly: true });
  } catch (err) {
    extensionChallenge = { error: err instanceof Error ? err.message : String(err) };
  }

  const finalUrl = page.url();
  const titleResult = await readPageTitle(page);
  const pageTitle = titleResult.ok ? titleResult.title : "";
  const pageTitleError = titleResult.ok ? undefined : titleResult.error;

  if (extensionChallenge && extensionChallenge.challenge === "captcha") {
    return {
      blocked: true,
      source: "extension.pageChallenge",
      reason: `Extension detected captcha (${extensionChallenge.robotCheck ?? "person_only"})`,
      finalUrl,
      pageTitle,
      ...(pageTitleError ? { pageTitleError } : {}),
      httpStatus,
      extensionChallenge
    };
  }

  let domProbe;
  let domProbeError;
  try {
    domProbe = await page.evaluate(() => {
      const bodyText = (document.body?.innerText ?? "").replace(/\s+/g, " ").trim();
      const shortBody = bodyText.slice(0, 600);
      const botCheckWidgetSelectors = [
        'iframe[src*="challenges.cloudflare.com" i]',
        'iframe[src*="turnstile" i]',
        'iframe[src*="hcaptcha" i]',
        'iframe[src*="awswaf" i]',
        "#challenge-running",
        "#cf-challenge-running",
        ".cf-turnstile",
        ".h-captcha",
        "aws-waf-captcha"
      ];
      const matchedWidgets = [];
      for (const sel of botCheckWidgetSelectors) {
        const el = document.querySelector(sel);
        if (el && el.getClientRects().length > 0) matchedWidgets.push(sel);
      }
      return {
        bodyLen: bodyText.length,
        shortBody,
        bodySample: bodyText.slice(0, 1500),
        matchedWidgets,
        hasCfForm: Boolean(document.querySelector('form[action*="__cf_chl"], script[src*="cdn-cgi/challenge-platform"]')),
        hasAnubisMarker: Boolean(document.querySelector('#anubis_challenge, #anubis_base_prefix, script[id^="anubis_"]'))
      };
    });
  } catch (err) {
    domProbeError = err instanceof Error ? err.message : String(err);
    domProbe = { bodyLen: 0, shortBody: "", bodySample: "", matchedWidgets: [], hasCfForm: false, hasAnubisMarker: false };
  }

  const anubisPhraseRe = /making sure you['’]re not a bot/iu;
  const anubisBrandRe = /\b(?:techaro|anubis)\b/iu;
  const anubisCueRe = /(?:oh noes!|proof[- ]of[- ]work|protected by anubis|not a bot|calculating)/iu;
  const isAnubisPow =
    domProbe.hasAnubisMarker ||
    anubisPhraseRe.test(pageTitle.trim()) ||
    (domProbe.bodyLen < 4_000 &&
      (anubisPhraseRe.test(domProbe.bodySample) ||
        (anubisBrandRe.test(domProbe.bodySample) && anubisCueRe.test(domProbe.bodySample))));

  if (isAnubisPow) {
    return {
      blocked: true,
      source: "lab.antiBotProbe",
      reason: "anubis_pow_challenge",
      finalUrl,
      pageTitle,
      ...(pageTitleError ? { pageTitleError } : {}),
      ...(domProbeError ? { domProbeError } : {}),
      httpStatus,
      extensionChallenge
    };
  }

  const titleBotRe = /^(?:just a moment\.{0,3}|attention required!?\s*\|\s*cloudflare|human verification|access denied|robot or human\?|pardon our interruption|checking your browser|security check|one more step|please wait\.{0,3}|verify you are human)/iu;
  const bodyBotRe = /\b(?:verify you are human|confirm you are human|checking your browser before accessing|enable javascript and cookies to continue|cloudflare ray id|attention required! \| cloudflare|bot verification|unusual traffic from your computer|i['’]m not a robot|ddos protection by)\b/iu;

  const isTitleWall = titleBotRe.test(pageTitle.trim());
  const isInterstitialBody = domProbe.bodyLen < 2_500 && bodyBotRe.test(domProbe.shortBody);
  const isWidgetWall =
    domProbe.matchedWidgets.length > 0 && (domProbe.bodyLen < 3_500 || httpStatus === 403 || httpStatus === 429 || httpStatus === 503);
  const isCfChallengeStatus =
    domProbe.hasCfForm && (httpStatus === 403 || httpStatus === 503 || httpStatus === 429 || domProbe.bodyLen < 2_500);

  if (isTitleWall || isInterstitialBody || isWidgetWall || isCfChallengeStatus) {
    const reasons = [];
    if (isTitleWall) reasons.push(`title=${JSON.stringify(pageTitle)}`);
    if (isInterstitialBody) reasons.push(`interstitial_text=${JSON.stringify(domProbe.shortBody.slice(0, 180))}`);
    if (isWidgetWall) reasons.push(`widgets=${JSON.stringify(domProbe.matchedWidgets)}`);
    if (isCfChallengeStatus) reasons.push(`cf_challenge_platform(status=${String(httpStatus)})`);
    return {
      blocked: true,
      source: "lab.antiBotProbe",
      reason: reasons.join("; "),
      finalUrl,
      pageTitle,
      ...(pageTitleError ? { pageTitleError } : {}),
      ...(domProbeError ? { domProbeError } : {}),
      httpStatus,
      extensionChallenge
    };
  }

  return {
    blocked: false,
    finalUrl,
    pageTitle,
    ...(pageTitleError ? { pageTitleError } : {}),
    ...(domProbeError ? { domProbeError } : {}),
    httpStatus,
    extensionChallenge
  };
}

export async function detectCaptchaOrAntiBot(extSession, tabId, page, httpStatus, options = {}) {
  const bufferMs = options.bufferMs ?? CAPTCHA_FALSE_FLAG_BUFFER_MS;
  const pollIntervalMs = options.pollIntervalMs ?? CAPTCHA_POLL_INTERVAL_MS;
  const now = options.now ?? Date.now;
  const sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const probe = options.probe ?? ((effectiveStatus) => probeCaptchaOrAntiBotOnce(extSession, tabId, page, effectiveStatus));

  const first = await probe(httpStatus);
  if (!first.blocked || bufferMs <= 0) {
    return first;
  }

  const startedAt = now();
  let last = first;
  while (now() - startedAt < bufferMs) {
    const remaining = bufferMs - (now() - startedAt);
    if (remaining <= 0) break;
    await sleep(Math.min(pollIntervalMs, remaining));
    const currentUrl = typeof page?.url === "function" ? page.url() : first.finalUrl;
    const effectiveStatus = currentUrl === first.finalUrl ? httpStatus : null;
    const latest = await probe(effectiveStatus);
    if (!latest.blocked) {
      return {
        ...latest,
        blocked: false,
        clearedAfterMs: now() - startedAt,
        initialBlock: { source: first.source, reason: first.reason }
      };
    }
    last = latest;
  }

  return {
    ...last,
    blocked: true,
    waitedMs: now() - startedAt,
    waitingForHuman: true
  };
}

export async function captureViewFromExtension(extSession, tabId) {
  const reply = await extSession.sendToTab(tabId, { type: "captureEnvironmentView", frameId: 0 });
  if (!reply || reply.ok !== true || !reply.view) {
    throw new Error(`captureEnvironmentView failed: ${reply?.error ?? JSON.stringify(reply)}`);
  }
  return reply.view;
}
