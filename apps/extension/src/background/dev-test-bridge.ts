// Dev-test bridge for driving normal unmodified Chrome through the lab gateway.
// Compiled in ONLY when `__FLUXIQ_DEV_TEST_BRIDGE__` is true; no top-level side effects.

import type { ExtensionStatus, FluxIQSettings } from "../shared/protocol";
import { parsedUrl } from "../shared/parsed-url";
import { isControlPage } from "./control-page";
import { closeTab, executeInTab, navigateTab, openTab as openGatedTab, tabReads } from "./tab-gate";

export const DEV_TEST_PANEL_PORT_NAME = "fluxiq.dev-test.panel";
export const DEV_TEST_CONFIGURE_MESSAGE = "fluxiq.dev.configure";
export const DEV_TEST_SERVER_COMMAND_TYPE = "server.dev_test_command";
export const DEV_TEST_CLIENT_RESULT_TYPE = "client.dev_test_result";

export type DevTestResult = Record<string, unknown> & { readonly ok: boolean };
export type DevTestSendLive = (type: string, payload: unknown) => Promise<void>;
export type DevTestServerCommand = { readonly id?: string; readonly type?: string; readonly payload?: { readonly requestId?: unknown; readonly command?: unknown; readonly payload?: unknown } };
export type DevTestConfigureDeps = {
  readonly readSettings: () => Promise<FluxIQSettings>; readonly writeSettings: (settings: FluxIQSettings) => Promise<void>;
  readonly updateSettings: (settings: FluxIQSettings) => void; readonly noteConnectedByPerson: () => Promise<void>;
  readonly connect: (options: { enrolmentTicket?: string | undefined }) => Promise<void>;
  readonly syncReconnectWatchdog: () => Promise<void>; readonly status: () => ExtensionStatus;
};
export type BackgroundDevTestBridge = {
  readonly handleConnect: (port: chrome.runtime.Port) => boolean;
  readonly handleRuntimeMessage: (message: { type?: string; [key: string]: unknown }, sender: chrome.runtime.MessageSender, deps: DevTestConfigureDeps) => Promise<{ handled: false } | { handled: true; response: DevTestResult }>;
  readonly handleServerCommand: (message: DevTestServerCommand, sendLive: DevTestSendLive) => Promise<void>;
  readonly panelConnected: () => boolean; readonly clientName: () => string | undefined;
};

type PendingPanel = { port: chrome.runtime.Port; timer: ReturnType<typeof setTimeout>; resolve: (r: DevTestResult) => void };
type BrowsingDataApi = { remove?: (options: { origins: string[] }, data: Record<string, boolean>) => Promise<void> };

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);
const TAB_WAIT_MS = 15_000, SUBMIT_WAIT_MS = 20_000, READ_WAIT_MS = 10_000;
let registeredHandler: ((message: DevTestServerCommand, sendLive: DevTestSendLive) => Promise<void>) | undefined;
export function registerDevTestCommandHandler(handler: typeof registeredHandler): void {
  registeredHandler = handler;
}
export async function dispatchDevTestCommand(message: DevTestServerCommand, sendLive: DevTestSendLive): Promise<void> {
  if (registeredHandler) await registeredHandler(message, sendLive);
}

