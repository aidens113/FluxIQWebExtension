// Coverage of active-page.ts: which tab the extension believes is active, and
// the two paths that change that belief. Selecting a tab must finish on the
// facade's public update path, so a caller that replaced that path still sees
// the selection. Every tab change and removal is handed to the tab recorder with
// the page that was in front before it.

import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { WEB_AUTOMATION_INPUT_IDS } from "@fluxiq-web-extension/domain/client";
import type { ActivityEntry, ConnectionState, EnvironmentView, RecordingState, TabDescriptor } from "../../../shared/protocol";
import { ActivePage, type ActivePageDeps } from "../active-page";
import type { KnownActiveTab } from "../tab-recorder";

type HarnessOptions = {
  recordingState?: RecordingState;
  gatewayState?: ConnectionState;
  failTabRecorder?: boolean;
};

function harness(options: HarnessOptions = {}) {
  const sent: Array<{ type: string; payload: Record<string, unknown> }> = [];
  const attached: number[] = [];
  const activities: Array<{ label: string; tone: ActivityEntry["tone"] | undefined }> = [];
  const updates: chrome.tabs.Tab[] = [];
  const tabChanges: Array<{ tabId: number | undefined; lastActive: KnownActiveTab | undefined; pageTabId: number | undefined }> = [];
  const removals: Array<{ tabId: number; lastActive: KnownActiveTab | undefined }> = [];
  const active: TabDescriptor = { tabId: 5, url: "https://shop.test/" };
  let page: ActivePage | undefined;
  const deps: ActivePageDeps = {
    send: (async (type: string, payload: Record<string, unknown>) => {
      sent.push({ type, payload });
    }) as ActivePageDeps["send"],
    gatewayState: () => options.gatewayState ?? "connected",
    clientId: () => "client-1",
    recordingState: () => options.recordingState ?? "recording",
    attachTabForRecording: async (tabId) => {
      attached.push(tabId);
    },
    activeTab: async () => active,
    allTabs: async () => [active],
    onActivity: (_kind, label, _detail, tone) => {
      activities.push({ label, tone });
    },
    emitStatus: () => undefined,
    updateTab: async (tab) => {
      updates.push(tab);
    },
    noteTabChange: async (tab, lastActive) => {
      tabChanges.push({ tabId: tab.id, lastActive, pageTabId: page?.tabId() });
      if (options.failTabRecorder) throw new Error("recorder failed");
    },
    noteTabRemoved: async (tabId, lastActive) => {
      removals.push({ tabId, lastActive });
      if (options.failTabRecorder) throw new Error("recorder failed");
    }
  };
  page = new ActivePage(deps);
  return { page, sent, attached, activities, updates, tabChanges, removals };
}

function tab(fields: Partial<chrome.tabs.Tab>): chrome.tabs.Tab {
  return fields as chrome.tabs.Tab;
}

test("a tab becoming active is adopted, attached while recording, and published while connected", async () => {
  const h = harness();
  await h.page.handleTabUpdate(tab({ id: 5, active: true, url: "https://shop.test/", title: "Shop", status: "complete" }));
  assert.equal(h.page.tabId(), 5);
  assert.equal(h.page.url(), "https://shop.test/");
  assert.equal(h.page.unsupported(), undefined);
  assert.deepEqual(h.attached, [5]);
  assert.deepEqual(h.activities.map((activity) => activity.label), ["Recording active tab"]);
  assert.deepEqual(h.sent.map((message) => message.type), ["client.state_update", "client.state_update"]);
  assert.equal((h.sent[0]?.payload.metadata as Record<string, unknown>).reason, "tab-updated");

  await h.page.handleTabUpdate(tab({ id: 5, active: true, url: "https://shop.test/", status: "complete" }));
  assert.equal(h.activities.length, 1, "the same tab updating again is not a new active tab");
});

test("an unsupported page is adopted but not attached, and nothing is published while disconnected", async () => {
  const h = harness({ gatewayState: "disconnected" });
  await h.page.handleTabUpdate(tab({ id: 6, active: true, url: "chrome://extensions/" }));
  assert.equal(h.page.tabId(), 6);
  assert.ok(h.page.unsupported(), "a browser page cannot be recorded");
  assert.deepEqual(h.attached, []);
  assert.deepEqual(h.sent, []);
});

