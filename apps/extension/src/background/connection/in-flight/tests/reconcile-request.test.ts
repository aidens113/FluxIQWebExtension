// Core asking what became of a command whose answer never reached it
// (`server.reconcile_command`, plan B3, Core C8). The browser answers from what
// it kept -- `running`, `landed` with the kept result, `unknown`, `not_seen` --
// and never by acting: no row below reaches the runtime router, which would
// fail on the absent browser APIs, and none opens a runtime status or captures
// a boundary. An id answered `not_seen` is refused if it arrives afterwards.
//
// Two workers are two reconciliations (`../web-reconciliation.ts`) over one session-storage
// stand-in, which is what `chrome.storage.session` is to a restarted worker.

import assert from "node:assert/strict";
import test from "node:test";
import type {
  BrowserActionCommand,
  BrowserActionResult,
  ClientGatewayActionResult,
  ClientGatewayServerMessage,
  FluxIQSession,
  FluxIQSettings
} from "../../../../shared/protocol";
import type { ActivePage } from "../../active-page";
import type { ActiveRecording } from "../../active-recording/index";
import type { ContentAttachment } from "../../content-attachment";
import { EventSequence } from "../../event-sequence";
import type { GatewaySession } from "../../gateway-session";
import { clientGatewayMemoryArea, type ClientGatewayStorageArea } from "@fluxiq/client-gateway-websocket";
import { webCommandReconciliation } from "..";
import type { RecordingEvidenceReporter } from "../../recording-evidence";
import { RuntimeStatusTracker } from "../../runtime-status";
import { ServerCommandChannel, type ServerCommandChannelDeps } from "../../server-command-channel";

type ReconcileRequest = Extract<ClientGatewayServerMessage, { type: "server.reconcile_command" }>;
type ResultReply = { sendActionResult(result: BrowserActionResult, tabId?: number, frameId?: number): Promise<void> };

const press: BrowserActionCommand = { commandId: "cmd-press", actionType: "web.dom.click", selector: "#confirm" };
/** The command as the reconciliation is told of it. */
const begun = { commandId: press.commandId, actionType: press.actionType, lasting: true };

function harness(area: ClientGatewayStorageArea, queued: readonly ClientGatewayActionResult[] = [], overrides: Partial<ServerCommandChannelDeps> = {}) {
  const log: string[] = [];
  const sent: Array<{ type: string; payload: unknown }> = [];
  const runtimeStatus = new RuntimeStatusTracker();
  const send = (async (type: string, payload: unknown) => {
    log.push(`send ${type}`);
    sent.push({ type, payload });
  }) as ServerCommandChannelDeps["send"];
  const reconciliation = webCommandReconciliation({
    area,
    queuedResult: async (commandId) => queued.find((result) => result.commandId === commandId),
    send: async (result) => await send("client.action_result", result)
  });
  const deps: ServerCommandChannelDeps = {
    send,
    gateway: { noteMessageReceived: () => undefined } as unknown as GatewaySession,
    recording: {} as ActiveRecording,
    page: { url: () => "https://social.test/", tabId: () => 3, unsupported: () => undefined, refresh: async () => undefined, noteActionResult: () => undefined } as unknown as ActivePage,
    runtimeStatus,
    attachment: {} as ContentAttachment,
    evidence: {} as RecordingEvidenceReporter,
    sequence: new EventSequence(),
    session: () => ({ clientId: "client-1" }) as FluxIQSession,
    settings: () => ({ gatewayUrl: "ws://gateway.test" }) as FluxIQSettings,
    persistSession: async () => undefined,
    captureActionBoundary: async (phase) => {
      log.push(`boundary ${phase}`);
    },
    setLastError: () => undefined,
    onActivity: () => undefined,
    emitStatus: () => undefined,
    acceptActivity: () => undefined,
    recordEvent: async () => undefined,
    stopRecording: async () => undefined,
    disconnect: () => undefined,
    reconciliation,
    ...overrides
  };
  return { channel: new ServerCommandChannel(deps), reconciliation, log, sent, runtimeStatus };
}

/** The stand-in for `chrome.storage.session`: it outlives the worker, and a new one is what the browser gives after it closes. */
function sessionArea(): ClientGatewayStorageArea {
  return clientGatewayMemoryArea();
}

/** A server message on `sessionId`, which is how the channel learns the browser holds that session. */
async function holdSession(h: ReturnType<typeof harness>, sessionId: string): Promise<void> {
  await h.channel.handleMessage({ id: `m-hold-${sessionId}`, type: "server.ping", protocolVersion: "0.1", timestamp: 1, sessionId, payload: { nonce: "n" } } as ClientGatewayServerMessage);
}

function reconcileRequest(commandId: string, question: Omit<ReconcileRequest["payload"], "commandId"> = {}): ReconcileRequest {
  return { id: `m-${commandId}`, type: "server.reconcile_command", protocolVersion: "0.1", timestamp: 1, payload: { commandId, ...question } } as ReconcileRequest;
}

