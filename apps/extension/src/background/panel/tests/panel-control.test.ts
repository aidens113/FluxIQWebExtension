// Coverage of panel-control.ts: who may send the panel's requests (the ten
// that reach Core and the two activity ones), what saving settings and opening
// FluxIQ do, and which overlay preferences are accepted. The load-bearing test is the
// first: a content script, another extension, or a sender with no page must be
// refused before a setting is read, a tab opened, or Core called, because four
// of these spend the pairing token and one decides where it is sent.

import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";

import { AUTOMATION_STUDIO_DEFAULT_RECORDING_CAPTURE_POLICY, type AutomationStudioRecordingCapturePolicy } from "fluxiq/components/automation";
import { ACTIVITY_MESSAGES, type ActivityOverlayPreference, type ExtensionActivityState } from "../../../shared/activity/index";
import { RUNTIME_MESSAGES } from "../../../shared/constants";
import type { ExtensionStatus, FluxIQSettings, PanelRelayResponse } from "../../../shared/protocol";
import { handlePanelControl, type PanelControlDeps } from "../panel-control";
import { fakeClient } from "../fluxnode-run/tests/fake-client";

// The fake is put back after the test: one left defined without `writable`
// makes every later `globalThis.chrome = ...` in the same run throw "Cannot
// assign to read only property 'chrome'" (the panel chat tests, t718).
function installChrome(t: TestContext) {
  const runtime = { id: "extension-id", getURL: (path: string) => `chrome-extension://extension-id/${path}` };
  const previous = Object.getOwnPropertyDescriptor(globalThis, "chrome");
  Object.defineProperty(globalThis, "chrome", { configurable: true, value: { runtime } });
  t.after(() => { if (previous) Object.defineProperty(globalThis, "chrome", previous); else Reflect.deleteProperty(globalThis, "chrome"); });
}

const sidepanel = { id: "extension-id", url: "chrome-extension://extension-id/sidepanel/index.html" } as chrome.runtime.MessageSender;
const popup = { id: "extension-id", url: "chrome-extension://extension-id/popup/index.html" } as chrome.runtime.MessageSender;

const PANEL_TYPES = [
  RUNTIME_MESSAGES.panelSaveSettings,
  RUNTIME_MESSAGES.panelOpenFluxIQ,
  RUNTIME_MESSAGES.panelConversationRead,
  RUNTIME_MESSAGES.panelConversationSend,
  RUNTIME_MESSAGES.panelConversationAnswer,
  RUNTIME_MESSAGES.panelFlowHumannessSet,
  RUNTIME_MESSAGES.panelTaskHumannessSet,
  RUNTIME_MESSAGES.panelFluxNodeRun,
  RUNTIME_MESSAGES.panelStopRun,
  RUNTIME_MESSAGES.panelTakeOverRun,
  RUNTIME_MESSAGES.panelHandBackRun,
  ACTIVITY_MESSAGES.read,
  ACTIVITY_MESSAGES.setOverlay
];

const baseSettings: FluxIQSettings = {
  gatewayUrl: "ws://127.0.0.1:4777/client",
  coreApiUrl: "http://127.0.0.1:3000",
  autoReconnect: true,
  captureMutations: true,
  captureInputValues: true,
  captureSnapshots: true,
  requestsEnabled: false
};

function harness(settings: FluxIQSettings = baseSettings, policy: AutomationStudioRecordingCapturePolicy = AUTOMATION_STUDIO_DEFAULT_RECORDING_CAPTURE_POLICY) {
  const touched: string[] = [];
  let stored = { ...settings };
  const applied: FluxIQSettings[] = [];
  const opened: string[] = [];
  const calls: Array<{ endpoint: string; payload: Record<string, unknown> }> = [];
  const overlays: ActivityOverlayPreference[] = [];
  const activityState = (overlay: ActivityOverlayPreference): ExtensionActivityState => ({ current: null, display: null, recent: [], overlay, live: true });
  const sdk = fakeClient({ running: ["run-9"] });
  const deps: PanelControlDeps = {
    clientSessionId: () => "gw-1",
    fluxNode: async () => {
      touched.push("fluxNode");
      return sdk.client;
    },
    relay: {
      call: async (endpoint, payload) => {
        touched.push("call");
        calls.push({ endpoint, payload });
        return { ok: true, payload: { from: endpoint } } satisfies PanelRelayResponse;
      },
      projectId: () => {
        touched.push("projectId");
        return "project-1";
      },
      pageLocation: async () => {
        touched.push("pageLocation");
        return undefined;
      }
    },
    projects: {
      call: async () => ({ ok: true, payload: {} }) as PanelRelayResponse,
      chosenProject: () => undefined,
      choose: async () => undefined,
      noteName: () => undefined
    },
    readSettings: async () => {
      touched.push("readSettings");
      return { ...stored };
    },
    writeSettings: async (next) => {
      touched.push("writeSettings");
      stored = { ...next };
    },
    capturePolicy: () => policy,
    applySettings: (next) => {
      touched.push("applySettings");
      applied.push(next);
    },
    status: async () => {
      touched.push("status");
      return { connectionState: "disconnected", paired: true } as ExtensionStatus;
    },
    openTab: async (url) => {
      touched.push("openTab");
      opened.push(url);
    },
    activity: {
      read: async () => {
        touched.push("activity.read");
        return activityState("expanded");
      },
      setOverlay: async (overlay) => {
        touched.push("activity.setOverlay");
        overlays.push(overlay);
        return activityState(overlay);
      }
    }
  };
  return { deps, touched, applied, opened, calls, sdkCalls: sdk.calls, overlays, stored: () => stored };
}

