import assert from "node:assert/strict";
import { existsSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  DEV_TEST_CLIENT_RESULT_TYPE,
  DEV_TEST_CONFIGURE_MESSAGE,
  DEV_TEST_PANEL_PORT_NAME,
  DEV_TEST_SERVER_COMMAND_TYPE,
  createBackgroundDevTestBridge,
  dispatchDevTestCommand,
  registerDevTestCommandHandler,
  type DevTestConfigureDeps
} from "../dev-test-bridge";
import { defaultSettings } from "../../shared/browser";
import type { ExtensionStatus } from "../../shared/protocol";

function findPackageRoot(): string {
  let directory = path.dirname(fileURLToPath(import.meta.url));
  while (!existsSync(path.join(directory, "manifest.chrome.json"))) {
    const parent = path.dirname(directory);
    if (parent === directory) throw new Error("apps/extension (manifest.chrome.json) not found above the test bundle");
    directory = parent;
  }
  return directory;
}

const EXTENSION_ID = "dev-test-ext-id";
type Listener<T extends unknown[]> = (...args: T) => void;

function createFakePort(name: string, sender: chrome.runtime.MessageSender) {
  const msgListeners: Listener<[unknown]>[] = [];
  const disconnectListeners: Listener<[]>[] = [];
  const sent: unknown[] = [];
  let disconnected = false;
  const port = {
    name,
    sender,
    postMessage(message: unknown) {
      sent.push(message);
    },
    disconnect() {
      if (disconnected) return;
      disconnected = true;
      for (const listener of [...disconnectListeners]) listener();
    },
    onMessage: {
      addListener: (listener: Listener<[unknown]>) => msgListeners.push(listener)
    },
    onDisconnect: {
      addListener: (listener: Listener<[]>) => disconnectListeners.push(listener)
    }
  } as unknown as chrome.runtime.Port;
  return {
    port,
    sent,
    isDisconnected: () => disconnected,
    emitMessage: (message: unknown) => {
      for (const listener of [...msgListeners]) listener(message);
    },
    emitDisconnect: () => {
      disconnected = true;
      for (const listener of [...disconnectListeners]) listener();
    }
  };
}

function withFakeChrome(
  overrides: { browsingData?: { remove: (options: { origins: string[] }, data: Record<string, boolean>) => Promise<void> } },
  run: (state: {
    tabs: Map<number, chrome.tabs.Tab>;
    removed: number[];
    scriptCalls: unknown[];
    clearCalls: unknown[];
  }) => Promise<void>
): Promise<void> {
  const tabs = new Map<number, chrome.tabs.Tab>([
    [7, { id: 7, active: true, url: "https://example.test/start", title: "Start", status: "complete" } as chrome.tabs.Tab]
  ]);
  const updatedListeners: Listener<[number, chrome.tabs.TabChangeInfo, chrome.tabs.Tab]>[] = [];
  const removedListeners: Listener<[number]>[] = [];
  const removed: number[] = [];
  const scriptCalls: unknown[] = [];
  const clearCalls: unknown[] = [];
  let nextId = 10;
  const previous = Object.getOwnPropertyDescriptor(globalThis, "chrome");
  const fakeChrome = {
    runtime: {
      id: EXTENSION_ID,
      getURL: (file: string) => `chrome-extension://${EXTENSION_ID}/${file}`
    },
    tabs: {
      query: async () => [...tabs.values()].filter((tab) => tab.active),
      get: async (id: number) => {
        const tab = tabs.get(id);
        if (!tab) throw new Error(`missing tab ${id}`);
        return tab;
      },
      create: async (props: { url: string; active?: boolean }) => {
        const id = nextId++;
        const tab = { id, url: props.url, title: "Opened", active: props.active !== false, status: "loading" } as chrome.tabs.Tab;
        tabs.set(id, tab);
        queueMicrotask(() => {
          const done = { ...tab, status: "complete" } as chrome.tabs.Tab;
          tabs.set(id, done);
          for (const listener of [...updatedListeners]) listener(id, { status: "complete" }, done);
        });
        return tab;
      },
      update: async (id: number, props: { url?: string; active?: boolean }) => {
        const existing = tabs.get(id);
        const tab = { ...(existing ?? { id }), ...props, status: "complete" } as chrome.tabs.Tab;
        tabs.set(id, tab);
        return tab;
      },
      remove: async (id: number) => {
        removed.push(id);
        tabs.delete(id);
        for (const listener of [...removedListeners]) listener(id);
      },
      onUpdated: {
        addListener: (l: Listener<[number, chrome.tabs.TabChangeInfo, chrome.tabs.Tab]>) => updatedListeners.push(l),
        removeListener: (l: Listener<[number, chrome.tabs.TabChangeInfo, chrome.tabs.Tab]>) => {
          const idx = updatedListeners.indexOf(l);
          if (idx >= 0) updatedListeners.splice(idx, 1);
        }
      },
      onRemoved: {
        addListener: (l: Listener<[number]>) => removedListeners.push(l),
        removeListener: (l: Listener<[number]>) => {
          const idx = removedListeners.indexOf(l);
          if (idx >= 0) removedListeners.splice(idx, 1);
        }
      }
    },
    scripting: {
      executeScript: async (injection: unknown) => {
        scriptCalls.push(injection);
        return [{ result: { url: "https://pixelscan.net/bot-check", title: "Bot Check", readyState: "complete", navigatorWebdriver: false, bodyTextSample: "normal" } }];
      }
    },
    ...(overrides.browsingData
      ? {
          browsingData: {
            remove: async (opts: { origins: string[] }, data: Record<string, boolean>) => {
              clearCalls.push({ opts, data });
              await overrides.browsingData!.remove(opts, data);
            }
          }
        }
      : {})
  };
  Object.defineProperty(globalThis, "chrome", { configurable: true, value: fakeChrome });
  return run({ tabs, removed, scriptCalls, clearCalls }).finally(() => {
    if (previous) Object.defineProperty(globalThis, "chrome", previous);
    else delete (globalThis as { chrome?: unknown }).chrome;
  });
}

