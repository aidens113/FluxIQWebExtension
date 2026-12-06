// Coverage of server-command-channel.ts: where each server message and command
// goes. The load-bearing routes are the ones a mistake would hide -- a refused
// recording start must not fail a healthy socket, a stop or disconnect must
// re-enter through the facade's public method rather than short-cut past it, and
// an action's reply sends a recording confirmation only when it succeeded, naming
// the tab input its own command asked for and carrying that tab without an origin
// or a query.

import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { WEB_AUTOMATION_ACTION_TYPES, WEB_AUTOMATION_INPUT_IDS } from "@fluxiq-web-extension/domain/client";
import type { ClientGatewayTraceResultMetadata } from "fluxiq/client-gateway";
import type {
  ActivityEntry,
  BrowserActionCommand,
  BrowserActionResult,
  BrowserActionType,
  ClientGatewayActionResult,
  ClientGatewayServerMessage,
  FluxIQSession,
  FluxIQSettings,
  RecordingEventPayload,
  ServerCommandPayload
} from "../../../shared/protocol";
import { ProjectFocus, type ProjectAccessEnded, type ProjectFocusRefusal } from "../../projects/index";
import type { TraceCapture } from "../../trace-capture/index";
import type { ActivePage } from "../active-page";
import type { ActiveRecording } from "../active-recording/index";
import type { ContentAttachment } from "../content-attachment";
import { EventSequence } from "../event-sequence";
import type { GatewaySession } from "../gateway-session";
import type { RecordingEvidenceReporter } from "../recording-evidence";
import type { RecordingStartRefusal } from "../recording-start/index";
import { RuntimeStatusTracker } from "../runtime-status";
import { hasPendingEnvironmentViewCapture } from "../environment-view/index";
import { ServerCommandChannel, type ServerCommandChannelDeps } from "../server-command-channel";
import { ACTION_PROGRESS_MESSAGE, type ActionProgressPort } from "../../../shared/action-progress";

function harness(savedSettings: Partial<FluxIQSettings> = {}, extra: Partial<ServerCommandChannelDeps> = {}) {
  const calls: string[] = [];
  const refusals: RecordingStartRefusal[] = [];
  const accepted: Array<[string, string | null | undefined]> = [];
  const stops: boolean[] = [];
  const snapshotLabels: string[] = [];
  const activities: Array<{ label: string; tone: ActivityEntry["tone"] | undefined }> = [];
  const sent: Array<{ type: string; payload: unknown }> = [];
  const activitiesAccepted: unknown[] = [];
  const runtimeStatus = new RuntimeStatusTracker();
  let lastError: string | undefined = "stale error";
  let pageTabId: number | undefined = 3;

  const gateway = {
    noteMessageReceived: () => calls.push("gateway.noteMessageReceived"),
    markFailed: () => calls.push("gateway.markFailed"),
    markSessionReady: () => calls.push("gateway.markSessionReady"),
    flushQueue: async () => {
      calls.push("gateway.flushQueue");
    }
  } as unknown as GatewaySession;
  const recording = {
    noteStartRefusal: (refusal: RecordingStartRefusal) => refusals.push(refusal),
    beginAccepted: async (recordingId: string, projectId?: string | null) => {
      accepted.push([recordingId, projectId]);
    }
  } as unknown as ActiveRecording;
  const page = {
    url: () => "https://shop.test/",
    tabId: () => pageTabId,
    unsupported: () => undefined,
    setTabId: (tabId: number) => {
      calls.push(`page.setTabId ${tabId}`);
      pageTabId = tabId;
    },
    refresh: async () => undefined,
    sendBrowserState: async () => {
      calls.push("page.sendBrowserState");
    },
    noteActionResult: () => undefined
  } as unknown as ActivePage;
  const evidence = {
    captureActiveSnapshot: async (label: string) => {
      snapshotLabels.push(label);
    }
  } as unknown as RecordingEvidenceReporter;

  const deps: ServerCommandChannelDeps = {
    send: (async (type: string, payload: unknown) => {
      sent.push({ type, payload });
    }) as ServerCommandChannelDeps["send"],
    gateway,
    recording,
    page,
    runtimeStatus,
    attachment: {} as ContentAttachment,
    evidence,
    sequence: new EventSequence(),
    session: () => ({ clientId: "client-1" }) as FluxIQSession,
    settings: () => ({ gatewayUrl: "ws://gateway.test", ...savedSettings }) as FluxIQSettings,
    persistSession: async () => {
      calls.push("persistSession");
    },
    captureActionBoundary: async () => undefined,
    setLastError: (message) => {
      lastError = message;
    },
    onActivity: (_kind, label, _detail, tone) => {
      activities.push({ label, tone });
    },
    emitStatus: () => undefined,
    recordEvent: async () => undefined,
    acceptActivity: (activity) => {
      activitiesAccepted.push(activity);
    },
    stopRecording: async (notifyServer) => {
      stops.push(notifyServer);
    },
    disconnect: () => calls.push("facade.disconnect"),
    ...extra
  };

  return {
    channel: new ServerCommandChannel(deps),
    calls,
    refusals,
    accepted,
    stops,
    snapshotLabels,
    activities,
    sent,
    activitiesAccepted,
    runtimeStatus,
    lastError: () => lastError
  };
}

