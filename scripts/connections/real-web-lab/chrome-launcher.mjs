// Pure unmodified Stock Chrome v159 Zero-Playwright launcher using DevToolsActivePort + Node 22 WebSocket CDP.
// Zero stealth flags, zero `--enable-automation`, zero CAPTCHA bypasses.

import { execFileSync, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { REPO_ROOT } from "./cli.mjs";

const CHROME_CANDIDATES = Object.freeze([
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"
]);
const DEFAULT_EXT_PATH = path.join(REPO_ROOT, "apps", "extension", "dist", "chrome");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function resolveChromeExecutable(preferredExe) {
  const explicit = preferredExe?.trim() || process.env.FLUXIQ_CHROME_EXE?.trim();
  if (explicit) {
    if (!existsSync(explicit)) throw new Error(`Configured Chrome executable does not exist: ${explicit}`);
    return explicit;
  }
  const found = CHROME_CANDIDATES.find((candidate) => existsSync(candidate));
  if (!found) {
    throw new Error(`No unmodified Chrome/Edge executable found. Checked: ${CHROME_CANDIDATES.join(", ")}. Set FLUXIQ_CHROME_EXE or pass --chrome-exe.`);
  }
  return found;
}

export async function waitForDevToolsActivePort(profilePath, child, timeoutMs = 15_000) {
  const portFile = path.join(profilePath, "DevToolsActivePort");
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Stock Chrome exited early (code ${String(child.exitCode)}) before DevToolsActivePort.`);
    if (existsSync(portFile)) {
      try {
        const [portLine, wsPath] = (await readFile(portFile, "utf8")).split(/\r?\n/u).map((l) => l.trim()).filter(Boolean);
        const port = Number(portLine);
        if (Number.isInteger(port) && port > 0 && port <= 65535 && wsPath?.startsWith("/")) {
          return { port, wsPath, wsUrl: `ws://127.0.0.1:${port}${wsPath}` };
        }
      } catch {
        /* best-effort: DevToolsActivePort file may still be mid-write by Chrome */
      }
    }
    await sleep(100);
  }
  throw new Error(`Timed out waiting for DevToolsActivePort in ${profilePath} after ${timeoutMs}ms.`);
}

export async function createCdpClient(wsUrl, timeoutMs = 15_000) {
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.close();
      reject(new Error(`Timed out connecting to CDP: ${wsUrl}`));
    }, timeoutMs);
    ws.addEventListener("open", () => {
      clearTimeout(timer);
      resolve();
    }, { once: true });
    ws.addEventListener("error", (ev) => {
      clearTimeout(timer);
      reject(new Error(`CDP WS error: ${ev?.message ?? "error"}`));
    }, { once: true });
  });

  let nextId = 1;
  let closed = false;
  const pending = new Map();
  const rejectAll = (err) => {
    for (const entry of pending.values()) {
      clearTimeout(entry.timer);
      entry.reject(err);
    }
    pending.clear();
  };

  ws.addEventListener("message", (event) => {
    let msg;
    try { msg = JSON.parse(String(event.data)); } catch { return; }
    if (typeof msg.id !== "number") return;
    const entry = pending.get(msg.id);
    if (!entry) return;
    pending.delete(msg.id);
    clearTimeout(entry.timer);
    if (msg.error) entry.reject(new Error(`CDP ${entry.method} failed (${msg.error.code}): ${msg.error.message}`));
    else entry.resolve(msg.result ?? {});
  });
  ws.addEventListener("close", () => {
    closed = true;
    rejectAll(new Error("CDP WebSocket closed."));
  });

  const send = (method, params = {}, sessionId, callTimeoutMs = 20_000) => {
    if (closed) return Promise.reject(new Error(`CDP already closed before ${method}.`));
    const id = nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`CDP ${method} timed out after ${callTimeoutMs}ms.`));
      }, callTimeoutMs);
      pending.set(id, { method, resolve, reject, timer });
      ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  };

  const evaluate = async (sessionId, expression, { userGesture = false, awaitPromise = true, timeoutMs: evalTimeout = 15_000 } = {}) => {
    const res = await send("Runtime.evaluate", { expression, userGesture, awaitPromise, returnByValue: true }, sessionId, evalTimeout);
    if (res.exceptionDetails) {
      throw new Error(`CDP evaluate failed: ${res.exceptionDetails.exception?.description ?? res.exceptionDetails.text ?? "exception"}`);
    }
    return res.result?.value;
  };

  const close = async () => {
    if (closed) return;
    closed = true;
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, 1_500);
      ws.addEventListener("close", () => {
        clearTimeout(timer);
        resolve();
      }, { once: true });
      try {
        ws.close();
      } catch {
        clearTimeout(timer);
        resolve();
      }
    });
  };

  return { send, evaluate, close };
}