test("every tab change reaches the tab recorder with the page in front before it, once this page has moved", async () => {
  const h = harness();
  await h.page.refresh();
  await h.page.handleTabUpdate(tab({ id: 6, active: true, url: "https://shop.test/orders" }));
  await h.page.handleTabUpdate(tab({ id: 7, active: false, url: "https://shop.test/help" }));
  await h.page.handleTabUpdate(tab({ id: 8, active: true, url: "chrome://extensions/" }));
  await h.page.handleTabUpdate(tab({ id: 6, active: true, url: "https://shop.test/orders" }));
  assert.deepEqual(h.tabChanges, [
    { tabId: 6, lastActive: { tabId: 5, url: "https://shop.test/" }, pageTabId: 6 },
    { tabId: 7, lastActive: { tabId: 6, url: "https://shop.test/orders" }, pageTabId: 6 },
    { tabId: 8, lastActive: { tabId: 6, url: "https://shop.test/orders" }, pageTabId: 8 },
    { tabId: 6, lastActive: undefined, pageTabId: 6 }
  ], "a page a recording cannot be in is never handed on as the page in front");
});

test("a removed tab reaches the tab recorder with the page in front", async () => {
  const h = harness();
  await h.page.handleTabUpdate(tab({ id: 6, active: true, url: "https://shop.test/orders" }));
  await h.page.handleTabRemoved(6);
  assert.deepEqual(h.removals, [{ tabId: 6, lastActive: { tabId: 6, url: "https://shop.test/orders" } }]);
});

test("a tab recorder that fails does not stop the page being attached and published", async () => {
  const h = harness({ failTabRecorder: true });
  await h.page.handleTabUpdate(tab({ id: 5, active: true, url: "https://shop.test/", status: "complete" }));
  assert.deepEqual(h.attached, [5]);
  assert.equal(h.sent.length, 2);
  await h.page.handleTabRemoved(5);
  assert.equal(h.removals.length, 1);
});

test("selecting a tab finishes through the facade's update path; an unavailable one is refused", async (t: TestContext) => {
  const h = harness();
  const holder = globalThis as { chrome?: unknown };
  const previous = holder.chrome;
  const tabs = new Map<number, chrome.tabs.Tab>([
    [9, tab({ id: 9, active: false, url: "https://shop.test/checkout" })],
    [10, tab({ id: 10, active: false, url: "chrome://settings/" })]
  ]);
  // `get` is the tab gate reading the tab before it fronts it (`../../tab-gate/`).
  holder.chrome = { tabs: { get: async (tabId: number) => tabs.get(tabId) ?? tab({ id: -1 }), update: async (tabId: number) => tabs.get(tabId) ?? tab({ id: -1 }) } };
  t.after(() => {
    holder.chrome = previous;
  });

  await h.page.select(9);
  assert.equal(h.updates.length, 1);
  assert.equal(h.updates[0]?.id, 9);
  assert.equal(h.updates[0]?.active, true, "the selected tab is reported as active");
  assert.equal(h.page.tabId(), undefined, "state changes only through the update path");

  await assert.rejects(h.page.select(10), /unavailable or unsupported/);
  await assert.rejects(h.page.select(11), /unavailable or unsupported/);
  assert.equal(h.updates.length, 1);
});

test("a finished action's tab and URL replace the last tab event, and a missing value does not", async () => {
  const h = harness();
  await h.page.refresh();
  h.page.noteActionResult(3, "https://shop.test/done");
  assert.equal(h.page.tabId(), 3);
  assert.equal(h.page.url(), "https://shop.test/done");
  h.page.noteActionResult(undefined, "");
  assert.equal(h.page.tabId(), 3);
  assert.equal(h.page.url(), "https://shop.test/done");
});