function serverMessage(message: object): ClientGatewayServerMessage {
  return message as ClientGatewayServerMessage;
}

function command(payload: object): ServerCommandPayload {
  return payload as ServerCommandPayload;
}

test("a refused recording start goes to the recording and leaves the socket healthy", async () => {
  const h = harness();
  await h.channel.handleMessage(serverMessage({
    type: "server.error",
    id: "m-1",
    payload: { code: "recording.project_required", message: "Open a project first." }
  }));
  assert.equal(h.refusals.length, 1);
  assert.equal(h.refusals[0]?.reason, "project_not_selected");
  assert.equal(h.lastError(), "Open a project first.");
  assert.equal(h.calls.includes("gateway.markFailed"), false);

  await h.channel.handleMessage(serverMessage({
    type: "server.error",
    id: "m-2",
    payload: { code: "gateway.internal", message: "Gateway fault." }
  }));
  assert.equal(h.refusals.length, 1, "any other server error is not a refusal");
  assert.equal(h.calls.includes("gateway.markFailed"), true);
  assert.equal(h.lastError(), "Gateway fault.");
});

test("stop and disconnect re-enter through the facade; an accepted start goes to the recording", async () => {
  const h = harness();
  await h.channel.handleCommand(command({ command: "stop_recording" }), "m-3");
  assert.deepEqual(h.stops, [false], "a stop FluxIQ sent is not reported back to it");

  await h.channel.handleCommand(command({ command: "disconnect" }), "m-4");
  await h.channel.handleMessage(serverMessage({ type: "server.disconnect", id: "m-5", payload: {} }));
  assert.equal(h.calls.filter((call) => call === "facade.disconnect").length, 2);

  await h.channel.handleCommand(command({ command: "start_recording", recordingId: "recording-1", projectId: "project-1" }), "m-6");
  assert.deepEqual(h.accepted, [["recording-1", "project-1"]]);
});

test("a snapshot command opens a runtime status and closes it as succeeded", async () => {
  const h = harness();
  await h.channel.handleCommand(command({ command: "capture_snapshot" }), "m-7");
  assert.equal(h.snapshotLabels.length, 1);
  const status = h.runtimeStatus.current();
  assert.equal(status.state, "succeeded");
  assert.equal(status.commandId, "m-7");
  assert.equal(status.actionType, "web.dom.capture_snapshot");
  assert.deepEqual(h.activities.map((activity) => activity.tone), ["warning", "success"]);
  assert.equal(h.activities[0]?.label, "Runtime started: Capture snapshot");
  assert.equal(h.lastError(), undefined, "a runtime start clears the previous error");
});

test("a session becoming ready persists it, then publishes browser state before flushing the queue", async () => {
  const h = harness();
  await h.channel.handleSessionReady(serverMessage({
    type: "server.session_ready",
    id: "m-8",
    payload: { sessionId: "session-1", token: "token-1", projectId: "project-1" }
  }) as Extract<ClientGatewayServerMessage, { type: "server.session_ready" }>);
  assert.deepEqual(h.calls, ["persistSession", "gateway.markSessionReady", "page.sendBrowserState", "gateway.flushQueue"]);
  assert.equal(h.activities.at(-1)?.label, "Connected to FluxIQ");
});

