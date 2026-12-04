// Coverage of run-control.ts: Stop, Take over and Hand back are FluxNode run calls through the SDK client.

import assert from "node:assert/strict";
import test from "node:test";

import { handBackRun, stopRun, takeOverRun } from "../run-control";
import { fakeClient } from "./fake-client";

const reason = "Stopped from the browser extension.";

test("a named run is stopped directly through the client", async () => {
  const { client, calls } = fakeClient();
  const reply = await stopRun({ runId: " run-1 ", projectId: "ignored", flowId: "ignored" }, client);
  assert.deepEqual(calls, [["stop", "run-1", reason]]);
  assert.deepEqual(reply, { ok: true, payload: { stopped: ["run-1"], cancellationRequested: true } });
});

test("with no run named, every running run is stopped", async () => {
  const { client, calls } = fakeClient({ running: ["run-a", "run-b"] });
  const reply = await stopRun({ projectId: "p" }, client);
  assert.deepEqual(calls, [["listRuns", { state: "running" }], ["stop", "run-a", reason], ["stop", "run-b", reason], ["listRuns", { state: "running" }]]);
  assert.deepEqual(reply, { ok: true, payload: { stopped: ["run-a", "run-b"], cancellationRequested: true } });
});

test("Stop reaches every running run, past one page of them, and one that started meanwhile", async () => {
  const running = Array.from({ length: 130 }, (_unused, index) => `run-${index}`);
  const { client, calls } = fakeClient({ running, pageSize: 50, startedDuring: { 3: "run-new" } });
  const reply = await stopRun({}, client);
  assert.deepEqual(reply, { ok: true, payload: { stopped: [...running, "run-new"], cancellationRequested: true } });
  assert.equal(calls.filter(([name]) => name === "stop").length, 131, "each run is stopped once");
});

test("a listing that gives a cursor already followed ends rather than going round", async () => {
  const { client, calls } = fakeClient();
  const looping = { ...client, listRuns: async (query: { cursor?: string }) => {
    calls.push(["listRuns", query]);
    return { runs: [{ runId: "run-a" }], nextCursor: "same" };
  } };
  assert.deepEqual(await stopRun({}, looping), { ok: true, payload: { stopped: ["run-a"], cancellationRequested: true } });
});

test("with nothing running, Stop says it requested no cancellation", async () => {
  const { client } = fakeClient();
  assert.deepEqual(await stopRun({}, client), { ok: true, payload: { stopped: [], cancellationRequested: false } });
});

test("Take over and Hand back are the control call and need a run", async () => {
  const { client, calls } = fakeClient();
  assert.deepEqual(await takeOverRun({ runId: "run-1" }, client), { ok: true, payload: {} });
  assert.deepEqual(await handBackRun({ runId: "run-1" }, client), { ok: true, payload: {} });
  assert.deepEqual(calls, [["control", "run-1", "take_over"], ["control", "run-1", "hand_back"]]);
  assert.deepEqual(await takeOverRun({}, client), { ok: false, code: "invalid_request", error: "Take over needs the run it is for." });
  assert.deepEqual(await handBackRun({ runId: " " }, client), { ok: false, code: "invalid_request", error: "Hand back needs the run it is for." });
  assert.equal(calls.length, 2);
});

test("a browser that is not paired has no client, and every call says so", async () => {
  const notPaired = { ok: false, code: "not_paired", error: "This browser is not paired with FluxIQ yet." };
  assert.deepEqual(await stopRun({ runId: "r" }, undefined), notPaired);
  assert.deepEqual(await takeOverRun({ runId: "r" }, undefined), notPaired);
  assert.deepEqual(await handBackRun({ runId: "r" }, undefined), notPaired);
});

test("a refused call is the SDK's own sentence, and a 403 is a refusal", async () => {
  const forbidden = Object.assign(new Error("FluxIQ refused this browser."), { status: 403 });
  const { client } = fakeClient({ failWith: forbidden });
  assert.deepEqual(await stopRun({ runId: "r" }, client), { ok: false, code: "refused", httpStatus: 403, error: "FluxIQ refused this browser." });
  const { client: dropped } = fakeClient({ failWith: new Error("The connection dropped.") });
  assert.deepEqual(await takeOverRun({ runId: "r" }, dropped), { ok: false, code: "failed", error: "The connection dropped." });
});
