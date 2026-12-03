// Coverage of relay-fluxnode-run.ts: each op sends the SDK client exactly its named fields, events come back in
// batches the panel follows from the last sequence, and a browser that is not paired is told so.

import assert from "node:assert/strict";
import test from "node:test";

import { relayFluxNodeRun } from "../relay-fluxnode-run";
import { fakeClient, type FakeClientOptions } from "./fake-client";

function relay(options: FakeClientOptions = {}, projectId: string | undefined = "project-1", extra: Partial<Parameters<typeof relayFluxNodeRun>[1]> = {}) {
  const made = fakeClient(options);
  const send = (message: Parameters<typeof relayFluxNodeRun>[0]) => relayFluxNodeRun(message, { client: async () => made.client, projectId: () => projectId, ...extra });
  return { ...made, send };
}

test("a start by name sends the name, its inputs and the project as the run's home, and nothing else the panel said", async () => {
  const r = relay();
  const reply = await r.send({ op: "start", projectId: "project-9", request: { name: "task.a", inputs: { q: "x" }, spec: { evil: true }, overrides: {} } });
  assert.deepEqual(reply, { ok: true, payload: { runId: "run-1", name: "task.a" } });
  assert.deepEqual(r.calls, [["startRun", { name: "task.a", inputs: { q: "x" }, context: { home: { projectId: "project-9" } } }]]);
  await r.send({ op: "start", request: { name: "task.b" } });
  assert.deepEqual(r.calls[1], ["startRun", { name: "task.b", context: { home: { projectId: "project-1" } } }]);
});

test("a carry on sends the resume handle and a positive budget only, with no inputs or home", async () => {
  const r = relay();
  await r.send({ op: "start", request: { resumeHandle: "h1", addBudgetUsd: 0.5, name: "task.a", inputs: { q: 1 } } });
  await r.send({ op: "start", request: { resumeHandle: "h2", addBudgetUsd: 0 } });
  assert.deepEqual(r.calls, [["startRun", { resumeHandle: "h1", addBudgetUsd: 0.5 }], ["startRun", { resumeHandle: "h2" }]]);
});

const SECRET = "hunter22-secret";

/** Runs `body` with the console, and every `chrome.storage` area, watched; answers everything that reached them. */
async function watched(body: () => Promise<void>): Promise<string> {
  const seen: unknown[] = [];
  const names = ["log", "info", "warn", "error", "debug"] as const;
  const before = names.map((name) => console[name]);
  const target = globalThis as { chrome?: unknown };
  const chromeBefore = target.chrome;
  const area = { set: (items: unknown) => void seen.push(["storage", items]), get: () => undefined };
  target.chrome = { storage: { local: area, session: area, sync: area } };
  names.forEach((name) => { console[name] = (...said: unknown[]) => void seen.push([name, ...said.map(String)]); });
  try {
    await body();
  } finally {
    names.forEach((name, at) => { console[name] = before[at]!; });
    target.chrome = chromeBefore;
  }
  return JSON.stringify(seen);
}

test("a carry on's secret inputs reach the client's start as they are, and no reply, log or storage", async () => {
  const r = relay();
  const replies: unknown[] = [];
  const seen = await watched(async () => {
    replies.push(await r.send({ op: "start", request: { resumeHandle: "h1", secretInputs: { code: SECRET, rows: [{ password: SECRET }] } } }));
    replies.push(await relay({ failWith: Object.assign(new Error("The secret inputs given do not fit this run."), { status: 400, apiCode: "invalid_inputs", issues: [{ path: "/secretInputs/rows", code: "resume.secret_input_changed", message: 'Give the input "rows" as it was when this run started.' }, { path: "/inputs/code", code: "inputs.format", message: "A secret is at least 4 characters." }, { path: "/resumeHandle", code: "x", message: "elsewhere" }] }) }).send({ op: "start", request: { resumeHandle: "h1", secretInputs: { code: SECRET } } }));
    replies.push(await r.send({ op: "start", request: { resumeHandle: "h1", secretInputs: SECRET } }));
  });
  assert.deepEqual(r.calls, [["startRun", { resumeHandle: "h1", secretInputs: { code: SECRET, rows: [{ password: SECRET }] } }]]);
  assert.deepEqual(replies[1], { ok: false, code: "failed", httpStatus: 400, coreCode: "invalid_inputs", error: 'The secret inputs given do not fit this run. Give the input "rows" as it was when this run started. code: A secret is at least 4 characters.' });
  assert.deepEqual(replies[2], { ok: false, code: "failed", error: "The secret inputs given could not be read. Type them again." });
  assert.ok(!JSON.stringify([replies, seen]).includes(SECRET));
});

