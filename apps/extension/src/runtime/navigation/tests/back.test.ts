import assert from "node:assert/strict";
import { test } from "node:test";
import { runBrowserActionCommand } from "../../action-runner";
import { forgetAutomationTab, setAutomationTab } from "../../automation-tab";
import { forgetTabVisitedUrls, recordTabVisitedUrl } from "../visited-urls";

test("web-automation.back falls back to prior automatable URL when goBack lands on about:blank or throws, and restores on empty prior trail", async () => {
  forgetAutomationTab();
  forgetTabVisitedUrls();
  const previous = (globalThis as { chrome?: unknown }).chrome;
  type Listener = (details: Record<string, unknown>) => void;
  const listeners = { before: new Set<Listener>(), committed: new Set<Listener>(), error: new Set<Listener>(), history: new Set<Listener>() };
  const ev = (set: Set<Listener>) => ({ addListener: (l: Listener) => void set.add(l), removeListener: (l: Listener) => void set.delete(l) });

  const urls = new Map<number, string>([
    [52, "https://github.com/microsoft/playwright"],
    [99, "http://localhost:4173/panel"]
  ]);
  let mode: "about_blank" | "throws" = "about_blank";
  recordTabVisitedUrl(52, "https://github.com/search?q=playwright&type=repositories");
  recordTabVisitedUrl(52, "https://github.com/microsoft/playwright");

  (globalThis as { chrome?: unknown }).chrome = {
    runtime: {},
    tabs: {
      get: async (tabId: number) => ({ id: tabId, url: urls.get(tabId) ?? "about:blank", title: urls.get(tabId) ?? "", status: "complete" }),
      update: async (tabId: number, props: { url?: string }) => {
        if (props.url) urls.set(tabId, props.url);
        return { id: tabId, url: urls.get(tabId), title: urls.get(tabId), status: "complete" };
      },
      goBack: async (tabId: number) => {
        if (mode === "throws") throw new Error("Cannot find a next page in history.");
        urls.set(tabId, "about:blank");
        for (const l of listeners.before) l({ tabId, frameId: 0, url: "about:blank" });
        for (const l of listeners.committed) l({ tabId, frameId: 0, url: "about:blank", documentId: "doc-blank" });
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
    // 1) goBack lands on about:blank -> recovers cleanly via prior automatable URL.
    const recovered = await runBrowserActionCommand({
      action: { commandId: "cmd-back-blank", actionType: "web-automation.back", parameters: {}, tabId: 52 },
      attachTabForRecording: async () => undefined,
      captureEnvironmentView: async (id) => ({
        settled: true,
        context: { url: urls.get(id) ?? "" },
        nodes: [{ ref: "0:list", attributes: { kind: "list" }, actions: ["read_list"] }]
      })
    });
    assert.equal(recovered.result.status, "succeeded");
    assert.equal(recovered.result.url, "https://github.com/search?q=playwright&type=repositories");
    assert.equal(urls.get(52), "https://github.com/search?q=playwright&type=repositories");

    // 2) Unleased command while front activeTabId is FluxIQ's panel with stale unsupportedPageReason still targets automation tab 52.
    recordTabVisitedUrl(52, "https://github.com/microsoft/playwright-mcp");
    urls.set(52, "https://github.com/microsoft/playwright-mcp");
    setAutomationTab(52);
    mode = "throws";
    const fromPanel = await runBrowserActionCommand({
      action: { commandId: "cmd-back-throw", actionType: "web-automation.back", parameters: {} },
      activeTabId: 99,
      ownOrigins: ["http://localhost:4173"],
      unsupportedPageReason: "Browser and extension pages cannot be automated.",
      attachTabForRecording: async () => undefined,
      captureEnvironmentView: async (id) => ({
        settled: true,
        context: { url: urls.get(id) ?? "" },
        nodes: [{ ref: "0:list", attributes: { kind: "list" }, actions: ["read_list"] }]
      })
    });
    assert.equal(fromPanel.tabId, 52);
    assert.equal(fromPanel.result.status, "succeeded");
    assert.equal(fromPanel.result.url, "https://github.com/search?q=playwright&type=repositories");

    // 3) No prior automatable URL and goBack lands on about:blank -> restores beforeUrl without stranding on about:blank.
    forgetTabVisitedUrls(52);
    mode = "about_blank";
    urls.set(52, "https://crates.io/search?q=http");
    const noPrior = await runBrowserActionCommand({
      action: { commandId: "cmd-back-noprior", actionType: "web-automation.back", parameters: {}, tabId: 52 },
      attachTabForRecording: async () => undefined
    });
    assert.equal(noPrior.result.status, "failed");
    assert.equal(urls.get(52), "https://crates.io/search?q=http");
  } finally {
    forgetTabVisitedUrls();
    forgetAutomationTab();
    (globalThis as { chrome?: unknown }).chrome = previous;
  }
});