test("own panel tab having Chrome focus still captures and sends settled web-automation.view via sendBrowserState while non-active handleTabUpdate does not spam captures", async () => {
  const sent: Array<{ type: string; payload: Record<string, unknown> }> = [];
  const wikiUrl = "https://en.wikipedia.org/wiki/Apollo_11";
  const panelTab: TabDescriptor = { tabId: 99, url: "http://127.0.0.1:3000/projects/p1", active: true };
  const wikiTab: TabDescriptor = { tabId: 12, url: wikiUrl, active: false, status: "complete" };
  const capturedFor: number[] = [];
  const deps: ActivePageDeps = {
    send: (async (type: string, payload: Record<string, unknown>) => {
      sent.push({ type, payload });
    }) as ActivePageDeps["send"],
    gatewayState: () => "connected",
    clientId: () => "client-1",
    recordingState: () => "idle",
    attachTabForRecording: async () => undefined,
    activeTab: async () => panelTab,
    allTabs: async () => [wikiTab],
    onActivity: () => undefined,
    emitStatus: () => undefined,
    updateTab: async () => undefined,
    noteTabChange: async () => undefined,
    noteTabRemoved: async () => undefined,
    captureEnvironmentView: async (tabId) => {
      capturedFor.push(tabId);
      return { settled: true, context: { url: wikiUrl }, nodes: [] };
    }
  };
  const page = new ActivePage(deps);
  // Non-active background tab updates record the automation tab without triggering captureEnvironmentView.
  await page.handleTabUpdate(tab({ id: 12, active: false, url: wikiUrl, status: "complete" }));
  assert.deepEqual(capturedFor, []);
  assert.equal(sent.length, 0);

  // Explicit sendBrowserState (e.g. session ready) still captures the tracked automation tab when own panel has focus.
  await page.sendBrowserState();
  assert.deepEqual(capturedFor, [12]);
  const viewUpdates = sent.filter((m) => (m.payload.metadata as Record<string, unknown> | undefined)?.inputId === "web-automation.view");
  assert.equal(viewUpdates.length, 1);
  const stateUpdates = sent.filter((m) => (m.payload.metadata as Record<string, unknown> | undefined)?.inputId === WEB_AUTOMATION_INPUT_IDS.browserState);
  assert.equal(stateUpdates.length, 1);
  assert.equal(stateUpdates[0]!.payload.activeContextId, undefined);
});

test("noteUnsettledView pushes a settled follow-up web-automation.view on tabs.onUpdated complete even while another tab is active", async (t) => {
  const sent: Array<{ type: string; payload: Record<string, unknown> }> = [];
  const wikiUrl = "https://en.wikipedia.org/wiki/Apollo_11";
  const otherTab: TabDescriptor = { tabId: 99, url: "https://other.test/", active: true, status: "complete" };
  let wikiView = { settled: false, context: { url: wikiUrl, loading: "loading" }, nodes: [{ ref: "0:h1", attributes: { tag: "h1", text: "Apollo 11" } }] };
  const deps: ActivePageDeps = {
    send: (async (type: string, payload: Record<string, unknown>) => {
      sent.push({ type, payload });
    }) as ActivePageDeps["send"],
    gatewayState: () => "connected",
    clientId: () => "client-1",
    recordingState: () => "idle",
    attachTabForRecording: async () => undefined,
    activeTab: async () => otherTab,
    allTabs: async () => [otherTab, { tabId: 12, url: wikiUrl, active: false, status: "loading" }],
    onActivity: () => undefined,
    emitStatus: () => undefined,
    updateTab: async () => undefined,
    noteTabChange: async () => undefined,
    noteTabRemoved: async () => undefined,
    captureEnvironmentView: async (tabId) => (tabId === 12 ? wikiView : { settled: true, context: { url: "https://other.test/" }, nodes: [] }),
    settledViewPollMs: 50,
    settledViewQuietMs: 50
  };
  const page = new ActivePage(deps);
  t.after(() => page.dispose());

  page.noteUnsettledView(12);
  wikiView = { settled: true, context: { url: wikiUrl, loading: "" }, nodes: [{ ref: "0:h1", attributes: { tag: "h1", text: "Apollo 11" } }] };
  await page.handleTabUpdate(tab({ id: 12, active: false, url: wikiUrl, status: "complete" }));

  const settledViews = sent
    .filter((m) => (m.payload.metadata as Record<string, unknown> | undefined)?.inputId === "web-automation.view")
    .map((m) => (m.payload.state as Record<string, unknown> | undefined)?.view as { settled?: boolean; context?: { url?: string } } | undefined)
    .filter((v) => v?.context?.url === wikiUrl && v?.settled === true);
  assert.equal(settledViews.length, 1);
});