async function waitForPopupReady(cdp, sessionId, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const ready = await cdp.evaluate(sessionId, "document.readyState !== 'loading' && typeof chrome !== 'undefined' && typeof chrome.runtime?.sendMessage === 'function'", { timeoutMs: 3_000 });
      if (ready === true) return;
    } catch {
      /* best-effort: extension popup document may still be initializing */
    }
    await sleep(150);
  }
  throw new Error("Timed out waiting for extension popup context to become ready.");
}

async function verifySidePanelOpen(cdp, sessionId, extensionId, timeoutMs = 6_000) {
  const deadline = Date.now() + timeoutMs;
  const sidePanelPrefix = `chrome-extension://${extensionId}/sidepanel/`;
  while (Date.now() < deadline) {
    try {
      const infos = await cdp.send("Target.getTargets", {}, undefined, 4_000);
      if ((infos.targetInfos ?? []).some((t) => typeof t.url === "string" && t.url.startsWith(sidePanelPrefix))) return true;
    } catch {
      /* best-effort: retry target query while side panel opens */
    }
    try {
      const ok = await cdp.evaluate(sessionId, "(async () => typeof chrome.runtime.getContexts === 'function' && (await chrome.runtime.getContexts({ contextTypes: ['SIDE_PANEL'] })).length > 0)()", { timeoutMs: 3_000 });
      if (ok === true) return true;
    } catch {
      /* best-effort: retry context check while side panel opens */
    }
    await sleep(200);
  }
  return false;
}

export async function killProcessTree(child) {
  if (!child || !child.pid || child.exitCode !== null) return;
  if (process.platform === "win32") {
    try {
      execFileSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore", windowsHide: true });
    } catch {
      /* best-effort: Chrome process tree may already have terminated */
    }
  } else {
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {
      try {
        child.kill("SIGKILL");
      } catch {
        /* best-effort: Chrome child process may already have exited */
      }
    }
  }
  if (child.exitCode === null) {
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, 3_000);
      child.once("exit", () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }
}