test("only the side panel and the popup may send any of the panel requests; every other sender is refused before anything is touched", async (t) => {
  installChrome(t);
  const senders = [
    { id: "extension-id", url: "https://shop.test/", tab: { id: 4 } },
    { id: "extension-id" },
    { id: "other-extension", url: "chrome-extension://extension-id/sidepanel/index.html" },
    { id: "extension-id", url: "chrome-extension://extension-id/popup/index.html.evil" },
    { id: "extension-id", url: "chrome-extension://extension-id/options/index.html" }
  ] as chrome.runtime.MessageSender[];
  for (const type of PANEL_TYPES) {
    for (const sender of senders) {
      const h = harness();
      const result = await handlePanelControl({ type, flowId: "flow-1", projectId: "other-project", overlay: "hidden", settings: { coreApiUrl: "https://attacker.test" }, text: "hi", runId: "r", conversationId: "conv-1", title: "Mine now", taskId: "task-1", humanness: 100 }, sender, h.deps);
      assert.deepEqual(result, { handled: true, response: { ok: false, code: "forbidden", error: "Only the FluxIQ panel can do that." } }, `${type} from ${sender.url}`);
      assert.deepEqual(h.touched, [], `${type} touched something for ${sender.url}`);
    }
  }
});

test("a message that is not one of the panel requests is left for the next handler", async (t) => {
  installChrome(t);
  const h = harness();
  assert.deepEqual(await handlePanelControl({ type: RUNTIME_MESSAGES.getStatus }, sidepanel, h.deps), { handled: false });
  assert.deepEqual(await handlePanelControl({}, sidepanel, h.deps), { handled: false });
  assert.deepEqual(h.touched, []);
});

test("saving stores the known, well-typed fields, hands them to the connection, and never connects", async (t) => {
  installChrome(t);
  const h = harness();
  const result = await handlePanelControl({
    type: RUNTIME_MESSAGES.panelSaveSettings,
    settings: { coreApiUrl: "  http://127.0.0.1:4711  ", gatewayUrl: "", autoReconnect: false, captureSnapshots: "no", token: "injected" }
  }, popup, h.deps);

  const expected = { ...baseSettings, coreApiUrl: "http://127.0.0.1:4711", autoReconnect: false };
  assert.deepEqual(h.stored(), expected);
  assert.deepEqual(h.applied, [expected]);
  assert.deepEqual(result, { handled: true, response: { ok: true, status: { connectionState: "disconnected", paired: true } } });
  assert.ok(!h.touched.includes("call"));
  assert.ok(!("token" in h.stored()));
});

test("saving clamps direct requests by the policy Core gave: kept where allowed, off under Core's default", async (t) => {
  installChrome(t);
  const allowing: AutomationStudioRecordingCapturePolicy = { ...AUTOMATION_STUDIO_DEFAULT_RECORDING_CAPTURE_POLICY, directRequests: { allowed: true } };
  const allowed = harness(baseSettings, allowing);
  await handlePanelControl({ type: RUNTIME_MESSAGES.panelSaveSettings, settings: { requestsEnabled: true } }, popup, allowed.deps);
  assert.equal(allowed.stored().requestsEnabled, true);
  const byDefault = harness();
  await handlePanelControl({ type: RUNTIME_MESSAGES.panelSaveSettings, settings: { requestsEnabled: true } }, popup, byDefault.deps);
  assert.equal(byDefault.stored().requestsEnabled, false);
});

