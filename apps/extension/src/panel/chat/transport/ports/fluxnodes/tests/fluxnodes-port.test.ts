// The chat's FluxNode port: the chat wrapper's `fluxNodeRunPortOverSdk` over the SDK client, which the background
// holds. Every call is one `panelFluxNodeRun` message, and the pairing token is in none of them.
// Pure unit: the background is a scripted `request`.

import assert from "node:assert/strict";
import test from "node:test";
import { RUNTIME_MESSAGES } from "../../../../../../shared/constants";
import type { PanelMessage, PanelResult, PanelStore } from "../../../../../state";
import { fluxNodesPort } from "../fluxnodes-port";

const ok = (payload: unknown): PanelResult<unknown> => ({ ok: true, value: { ok: true, payload } });

function scripted(answer: (message: PanelMessage) => PanelResult<unknown>) {
  const sent: PanelMessage[] = [];
  const request = (async (message: PanelMessage) => {
    sent.push(message);
    return answer(message);
  }) as PanelStore["request"];
  return { request, sent };
}

test("start, answer, stop, control and read are each one FluxNode run message, answered as the port promises", async () => {
  const s = scripted((message) => message.op === "start" ? ok({ runId: "run-1", name: "task.a" }) : message.op === "read" ? ok({ runId: "run-1", state: "running" }) : ok({}));
  const port = fluxNodesPort(s.request);
  assert.deepEqual(await port.start({ name: "task.a" }), { ok: true, value: { runId: "run-1", name: "task.a" } });
  assert.deepEqual(await port.answer("run-1", "e1", "done", "ok"), { ok: true, value: undefined });
  assert.deepEqual(await port.stop("run-1"), { ok: true, value: undefined });
  assert.deepEqual(await port.control("run-1", "take_over"), { ok: true, value: undefined });
  assert.deepEqual(await port.read("run-1"), { ok: true, value: { runId: "run-1", state: "running" } });
  const type = RUNTIME_MESSAGES.panelFluxNodeRun;
  assert.deepEqual(s.sent, [
    { type, op: "start", request: { name: "task.a" } },
    { type, op: "answer", runId: "run-1", eventId: "e1", outcome: "done", note: "ok" },
    { type, op: "stop", runId: "run-1" },
    { type, op: "control", runId: "run-1", action: "take_over" },
    { type, op: "read", runId: "run-1" }
  ]);
});

test("a refusal comes back as a failed result with the background's sentence, never a throw", async () => {
  const s = scripted(() => ({ ok: false, sentence: "FluxIQ refused this browser's pairing.", code: "refused" }));
  const port = fluxNodesPort(s.request);
  assert.deepEqual(await port.start({ name: "task.a" }), { ok: false, sentence: "FluxIQ refused this browser's pairing.", code: "refused" });
  assert.deepEqual(await port.stop("run-1"), { ok: false, sentence: "FluxIQ refused this browser's pairing.", code: "refused" });
});

test("a start whose answer is not a run is a failed result", async () => {
  const port = fluxNodesPort(scripted(() => ok({})).request);
  assert.equal((await port.start({ name: "task.a" })).ok, false);
});

test("events are the run's batches, asked again from the last sequence seen until one says the run ended", async () => {
  const batches = [
    { events: [{ seq: 1, type: "step" }, { seq: 2, type: "step" }], ended: false },
    { events: [], ended: false },
    { events: [{ seq: 3, type: "ended" }], ended: true }
  ];
  const s = scripted(() => ok(batches.shift()));
  const seen: unknown[] = [];
  for await (const event of fluxNodesPort(s.request).events("run-1", 0)) seen.push(event);
  assert.deepEqual(seen.map((event) => (event as { seq: number }).seq), [1, 2, 3]);
  assert.deepEqual(s.sent.map((message) => [message.op, message.after]), [["events", 0], ["events", 2], ["events", 2]]);
});

test("a failed ask for events is thrown, for the follower to read the run and follow again", async () => {
  const s = scripted(() => ({ ok: false, sentence: "FluxIQ could not be reached." }));
  await assert.rejects(async () => {
    for await (const event of fluxNodesPort(s.request).events("run-1", 0)) void event;
  }, /could not be reached/);
});