async function ask(h: ReturnType<typeof harness>, commandId: string, question: Omit<ReconcileRequest["payload"], "commandId"> = {}): Promise<unknown> {
  h.log.length = 0;
  h.sent.length = 0;
  const status = h.runtimeStatus.current();
  await h.channel.handleMessage(reconcileRequest(commandId, question));
  assert.deepEqual(h.log, ["send client.reconcile_result"], "answered, and nothing else ran");
  assert.deepEqual(h.runtimeStatus.current(), status, "no runtime status opened or closed");
  return h.sent[0]?.payload;
}

async function sendResult(h: ReturnType<typeof harness>): Promise<ClientGatewayActionResult> {
  h.runtimeStatus.startAction(press);
  await (h.channel as unknown as ResultReply).sendActionResult({
    commandId: "cmd-press", actionType: "web.dom.click", status: "succeeded", validation: { status: "none", reason: "not-yet-validated" }, startedAt: 100, finishedAt: 150
  }, 3, 0);
  return h.sent.find((message) => message.type === "client.action_result")?.payload as ClientGatewayActionResult;
}

test("running: a command still being carried out here is answered running", async () => {
  const h = harness(sessionArea());
  await h.reconciliation.begin(begun, { tabId: 3 });
  assert.deepEqual(await ask(h, "cmd-press"), { commandId: "cmd-press", state: "running" });
});

test("landed: a command whose result was sent -- and lost on the way -- is answered with that result", async () => {
  const h = harness(sessionArea());
  await h.reconciliation.begin(begun, { tabId: 3 });
  const result = await sendResult(h);
  assert.deepEqual(await ask(h, "cmd-press"), { commandId: "cmd-press", state: "landed", result });
});

test("landed: a result still waiting in the offline queue is the one answered", async () => {
  const queued: ClientGatewayActionResult = { commandId: "cmd-queued", status: "succeeded", startedAt: 100, completedAt: 150 };
  const h = harness(sessionArea(), [queued]);
  assert.deepEqual(await ask(h, "cmd-queued"), { commandId: "cmd-queued", state: "landed", result: queued });
});

test("unknown: a record an earlier worker left without a result", async () => {
  const area = sessionArea();
  await harness(area).reconciliation.begin(begun, { tabId: 3 });
  const after = harness(area);
  assert.deepEqual(await ask(after, "cmd-press"), { commandId: "cmd-press", state: "unknown" });
});

test("unknown, never not_seen: a command an earlier worker received and answered, whose result this worker no longer holds", async () => {
  const area = sessionArea();
  const before = harness(area);
  await before.reconciliation.begin(begun, { tabId: 3 });
  await sendResult(before);
  const after = harness(area);
  assert.deepEqual(await ask(after, "cmd-press"), { commandId: "cmd-press", state: "unknown" });
});

test("retired: once Core says a command is settled for good, the browser forgets exactly that one", async () => {
  const area = sessionArea();
  const h = harness(area);
  await holdSession(h, "session-1");
  await h.reconciliation.begin(begun, { tabId: 3 });
  await sendResult(h);
  await h.reconciliation.begin({ commandId: "cmd-other", actionType: "web.dom.click", lasting: true }, { tabId: 3 });
  await h.channel.handleMessage({ id: "m-retire", type: "server.retire_commands", protocolVersion: "0.1", timestamp: 1, payload: { commandIds: ["cmd-press"] } } as ClientGatewayServerMessage);
  assert.deepEqual(await ask(h, "cmd-press", { sessionId: "session-1" }), { commandId: "cmd-press", state: "not_seen" });
  assert.deepEqual(await ask(h, "cmd-other"), { commandId: "cmd-other", state: "running" });
  assert.deepEqual(Object.keys(await area.get(null)).filter((key) => key.endsWith("cmd-press")), []);
});

test("a browser without session storage never answers not_seen for a command sent before its worker started", async () => {
  const h = harness(clientGatewayMemoryArea());
  await h.channel.handleMessage({ id: "m-ping", type: "server.ping", protocolVersion: "0.1", timestamp: 1, sessionId: "session-now", payload: { nonce: "n" } } as ClientGatewayServerMessage);
  assert.deepEqual(await ask(h, "cmd-old", { sessionId: "session-before" }), { commandId: "cmd-old", state: "unknown" });
  assert.deepEqual(await ask(h, "cmd-bare"), { commandId: "cmd-bare", state: "unknown" });
  assert.deepEqual(await ask(h, "cmd-new", { sessionId: "session-now" }), { commandId: "cmd-new", state: "not_seen" });
});

test("a browser restart empties the area, and a lasting act on the earlier session is then answered unknown, never not_seen", async () => {
  const before = harness(sessionArea());
  await holdSession(before, "session-before");
  assert.deepEqual(await ask(before, "cmd-send", { sessionId: "session-before" }), { commandId: "cmd-send", state: "not_seen" }, "while its area holds the session, it vouches");
  const after = harness(sessionArea());
  await holdSession(after, "session-after");
  assert.deepEqual(await ask(after, "cmd-send", { sessionId: "session-before" }), { commandId: "cmd-send", state: "unknown" });
  assert.deepEqual(await ask(after, "cmd-new", { sessionId: "session-after" }), { commandId: "cmd-new", state: "not_seen" }, "and still vouches for the session it recorded itself");
});

