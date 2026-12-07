import assert from "node:assert/strict";
import { test } from "node:test";
import { runBrowserActionCommand } from "../../action-runner";
import { forgetAutomationTab } from "../../automation-tab";

test("web-automation.navigate waits cleanly for unhydrated SPA shells instead of returning empty settled: true view", async () => {
  forgetAutomationTab();
  const previous = (globalThis as { chrome?: unknown }).chrome;
  type Listener = (details: Record<string, unknown>) => void;
  const listeners = { before: new Set<Listener>(), committed: new Set<Listener>(), error: new Set<Listener>(), history: new Set<Listener>() };
  const ev = (set: Set<Listener>) => ({ addListener: (l: Listener) => void set.add(l), removeListener: (l: Listener) => void set.delete(l) });
  let currentUrl = "about:blank";
  let hydrated = false;
  let captureCalls = 0;

  (globalThis as { chrome?: unknown }).chrome = {
    runtime: {},
    tabs: {
      get: async (tabId: number) => ({ id: tabId, url: currentUrl, title: "crates.io: Rust Package Registry", status: "complete" }),
      update: async (_tabId: number, props: { url?: string }) => {
        if (props.url) currentUrl = props.url;
        for (const l of listeners.before) l({ tabId: 77, frameId: 0, url: currentUrl });
        for (const l of listeners.committed) l({ tabId: 77, frameId: 0, url: currentUrl, documentId: "doc-crates" });
        return { id: 77, url: currentUrl, title: "crates.io: Rust Package Registry", status: "complete" };
      },
      onUpdated: { addListener: () => undefined, removeListener: () => undefined },
      sendMessage: (_tabId: number, message: unknown, third?: unknown, fourth?: unknown) => {
        const cb = (typeof third === "function" ? third : fourth) as ((r: unknown) => void) | undefined;
        const kind = (message as { type?: string }).type;
        if (kind === "fluxiq.pageChallenge") cb?.({ challenge: null });
        else if (kind === "fluxiq.ping") cb?.({ ok: true, active: true, version: 2 });
        else cb?.({ ok: true });
      }
    },
    scripting: { executeScript: async () => [{ frameId: 0, result: 200 }] },
    webNavigation: {
      getAllFrames: (_details: { tabId: number }, cb: (f: unknown[]) => void) => cb([{ frameId: 0 }]),
      onBeforeNavigate: ev(listeners.before),
      onCommitted: ev(listeners.committed),
      onErrorOccurred: ev(listeners.error),
      onHistoryStateUpdated: ev(listeners.history)
    }
  };
  try {
    const navRun = await runBrowserActionCommand({
      action: { commandId: "cmd-spa-nav", actionType: "web-automation.navigate", url: "https://crates.io/", parameters: { url: "https://crates.io/" }, tabId: 77 },
      attachTabForRecording: async () => undefined,
      waitForSpaHydration: async () => {
        hydrated = true;
        return true;
      },
      captureEnvironmentView: async () => {
        captureCalls += 1;
        if (!hydrated) {
          return { settled: false, context: { url: "https://crates.io/", loading: "loading" }, nodes: [] };
        }
        return {
          settled: true,
          context: { url: "https://crates.io/" },
          nodes: [
            { ref: "0:search", attributes: { kind: "textbox", name: "Search crates" }, actions: ["type"] },
            { ref: "0:browse", attributes: { kind: "link", text: "Browse All Crates" }, actions: ["click"] },
            { ref: "0:title", attributes: { kind: "heading", text: "crates.io" } }
          ]
        };
      }
    });
    assert.equal(navRun.result.status, "succeeded");
    assert.equal(captureCalls, 2);
    assert.equal(navRun.result.view?.settled, true);
    assert.equal(navRun.result.view?.nodes.length, 3);
  } finally {
    forgetAutomationTab();
    (globalThis as { chrome?: unknown }).chrome = previous;
  }
});