test("every ready session, a reconnect's too, tells Core the chosen project once it is ready and before anything else is sent", async () => {
  const focusSent: Array<{ type: string; payload: unknown }> = [];
  const h = harness({}, { announceProjectFocus: async () => {
    h.calls.push("focus.announce");
    await focus.announceHeld();
  } });
  // As the facade wires it: the focus goes out only once the gateway was marked ready.
  const focus = new ProjectFocus({
    send: async (type, payload) => void focusSent.push({ type, payload }),
    connected: () => h.calls.includes("gateway.markSessionReady"),
    chosenProject: () => "project-2"
  });
  const ready = serverMessage({ type: "server.session_ready", id: "m-8", payload: { sessionId: "session-1", token: "token-1" } }) as Extract<ClientGatewayServerMessage, { type: "server.session_ready" }>;
  await h.channel.handleSessionReady(ready);
  await h.channel.handleSessionReady({ ...ready, id: "m-9", payload: { sessionId: "session-2", token: "token-2" } });
  assert.deepEqual(h.calls.slice(0, 5), ["persistSession", "gateway.markSessionReady", "focus.announce", "page.sendBrowserState", "gateway.flushQueue"]);
  assert.deepEqual(focusSent, [
    { type: "client.focus_project", payload: { projectId: "project-2" } },
    { type: "client.focus_project", payload: { projectId: "project-2" } }
  ]);
});

test("a refused project focus is reported and leaves the connection healthy, its error unchanged", async () => {
  const refusals: ProjectFocusRefusal[] = [];
  const h = harness({}, { onProjectFocusRefused: (refusal) => void refusals.push(refusal) });
  await h.channel.handleMessage(serverMessage({
    type: "server.error",
    id: "m-10",
    correlationId: "focus-1",
    payload: { code: "project_focus.refused", message: "The person who paired this browser cannot open that project here.", metadata: { projectId: "project-9" } }
  }));
  assert.deepEqual(refusals, [{ code: "project_focus.refused", message: "The person who paired this browser cannot open that project here.", projectId: "project-9" }]);
  assert.equal(h.calls.includes("gateway.markFailed"), false);
  assert.equal(h.lastError(), "stale error");
  assert.deepEqual(h.refusals, [], "it is not a refused recording start either");
});

test("Core saying the person lost the session's project is handed on, and leaves the connection and its error alone", async () => {
  const notices: ProjectAccessEnded[] = [];
  const h = harness({}, { onProjectAccessEnded: (notice) => void notices.push(notice) });
  await h.channel.handleMessage(serverMessage({
    type: "server.project_access_ended",
    id: "m-11",
    payload: { projectId: "project-9", currentProjectId: null, message: "The person can no longer open this project." }
  }));
  assert.deepEqual(notices, [{ projectId: "project-9", currentProjectId: null, message: "The person can no longer open this project." }]);
  assert.equal(h.calls.includes("gateway.markFailed"), false);
  assert.equal(h.lastError(), "stale error");
});

test("a session becoming ready clears the error an earlier failure or pairing wait left", async () => {
  const h = harness();
  assert.equal(h.lastError(), "stale error");
  await h.channel.handleSessionReady(serverMessage({
    type: "server.session_ready",
    id: "m-9",
    payload: { sessionId: "session-1", token: "token-1" }
  }) as Extract<ClientGatewayServerMessage, { type: "server.session_ready" }>);
  assert.equal(h.lastError(), undefined);
});

test("set_active_tab records the tab before asking the browser to activate it", async (t: TestContext) => {
  const h = harness();
  const updates: Array<[number, string[]]> = [];
  const holder = globalThis as { chrome?: unknown };
  const previous = holder.chrome;
  holder.chrome = {
    tabs: {
      // The tab gate reads the tab before anything else (`../../tab-gate/`).
      get: async (tabId: number) => ({ id: tabId, url: "https://shop.test/" }),
      update: async (tabId: number) => {
        updates.push([tabId, [...h.calls]]);
        return { id: tabId };
      }
    }
  };
  t.after(() => {
    holder.chrome = previous;
  });

  await h.channel.handleMessage(serverMessage({ type: "server.set_active_tab", id: "m-9", payload: { tabId: 11 } }));
  assert.equal(updates.length, 1);
  assert.equal(updates[0]?.[0], 11);
  assert.ok(updates[0]?.[1].includes("page.setTabId 11"), "the page already names the tab when the browser is asked");
});

type ResultReply = { sendActionResult(result: BrowserActionResult, tabId?: number, frameId?: number): Promise<void> };
type SentRecordingEvent = { metadata: { clientKind?: string; inputId?: string; runtimeConfirmation?: boolean }; payload: Record<string, unknown> };

// A command as `execute_action` delivers it. A tab action carries a request, so
// only its status can keep it from being confirmed.
function actionCommand(actionType: BrowserActionType, overrides: Partial<BrowserActionCommand> = {}): BrowserActionCommand {
  return {
    commandId: `c-${actionType}`,
    actionType,
    ...(actionType === "web.browser.tab" ? { tab: { operation: "close" } } : {}),
    ...overrides
  };
}

