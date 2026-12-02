// A turn whose answer started a FluxNode run hands it to the chat as `run`, so the chat follows it through the
// FluxNode port; a turn that started none carries none.

import assert from "node:assert/strict";
import test from "node:test";
import { createExtensionChatTransport } from "../create-extension-chat-transport";
import { sendRecorder } from "./send-recorder";
import { userActivation } from "../../tests/user-activation";

const NO_PUSHES = () => () => undefined;
const MESSAGE = { text: "Find the cheapest kettle", conversationId: "c1", projectId: "p1" };

test("a send whose turn answer names a run carries it as run, from the response or the payload", async () => {
  const fromResponse = sendRecorder({ ok: true, value: { ok: true, payload: { turn: { turnId: "t1" }, response: { text: "On it", run: { runId: "run-1", name: "chat.abc" } } } } });
  const sent = await createExtensionChatTransport(fromResponse.request, NO_PUSHES).conversation.send(MESSAGE);
  assert.ok(sent.ok);
  assert.deepEqual(sent.value.run, { runId: "run-1", name: "chat.abc" });
  const fromPayload = sendRecorder({ ok: true, value: { ok: true, payload: { run: { runId: "run-2" } } } });
  const second = await createExtensionChatTransport(fromPayload.request, NO_PUSHES).conversation.send(MESSAGE);
  assert.ok(second.ok);
  assert.deepEqual(second.value.run, { runId: "run-2" });
});

test("a send that started no run, or named one with no id, carries none", async () => {
  for (const payload of [{ response: { text: "Hello" } }, { response: null }, { response: { run: { name: "x" } } }, { run: { runId: "" } }, {}]) {
    const recorder = sendRecorder({ ok: true, value: { ok: true, payload } });
    const sent = await createExtensionChatTransport(recorder.request, NO_PUSHES).conversation.send(MESSAGE);
    assert.ok(sent.ok);
    assert.equal("run" in sent.value, false, JSON.stringify(payload));
  }
});

test("an answer that started a run carries it too", async (t) => {
  userActivation(t, { isActive: true, hasBeenActive: true });
  const recorder = sendRecorder({ ok: true, value: { ok: true, payload: { run: { runId: "run-3", name: "chat.def" } } } });
  const answered = await createExtensionChatTransport(recorder.request, NO_PUSHES).conversation.answer({ askId: "a1", kind: "choice", value: "continue", projectId: "p1" });
  assert.ok(answered.ok);
  assert.deepEqual((answered.value as { run?: unknown }).run, { runId: "run-3", name: "chat.def" });
});

test("the transport supplies the FluxNode port, so the chat follows runs", () => {
  const recorder = sendRecorder({ ok: true, value: { ok: true } });
  assert.equal(typeof createExtensionChatTransport(recorder.request, NO_PUSHES).fluxNodes?.events, "function");
});
