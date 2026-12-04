// The channel runs a lasting act only once its record is kept, tags each
// command with the session of the envelope it arrived on, acknowledges what it
// forgets, and ignores a declaration that does not come on its own session.
//
// The runtime router is never run: an action that is carried out stops at its
// first evidence boundary, which has no browser here.

import assert from "node:assert/strict";
import test from "node:test";
import { clientGatewayMemoryArea, type ClientGatewayStorageArea } from "@fluxiq/client-gateway-websocket";
import type {
  BrowserActionCommand,
  ClientGatewayActionResult,
  ClientGatewayServerMessage,
  FluxIQSession,
  FluxIQSettings,
  ServerCommandPayload
} from "../../../../shared/protocol";
import type { ActivePage } from "../../active-page";
import type { ActiveRecording } from "../../active-recording/index";
import type { ContentAttachment } from "../../content-attachment";
import { EventSequence } from "../../event-sequence";
import type { GatewaySession } from "../../gateway-session";
import type { RecordingEvidenceReporter } from "../../recording-evidence";
import { RuntimeStatusTracker } from "../../runtime-status";
import { ServerCommandChannel, type ServerCommandChannelDeps } from "../../server-command-channel";
import { webCommandReconciliation } from "..";

const press: BrowserActionCommand = { commandId: "cmd-press", actionType: "web.dom.click", selector: "#buy" };
const typing: BrowserActionCommand = { commandId: "cmd-type", actionType: "web.dom.type", selector: "#q", text: "2" };

/** A storage area whose writes fail while `broken` is set. */
function breakableArea() {
  const inner = clientGatewayMemoryArea();
  const state = { broken: false };
  const area: ClientGatewayStorageArea = {
    get: async (keys) => await inner.get(keys),
    set: async (items) => {
      if (state.broken) throw new Error("storage is full");
      await inner.set(items);
    },
    remove: async (key) => await inner.remove(key)
  };
  return { area, state };
}

type Options = {
  readonly area?: ClientGatewayStorageArea;
  /** Sending this message type fails. */
  readonly failSend?: string;
  /** The channel builds its own reconciliation instead of being handed one. */
  readonly ownReconciliation?: boolean;
};

function harness(options: Options = {}) {
  const area = options.area ?? clientGatewayMemoryArea();
  const sent: Array<{ type: string; payload: unknown; ordered?: true }> = [];
  const boundaries: string[] = [];
  const activities: string[] = [];
  const send = (async (type: string, payload: unknown) => {
    if (type === options.failSend) throw new Error("socket is down");
    sent.push({ type, payload });
  }) as ServerCommandChannelDeps["send"];
  const reconciliation = webCommandReconciliation({
    area,
    queuedResult: async () => undefined,
    send: async (result) => await send("client.action_result", result),
    acknowledge: async (ack) => await send("client.commands_forgotten", ack)
  });
  const deps: ServerCommandChannelDeps = {
    send,
    gateway: {
      noteMessageReceived: () => undefined,
      queuedActionResult: async () => undefined,
      // The ordered send: queued behind every result already in the outbox.
      sendAfterQueued: async (type: string, payload: unknown) => {
        if (type === options.failSend) throw new Error("socket is down");
        sent.push({ type, payload, ordered: true });
      }
    } as unknown as GatewaySession,
    recording: {} as ActiveRecording,
    page: { url: () => "https://shop.test/", tabId: () => 3, unsupported: () => undefined, refresh: async () => undefined, noteActionResult: () => undefined } as unknown as ActivePage,
    runtimeStatus: new RuntimeStatusTracker(),
    attachment: {} as ContentAttachment,
    evidence: {} as RecordingEvidenceReporter,
    sequence: new EventSequence(),
    session: () => ({ clientId: "client-1" }) as FluxIQSession,
    settings: () => ({ gatewayUrl: "ws://gateway.test" }) as FluxIQSettings,
    persistSession: async () => undefined,
    captureActionBoundary: async (phase) => {
      boundaries.push(phase);
      throw new Error("stop before the router");
    },
    setLastError: () => undefined,
    onActivity: (_kind, label) => {
      activities.push(label);
    },
    emitStatus: () => undefined,
    acceptActivity: () => undefined,
    recordEvent: async () => undefined,
    stopRecording: async () => undefined,
    disconnect: () => undefined,
    ...(options.ownReconciliation === true ? {} : { reconciliation })
  };
  return { channel: new ServerCommandChannel(deps), reconciliation, area, sent, boundaries, activities };
}

type Harness = ReturnType<typeof harness>;

/** `lasting` is what Core sent with the command: whether its act can last. */
function execute(action: BrowserActionCommand, lasting: boolean): ServerCommandPayload {
  return { command: "execute_action", action, lasting };
}

async function holdSession(h: Harness, sessionId: string): Promise<void> {
  await h.channel.handleMessage({ id: `m-hold-${sessionId}`, type: "server.ping", protocolVersion: "0.1", timestamp: 1, sessionId, payload: { nonce: "n" } } as ClientGatewayServerMessage);
}

function results(h: Harness): ClientGatewayActionResult[] {
  return h.sent.filter((message) => message.type === "client.action_result").map((message) => message.payload as ClientGatewayActionResult);
}