test("noteUnsettledView promotes and pushes a quiet painted DOM when subresources keep readyState loading", async (t) => {
  const sent: Array<{ type: string; payload: Record<string, unknown> }> = [];
  const wikiUrl = "https://en.wikipedia.org/wiki/Moon";
  const paintedView = {
    settled: false,
    context: { url: wikiUrl, title: "Moon - Wikipedia", loading: "loading" },
    nodes: [{ ref: "0:n1", attributes: { tag: "h1", text: "Moon" } }]
  };
  const deps: ActivePageDeps = {
    send: (async (type: string, payload: Record<string, unknown>) => {
      sent.push({ type, payload });
    }) as ActivePageDeps["send"],
    gatewayState: () => "connected",
    clientId: () => "client-1",
    recordingState: () => "idle",
    attachTabForRecording: async () => undefined,
    activeTab: async () => undefined,
    allTabs: async () => [{ tabId: 15, url: wikiUrl, active: true, status: "loading" }],
    onActivity: () => undefined,
    emitStatus: () => undefined,
    updateTab: async () => undefined,
    noteTabChange: async () => undefined,
    noteTabRemoved: async () => undefined,
    captureEnvironmentView: async () => paintedView,
    settledViewPollMs: 5,
    settledViewQuietMs: 10
  };
  const page = new ActivePage(deps);
  t.after(() => page.dispose());

  page.noteUnsettledView(15);
  await new Promise((resolve) => setTimeout(resolve, 60));

  const viewUpdates = sent.filter((m) => (m.payload.metadata as Record<string, unknown> | undefined)?.inputId === "web-automation.view");
  assert.equal(viewUpdates.length, 1);
  const pushedView = (viewUpdates[0]!.payload.state as Record<string, unknown>).view as { settled: boolean; context?: Record<string, string> };
  assert.equal(pushedView.settled, true);
  assert.equal(pushedView.context?.loading, undefined);
  assert.equal(pushedView.context?.title, "Moon - Wikipedia");
});

test("noteUnsettledView waits >= 2000ms by default, issues at most one follow-up check, and never overlaps slow captures", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_000 });
  const wikiUrl = "https://en.wikipedia.org/wiki/Apollo_11";
  let calls = 0;
  let releasePendingReply: (() => void) | undefined;
  let pendingInContent = false;
  let tabStatus: "loading" | "complete" = "loading";

  const deps: ActivePageDeps = {
    send: (async () => undefined) as ActivePageDeps["send"],
    gatewayState: () => "connected",
    clientId: () => "client-1",
    recordingState: () => "idle",
    attachTabForRecording: async () => undefined,
    activeTab: async () => ({ tabId: 21, url: wikiUrl, active: true, status: tabStatus }),
    allTabs: async () => [{ tabId: 21, url: wikiUrl, active: true, status: tabStatus }],
    onActivity: () => undefined,
    emitStatus: () => undefined,
    updateTab: async () => undefined,
    noteTabChange: async () => undefined,
    noteTabRemoved: async () => undefined,
    captureEnvironmentView: async () => {
      calls += 1;
      pendingInContent = true;
      if (calls === 1) {
        // Simulates captureMergedEnvironmentView timing out before content script replies.
        return undefined;
      }
      pendingInContent = false;
      return { settled: true, context: { url: wikiUrl }, nodes: [{ ref: "0:h1", attributes: { tag: "h1", text: "Apollo 11" } }] };
    },
    isEnvironmentViewCapturePending: () => pendingInContent,
    awaitPendingEnvironmentViewCapture: () =>
      pendingInContent
        ? new Promise<void>((resolve) => {
          releasePendingReply = () => {
            pendingInContent = false;
            resolve();
          };
        })
        : Promise.resolve()
  };

  const page = new ActivePage(deps);
  t.after(() => page.dispose());

  page.noteUnsettledView(21);
  // Before 2000ms backoff elapses, zero follow-up captures should fire (no 400ms flood).
  t.mock.timers.tick(1_999);
  await Promise.resolve();
  assert.equal(calls, 0);

  // At 2000ms the single follow-up fires and blocks on the unresolved content-script IPC.
  t.mock.timers.tick(1);
  for (let i = 0; i < 6; i += 1) await Promise.resolve();
  assert.equal(calls, 1);

  // Overlapping tabs.onUpdated complete / repeated noteUnsettledView must NOT stack a second capture while content script is still busy.
  tabStatus = "complete";
  const updatePromise = page.handleTabUpdate(tab({ id: 21, active: true, url: wikiUrl, status: "complete" }));
  page.noteUnsettledView(21);
  t.mock.timers.tick(5_000);
  await Promise.resolve();
  assert.equal(calls, 1, "inFlight stays guarded until the content script actually replies");

  // Once the content script replies, no additional timer flood occurs unless a queued tab-complete triggers once.
  releasePendingReply?.();
  await updatePromise;
  for (let i = 0; i < 8; i += 1) await Promise.resolve();
  assert.ok(calls <= 2, `expected bounded non-overlapping checks, saw ${calls}`);
});