export async function launchStockChrome({
  chromeExe,
  profileDir,
  extPath = DEFAULT_EXT_PATH,
  windowSize,
  startMaximized = true,
  configure,
  requireConfigure = true,
  openSidePanel = true,
  initialUrl = "about:blank",
  startupTimeoutMs = 20_000
} = {}) {
  const resolvedExe = resolveChromeExecutable(chromeExe);
  const resolvedExtPath = path.resolve(extPath);
  if (!existsSync(path.join(resolvedExtPath, "manifest.json"))) {
    throw new Error(`Missing built Chrome extension manifest at ${resolvedExtPath}`);
  }
  const ownsProfile = !profileDir;
  const profilePath = profileDir ? path.resolve(profileDir) : await mkdtemp(path.join(os.tmpdir(), "fluxiq-stock-chrome-"));

  // Strictly unmodified Stock Chrome flags: ZERO stealth mods, ZERO --enable-automation.
  const flags = [
    `--user-data-dir=${profilePath}`,
    "--remote-debugging-port=0",
    "--enable-unsafe-extension-debugging",
    "--no-first-run",
    "--disable-default-apps",
    "--disable-backgrounding-occluded-windows",
    ...(windowSize ? [`--window-size=${windowSize}`] : startMaximized ? ["--start-maximized"] : ["--window-size=1440,900"]),
    initialUrl
  ];

  const child = spawn(resolvedExe, flags, { stdio: "ignore", detached: process.platform !== "win32", windowsHide: false });
  let closed = false;
  let cdp;
  const close = async () => {
    if (closed) return;
    closed = true;
    await cdp?.close().catch(/* best-effort: CDP socket may already be closed during cleanup */ () => undefined);
    await killProcessTree(child);
    if (ownsProfile) {
      await rm(profilePath, { recursive: true, force: true, maxRetries: 10, retryDelay: 120 })
        .catch(/* best-effort: temporary Chrome profile directory cleanup on exit */ () => undefined);
    }
  };

  try {
    const devTools = await waitForDevToolsActivePort(profilePath, child, startupTimeoutMs);
    cdp = await createCdpClient(devTools.wsUrl, startupTimeoutMs);

    const loaded = await cdp.send("Extensions.loadUnpacked", { path: resolvedExtPath }, undefined, 15_000);
    const extensionId = loaded.id;
    if (typeof extensionId !== "string" || !extensionId) throw new Error(`Extensions.loadUnpacked returned no id: ${JSON.stringify(loaded)}`);

    const created = await cdp.send("Target.createTarget", { url: `chrome-extension://${extensionId}/popup/index.html` }, undefined, 10_000);
    const attached = await cdp.send("Target.attachToTarget", { targetId: created.targetId, flatten: true }, undefined, 10_000);
    const sessionId = attached.sessionId;
    await waitForPopupReady(cdp, sessionId, 10_000);

    const extManifest = await cdp.evaluate(sessionId, "({ name: chrome.runtime.getManifest().name, version: chrome.runtime.getManifest().version, id: chrome.runtime.id })");

    let configureResult = null;
    if (configure) {
      const msg = {
        type: "fluxiq.dev.configure",
        gatewayUrl: configure.gatewayUrl,
        coreApiUrl: configure.coreApiUrl,
        enrolmentTicket: configure.enrolmentTicket,
        clientName: configure.clientName ?? "FluxIQ Stock Chrome Lab"
      };
      configureResult = await cdp.evaluate(
        sessionId,
        `new Promise((resolve) => {
          const t = setTimeout(() => resolve({ ok: false, error: 'fluxiq.dev.configure timed out' }), 8000);
          chrome.runtime.sendMessage(${JSON.stringify(msg)}, (reply) => {
            clearTimeout(t);
            resolve(chrome.runtime.lastError ? { ok: false, error: chrome.runtime.lastError.message } : (reply ?? { ok: false, error: 'empty reply' }));
          });
        })`,
        { awaitPromise: true, timeoutMs: 12_000 }
      );
      if (requireConfigure && (!configureResult || configureResult.ok === false)) {
        throw new Error(`fluxiq.dev.configure failed: ${JSON.stringify(configureResult)}`);
      }
    }

    let sidePanelOpen = false;
    if (openSidePanel) {
      const windowId = await cdp.evaluate(sessionId, "chrome.windows.getCurrent().then((w) => w.id)", { awaitPromise: true, timeoutMs: 6_000 });
      if (typeof windowId !== "number") throw new Error(`Invalid windowId from chrome.windows.getCurrent(): ${String(windowId)}`);
      // Invoke sidePanel.open synchronously inside the userGesture evaluation turn so Chrome keeps activation.
      await cdp.evaluate(sessionId, `chrome.sidePanel.open({ windowId: ${JSON.stringify(windowId)} }).then(() => ({ ok: true }))`, { userGesture: true, awaitPromise: true, timeoutMs: 8_000 });
      sidePanelOpen = await verifySidePanelOpen(cdp, sessionId, extensionId, 6_000);
    }

    await cdp.send("Target.closeTarget", { targetId: created.targetId }, undefined, 6_000)
      .catch(/* best-effort: bootstrap popup target may already be closed */ () => undefined);
    await cdp.close();
    cdp = undefined;

    return { chromeExecutable: resolvedExe, pid: child.pid, profilePath, ownsProfile, extPath: resolvedExtPath, extensionId, extManifest, cdpWsUrl: devTools.wsUrl, sidePanelOpen, configureResult, close };
  } catch (err) {
    await close();
    throw err;
  }
}