function makeConfigureDeps() {
  let settings = defaultSettings();
  const connects: Array<{ enrolmentTicket?: string | undefined }> = [];
  let noted = 0;
  let synced = 0;
  const deps: DevTestConfigureDeps = {
    readSettings: async () => ({ ...settings }),
    writeSettings: async (next) => {
      settings = { ...next };
    },
    updateSettings: (next) => {
      settings = { ...next };
    },
    noteConnectedByPerson: async () => {
      noted += 1;
    },
    connect: async (opts) => {
      connects.push(opts);
    },
    syncReconnectWatchdog: async () => {
      synced += 1;
    },
    status: (): ExtensionStatus => ({
      connectionState: "connecting",
      recordingState: "idle",
      gatewayUrl: settings.gatewayUrl,
      clientId: "client-1",
      paired: false,
      queueSize: 0,
      eventCount: 0,
      recentActivities: []
    })
  };
  return { deps, getSettings: () => settings, connects, getNoted: () => noted, getSynced: () => synced };
}

test("fluxiq.dev.configure enforces sender identity and loopback URLs, and connects immediately without persisting ticket", async () => {
  await withFakeChrome({}, async () => {
    const bridge = createBackgroundDevTestBridge();
    const harness = makeConfigureDeps();
    const contentSender = { id: EXTENSION_ID, tab: { id: 1 }, url: "https://attacker.example/" } as unknown as chrome.runtime.MessageSender;
    const otherExtSender = { id: "other-ext", url: "chrome-extension://other-ext/sidepanel/index.html" } as chrome.runtime.MessageSender;
    const panelSender = { id: EXTENSION_ID, url: `chrome-extension://${EXTENSION_ID}/sidepanel/index.html` } as chrome.runtime.MessageSender;

    const deniedContent = await bridge.handleRuntimeMessage({ type: DEV_TEST_CONFIGURE_MESSAGE, gatewayUrl: "ws://127.0.0.1:4999/client" }, contentSender, harness.deps);
    assert.equal(deniedContent.handled, true);
    assert.equal(deniedContent.handled && deniedContent.response.ok, false);

    const deniedExt = await bridge.handleRuntimeMessage({ type: DEV_TEST_CONFIGURE_MESSAGE, gatewayUrl: "ws://127.0.0.1:4999/client" }, otherExtSender, harness.deps);
    assert.equal(deniedExt.handled && deniedExt.response.ok, false);

    const deniedRemote = await bridge.handleRuntimeMessage({ type: DEV_TEST_CONFIGURE_MESSAGE, gatewayUrl: "wss://remote.example/client" }, panelSender, harness.deps);
    assert.equal(deniedRemote.handled && deniedRemote.response.ok, false);
    assert.equal(deniedRemote.handled && deniedRemote.response.error, "gateway_url_must_be_loopback");

    const deniedCore = await bridge.handleRuntimeMessage({ type: DEV_TEST_CONFIGURE_MESSAGE, coreApiUrl: "https://remote.example" }, panelSender, harness.deps);
    assert.equal(deniedCore.handled && deniedCore.response.error, "core_api_url_must_be_loopback");

    const ok = await bridge.handleRuntimeMessage({
      type: DEV_TEST_CONFIGURE_MESSAGE,
      gatewayUrl: "ws://127.0.0.1:5999/client",
      coreApiUrl: "http://localhost:5998",
      enrolmentTicket: "one-time-secret-ticket",
      clientName: "chrome-v159-lab"
    }, panelSender, harness.deps);
    assert.equal(ok.handled && ok.response.ok, true);
    assert.equal(ok.handled && ok.response.clientName, "chrome-v159-lab");
    assert.equal(harness.getSettings().gatewayUrl, "ws://127.0.0.1:5999/client");
    assert.equal(harness.getSettings().coreApiUrl, "http://localhost:5998");
    assert.equal(JSON.stringify(harness.getSettings()).includes("one-time-secret-ticket"), false);
    assert.deepEqual(harness.connects, [{ enrolmentTicket: "one-time-secret-ticket" }]);
    assert.equal(harness.getNoted(), 1);
    assert.equal(harness.getSynced(), 1);
  });
});