test("sendBrowserState suppresses 0-node settled:false stubs, arms noteUnsettledView, and pushes late settled views", async (t) => {
  const sent: Array<{ type: string; payload: Record<string, unknown> }> = [];
  const wikiUrl = "https://en.wikipedia.org/wiki/Apollo_11";
  let currentView: EnvironmentView = {
    settled: false,
    context: { url: wikiUrl, title: "Apollo 11 - Wikipedia", loading: "loading" },
    nodes: []
  };
  let status: "loading" | "complete" = "loading";

  const page = new ActivePage({
    send: (async (type: string, payload: Record<string, unknown>) => {
      sent.push({ type, payload });
    }) as ActivePageDeps["send"],
    gatewayState: () => "connected",
    clientId: () => "client-1",
    recordingState: () => "idle",
    attachTabForRecording: async () => undefined,
    activeTab: async () => ({ tabId: 33, url: wikiUrl, active: true, status }),
    allTabs: async () => [{ tabId: 33, url: wikiUrl, active: true, status }],
    onActivity: () => undefined,
    emitStatus: () => undefined,
    updateTab: async () => undefined,
    noteTabChange: async () => undefined,
    noteTabRemoved: async () => undefined,
    captureEnvironmentView: async () => currentView,
    settledViewPollMs: 60_000,
    settledViewQuietMs: 60_000
  });
  t.after(() => page.dispose());

  await page.sendBrowserState();
  const initialViewPushes = sent.filter((m) => (m.payload.metadata as Record<string, unknown> | undefined)?.inputId === "web-automation.view");
  assert.equal(initialViewPushes.length, 0, "0-node unsettled loading stub must not overwrite Core store");

  const settledLateView: EnvironmentView = {
    settled: true,
    context: { url: wikiUrl, title: "Apollo 11 - Wikipedia" },
    nodes: [{ ref: "0:h1", attributes: { kind: "heading", tag: "h1", text: "Apollo 11" } }]
  };
  await page.noteObservedEnvironmentView(33, settledLateView);

  const latePushes = sent.filter((m) => (m.payload.metadata as Record<string, unknown> | undefined)?.inputId === "web-automation.view");
  assert.equal(latePushes.length, 1);
  assert.deepEqual((latePushes[0]!.payload.state as Record<string, unknown>).view, settledLateView);

  // Calling again after tab settled does not spam duplicate client.state_update pushes.
  status = "complete";
  currentView = settledLateView;
  await page.noteObservedEnvironmentView(33, settledLateView);
  assert.equal(sent.filter((m) => (m.payload.metadata as Record<string, unknown> | undefined)?.inputId === "web-automation.view").length, 1);
});

test("repeated noteUnsettledView preserves active timer and checkSettledView reschedules when skipped on concurrent capture", async (t) => {
  const sent: Array<{ type: string; payload: Record<string, unknown> }> = [];
  let captureCount = 0;
  let releaseExternal!: () => void;
  let externalPending = true;
  const externalPromise = new Promise<void>((resolve) => {
    releaseExternal = () => {
      externalPending = false;
      resolve();
    };
  });
  const settledView: EnvironmentView = {
    settled: true,
    context: { url: "https://en.wikipedia.org/wiki/Apollo_11", title: "Apollo 11" },
    nodes: [{ ref: "0:h1", attributes: { kind: "heading", tag: "h1", text: "Apollo 11" } }]
  };
  const page = new ActivePage({
    send: (async (type: string, payload: Record<string, unknown>) => {
      sent.push({ type, payload });
    }) as ActivePageDeps["send"],
    gatewayState: () => "connected",
    clientId: () => "client-1",
    recordingState: () => "recording",
    attachTabForRecording: async () => undefined,
    activeTab: async () => ({ tabId: 44, url: "https://en.wikipedia.org/wiki/Apollo_11" }),
    allTabs: async () => [{ tabId: 44, url: "https://en.wikipedia.org/wiki/Apollo_11", status: "loading" }],
    onActivity: () => undefined,
    emitStatus: () => undefined,
    updateTab: async () => undefined,
    noteTabChange: async () => undefined,
    noteTabRemoved: async () => undefined,
    isEnvironmentViewCapturePending: (tabId) => tabId === 44 && externalPending,
    awaitPendingEnvironmentViewCapture: async () => externalPromise,
    captureEnvironmentView: async () => {
      captureCount += 1;
      return settledView;
    },
    settledViewPollMs: 15,
    settledViewQuietMs: 5
  });
  t.after(() => page.dispose());

  page.noteUnsettledView(44);
  await new Promise((r) => setTimeout(r, 8));
  // Calling noteUnsettledView again before the first poll fires must NOT reset/cancel the active watch timer.
  page.noteUnsettledView(44);
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(captureCount, 0, "poll waits when concurrent external capture is in flight");

  releaseExternal();
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(captureCount, 1, "rescheduled poll runs once the concurrent capture finishes");
  const pushed = sent.filter((m) => (m.payload.metadata as Record<string, unknown> | undefined)?.inputId === "web-automation.view");
  assert.equal(pushed.length, 1);
});