test("a declaration makes the browser forget an id Core will not ask about, and keeps the ids it names", async () => {
  const area = sessionArea();
  const h = harness(area);
  await holdSession(h, "session-1");
  await h.reconciliation.begin(begun, { tabId: 3 });
  await sendResult(h);
  await h.reconciliation.begin({ commandId: "cmd-other", actionType: "web.dom.click", lasting: true }, { tabId: 3 });
  await h.reconciliation.settled({ commandId: "cmd-other", status: "succeeded", startedAt: 1, completedAt: 2 });
  await holdSession(h, "session-2");
  const declaration = (commands: Array<{ commandId: string; sessionId: string }>) =>
    ({ id: "m-declare", type: "server.outstanding_commands", protocolVersion: "0.1", timestamp: 1, sessionId: "session-2", payload: { sessionId: "session-2", commands } }) as ClientGatewayServerMessage;
  await h.channel.handleMessage(declaration([{ commandId: "cmd-other", sessionId: "session-1" }]));
  assert.deepEqual(Object.keys(await area.get(null)).filter((key) => key.endsWith("cmd-press")), [], "the id Core did not name is forgotten");
  assert.deepEqual(Object.keys(await area.get(null)).filter((key) => key.endsWith("cmd-other")).length > 0, true, "the id it named is kept");
});

test("a declaration that cannot be read forgets nothing", async () => {
  const area = sessionArea();
  const h = harness(area);
  await holdSession(h, "session-1");
  await h.reconciliation.begin(begun, { tabId: 3 });
  await sendResult(h);
  const before = Object.keys(await area.get(null)).sort();
  await h.channel.handleMessage({ id: "m-bad", type: "server.outstanding_commands", protocolVersion: "0.1", timestamp: 1, sessionId: "session-2", payload: { sessionId: "session-2", commands: [{ commandId: 7 }] } } as unknown as ClientGatewayServerMessage);
  const after = Object.keys(await area.get(null)).sort();
  assert.deepEqual(after.filter((key) => key.includes("cmd-press")), before.filter((key) => key.includes("cmd-press")));
});

test("a command begun on a session is tagged with it", async () => {
  const area = sessionArea();
  // The action stops at its first boundary, before the runtime router, which has no browser here.
  const h = harness(area, [], { captureActionBoundary: async () => { throw new Error("stop before the router"); } });
  await holdSession(h, "session-1");
  await assert.rejects(h.channel.handleCommand({ command: "execute_action", action: press, lasting: true }, "m-tagged"), /stop before the router/u);
  const mark = (await area.get(null))["fluxiq.commandSeen.cmd-press"] as { sessionId?: string } | undefined;
  assert.equal(mark?.sessionId, "session-1");
});

test("not_seen: a command this browser never received, and a copy arriving afterwards is refused, not run", async () => {
  const h = harness(sessionArea());
  await holdSession(h, "session-1");
  assert.deepEqual(await ask(h, "cmd-press", { sessionId: "session-1" }), { commandId: "cmd-press", state: "not_seen" });

  h.log.length = 0;
  h.sent.length = 0;
  await h.channel.handleCommand({ command: "execute_action", action: press, lasting: true }, "m-late");
  assert.deepEqual(h.log, ["send client.action_result"], "answered, and nothing was started toward the page");
  const refused = h.sent[0]?.payload as ClientGatewayActionResult;
  assert.equal(refused.status, "failed");
  assert.equal(refused.failure?.effect, "unacted");
  assert.equal(refused.payload?.status, "not_seen");
  assert.deepEqual(await ask(h, "cmd-press", { sessionId: "session-1" }), { commandId: "cmd-press", state: "not_seen" }, "and asked again, it is still not seen");
});

test("a command that has arrived but not yet begun is running, so Core is never told not_seen for it", async () => {
  const h = harness(sessionArea());
  assert.equal(await h.reconciliation.answerRepeat("cmd-press"), undefined, "a new id may run");
  assert.deepEqual(await ask(h, "cmd-press"), { commandId: "cmd-press", state: "running" });
});

test("server-command-channel forwards the full reconcile question payload (sessionId, lasting if present) to reconciliation", async () => {
  const area = sessionArea();
  const h = harness(area);
  const seen: Array<{ commandId: string; question: unknown }> = [];
  const original = h.reconciliation.reconcile.bind(h.reconciliation);
  h.reconciliation.reconcile = async (commandId, question) => {
    seen.push({ commandId, question });
    return await original(commandId, question);
  };
  await h.channel.handleMessage({
    id: "m-full",
    type: "server.reconcile_command",
    protocolVersion: "0.1",
    timestamp: 1,
    payload: { commandId: "cmd-press", sessionId: "session-9", lasting: true }
  } as unknown as ReconcileRequest);
  assert.deepEqual(seen, [{ commandId: "cmd-press", question: { sessionId: "session-9", lasting: true } }]);
});