const isRecord = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);
const isTabId = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const isLoopback = (raw: string, protocols: ReadonlySet<string>): boolean => {
  const parsed = parsedUrl(raw);
  return parsed !== undefined && protocols.has(parsed.protocol) && LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase());
};
function isAllowedSender(sender: chrome.runtime.MessageSender | undefined): boolean {
  if (!sender || sender.id !== chrome.runtime.id) return false;
  if (isControlPage(sender)) return true;
  if (sender.tab !== undefined) return false;
  return sender.url === undefined || sender.url.startsWith(chrome.runtime.getURL(""));
}
async function queryActiveTab(): Promise<chrome.tabs.Tab | undefined> {
  const reads = tabReads();
  for (const query of [{ active: true, lastFocusedWindow: true }, { active: true, currentWindow: true }, { active: true }]) {
    const [tab] = await reads.query(query);
    if (tab) return tab;
  }
  return undefined;
}
function waitForTabComplete(tabId: number): Promise<{ tab: chrome.tabs.Tab | undefined; timedOut: boolean }> {
  const reads = tabReads();
  return new Promise((resolve) => {
    let settled = false;
    const finish = (tab: chrome.tabs.Tab | undefined, timedOut: boolean): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reads.onUpdated.removeListener(onUpdated);
      reads.onRemoved.removeListener(onRemoved);
      resolve({ tab, timedOut });
    };
    const onUpdated = (id: number, info: chrome.tabs.TabChangeInfo, tab: chrome.tabs.Tab): void => {
      if (id === tabId && info.status === "complete") finish(tab, false);
    };
    const onRemoved = (id: number): void => {
      if (id === tabId) finish(undefined, false);
    };
    const timer = setTimeout(() => {
      void reads.get(tabId).then(
        (t) => finish(t, true),
        () => {
          /* best-effort: tab may have closed before timeout lookup */
          finish(undefined, true);
        }
      );
    }, TAB_WAIT_MS);
    reads.onUpdated.addListener(onUpdated);
    reads.onRemoved.addListener(onRemoved);
    void reads.get(tabId).then(
      (t) => {
        if (t.status === "complete") finish(t, false);
      },
      () => {
        /* best-effort: tab may have closed before initial lookup */
        finish(undefined, false);
      }
    );
  });
}
async function openDevTestTab(payload: Record<string, unknown>): Promise<DevTestResult> {
  const url = typeof payload.url === "string" ? payload.url : "";
  const parsed = parsedUrl(url);
  if (!parsed || (parsed.protocol !== "http:" && parsed.protocol !== "https:" && parsed.protocol !== "about:")) {
    return { ok: false, error: "invalid_tab_url" };
  }
  const active = payload.active !== false;
  const tab = isTabId(payload.tabId) ? await navigateTab(payload.tabId, url) : await openGatedTab({ url, active });
  if (!tab || !isTabId(tab.id)) return { ok: false, error: "tab_create_failed" };
  const { tab: finalTab = tab, timedOut } = await waitForTabComplete(tab.id);
  return { ok: true, tabId: tab.id, ...(finalTab.url !== undefined ? { url: finalTab.url } : {}), ...(finalTab.title !== undefined ? { title: finalTab.title } : {}), ...(finalTab.status !== undefined ? { status: finalTab.status } : {}), ...(timedOut ? { timedOut: true } : {}) };
}
async function clearOriginData(payload: Record<string, unknown>): Promise<DevTestResult> {
  const parsed = typeof payload.origin === "string" ? parsedUrl(payload.origin) : undefined;
  if (!parsed || (parsed.protocol !== "http:" && parsed.protocol !== "https:")) return { ok: false, error: "invalid_origin" };
  const browsingData = (chrome as unknown as { browsingData?: BrowsingDataApi }).browsingData;
  if (!browsingData?.remove) return { ok: true, cleared: false, reason: "browsingData_api_unavailable", origin: parsed.origin };
  try {
    await browsingData.remove({ origins: [parsed.origin] }, { cookies: true, localStorage: true, indexedDB: true, cacheStorage: true, serviceWorkers: true });
    return { ok: true, cleared: true, origin: parsed.origin };
  } catch (error) {
    return { ok: true, cleared: false, reason: error instanceof Error ? error.message : String(error), origin: parsed.origin };
  }
}
async function evalTabDiagnostics(payload: Record<string, unknown>): Promise<DevTestResult> {
  const tabId = payload.tabId !== undefined ? (isTabId(payload.tabId) ? payload.tabId : undefined) : (await queryActiveTab())?.id;
  if (payload.tabId !== undefined && tabId === undefined) return { ok: false, error: "invalid_tab_id" };
  if (!isTabId(tabId)) return { ok: false, error: "no_active_tab" };
  const results = await executeInTab({
    target: { tabId },
    func: () => ({ url: location.href, title: document.title, readyState: document.readyState, navigatorWebdriver: Boolean(navigator.webdriver), bodyTextSample: (document.body?.innerText ?? "").slice(0, 2000) })
  });
  const value = results[0]?.result as Record<string, unknown> | undefined;
  return value ? { ok: true, tabId, ...value } : { ok: false, tabId, error: "diagnostics_empty" };
}
export function createBackgroundDevTestBridge(): BackgroundDevTestBridge {
  let panelPort: chrome.runtime.Port | undefined;
  let panelSurface: string | undefined;
  let configuredClientName: string | undefined;
  const pending = new Map<string, PendingPanel>();
  const settlePort = (port: chrome.runtime.Port, error: string): void => {
    for (const [id, entry] of pending) {
      if (entry.port !== port) continue;
      clearTimeout(entry.timer);
      pending.delete(id);
      entry.resolve({ ok: false, error });
    }
  };
  const forward = (requestId: string, command: string, payload: Record<string, unknown>, timeoutMs: number): Promise<DevTestResult> => {
    const port = panelPort;
    if (!port) return Promise.resolve({ ok: false, error: "panel_not_connected" });
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        if (pending.delete(requestId)) resolve({ ok: false, error: "panel_timeout" });
      }, timeoutMs);
      pending.set(requestId, { port, timer, resolve });
      try {
        port.postMessage({ type: "dev_test.request", requestId, command, payload });
      } catch (error) {
        clearTimeout(timer);
        pending.delete(requestId);
        resolve({ ok: false, error: error instanceof Error ? error.message : String(error) });
      }
    });
  };
  const runCommand = async (requestId: string, command: string, payload: Record<string, unknown>): Promise<DevTestResult> => {
    if (command === "panel_status") {
      const active = await queryActiveTab();
      return { ok: true, panelConnected: panelPort !== undefined, ...(active?.id !== undefined ? { activeTabId: active.id } : {}), ...(active?.url !== undefined ? { activeTabUrl: active.url } : {}), ...(active?.title !== undefined ? { activeTabTitle: active.title } : {}), ...(configuredClientName !== undefined ? { clientName: configuredClientName } : {}) };
    }
    if (command === "open_tab") return await openDevTestTab(payload);
    if (command === "close_tab") {
      if (!isTabId(payload.tabId)) return { ok: false, error: "invalid_tab_id" };
      await closeTab(payload.tabId);
      return { ok: true, tabId: payload.tabId };
    }
    if (command === "clear_origin_data") return await clearOriginData(payload);
    if (command === "chat_submit") return await forward(requestId, command, payload, SUBMIT_WAIT_MS);
    if (command === "read_chat_ui") return await forward(requestId, command, payload, READ_WAIT_MS);
    if (command === "eval_tab_diagnostics") return await evalTabDiagnostics(payload);
    return { ok: false, error: `unknown_dev_test_command:${command}` };
  };
  return {
    handleConnect(port) {
      if (port.name !== DEV_TEST_PANEL_PORT_NAME) return false;
      if (!isAllowedSender(port.sender)) {
        port.disconnect?.();
        return true;
      }
      if (!panelPort || panelSurface !== "sidepanel") {
        panelPort = port;
        panelSurface = undefined;
      }
      port.onMessage.addListener((raw: unknown) => {
        if (!isRecord(raw)) return;
        if (raw.type === "dev_test.panel_ready") {
          const surface = typeof raw.surface === "string" ? raw.surface : undefined;
          if (!panelPort || panelPort === port || surface === "sidepanel") {
            panelPort = port;
            panelSurface = surface;
          }
          return;
        }
        if (raw.type !== "dev_test.response" || typeof raw.requestId !== "string" || !isRecord(raw.result)) return;
        const entry = pending.get(raw.requestId);
        if (!entry || entry.port !== port) return;
        clearTimeout(entry.timer);
        pending.delete(raw.requestId);
        entry.resolve(raw.result as DevTestResult);
      });
      port.onDisconnect.addListener(() => {
        settlePort(port, "panel_disconnected");
        if (panelPort === port) {
          panelPort = undefined;
          panelSurface = undefined;
        }
      });
      return true;
    },
    async handleRuntimeMessage(message, sender, deps) {
      if (message.type !== DEV_TEST_CONFIGURE_MESSAGE) return { handled: false };
      if (!isAllowedSender(sender)) return { handled: true, response: { ok: false, code: "forbidden", error: "dev_configure_forbidden" } };
      const gatewayUrl = typeof message.gatewayUrl === "string" ? message.gatewayUrl.trim() : undefined;
      const coreApiUrl = typeof message.coreApiUrl === "string" ? message.coreApiUrl.trim() : undefined;
      const enrolmentTicket = typeof message.enrolmentTicket === "string" && message.enrolmentTicket ? message.enrolmentTicket : undefined;
      const clientName = typeof message.clientName === "string" && message.clientName.trim() ? message.clientName.trim() : undefined;
      if (gatewayUrl !== undefined && !isLoopback(gatewayUrl, new Set(["ws:", "wss:"]))) return { handled: true, response: { ok: false, error: "gateway_url_must_be_loopback" } };
      if (coreApiUrl !== undefined && !isLoopback(coreApiUrl, new Set(["http:", "https:"]))) return { handled: true, response: { ok: false, error: "core_api_url_must_be_loopback" } };
      if (clientName !== undefined) configuredClientName = clientName;
      const stored = await deps.readSettings();
      await deps.noteConnectedByPerson();
      await deps.writeSettings({ ...stored, ...(gatewayUrl !== undefined ? { gatewayUrl } : {}), ...(coreApiUrl !== undefined ? { coreApiUrl } : {}) });
      deps.updateSettings(await deps.readSettings());
      await deps.connect(enrolmentTicket === undefined ? {} : { enrolmentTicket });
      await deps.syncReconnectWatchdog();
      return { handled: true, response: { ok: true, status: deps.status(), ...(configuredClientName !== undefined ? { clientName: configuredClientName } : {}) } };
    },
    async handleServerCommand(message, sendLive) {
      const requestId = typeof message.payload?.requestId === "string" ? message.payload.requestId : "";
      if (!requestId) return;
      const command = typeof message.payload?.command === "string" ? message.payload.command : "";
      const payload = isRecord(message.payload?.payload) ? message.payload.payload : {};
      let result: DevTestResult = { ok: false, error: "invalid_dev_test_command" };
      if (command) {
        try {
          result = await runCommand(requestId, command, payload);
        } catch (error) {
          result = { ok: false, error: error instanceof Error ? error.message : String(error) };
        }
      }
      await sendLive(DEV_TEST_CLIENT_RESULT_TYPE, { requestId, result }).catch((error: unknown) => {
        console.warn("FluxIQ dev-test bridge could not send result.", error instanceof Error ? error.message : String(error));
      });
    },
    panelConnected: () => panelPort !== undefined,
    clientName: () => configuredClientName
  };
}