test("noteObservedEnvironmentView promotes quiet painted onLateView views with passive loading to settled: true", async (t) => {
  const sent: Array<{ type: string; payload: Record<string, unknown> }> = [];
  const page = new ActivePage({
    send: (async (type: string, payload: Record<string, unknown>) => {
      sent.push({ type, payload });
    }) as ActivePageDeps["send"],
    gatewayState: () => "connected",
    clientId: () => "client-1",
    recordingState: () => "recording",
    attachTabForRecording: async () => undefined,
    activeTab: async () => ({ tabId: 55, url: "https://en.wikipedia.org/wiki/Apollo_11" }),
    allTabs: async () => [{ tabId: 55, url: "https://en.wikipedia.org/wiki/Apollo_11", status: "loading" }],
    onActivity: () => undefined,
    emitStatus: () => undefined,
    updateTab: async () => undefined,
    noteTabChange: async () => undefined,
    noteTabRemoved: async () => undefined,
    captureEnvironmentView: async () => undefined,
    settledViewPollMs: 60_000,
    settledViewQuietMs: 60_000
  });
  t.after(() => page.dispose());

  page.noteUnsettledView(55);
  await page.noteObservedEnvironmentView(55, {
    settled: false,
    context: { url: "https://en.wikipedia.org/wiki/Apollo_11", title: "Apollo 11", loading: "interactive" },
    nodes: [{ ref: "0:h1", attributes: { kind: "heading", tag: "h1", text: "Apollo 11" } }]
  });

  const pushed = sent.filter((m) => (m.payload.metadata as Record<string, unknown> | undefined)?.inputId === "web-automation.view");
  assert.equal(pushed.length, 1);
  assert.deepEqual((pushed[0]!.payload.state as Record<string, unknown>).view, {
    settled: true,
    context: { url: "https://en.wikipedia.org/wiki/Apollo_11", title: "Apollo 11" },
    nodes: [{ ref: "0:h1", attributes: { kind: "heading", tag: "h1", text: "Apollo 11" } }]
  });
});

test("noteObservedEnvironmentView promotes quiet painted views even when wasUnsettled is false", async (t) => {
  const sent: Array<{ type: string; payload: Record<string, unknown> }> = [];
  const page = new ActivePage({
    send: (async (type: string, payload: Record<string, unknown>) => {
      sent.push({ type, payload });
    }) as ActivePageDeps["send"],
    gatewayState: () => "connected",
    clientId: () => "client-1",
    recordingState: () => "recording",
    attachTabForRecording: async () => undefined,
    activeTab: async () => ({ tabId: 56, url: "https://en.wikipedia.org/wiki/Apollo_11" }),
    allTabs: async () => [{ tabId: 56, url: "https://en.wikipedia.org/wiki/Apollo_11", status: "loading" }],
    onActivity: () => undefined,
    emitStatus: () => undefined,
    updateTab: async () => undefined,
    noteTabChange: async () => undefined,
    noteTabRemoved: async () => undefined,
    captureEnvironmentView: async () => undefined,
    settledViewPollMs: 60_000,
    settledViewQuietMs: 60_000
  });
  t.after(() => page.dispose());

  await page.noteObservedEnvironmentView(56, {
    settled: false,
    context: { url: "https://en.wikipedia.org/wiki/Apollo_11", title: "Apollo 11", loading: "interactive" },
    nodes: [{ ref: "0:h1", attributes: { kind: "heading", tag: "h1", text: "Apollo 11" } }]
  });

  const pushed = sent.filter((m) => (m.payload.metadata as Record<string, unknown> | undefined)?.inputId === "web-automation.view");
  assert.equal(pushed.length, 1);
  assert.deepEqual((pushed[0]!.payload.state as Record<string, unknown>).view, {
    settled: true,
    context: { url: "https://en.wikipedia.org/wiki/Apollo_11", title: "Apollo 11" },
    nodes: [{ ref: "0:h1", attributes: { kind: "heading", tag: "h1", text: "Apollo 11" } }]
  });
});