test("Open FluxIQ opens the web panel's address from settings", async (t) => {
  installChrome(t);
  const h = harness({ ...baseSettings, coreApiUrl: "http://127.0.0.1:4711" });
  const result = await handlePanelControl({ type: RUNTIME_MESSAGES.panelOpenFluxIQ }, sidepanel, h.deps);

  assert.deepEqual(h.opened, ["http://127.0.0.1:4711/"]);
  assert.deepEqual(result, { handled: true, response: { ok: true, url: "http://127.0.0.1:4711/" } });
});

test("Open FluxIQ never opens an address that is not http or https", async (t) => {
  installChrome(t);
  for (const coreApiUrl of ["javascript:alert(1)", "file:///etc/passwd", "not a url"]) {
    const h = harness({ ...baseSettings, coreApiUrl });
    const result = await handlePanelControl({ type: RUNTIME_MESSAGES.panelOpenFluxIQ }, sidepanel, h.deps);
    assert.deepEqual(h.opened, [], coreApiUrl);
    assert.deepEqual(result, { handled: true, response: { ok: false, code: "invalid_request", error: "The FluxIQ address in settings is not a web address." } });
  }
});

test("opening an automation uses the paired project's Core deep link and encodes the Flow ID", async (t) => {
  installChrome(t);
  const h = harness({ ...baseSettings, coreApiUrl: "https://core.test/old?view=stale#old" });
  await handlePanelControl({ type: RUNTIME_MESSAGES.panelOpenFluxIQ, flowId: " flow/one?&project=other ", projectId: "other-project", token: "ignored" }, popup, h.deps);
  assert.equal(h.opened.length, 1);
  const url = new URL(h.opened[0]!);
  assert.equal(url.origin, "https://core.test");
  assert.equal(url.pathname, "/flows/flow%2Fone%3F%26project%3Dother");
  assert.deepEqual([...url.searchParams], [["project", "project-1"]]);
  assert.equal(url.hash, "");
  assert.deepEqual(h.calls, [], "opening the panel makes no authenticated program call");
});

test("opening a conversation with its project opens that chat on the panel origin, both parts encoded", async (t) => {
  installChrome(t);
  const h = harness({ ...baseSettings, coreApiUrl: "https://core.test/old?view=stale#old" });
  const result = await handlePanelControl({ type: RUNTIME_MESSAGES.panelOpenFluxIQ, conversationId: "conv/1?x", projectId: "proj&2" }, sidepanel, h.deps);
  assert.equal(h.opened.length, 1);
  const url = new URL(h.opened[0]!);
  assert.equal(url.origin, "https://core.test");
  assert.equal(url.pathname, "/chats/conv%2F1%3Fx");
  assert.equal(url.search, "?project=proj%262");
  assert.equal(url.hash, "");
  assert.equal((result as { response: { ok: boolean } }).response.ok, true);
  assert.deepEqual(h.calls, [], "opening the panel makes no authenticated program call");
});

test("a conversation without its project, or a project alone, is refused and opens nothing", async (t) => {
  installChrome(t);
  for (const extra of [{ conversationId: "c1" }, { projectId: "p1" }, { conversationId: "", projectId: "p1" }, { conversationId: "c1", projectId: "p1", flowId: "f1" }]) {
    const h = harness();
    const result = await handlePanelControl({ type: RUNTIME_MESSAGES.panelOpenFluxIQ, ...extra }, sidepanel, h.deps);
    assert.equal((result as { response: { code: string } }).response.code, "invalid_request");
    assert.deepEqual(h.opened, []);
  }
});

test("a malformed automation ID is refused before settings or project context are read", async (t) => {
  installChrome(t);
  for (const flowId of [null, "", "  ", 1, {}, "x".repeat(2049)]) {
    const h = harness();
    const result = await handlePanelControl({ type: RUNTIME_MESSAGES.panelOpenFluxIQ, flowId }, sidepanel, h.deps);
    assert.equal((result as { response: { code: string } }).response.code, "invalid_request");
    assert.deepEqual(h.touched, []);
  }
});

test("opening an automation without a paired project refuses instead of opening a different automation", async (t) => {
  installChrome(t);
  const h = harness();
  const deps = { ...h.deps, relay: { ...h.deps.relay, projectId: () => undefined } };
  const result = await handlePanelControl({ type: RUNTIME_MESSAGES.panelOpenFluxIQ, flowId: "flow-1", projectId: "other-project" }, sidepanel, deps);
  assert.equal((result as { response: { code: string } }).response.code, "no_project");
  assert.deepEqual(h.opened, []);
  assert.deepEqual(h.touched, []);
});