test("secret inputs go only with a resume handle: a start by name sends none", async () => {
  const r = relay();
  await r.send({ op: "start", request: { name: "task.a", secretInputs: { code: SECRET } } });
  assert.deepEqual(r.calls, [["startRun", { name: "task.a", context: { home: { projectId: "project-1" } } }]]);
});

test("an attempt's run is the newest one that can be carried on whose result names it, on whatever page it is", async () => {
  const run = (runId: string, state: string, startedAt: number, attemptId: string | undefined) => ({ runId, state, startedAt, endedAt: startedAt + 5, result: { resumeHandle: `handle-${runId}`, ...(attemptId === undefined ? {} : { attemptId }) } });
  const r = relay({ pageSize: 1, runs: [
    run("run-5", "waiting_for_person", 50, "attempt.2"), run("run-4", "budget_out", 40, "attempt.1"), run("run-3", "waiting_for_person", 30, "attempt.1"),
    run("run-2", "stopped", 25, undefined), run("run-1", "waiting_for_person", 1, "attempt.1"), run("run-0", "achieved", 60, "attempt.1")
  ] });
  const reply = await r.send({ op: "runsOfAttempts", attempts: [{ attemptId: "attempt.1", startedAtMs: 20 }, { attemptId: "attempt.none", startedAtMs: 30 }, "junk"] });
  assert.deepEqual(reply, { ok: true, payload: { runs: { "attempt.1": { runId: "run-4", state: "budget_out", result: { resumeHandle: "handle-run-4", attemptId: "attempt.1" } } } } });
  assert.ok(!r.calls.some(([name, runId]) => name === "getRun" && (runId === "run-1" || runId === "run-0")), "a run that ended before the attempt began is not read");
  const none = relay({ runs: [] });
  assert.deepEqual(await none.send({ op: "runsOfAttempts" }), { ok: true, payload: { runs: {} } });
  assert.deepEqual(none.calls, []);
});

test("a start naming neither a FluxNode nor a run to carry on fails in words and calls nothing", async () => {
  const r = relay();
  const reply = await r.send({ op: "start", request: {} });
  assert.equal(reply.ok, false);
  assert.deepEqual(r.calls, []);
});

test("an answer sends the question and done or declined, an unknown outcome never reaches the client", async () => {
  const r = relay();
  assert.deepEqual(await r.send({ op: "answer", runId: "run-1", eventId: "e1", outcome: "done", note: " ok " }), { ok: true, payload: {} });
  assert.deepEqual(r.calls, [["answer", "run-1", { type: "person_answer", eventId: "e1", outcome: "done", note: "ok" }]]);
  assert.equal((await r.send({ op: "answer", runId: "run-1", eventId: "e1", outcome: "maybe" })).ok, false);
  assert.equal(r.calls.length, 1);
});