test("handleTabUpdate coalesces rapid loading/title/url bursts on the active tab and never captures for non-active tabs", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 10_000 });
  const sent: Array<{ type: string; payload: Record<string, unknown> }> = [];
  const capturedFor: number[] = [];
  const amazonUrl = "https://www.amazon.test/s?k=keyboard";
  const page = new ActivePage({
    send: (async (type: string, payload: Record<string, unknown>) => {
      sent.push({ type, payload });
    }) as ActivePageDeps["send"],
    gatewayState: () => "connected",
    clientId: () => "client-1",
    recordingState: () => "idle",
    attachTabForRecording: async () => undefined,
    activeTab: async () => ({ tabId: 10, url: amazonUrl, active: true, status: "complete" }),
    allTabs: async () => [
      { tabId: 10, url: amazonUrl, active: true, status: "complete" },
      { tabId: 11, url: "https://mail.test/", active: false, status: "complete" }
    ],
    onActivity: () => undefined,
    emitStatus: () => undefined,
    updateTab: async () => undefined,
    noteTabChange: async () => undefined,
    noteTabRemoved: async () => undefined,
    captureEnvironmentView: async (tabId) => {
      capturedFor.push(tabId);
      return { settled: true, context: { url: amazonUrl, title: "Amazon Search" }, nodes: [{ ref: "0:1", attributes: { tag: "h1", text: "Results" } }] };
    },
    tabUpdateDebounceMs: 200,
    loadingViewDebounceMs: 500
  });
  t.after(() => page.dispose());

  // Rapid loading/title/url flutter on the active tab triggers zero synchronous DOM captures.
  await page.handleTabUpdate(tab({ id: 10, active: true, url: amazonUrl, status: "loading" }));
  await page.handleTabUpdate(tab({ id: 10, active: true, url: amazonUrl, title: "Amazon", status: "loading" }));
  await page.handleTabUpdate(tab({ id: 10, active: true, url: `${amazonUrl}&ref=nb`, title: "Amazon Search", status: "loading" }));
  assert.deepEqual(capturedFor, []);

  // Non-active background tab updates never trigger sendBrowserState / captureEnvironmentView.
  await page.handleTabUpdate(tab({ id: 11, active: false, url: "https://mail.test/inbox", title: "Inbox (2)", status: "complete" }));
  assert.deepEqual(capturedFor, []);

  // Rapid complete + title flutter coalesces into a single EnvironmentView capture.
  await page.handleTabUpdate(tab({ id: 10, active: true, url: amazonUrl, title: "Amazon Search", status: "complete" }));
  await page.handleTabUpdate(tab({ id: 10, active: true, url: amazonUrl, title: "Amazon Search - Keyboard", status: "complete" }));
  assert.deepEqual(capturedFor, []);

  t.mock.timers.tick(199);
  await Promise.resolve();
  assert.deepEqual(capturedFor, []);

  t.mock.timers.tick(1);
  for (let i = 0; i < 20; i += 1) await Promise.resolve();
  assert.deepEqual(capturedFor, [10]);
  const viewUpdates = sent.filter((m) => (m.payload.metadata as Record<string, unknown> | undefined)?.inputId === "web-automation.view");
  assert.equal(viewUpdates.length, 1);
});