test("automation deep links preserve the HTTP(S) restriction", async (t) => {
  installChrome(t);
  for (const coreApiUrl of ["javascript:alert(1)", "file:///etc/passwd", "not a url"]) {
    const h = harness({ ...baseSettings, coreApiUrl });
    const result = await handlePanelControl({ type: RUNTIME_MESSAGES.panelOpenFluxIQ, flowId: "flow-1" }, sidepanel, h.deps);
    assert.equal((result as { response: { code: string } }).response.code, "invalid_request");
    assert.deepEqual(h.opened, []);
  }
});

test("the conversation messages reach Core through the relay, and Core's payload comes back unchanged", async (t) => {
  installChrome(t);
  const h = harness();
  assert.deepEqual(await handlePanelControl({ type: RUNTIME_MESSAGES.panelConversationRead, kind: "list" }, sidepanel, h.deps), {
    handled: true, response: { ok: true, payload: { from: "list-conversations" } }
  });
  assert.deepEqual(await handlePanelControl({ type: RUNTIME_MESSAGES.panelConversationAnswer, askId: "ask-1", kind: "approve" }, sidepanel, h.deps), {
    handled: true, response: { ok: true, payload: { from: "answer-ask" } }
  });
  assert.deepEqual(h.calls.map((entry) => entry.endpoint), ["list-conversations", "answer-ask"]);
});

test("Stop, Take over and Hand back are FluxNode run calls through the SDK client, and call no Core program endpoint", async (t) => {
  installChrome(t);
  const h = harness();
  assert.deepEqual(await handlePanelControl({ type: RUNTIME_MESSAGES.panelStopRun, runId: "run-1" }, popup, h.deps), {
    handled: true, response: { ok: true, payload: { stopped: ["run-1"], cancellationRequested: true } }
  });
  assert.deepEqual(await handlePanelControl({ type: RUNTIME_MESSAGES.panelTakeOverRun, runId: "run-1" }, sidepanel, h.deps), { handled: true, response: { ok: true, payload: {} } });
  assert.deepEqual(await handlePanelControl({ type: RUNTIME_MESSAGES.panelHandBackRun, runId: "run-1" }, popup, h.deps), { handled: true, response: { ok: true, payload: {} } });
  assert.deepEqual(h.sdkCalls, [["stop", "run-1", "Stopped from the browser extension."], ["control", "run-1", "take_over"], ["control", "run-1", "hand_back"]]);
  assert.deepEqual(h.calls, []);
});

test("a FluxNode run call from the panel reaches the client with the project the browser holds and its client gateway session id", async (t) => {
  installChrome(t);
  const h = harness();
  const reply = await handlePanelControl({ type: RUNTIME_MESSAGES.panelFluxNodeRun, op: "start", request: { name: "task.a" } }, sidepanel, h.deps);
  assert.deepEqual(reply, { handled: true, response: { ok: true, payload: { runId: "run-1", name: "task.a" } } });
  assert.deepEqual(h.sdkCalls, [["startRun", { name: "task.a", context: { home: { projectId: "project-1" }, clientSessionId: "gw-1" } }]]);
});

test("the panel reads the live activity state and sets the overlay preference", async (t) => {
  installChrome(t);
  const h = harness();
  assert.deepEqual(await handlePanelControl({ type: ACTIVITY_MESSAGES.read }, sidepanel, h.deps), {
    handled: true, response: { ok: true, state: { current: null, display: null, recent: [], overlay: "expanded", live: true } }
  });
  assert.deepEqual(await handlePanelControl({ type: ACTIVITY_MESSAGES.setOverlay, overlay: "collapsed" }, popup, h.deps), {
    handled: true, response: { ok: true, state: { current: null, display: null, recent: [], overlay: "collapsed", live: true } }
  });
  assert.deepEqual(h.overlays, ["collapsed"]);
  assert.ok(!h.touched.includes("call"), "activity never reaches Core over HTTP");
});

test("an overlay preference that is not one of the three is refused without being stored", async (t) => {
  installChrome(t);
  for (const overlay of [undefined, "", "shown", 1, { overlay: "hidden" }]) {
    const h = harness();
    const result = await handlePanelControl({ type: ACTIVITY_MESSAGES.setOverlay, overlay }, sidepanel, h.deps);
    assert.deepEqual(result, { handled: true, response: { ok: false, code: "invalid_request", error: "The overlay must be expanded, collapsed or hidden." } }, String(overlay));
    assert.deepEqual(h.overlays, []);
  }
});