test("server.dev_test_command routes tab, diagnostics, origin clear, and panel port commands cleanly", async () => {
  await withFakeChrome({ browsingData: { remove: async () => undefined } }, async (state) => {
    const bridge = createBackgroundDevTestBridge();
    const sent: Array<{ type: string; payload: unknown }> = [];
    const sendLive = async (type: string, payload: unknown) => {
      sent.push({ type, payload });
    };
    registerDevTestCommandHandler((msg, send) => bridge.handleServerCommand(msg, send));
    try {
      const evilPort = createFakePort(DEV_TEST_PANEL_PORT_NAME, { id: EXTENSION_ID, tab: { id: 1 }, url: "https://evil.example/" } as unknown as chrome.runtime.MessageSender);
      assert.equal(bridge.handleConnect(evilPort.port), true);
      assert.equal(evilPort.isDisconnected(), true);
      assert.equal(bridge.panelConnected(), false);

      await dispatchDevTestCommand({ type: DEV_TEST_SERVER_COMMAND_TYPE, payload: { requestId: "r-no-panel", command: "chat_submit", payload: { prompt: "hi" } } }, sendLive);
      assert.deepEqual(sent.at(-1), { type: DEV_TEST_CLIENT_RESULT_TYPE, payload: { requestId: "r-no-panel", result: { ok: false, error: "panel_not_connected" } } });

      const panelPort = createFakePort(DEV_TEST_PANEL_PORT_NAME, { id: EXTENSION_ID, url: `chrome-extension://${EXTENSION_ID}/sidepanel/index.html` } as chrome.runtime.MessageSender);
      assert.equal(bridge.handleConnect(panelPort.port), true);
      panelPort.emitMessage({ type: "dev_test.panel_ready", surface: "sidepanel" });
      assert.equal(bridge.panelConnected(), true);

      await dispatchDevTestCommand({ type: DEV_TEST_SERVER_COMMAND_TYPE, payload: { requestId: "r-status", command: "panel_status" } }, sendLive);
      assert.deepEqual((sent.at(-1)!.payload as { result: unknown }).result, { ok: true, panelConnected: true, activeTabId: 7, activeTabUrl: "https://example.test/start", activeTabTitle: "Start" });

      await dispatchDevTestCommand({ type: DEV_TEST_SERVER_COMMAND_TYPE, payload: { requestId: "r-open-bad", command: "open_tab", payload: { url: "javascript:alert(1)" } } }, sendLive);
      assert.equal(((sent.at(-1)!.payload as { result: { ok: boolean; error?: string } }).result).error, "invalid_tab_url");

      await dispatchDevTestCommand({ type: DEV_TEST_SERVER_COMMAND_TYPE, payload: { requestId: "r-open", command: "open_tab", payload: { url: "https://example.test/next" } } }, sendLive);
      const openRes = (sent.at(-1)!.payload as { result: { ok: boolean; tabId: number; status?: string } }).result;
      assert.equal(openRes.ok, true);
      assert.equal(openRes.tabId, 10);
      assert.equal(openRes.status, "complete");

      await dispatchDevTestCommand({ type: DEV_TEST_SERVER_COMMAND_TYPE, payload: { requestId: "r-clear", command: "clear_origin_data", payload: { origin: "https://example.test/path" } } }, sendLive);
      assert.deepEqual((sent.at(-1)!.payload as { result: unknown }).result, { ok: true, cleared: true, origin: "https://example.test" });
      assert.equal(state.clearCalls.length, 1);

      await dispatchDevTestCommand({ type: DEV_TEST_SERVER_COMMAND_TYPE, payload: { requestId: "r-diag", command: "eval_tab_diagnostics", payload: { tabId: 7 } } }, sendLive);
      const diagRes = (sent.at(-1)!.payload as { result: { ok: boolean; navigatorWebdriver: boolean } }).result;
      assert.equal(diagRes.ok, true);
      assert.equal(diagRes.navigatorWebdriver, false);

      await dispatchDevTestCommand({ type: DEV_TEST_SERVER_COMMAND_TYPE, payload: { requestId: "r-close", command: "close_tab", payload: { tabId: 10 } } }, sendLive);
      assert.deepEqual(state.removed, [10]);

      const pendingChat = dispatchDevTestCommand({ type: DEV_TEST_SERVER_COMMAND_TYPE, payload: { requestId: "r-chat", command: "chat_submit", payload: { prompt: "check weather", freshThread: true } } }, sendLive);
      const forwarded = panelPort.sent.at(-1) as { type: string; requestId: string; command: string; payload: unknown };
      assert.equal(forwarded.type, "dev_test.request");
      assert.equal(forwarded.requestId, "r-chat");
      assert.equal(forwarded.command, "chat_submit");
      panelPort.emitMessage({ type: "dev_test.response", requestId: "r-chat", result: { ok: true, submitted: true } });
      await pendingChat;
      assert.deepEqual((sent.at(-1)!.payload as { result: unknown }).result, { ok: true, submitted: true });

      const pendingDisconnect = dispatchDevTestCommand({ type: DEV_TEST_SERVER_COMMAND_TYPE, payload: { requestId: "r-dc", command: "read_chat_ui" } }, sendLive);
      panelPort.emitDisconnect();
      await pendingDisconnect;
      assert.deepEqual((sent.at(-1)!.payload as { result: unknown }).result, { ok: false, error: "panel_disconnected" });
    } finally {
      registerDevTestCommandHandler(undefined);
    }
  });
});