test("heartbeat skips re-capturing an already settled tab, deduplicates identical views by digest, and re-sends on change or new session", async (t) => {
  const sent: Array<{ type: string; payload: Record<string, unknown> }> = [];
  let captures = 0;
  let currentUrl = "https://www.amazon.test/s?k=keyboard";
  let currentTitle = "Keyboards";
  const page = new ActivePage({
    send: (async (type: string, payload: Record<string, unknown>) => {
      sent.push({ type, payload });
    }) as ActivePageDeps["send"],
    gatewayState: () => "connected",
    clientId: () => "client-1",
    recordingState: () => "idle",
    attachTabForRecording: async () => undefined,
    activeTab: async () => ({ tabId: 20, url: currentUrl, active: true, status: "complete" }),
    allTabs: async () => [{ tabId: 20, url: currentUrl, active: true, status: "complete" }],
    onActivity: () => undefined,
    emitStatus: () => undefined,
    updateTab: async () => undefined,
    noteTabChange: async () => undefined,
    noteTabRemoved: async () => undefined,
    captureEnvironmentView: async () => {
      captures += 1;
      return {
        settled: true,
        context: { url: currentUrl, title: currentTitle },
        nodes: [{ ref: "0:1", attributes: { tag: "h1", text: currentTitle } }]
      };
    }
  });
  t.after(() => page.dispose());

  // Initial send captures and pushes once.
  await page.sendBrowserState();
  assert.equal(captures, 1);
  assert.equal(sent.filter((m) => (m.payload.metadata as Record<string, unknown> | undefined)?.inputId === "web-automation.view").length, 1);

  // Subsequent 20s heartbeats send lightweight tab presence only, with zero captureEnvironmentView calls.
  await page.sendBrowserState(undefined, { reason: "heartbeat" });
  await page.sendBrowserState(undefined, { reason: "heartbeat" });
  assert.equal(captures, 1);
  assert.equal(sent.filter((m) => (m.payload.metadata as Record<string, unknown> | undefined)?.inputId === "web-automation.view").length, 1);
  assert.equal(sent.filter((m) => (m.payload.metadata as Record<string, unknown> | undefined)?.inputId === WEB_AUTOMATION_INPUT_IDS.browserState).length, 3);

  // Non-heartbeat capture with identical view content is deduplicated by digest and not re-sent over WebSocket.
  await page.sendBrowserState();
  assert.equal(captures, 2);
  assert.equal(sent.filter((m) => (m.payload.metadata as Record<string, unknown> | undefined)?.inputId === "web-automation.view").length, 1);

  // When page content changes, the new digest pushes a fresh web-automation.view.
  currentTitle = "Mechanical Keyboards";
  await page.sendBrowserState();
  assert.equal(captures, 3);
  assert.equal(sent.filter((m) => (m.payload.metadata as Record<string, unknown> | undefined)?.inputId === "web-automation.view").length, 2);

  // When URL changes, heartbeat captures again.
  currentUrl = "https://www.amazon.test/s?k=mouse";
  currentTitle = "Mice";
  await page.sendBrowserState(undefined, { reason: "heartbeat" });
  assert.equal(captures, 4);
  assert.equal(sent.filter((m) => (m.payload.metadata as Record<string, unknown> | undefined)?.inputId === "web-automation.view").length, 3);

  // After a reconnect (`resetSentViews`), the fresh session receives the view again.
  page.resetSentViews();
  await page.sendBrowserState();
  assert.equal(captures, 5);
  assert.equal(sent.filter((m) => (m.payload.metadata as Record<string, unknown> | undefined)?.inputId === "web-automation.view").length, 4);
});

test("background captureEnvironmentView pushes are skipped while an action command is in flight on that tab", async (t) => {
  const sent: Array<{ type: string; payload: Record<string, unknown> }> = [];
  let captures = 0;
  let actionRunning = true;
  const pageUrl = "https://www.amazon.test/dp/B001";
  const page = new ActivePage({
    send: (async (type: string, payload: Record<string, unknown>) => {
      sent.push({ type, payload });
    }) as ActivePageDeps["send"],
    gatewayState: () => "connected",
    clientId: () => "client-1",
    recordingState: () => "idle",
    attachTabForRecording: async () => undefined,
    activeTab: async () => ({ tabId: 30, url: pageUrl, active: true, status: "complete" }),
    allTabs: async () => [{ tabId: 30, url: pageUrl, active: true, status: "complete" }],
    onActivity: () => undefined,
    emitStatus: () => undefined,
    updateTab: async () => undefined,
    noteTabChange: async () => undefined,
    noteTabRemoved: async () => undefined,
    isActionInFlight: (tabId) => actionRunning && tabId === 30,
    captureEnvironmentView: async () => {
      captures += 1;
      return { settled: true, context: { url: pageUrl }, nodes: [{ ref: "0:1", attributes: { tag: "h1", text: "Product" } }] };
    },
    tabUpdateDebounceMs: 0
  });
  t.after(() => page.dispose());

  await page.handleTabUpdate(tab({ id: 30, active: true, url: pageUrl, status: "complete" }));
  await page.sendBrowserState(undefined, { reason: "heartbeat" });
  assert.equal(captures, 0);
  assert.equal(sent.filter((m) => (m.payload.metadata as Record<string, unknown> | undefined)?.inputId === "web-automation.view").length, 0);

  // Once the action finishes and reports its settled view, heartbeats stay quiet too.
  actionRunning = false;
  await page.noteObservedEnvironmentView(30, {
    settled: true,
    context: { url: pageUrl },
    nodes: [{ ref: "0:1", attributes: { tag: "h1", text: "Product" } }]
  });
  await page.sendBrowserState(undefined, { reason: "heartbeat" });
  assert.equal(captures, 0);
});