// Starts the action the way `execute_action` does, then replies on the path the
// runtime router calls with the action's result. The router itself is not run,
// so these rows need no browser.
async function finishAction(
  h: ReturnType<typeof harness>,
  action: BrowserActionCommand,
  result: Partial<BrowserActionResult> = {}
): Promise<SentRecordingEvent[]> {
  h.runtimeStatus.startAction(action);
  await (h.channel as unknown as ResultReply).sendActionResult({
    commandId: action.commandId,
    actionType: action.actionType,
    status: "succeeded",
    validation: { status: "none", reason: "not-yet-validated" },
    startedAt: 100,
    finishedAt: 150,
    element: { tagName: "input", selector: "#field", value: "entered" },
    ...result
  }, 3, 0);
  return h.sent.filter((message) => message.type === "client.recording_event").map((message) => message.payload as SentRecordingEvent);
}

test("an action that did not succeed replies with its result and sends no recording confirmation", async () => {
  for (const actionType of WEB_AUTOMATION_ACTION_TYPES) {
    for (const status of ["failed", "timed_out"] as const) {
      const h = harness();
      const confirmations = await finishAction(h, actionCommand(actionType), { status });
      assert.equal(h.sent.filter((message) => message.type === "client.action_result").length, 1, `${actionType}, ${status}: the result is sent`);
      assert.deepEqual(confirmations, [], `${actionType}, ${status}`);
    }
  }
});