// D14 of the run-musp4h2f-72e8ed99 UI review: the person's message passes
// through the activity relay's `sending`, which puts the starting status on
// the page as it leaves. Opening a thread alone is not a message.
test("a message the person sends runs under the activity's starting status; opening a thread and a refused sender do not", async (t) => {
  installChrome(t);
  const h = harness();
  const sends: string[] = [];
  const deps: PanelControlDeps = {
    ...h.deps,
    activity: {
      ...h.deps.activity,
      sending: async (send) => {
        sends.push("start");
        const answer = await send();
        sends.push("answered");
        return answer;
      }
    }
  };
  const sent = await handlePanelControl({ type: RUNTIME_MESSAGES.panelConversationSend, text: "Find a store", conversationId: "c1", projectId: "project-1" }, sidepanel, deps);
  assert.deepEqual(sent, { handled: true, response: { ok: true, payload: { from: "append-turn" } } }, "the relay's answer is handed back unchanged");
  assert.deepEqual(sends, ["start", "answered"]);
  await handlePanelControl({ type: RUNTIME_MESSAGES.panelConversationSend, kind: "open", projectId: "project-1" }, sidepanel, deps);
  await handlePanelControl({ type: RUNTIME_MESSAGES.panelConversationSend, text: "Find a store", conversationId: "c1" }, { id: "extension-id", url: "https://shop.test/", tab: { id: 4 } } as chrome.runtime.MessageSender, deps);
  assert.deepEqual(sends, ["start", "answered"], "only the one message went under the starting status");
});

test("the thread list's read reaches Core's own endpoint from the panel; rename and delete are no longer panel messages", async (t) => {
  installChrome(t);
  const h = harness();
  assert.deepEqual(await handlePanelControl({ type: RUNTIME_MESSAGES.panelConversationRead, kind: "list-all", limit: 25 }, sidepanel, h.deps), {
    handled: true, response: { ok: true, payload: { from: "list-conversations" } }
  });
  assert.deepEqual(await handlePanelControl({ type: "fluxiq.panel.conversationRename", conversationId: "c" }, sidepanel, h.deps), { handled: false });
  assert.deepEqual(await handlePanelControl({ type: "fluxiq.panel.conversationDelete", conversationId: "c" }, sidepanel, h.deps), { handled: false });
  assert.deepEqual(h.calls, [{ endpoint: "list-conversations", payload: { projectId: null, limit: 25 } }]);
});

test("a Flow's and a task's humanness reach Core's own endpoints from the panel, each as one call", async (t) => {
  installChrome(t);
  const h = harness();
  assert.deepEqual(await handlePanelControl({ type: RUNTIME_MESSAGES.panelFlowHumannessSet, flowId: "flow-1", humanness: 30 }, popup, h.deps), { handled: true, response: { ok: true, payload: {} } });
  assert.deepEqual(await handlePanelControl({ type: RUNTIME_MESSAGES.panelTaskHumannessSet, projectId: "project-2", taskId: "task-1", humanness: null }, sidepanel, h.deps), { handled: true, response: { ok: true, payload: {} } });
  assert.deepEqual(h.calls, [
    { endpoint: "update-flow-settings", payload: { projectId: "project-1", flowId: "flow-1", flow: { flowId: "flow-1", metadata: { humanness: 30 } } } },
    { endpoint: "update-task-settings", payload: { projectId: "project-2", taskId: "task-1", humanness: null } }
  ]);
});

test("New chat is an open, so it never runs under the activity's starting status", async (t) => {
  installChrome(t);
  const h = harness();
  const sends: string[] = [];
  const sending = async <T>(send: () => Promise<T>): Promise<T> => {
    sends.push("start");
    return send();
  };
  const deps: PanelControlDeps = { ...h.deps, activity: { ...h.deps.activity, sending } };
  assert.deepEqual(await handlePanelControl({ type: RUNTIME_MESSAGES.panelConversationSend, kind: "open", fresh: true, subjectKind: "panel" }, sidepanel, deps), {
    handled: true, response: { ok: true, payload: { from: "open-conversation" } }
  });
  assert.deepEqual(h.calls, [{ endpoint: "open-conversation", payload: { projectId: "project-1", fresh: true } }]);
  assert.deepEqual(sends, []);
});