test("a lasting act whose record cannot be kept is answered failed and unacted and never carried out", async () => {
  const kept = breakableArea();
  const h = harness({ area: kept.area });
  await holdSession(h, "session-1");
  kept.state.broken = true;
  await h.channel.handleCommand(execute(press, true), "m-1", "session-1");
  assert.deepEqual(h.boundaries, [], "nothing was started toward the page");
  assert.equal(results(h).length, 1);
  const answer = results(h)[0];
  assert.equal(answer?.commandId, "cmd-press");
  assert.equal(answer?.status, "failed");
  assert.equal(answer?.failure?.retryable, true);
  assert.equal(answer?.failure?.effect, "unacted");
  assert.equal(answer?.payload?.status, "record_not_kept");
  assert.ok(h.activities.includes("Could not keep the record of an action in flight"), "the failure is still reported");
});

test("an act that cannot last still runs when its record cannot be kept", async () => {
  const kept = breakableArea();
  const h = harness({ area: kept.area });
  await holdSession(h, "session-1");
  kept.state.broken = true;
  await assert.rejects(h.channel.handleCommand(execute(typing, false), "m-2", "session-1"), /stop before the router/u);
  assert.deepEqual(h.boundaries, ["before"]);
  assert.deepEqual(results(h), []);
});

test("a command is tagged with its envelope's session even when another session became held while it waited", async () => {
  const h = harness();
  await holdSession(h, "session-1");
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const answerRepeat = h.reconciliation.answerRepeat.bind(h.reconciliation);
  h.reconciliation.answerRepeat = async (commandId) => {
    await gate;
    return await answerRepeat(commandId);
  };
  const running = h.channel.handleCommand(execute(press, true), "m-3", "session-1");
  await holdSession(h, "session-2");
  release();
  await assert.rejects(running, /stop before the router/u);
  const mark = (await h.area.get(null))["fluxiq.commandSeen.cmd-press"] as { sessionId?: string } | undefined;
  assert.equal(mark?.sessionId, "session-1");
});

test("a retirement and a declaration are each acknowledged, from the channel's own reconciliation too", async () => {
  for (const ownReconciliation of [false, true]) {
    const h = harness({ ownReconciliation });
    await holdSession(h, "session-1");
    await h.channel.handleMessage({ id: "m-retire", type: "server.retire_commands", protocolVersion: "0.1", timestamp: 1, sessionId: "session-1", payload: { commandIds: ["cmd-a"] } } as unknown as ClientGatewayServerMessage);
    await h.channel.handleMessage({ id: "m-declare", type: "server.outstanding_commands", protocolVersion: "0.1", timestamp: 1, sessionId: "session-1", payload: { sessionId: "session-1", commands: [] } } as unknown as ClientGatewayServerMessage);
    const acks = h.sent.filter((message) => message.type === "client.commands_forgotten").map((message) => message.payload);
    assert.deepEqual(acks, [
      { retired: ["cmd-a"], reporting: [] },
      { declarationSessionId: "session-1", reporting: [] }
    ], `own reconciliation: ${ownReconciliation}`);
  }
});

test("the channel's own reconciliation sends its acknowledgements through the ordered send, never past a queued result", async () => {
  const h = harness({ ownReconciliation: true });
  await holdSession(h, "session-1");
  await h.channel.handleMessage({ id: "m-retire", type: "server.retire_commands", protocolVersion: "0.1", timestamp: 1, sessionId: "session-1", payload: { commandIds: ["cmd-a"] } } as unknown as ClientGatewayServerMessage);
  await h.channel.handleMessage({ id: "m-declare", type: "server.outstanding_commands", protocolVersion: "0.1", timestamp: 1, sessionId: "session-1", payload: { sessionId: "session-1", commands: [] } } as unknown as ClientGatewayServerMessage);
  const acks = h.sent.filter((message) => message.type === "client.commands_forgotten");
  assert.equal(acks.length, 2);
  assert.ok(acks.every((message) => message.ordered === true), "every acknowledgement went through the ordered send");
});

test("an acknowledgement that cannot be sent is reported and never an unhandled rejection", async () => {
  const h = harness({ failSend: "client.commands_forgotten", ownReconciliation: true });
  await holdSession(h, "session-1");
  await h.channel.handleMessage({ id: "m-retire", type: "server.retire_commands", protocolVersion: "0.1", timestamp: 1, sessionId: "session-1", payload: { commandIds: ["cmd-a"] } } as unknown as ClientGatewayServerMessage);
  assert.ok(h.activities.includes("Could not keep the record of an action in flight"));
});

test("a declaration that does not come on its own session changes nothing and is not acknowledged", async () => {
  const h = harness();
  await holdSession(h, "session-0");
  await h.reconciliation.begin({ commandId: "cmd-old", actionType: "web.dom.click", lasting: true, sessionId: "session-0" });
  await h.reconciliation.settled({ commandId: "cmd-old", status: "succeeded", startedAt: 1, completedAt: 2 });
  await holdSession(h, "session-1");
  const before = Object.keys(await h.area.get(null)).sort();
  // No session on the envelope, so it does not come on the session it names.
  await h.channel.handleMessage({ id: "m-declare", type: "server.outstanding_commands", protocolVersion: "0.1", timestamp: 1, payload: { sessionId: "session-1", commands: [] } } as unknown as ClientGatewayServerMessage);
  assert.deepEqual(Object.keys(await h.area.get(null)).sort(), before);
  assert.deepEqual(h.sent.filter((message) => message.type === "client.commands_forgotten"), []);
});