test("a succeeded upload, tab switch or tab close is confirmed once, after its result, with no value", async () => {
  const rows: Array<[label: string, action: BrowserActionCommand, url: string, clientKind: string, inputId: string, tab: object | undefined]> = [
    ["an upload", actionCommand("web.dom.upload"), "https://shop.test/upload?token=abc", "dom.change", WEB_AUTOMATION_INPUT_IDS.filesChosen, undefined],
    [
      "a switch",
      actionCommand("web.browser.tab", { tab: { operation: "switch", urlPath: "/details" } }),
      "https://shop.test:8443/details?token=abc#top",
      "browser.tab",
      WEB_AUTOMATION_INPUT_IDS.tabSwitched,
      { operation: "switch", urlPath: "/details" }
    ],
    [
      "a close",
      actionCommand("web.browser.tab", { tab: { operation: "close" } }),
      "https://shop.test/list?token=abc",
      "browser.tab",
      WEB_AUTOMATION_INPUT_IDS.tabClosed,
      { operation: "close" }
    ]
  ];
  for (const [label, action, url, clientKind, inputId, tab] of rows) {
    const h = harness();
    const confirmations = await finishAction(h, action, { url });
    assert.deepEqual(h.sent.map((message) => message.type), ["client.action_result", "client.recording_event"], label);
    const [confirmation] = confirmations;
    assert.equal(confirmation?.metadata.inputId, inputId, label);
    assert.equal(confirmation?.metadata.clientKind, clientKind, label);
    assert.equal(confirmation?.metadata.runtimeConfirmation, true, label);
    assert.equal("inputValue" in (confirmation?.payload ?? {}), false, `${label}: no inputValue member`);
    if (tab === undefined) {
      assert.equal("tab" in (confirmation?.payload ?? {}), false, `${label}: no tab member`);
      continue;
    }
    // The stored payload's tab, in the recorded shape: no origin, port, query or fragment.
    assert.deepEqual(confirmation?.payload.tab, tab, label);
    assert.doesNotMatch(JSON.stringify(confirmation?.payload.tab), /shop\.test|8443|token|[?#]/u, label);
  }
});

test("a tab result is confirmed only with the request its own command started with", async () => {
  const h = harness();
  h.runtimeStatus.startAction(actionCommand("web.browser.tab", { commandId: "c-close", tab: { operation: "close" } }));
  await (h.channel as unknown as ResultReply).sendActionResult({
    commandId: "c-late",
    actionType: "web.browser.tab",
    status: "succeeded",
    validation: { status: "none", reason: "not-yet-validated" },
    startedAt: 100,
    finishedAt: 150
  }, 3);
  assert.deepEqual(h.sent.map((message) => message.type), ["client.action_result"], "another command's close is not this result's operation");
});

test("server.activity goes to the activity relay and nothing else: no status, no reply, no error", async () => {
  const h = harness();
  const payload = {
    activityId: "build-1",
    sequence: 4,
    subject: { kind: "build", id: "build-1", projectId: "project-1" },
    phase: "exploring",
    label: "Looking at the page",
    at: "2026-09-29T00:00:00.000Z"
  };
  await h.channel.handleMessage(serverMessage({ type: "server.activity", id: "m-9", payload }));
  assert.deepEqual(h.activitiesAccepted, [payload]);
  assert.deepEqual(h.calls, ["gateway.noteMessageReceived"]);
  assert.deepEqual(h.sent, []);
  assert.deepEqual(h.activities, []);
  assert.equal(h.lastError(), "stale error");
  assert.equal(h.runtimeStatus.current().state, "idle");
});

// The trace path: a command Core
// marked traced (`metadata.trace.artifacts === true` on the raw
// `server.execute_action`) answers with the page capture's references on its
// gateway result's `metadata.trace`, for browser actions and fact checks
// alike; an untraced command's result is exactly what it was before tracing
// existed and no capture runs; and the references never reach the browser
// result or the recorded event, which travel raw into recording evidence.

const TRACE: ClientGatewayTraceResultMetadata = {
  artifacts: [
    { sha256: "a".repeat(64), mediaType: "text/html", byteLength: 120, role: "primary", source: "https://shop.test/" },
    { sha256: "b".repeat(64), mediaType: "image/png", byteLength: 7, role: "resource", source: "https://shop.test/a.png" }
  ],
  unavailable: 1
};

type TraceReply = {
  sendActionResult(result: BrowserActionResult, tabId?: number, frameId?: number): Promise<void>;
  sendGatewayResult(result: ClientGatewayActionResult): Promise<void>;
};

function traceHarness(capture: TraceCapture["capture"] | undefined = async () => TRACE, extra: Partial<ServerCommandChannelDeps> = {}) {
  const sent: Array<{ type: string; payload: unknown }> = [];
  const recorded: RecordingEventPayload[] = [];
  const captures: Array<number | undefined> = [];
  const scopes: Array<string | undefined> = [];
  const activities: string[] = [];
  const runtimeStatus = new RuntimeStatusTracker();
  const deps: ServerCommandChannelDeps = {
    send: (async (type: string, payload: unknown) => {
      sent.push({ type, payload });
    }) as ServerCommandChannelDeps["send"],
    gateway: { noteMessageReceived: () => undefined } as unknown as GatewaySession,
    recording: {} as ActiveRecording,
    page: { url: () => "https://shop.test/", tabId: () => 9, noteActionResult: () => undefined } as unknown as ActivePage,
    runtimeStatus,
    attachment: {} as ContentAttachment,
    evidence: {} as RecordingEvidenceReporter,
    sequence: new EventSequence(),
    session: () => ({ clientId: "client-1" }) as FluxIQSession,
    settings: () => ({ gatewayUrl: "ws://gateway.test" }) as FluxIQSettings,
    persistSession: async () => undefined,
    captureActionBoundary: async () => undefined,
    setLastError: () => undefined,
    onActivity: (_kind, label) => {
      activities.push(label);
    },
    emitStatus: () => undefined,
    recordEvent: async (payload) => {
      recorded.push(payload);
    },
    acceptActivity: () => undefined,
    stopRecording: async () => undefined,
    disconnect: () => undefined,
    ...(capture === undefined ? {} : {
      traceCapture: {
        capture: async (tabId: number | undefined, scope?: string) => {
          captures.push(tabId);
          scopes.push(scope);
          return await capture(tabId, scope);
        }
      }
    }),
    ...extra
  };
  const channel = new ServerCommandChannel(deps);
  return { channel, reply: channel as unknown as TraceReply, sent, recorded, captures, scopes, activities, runtimeStatus };
}

/** The raw message as the socket hands it to `handleMessage`, before the typed dispatch. */
function executeAction(commandId: string, metadata?: object): ClientGatewayServerMessage {
  return {
    type: "server.execute_action",
    id: `m-${commandId}`,
    payload: { commandId, actionType: "web.dom.click", parameters: { selector: "#buy" }, ...(metadata === undefined ? {} : { metadata }) }
  } as unknown as ClientGatewayServerMessage;
}

function browserResult(commandId: string): BrowserActionResult {
  return {
    commandId,
    actionType: "web.dom.click",
    status: "succeeded",
    validation: { status: "none", reason: "not-yet-validated" },
    startedAt: 100,
    finishedAt: 150,
    url: "https://shop.test/",
    element: { tagName: "button", selector: "#buy" }
  };
}

function actionResults(sent: Array<{ type: string; payload: unknown }>): ClientGatewayActionResult[] {
  return sent.filter((message) => message.type === "client.action_result").map((message) => message.payload as ClientGatewayActionResult);
}

test("a traced action's result carries the capture's references on metadata.trace, captured from the command's tab", async () => {
  const h = traceHarness();
  await h.channel.handleMessage(executeAction("c-1", { trace: { artifacts: true } }));
  const result = browserResult("c-1");
  const before = structuredClone(result);
  await h.reply.sendActionResult(result, 4, 0);

  assert.deepEqual(h.captures, [4]);
  const [sent] = actionResults(h.sent);
  assert.deepEqual(sent?.metadata, {
    trace: {
      artifacts: [
        { sha256: "a".repeat(64), mediaType: "text/html", byteLength: 120, role: "primary", source: "https://shop.test/" },
        { sha256: "b".repeat(64), mediaType: "image/png", byteLength: 7, role: "resource", source: "https://shop.test/a.png" }
      ],
      unavailable: 1
    }
  });
  assert.deepEqual(result, before, "the browser result is not changed");
  assert.equal(h.recorded.length, 1);
  const recorded = JSON.stringify(h.recorded[0]);
  assert.doesNotMatch(recorded, /a{64}|b{64}|"trace"/u, "the recorded event carries no trace reference");
  assert.deepEqual(h.recorded[0]?.actionResult, before);
});

test("an untraced action's result is exactly the result it was before tracing, and no capture runs", async () => {
  const traced = traceHarness();
  const untraced = traceHarness(undefined);
  await traced.channel.handleMessage(executeAction("c-2"));
  await traced.channel.handleMessage(executeAction("c-3", { trace: { artifacts: false } }));
  await traced.reply.sendActionResult(browserResult("c-2"), 4, 0);
  await traced.reply.sendActionResult(browserResult("c-3"), 4, 0);
  await untraced.reply.sendActionResult(browserResult("c-2"), 4, 0);
  await untraced.reply.sendActionResult(browserResult("c-3"), 4, 0);

  assert.deepEqual(traced.captures, []);
  // The recording confirmations carry a clock-based sequence, so the results are compared, and the message order.
  assert.deepEqual(traced.sent.map((message) => message.type), untraced.sent.map((message) => message.type));
  assert.equal(JSON.stringify(actionResults(traced.sent)), JSON.stringify(actionResults(untraced.sent)), "byte for byte what a channel with no trace capture sends");
  assert.ok(actionResults(traced.sent).every((result) => result.metadata === undefined));
});

test("a trace mark is used once: a second result for the same id is untraced", async () => {
  const h = traceHarness();
  await h.channel.handleMessage(executeAction("c-4", { trace: { artifacts: true } }));
  await h.reply.sendActionResult(browserResult("c-4"), 4, 0);
  await h.reply.sendActionResult(browserResult("c-4"), 4, 0);
  assert.equal(h.captures.length, 1);
  const [first, second] = actionResults(h.sent);
  assert.ok(first?.metadata?.trace !== undefined);
  assert.equal(second?.metadata, undefined);
});

test("a command that ends with no traced result leaves nothing behind it", async () => {
  const refusal: ClientGatewayActionResult = { commandId: "c-7", status: "failed", startedAt: 1, completedAt: 1 };
  const h = traceHarness(async () => TRACE, { hostLeases: { verdict: async () => ({ refusal }) } as unknown as NonNullable<ServerCommandChannelDeps["hostLeases"]> });
  const check = executeAction("c-7", { trace: { artifacts: true } });
  await h.channel.handleMessage(check);
  await h.channel.handleCommand({ command: "evaluate_facts", check: { commandId: "c-7" } } as unknown as ServerCommandPayload, check.id);
  assert.deepEqual(actionResults(h.sent), [refusal]);
  await h.reply.sendActionResult(browserResult("c-7"), 4, 0);
  assert.deepEqual(h.captures, [], "the refused command's mark went with it");
});

test("the request's scope reaches the capture, and a request without one captures with none", async () => {
  const h = traceHarness();
  await h.channel.handleMessage(executeAction("c-s1", { trace: { artifacts: true, scope: "trace-trial" } }));
  await h.channel.handleMessage(executeAction("c-s2", { trace: { artifacts: true } }));
  await h.reply.sendActionResult(browserResult("c-s1"), 4, 0);
  await h.reply.sendActionResult(browserResult("c-s2"), 4, 0);
  assert.deepEqual(h.scopes, ["trace-trial", undefined]);
});

test("a traced result with no tab named is captured from the page's tab", async () => {
  const h = traceHarness();
  await h.channel.handleMessage(executeAction("c-5", { trace: { artifacts: true } }));
  await h.reply.sendActionResult(browserResult("c-5"));
  assert.deepEqual(h.captures, [9]);
});

test("a capture that throws costs the command nothing: the result goes out, counting the capture unavailable", async () => {
  const h = traceHarness(async () => {
    throw new TypeError("crypto.subtle is not available");
  });
  await h.channel.handleMessage(executeAction("c-6", { trace: { artifacts: true } }));
  await h.reply.sendActionResult(browserResult("c-6"), 4, 0);
  const [sent] = actionResults(h.sent);
  assert.equal(sent?.status, "succeeded");
  assert.deepEqual(sent?.metadata, { trace: { artifacts: [], unavailable: 1 } });
  assert.ok(h.activities.includes("Could not capture the page for the trace"));
  assert.equal(h.recorded.length, 1, "the recorded event still follows");
});

test("a traced fact check's answer carries the references; an untraced one is sent unchanged", async () => {
  const h = traceHarness();
  await h.channel.handleMessage(executeAction("f-1", { trace: { artifacts: true } }));
  const answer: ClientGatewayActionResult = { commandId: "f-1", status: "succeeded", startedAt: 1, completedAt: 2, payload: { answers: [] } };
  await h.reply.sendGatewayResult(answer);
  const untraced: ClientGatewayActionResult = { commandId: "f-2", status: "succeeded", startedAt: 1, completedAt: 2, payload: { answers: [] } };
  await h.reply.sendGatewayResult(untraced);

  assert.deepEqual(h.captures, [9], "the fact check reads the automation tab, or the page's before any action drove one");
  const [traced, plain] = actionResults(h.sent);
  assert.deepEqual(traced, { ...answer, metadata: { trace: { artifacts: TRACE.artifacts, unavailable: 1 } } });
  assert.equal(plain, untraced, "the very object the router handed over");
  assert.equal(answer.metadata, undefined, "the router's answer is not changed");
});

test("the channel adds no browser-local humanness to a command: it reaches the router as Core sent it", () => {
  assert.equal(typeof (harness({}).channel as unknown as { withSavedHumanness?: unknown }).withSavedHumanness, "undefined");
});

// `client.action_progress` (t1099): a running command's told waits go out on the
// live socket as Core's contract, before its result and never after it; a page's
// progress for it is forwarded the same way; and while the socket is not
// connected nothing is sent or queued, since a wait told after the socket is back
// is long over. The router is not run: the entry is opened as `execute_action` opens it.

type ProgressListener = (message: unknown, sender: { id?: string }) => unknown;
type ProgressEntries = { progress: { begin(commandId: string): ActionProgressPort } };

function progressHarness(t: TestContext, state: string) {
  const listeners = new Set<ProgressListener>();
  const global = globalThis as { chrome?: unknown };
  const before = global.chrome;
  t.after(() => { global.chrome = before; });
  global.chrome = { runtime: { id: "own-extension", onMessage: { addListener: (listener: ProgressListener) => void listeners.add(listener), removeListener: (listener: ProgressListener) => void listeners.delete(listener) } } };
  const h = harness({}, { gateway: { noteMessageReceived: () => undefined, state: () => state } as unknown as GatewaySession });
  const page = (message: unknown): void => {
    for (const listener of [...listeners]) listener(message, { id: "own-extension" });
  };
  return { ...h, page, entries: h.channel as unknown as ProgressEntries };
}

test("a running command's waits go out on the socket before its result, and nothing after it", async (t) => {
  const h = progressHarness(t, "connected");
  const port = h.entries.progress.begin("c-told");
  port.wait("site_pace", "loads_spaced", 3_000)();
  h.page({ type: ACTION_PROGRESS_MESSAGE, commandId: "c-told", kind: "retrying", reason: "target_missing", seconds: 1 });
  const endLate = port.wait("page_loading", "navigation", 2_000);
  h.runtimeStatus.startAction({ commandId: "c-told", actionType: "web.dom.click" });
  await (h.channel as unknown as ResultReply).sendActionResult({ commandId: "c-told", actionType: "web.dom.click", status: "succeeded", validation: { status: "none", reason: "not-yet-validated" }, startedAt: 100, finishedAt: 150 }, 3, 0);
  endLate();
  h.page({ type: ACTION_PROGRESS_MESSAGE, commandId: "c-told", kind: "acting" });
  port.wait("humanness", undefined, 5_000);
  const kinds = h.sent.map((message) => message.type === "client.action_progress" ? (message.payload as { kind: string }).kind : message.type);
  assert.deepEqual(kinds.slice(0, 5), ["site_pace", "acting", "retrying", "page_loading", "client.action_result"]);
  assert.deepEqual(kinds.slice(5).filter((kind) => !kind.startsWith("client.")), [], "nothing is told after the result");
  assert.deepEqual(h.sent[0]?.payload, { commandId: "c-told", kind: "site_pace", reason: "loads_spaced", seconds: 3 });
});

test("while the socket is not connected nothing is sent or queued for a wait", (t) => {
  const h = progressHarness(t, "reconnecting");
  const port = h.entries.progress.begin("c-offline");
  port.wait("page_loading", "loading", 4_000)();
  h.page({ type: ACTION_PROGRESS_MESSAGE, commandId: "c-offline", kind: "acting" });
  assert.deepEqual(h.sent, []);
});

test("a thrown action releases private capture and progress listeners", async (t) => {
  const listeners = new Set<ProgressListener>();
  const global = globalThis as { chrome?: unknown };
  const before = global.chrome;
  t.after(() => { global.chrome = before; });
  global.chrome = { runtime: { id: "own-extension", onMessage: { addListener: (listener: ProgressListener) => { listeners.add(listener); }, removeListener: (listener: ProgressListener) => { listeners.delete(listener); } } } };
  let released = 0;
  const h = harness({}, {
    session: () => ({ clientId: "client-1", sessionId: "session.one" }) as FluxIQSession,
    reconciliation: { answerRepeat: async () => undefined, begin: async () => undefined, release: () => { released += 1; } } as unknown as NonNullable<ServerCommandChannelDeps["reconciliation"]>,
    captureActionBoundary: async () => {
      assert.equal(listeners.size, 2, "capture and progress contexts were installed before action work");
      throw new Error("synthetic action failure");
    }
  });
  await assert.rejects(h.channel.handleCommand({ command: "execute_action", action: { commandId: "command.one", actionType: "web.dom.extract", selector: "#records" }, lasting: false, datasetCapture: { version: 1, datasetId: "command.one", sourceKey: "command.one", chunkBytes: 65_536, required: true } }, "message.one"), /synthetic action failure/u);
  assert.equal(listeners.size, 0);
  assert.equal(released, 1);
});

test("ServerCommandChannel shares injected transport WeakMap key and forwards action_result views to ActivePage", async () => {
  let resolveCapture!: (value: unknown) => void;
  const sharedTransport = {
    allTabFrames: async () => [{ frameId: 0 }] as chrome.webNavigation.GetAllFrameResultDetails[],
    sendToTab: (<TResponse = unknown>() =>
      new Promise<TResponse>((resolve) => {
        resolveCapture = resolve as (value: unknown) => void;
      })) as <TResponse = unknown>() => Promise<TResponse>
  };
  const observed: Array<{ tabId: number; settled: boolean }> = [];
  const h = harness({}, {
    transport: sharedTransport,
    page: {
      tabId: () => 55,
      url: () => "https://en.wikipedia.org/wiki/Apollo_11",
      unsupported: () => undefined,
      noteActionResult: () => undefined,
      noteUnsettledView: () => undefined,
      noteObservedEnvironmentView: async (tabId: number, view: { settled: boolean }) => {
        observed.push({ tabId, settled: view.settled });
      }
    } as unknown as ActivePage
  });
  const router = (h.channel as unknown as { runtimeRouter: () => { options: { captureEnvironmentView?: (tabId: number) => Promise<unknown>; sendActionResult: (result: BrowserActionResult, tabId?: number, frameId?: number) => Promise<void> } } }).runtimeRouter();
  const pendingCapture = router.options.captureEnvironmentView!(55);
  for (let i = 0; i < 4; i += 1) await Promise.resolve();
  assert.equal(hasPendingEnvironmentViewCapture(sharedTransport, 55), true);
  const settledView = { settled: true, context: { url: "https://en.wikipedia.org/wiki/Apollo_11" }, nodes: [] };
  resolveCapture({ ok: true, view: settledView });
  assert.deepEqual(await pendingCapture, settledView);
  assert.equal(hasPendingEnvironmentViewCapture(sharedTransport, 55), false);

  await router.options.sendActionResult({
    commandId: "c-late-probe",
    actionType: "web-automation.wait_for_text",
    status: "succeeded",
    validation: { status: "passed", expected: ".", actual: "found" },
    view: settledView,
    startedAt: 1,
    finishedAt: 2
  } as BrowserActionResult, 55, 0);
  assert.deepEqual(observed, [{ tabId: 55, settled: true }]);
});