test("build-extension dead-code-eliminates the dev-test bridge when disabled and keeps it when enabled", async () => {
  const pkgRoot = findPackageRoot();
  const buildScriptUrl = pathToFileURL(path.join(pkgRoot, "scripts", "build-extension.mjs")).href;
  const { bundleExtensionEntry } = await import(/* @vite-ignore */ buildScriptUrl) as {
    bundleExtensionEntry: (name: string, outputDir: string, options?: { logLevel?: string; devTestBridge?: boolean }) => Promise<string>;
  };
  const scratchBase = path.join(pkgRoot, ".test-build-scratch", "chrome-bridge-25a-dce");
  rmSync(scratchBase, { recursive: true, force: true });
  try {
    for (const entry of ["background", "sidepanel"] as const) {
      const prodOut = await bundleExtensionEntry(entry, path.join(scratchBase, "prod"), { logLevel: "silent", devTestBridge: false });
      const prodCode = readFileSync(prodOut, "utf8");
      for (const marker of ["fluxiq.dev-test.panel", "fluxiq.dev.configure", "server.dev_test_command", "client.dev_test_result", "eval_tab_diagnostics"]) {
        assert.equal(prodCode.includes(marker), false, `${entry} prod bundle must not contain ${marker}`);
      }
      const devOut = await bundleExtensionEntry(entry, path.join(scratchBase, "dev"), { logLevel: "silent", devTestBridge: true });
      const devCode = readFileSync(devOut, "utf8");
      assert.equal(devCode.includes("fluxiq.dev-test.panel"), true, `${entry} dev-test bundle must include port name`);
    }
  } finally {
    rmSync(scratchBase, { recursive: true, force: true });
  }
});