test("stop, control and read are one client call each, and need the run", async () => {
  const r = relay();
  await r.send({ op: "stop", runId: "run-1" });
  await r.send({ op: "control", runId: "run-1", action: "take_over" });
  assert.deepEqual(await r.send({ op: "read", runId: "run-1" }), { ok: true, payload: { runId: "run-1", state: "running" } });
  assert.deepEqual(r.calls, [["stop", "run-1", undefined], ["control", "run-1", "take_over"], ["getRun", "run-1"]]);
  assert.equal((await r.send({ op: "stop" })).ok, false);
  assert.equal((await r.send({ op: "control", runId: "run-1", action: "explode" })).ok, false);
  assert.equal((await r.send({ op: "nonsense", runId: "run-1" })).ok, false);
  assert.equal(r.calls.length, 3);
});

test("events come back as one batch after the sequence asked for, and say when the run ended", async () => {
  const r = relay({ events: [{ seq: 1, type: "step" }, { seq: 2, type: "step" }, { seq: 3, type: "ended" }] });
  assert.deepEqual(await r.send({ op: "events", runId: "run-1", after: 1 }), { ok: true, payload: { events: [{ seq: 2, type: "step" }, { seq: 3, type: "ended" }], ended: true } });
  assert.deepEqual(r.calls, [["follow", "run-1", 1]]);
});

test("a run still going answers the events it has, not yet ended", async () => {
  const r = relay({ events: [{ seq: 1, type: "step" }, { seq: 2, type: "cost" }] });
  assert.deepEqual(await r.send({ op: "events", runId: "run-1", after: 0 }), { ok: true, payload: { events: [{ seq: 1, type: "step" }, { seq: 2, type: "cost" }], ended: false } });
});

test("a browser that is not paired is told so, and the token is never in a reply", async () => {
  const reply = await relayFluxNodeRun({ op: "read", runId: "r" }, { client: async () => undefined, projectId: () => "p" });
  assert.deepEqual(reply, { ok: false, code: "not_paired", error: "This browser is not paired with FluxIQ yet." });
});

test("a refused or dropped call is a failed reply with the SDK's sentence", async () => {
  const r = relay({ failWith: Object.assign(new Error("Sign in again."), { status: 401 }) });
  assert.deepEqual(await r.send({ op: "stop", runId: "run-1" }), { ok: false, code: "refused", httpStatus: 401, error: "Sign in again." });
});

test("every start carries the client gateway session id, a carry on does not", async () => {
  const r = relay({}, "project-1", { clientSessionId: () => " gw-7 " });
  await r.send({ op: "start", request: { name: "task.a" } });
  await r.send({ op: "start", request: { resumeHandle: "h1" } });
  assert.deepEqual(r.calls[0], ["startRun", { name: "task.a", context: { home: { projectId: "project-1" }, clientSessionId: "gw-7" } }]);
  assert.deepEqual(r.calls[1], ["startRun", { resumeHandle: "h1" }]);
});

test("the list's Run runs the Flow as itself in its project, with the client session, and Core names the FluxNode", async () => {
  const r = relay({}, "project-1", { clientSessionId: () => "gw-7" });
  const reply = await r.send({ op: "startFlow", flowId: "f1" });
  assert.deepEqual(reply, { ok: true, payload: { runId: "run-1", name: "flow.f1" } });
  assert.deepEqual(r.calls, [["startFlowRun", "f1", "project-1", { context: { clientSessionId: "gw-7" } }]]);
  const bare = relay({}, "project-1");
  await bare.send({ op: "startFlow", flowId: "f2", projectId: "project-9" });
  assert.deepEqual(bare.calls, [["startFlowRun", "f2", "project-9", {}]]);
});

test("the list's Run without its Flow or a project starts nothing, and a refused start is words", async () => {
  const r = relay({}, "");
  assert.equal((await r.send({ op: "startFlow", flowId: "f1" })).ok, false);
  assert.equal((await relay().send({ op: "startFlow" })).ok, false);
  const refused = relay({ failWith: new Error("No such Flow.") });
  const reply = await refused.send({ op: "startFlow", flowId: "f1" });
  assert.equal(reply.ok ? "" : reply.error, "No such Flow.");
  assert.deepEqual(r.calls, []);
});
