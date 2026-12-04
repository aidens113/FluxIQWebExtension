// The chat's answer turn over Core's attempt records: `readThread` and `readAttempt` read Core's
// routes through the panel's request, through the contract; Run again and Carry on are FluxNode runs.
// Pure unit: the background is a scripted `request`.

import assert from "node:assert/strict";
import test from "node:test";
import { automationStudioTaskAttemptNoLoopsCaught, parseAutomationStudioTaskResult } from "@fluxiq/contracts/automation";
import { RUNTIME_MESSAGES } from "../../../../../../shared/constants";
import { AUTOMATION_PANEL_MESSAGES } from "../../../../../../shared/protocol";
import type { PanelMessage, PanelResult, PanelStore } from "../../../../../state";
import { createExtensionChatTransport } from "../../../create-extension-chat-transport";

const attempt = (over: Record<string, unknown> = {}) => ({
  taskId: "task.1", attemptId: "attempt.1", ordinal: 1, projectId: "p1", flowId: "flow-1", runId: "explore.1", path: "explore", status: "achieved",
  spend: { calls: 3, inputTokens: 10, outputTokens: 5, usd: 0.42, ms: 900 }, budget: { usd: 5 }, liveSteps: 2, loopsCaught: automationStudioTaskAttemptNoLoopsCaught(), startedAtMs: 2000, endedAtMs: 2900,
  ...over
});
const confirmed = (attemptId = "attempt.1") => ({ attemptId, kind: "plain_answer", label: "confirmed", timesChecked: 1, source: "exploration", acts: [], answerText: { text: "Three loans.", author: "model" }, checkedWhat: "The list of loans." });
const SAVED = { state: "partly_works", trust: "unproven", flowId: "flow-1", savedAtMs: 2900 };
const outcomes = (...values: unknown[]): PanelResult<unknown> => ({ ok: true, value: { ok: true, payload: { outcomes: values } } });

function setup(script: { thread?: PanelResult<unknown>; attempt?: PanelResult<unknown>; run?: PanelResult<unknown>; start?: PanelResult<unknown>; tasks?: PanelResult<unknown> }) {
  const sent: PanelMessage[] = [];
  const request = (async (message: PanelMessage) => {
    sent.push(message);
    if (message.type === AUTOMATION_PANEL_MESSAGES.listTasks) return script.tasks ?? { ok: false, sentence: "no task list" };
    if (message.type === AUTOMATION_PANEL_MESSAGES.taskOutcomes) return (message.attemptId === undefined ? script.thread : script.attempt) ?? { ok: false, sentence: "no answer" };
    if (message.type === RUNTIME_MESSAGES.panelFluxNodeRun) return (message.op === "start" ? script.start : script.run) ?? { ok: false, sentence: "no run call" };
    return { ok: false, sentence: "unexpected" };
  }) as PanelStore["request"];
  const transport = createExtensionChatTransport(request, () => () => undefined);
  assert.ok(transport.results);
  return { results: transport.results, sent };
}

test("readThread reads the thread's attempts from Core, and says how it asked", async () => {
  const t = setup({ thread: outcomes({ attempt: attempt(), result: confirmed(), saved: SAVED }) });
  const read = await t.results.readThread({ projectId: "p1", conversationId: "c1" });
  assert.deepEqual(t.sent, [{ type: AUTOMATION_PANEL_MESSAGES.taskOutcomes, projectId: "p1", conversationId: "c1" }]);
  assert.ok(read.ok);
  const [outcome] = read.value.outcomes;
  assert.equal(outcome?.attempt.status, "achieved");
  assert.equal(outcome?.attempt.spend.usd, 0.42);
  assert.deepEqual(outcome?.saved, SAVED);
  assert.equal(parseAutomationStudioTaskResult(outcome?.result).ok, true);
  assert.equal(outcome?.spendUnknown, undefined, "an attempt's spend is real");
});

test("saved steps that ran and had their stopping step repaired reach the chat as repaired (t878)", async () => {
  const repaired = { ...SAVED, repaired: true };
  const t = setup({ thread: outcomes({ attempt: attempt({ path: "run_flow_then_repair", runId: "flow.1" }), result: { ...confirmed(), source: "flow" }, saved: repaired }) });
  const read = await t.results.readThread({ projectId: "p1", conversationId: "c1" });
  assert.ok(read.ok);
  assert.deepEqual(read.value.outcomes[0]?.saved, repaired);
});

test("a thread with no attempts is an empty list, and a working row is a row", async () => {
  const none = setup({ thread: outcomes() });
  assert.deepEqual(await none.results.readThread({ projectId: "p1", conversationId: "c1" }), { ok: true, value: { outcomes: [] } });
  const working = setup({ thread: outcomes({ attempt: attempt({ status: "working", endedAtMs: undefined }) }) });
  const read = await working.results.readThread({ projectId: "p1", conversationId: "c1" });
  assert.ok(read.ok);
  assert.equal(read.value.outcomes[0]?.attempt.status, "working");
});

test("a record the contract refuses is a failed read, never a guess", async () => {
  const bad: unknown[] = [
    { attempt: attempt({ status: "failed" }) },
    { attempt: attempt(), result: { ...confirmed(), label: "probably" } },
    // Each parses alone, and they disagree: a tick on an answer nobody confirmed.
    { attempt: attempt(), result: { ...confirmed(), label: "unverified" } },
    { attempt: attempt(), result: confirmed("attempt.other") },
    { attempt: attempt(), result: confirmed(), saved: { state: "ready", trust: "unproven", flowId: "flow-1", savedAtMs: 1, lastWorkedAtMs: 1 } },
    { attempt: attempt(), result: confirmed(), comparedTo: { attemptId: "attempt.0" } },
    { attempt: attempt(), result: confirmed(), spentForReal: true },
    { attempt: attempt() },
    { attempt: attempt({ projectId: "another-project" }), result: confirmed() },
    "not an outcome"
  ];
  for (const value of bad) {
    const t = setup({ thread: outcomes({ attempt: attempt({ attemptId: "attempt.good", runId: "explore.good" }), result: confirmed("attempt.good") }, value), attempt: { ok: true, value: { ok: true, payload: { outcome: value } } } });
    const read = await t.results.readThread({ projectId: "p1", conversationId: "c1" });
    assert.equal(read.ok, false, JSON.stringify(value));
    if (!read.ok) assert.equal(read.sentence, "FluxIQ's account of this task could not be read.");
    assert.equal((await t.results.readAttempt({ projectId: "p1", attemptId: "attempt.1" })).ok, false, JSON.stringify(value));
  }
  const notAList = setup({ thread: { ok: true, value: { ok: true, payload: { outcomes: "nope" } } } });
  assert.equal((await notAList.results.readThread({ projectId: "p1", conversationId: "c1" })).ok, false);
});

test("a refusal from Core is a failed read in Core's own words", async () => {
  const t = setup({ thread: { ok: false, sentence: "What was kept of this task could not be read, so I cannot say how it went." } });
  assert.deepEqual(await t.results.readThread({ projectId: "p1", conversationId: "c1" }), { ok: false, sentence: "What was kept of this task could not be read, so I cannot say how it went." });
});

test("readAttempt reads one attempt from Core, and says Core's words when it cannot find it", async () => {
  const t = setup({ attempt: { ok: true, value: { ok: true, payload: { outcome: { attempt: attempt(), result: confirmed() } } } } });
  const read = await t.results.readAttempt({ projectId: "p1", attemptId: "attempt.1" });
  assert.deepEqual(t.sent, [{ type: AUTOMATION_PANEL_MESSAGES.taskOutcomes, projectId: "p1", attemptId: "attempt.1" }]);
  assert.ok(read.ok);
  assert.equal(read.value.attempt.attemptId, "attempt.1");
  const missing = setup({ attempt: { ok: false, sentence: "I could not find that attempt." } });
  assert.deepEqual(await missing.results.readAttempt({ projectId: "p1", attemptId: "attempt.none" }), { ok: false, sentence: "I could not find that attempt." });
});

test("the port says nothing against real spend: Core's attempts carry real spend", () => {
  assert.equal(setup({}).results.reportsSpend, undefined);
});

// A person closes the popup while a task goes on, and opens it again after it finished. The result is Core's,
// so the new panel's first read tells it, though this port never saw a push for it.
test("a task that finished while no panel was open is told by the first read of a panel opened afterwards", async () => {
  let kept: unknown[] = [];
  const request = (async (message: PanelMessage) => {
    if (message.type === AUTOMATION_PANEL_MESSAGES.taskOutcomes) return outcomes(...kept);
    return { ok: false, sentence: "unexpected" };
  }) as PanelStore["request"];
  const open = () => createExtensionChatTransport(request, () => () => undefined).results!;
  const before = open();
  assert.deepEqual(await before.readThread({ projectId: "p1", conversationId: "c1" }), { ok: true, value: { outcomes: [] } });
  // The popup is closed here: nothing is listening, and the task finishes.
  kept = [{ attempt: attempt(), result: confirmed(), saved: SAVED }];
  const after = open();
  const read = await after.readThread({ projectId: "p1", conversationId: "c1" });
  assert.ok(read.ok);
  assert.deepEqual(read.value.outcomes.map((outcome) => [outcome.attempt.attemptId, outcome.attempt.status, outcome.result?.label]), [["attempt.1", "achieved", "confirmed"]]);
  const one = await open().readAttempt({ projectId: "p1", attemptId: "attempt.1" });
  assert.equal(one.ok, false, "this scripted Core answers a thread, and the attempt read asks for its own");
});

const PROVENANCE = { route: "ran the Flow it had saved", startedFrom: "a saved Flow of 2 steps", steps: [{ position: 1, label: "Open loans", from: "saved", ran: true }, { position: 2, label: "Renew", from: "worked_out", ran: false }] };

test("an attempt's provenance reaches the chat through the contract's parse, and an attempt with none has none", async () => {
  const t = setup({ thread: outcomes({ attempt: attempt(), result: confirmed(), provenance: PROVENANCE }, { attempt: attempt({ attemptId: "attempt.2", runId: "explore.2", startedAtMs: 3000, endedAtMs: 3900 }), result: confirmed("attempt.2") }), attempt: { ok: true, value: { ok: true, payload: { outcome: { attempt: attempt(), result: confirmed(), provenance: PROVENANCE } } } } });
  const read = await t.results.readThread({ projectId: "p1", conversationId: "c1" });
  assert.ok(read.ok);
  assert.deepEqual(read.value.outcomes[0]?.provenance, PROVENANCE);
  assert.equal("provenance" in read.value.outcomes[1]!, false);
  const one = await t.results.readAttempt({ projectId: "p1", attemptId: "attempt.1" });
  assert.ok(one.ok);
  assert.deepEqual(one.value.provenance, PROVENANCE);
});

test("a provenance that is not exactly the shape fails the read, and nothing is dropped silently", async () => {
  const bad: unknown[] = [
    "steps",
    { ...PROVENANCE, extra: 1 },
    { route: "x", startedFrom: "y" },
    { ...PROVENANCE, steps: [{ position: 1, label: "Open", from: "saved" }] },
    { ...PROVENANCE, steps: [{ position: 1, label: "Open", from: "invented", ran: true }] },
    { ...PROVENANCE, steps: [{ position: 1.5, label: "Open", from: "saved", ran: true }] },
    { ...PROVENANCE, steps: [{ position: 1, label: "Open", from: "saved", ran: "yes" }] },
    { ...PROVENANCE, steps: [{ position: 1, label: "Open", from: "saved", ran: true, hidden: true }] }
  ];
  for (const provenance of bad) {
    const t = setup({ thread: outcomes({ attempt: attempt(), result: confirmed(), provenance }) });
    assert.equal((await t.results.readThread({ projectId: "p1", conversationId: "c1" })).ok, false, JSON.stringify(provenance));
  }
});

const reply = (payload: unknown): PanelResult<unknown> => ({ ok: true, value: { ok: true, payload } });

// Core names a chat task's FluxNode `chat.<hex>`, never by the task's id (`task.<hex>`), and its task row carries that name.
const row = (fluxNodeName?: string) => ({ taskId: "task.1", flowId: "flow-1", ...(fluxNodeName === undefined ? {} : { fluxNodeName }), attemptCount: 1, latest: { attempt: attempt(), result: confirmed() } });
const TASKS = reply({ tasks: [row("chat.abc123")], nextCursor: null });

test("run again starts the FluxNode Core's task row names, not the task's id", async () => {
  const t = setup({ tasks: TASKS, start: reply({ runId: "run-2", name: "chat.abc123" }) });
  assert.deepEqual(await t.results.runAgain({ projectId: "p1", taskId: "task.1" }), { ok: true, value: { attemptId: "run-2", fluxNodeName: "chat.abc123" } });
  assert.deepEqual(t.sent.at(-1), { type: RUNTIME_MESSAGES.panelFluxNodeRun, op: "start", request: { name: "chat.abc123" } });
  assert.equal(t.sent.some((message) => message.type === RUNTIME_MESSAGES.panelFluxNodeRun && message.op === "runsOfAttempts"), false, "no lookup of runs");
});

test("run again on a task whose row names no FluxNode says so and starts nothing", async () => {
  const t = setup({ tasks: reply({ tasks: [row()], nextCursor: null }) });
  const answer = await t.results.runAgain({ projectId: "p1", taskId: "task.1" });
  assert.equal(answer.ok, false);
  assert.equal(t.sent.some((message) => message.type === RUNTIME_MESSAGES.panelFluxNodeRun && message.op === "start"), false);
});

test("a run again FluxIQ refuses is its sentence", async () => {
  const t = setup({ tasks: TASKS, start: { ok: false, sentence: "This task is still going." } });
  assert.deepEqual(await t.results.runAgain({ projectId: "p1", taskId: "task.1" }), { ok: false, sentence: "This task is still going." });
});

const runsOf = (result: Record<string, unknown> | undefined, attemptId = "attempt.1"): PanelResult<unknown> => reply({ runs: result === undefined ? {} : { [attemptId]: { runId: "fnr-1", state: "waiting_for_person", result } } });
const ASKED = { type: RUNTIME_MESSAGES.panelFluxNodeRun, op: "runsOfAttempts", attempts: [{ attemptId: "attempt.1", startedAtMs: 2000 }] };

// An attempt's record names the run of its own it happened in (`explore.1`), never the FluxNode run a resume starts from.
test("carrying an attempt on finds the FluxNode run it ended in and starts a run from its handle with the budget to add", async () => {
  const t = setup({
    attempt: reply({ outcome: { attempt: attempt(), result: confirmed() } }),
    run: runsOf({ resumeHandle: "handle-1" }),
    start: reply({ runId: "run-2", name: "task.1" })
  });
  assert.deepEqual(await t.results.addBudgetAndCarryOn!({ projectId: "p1", attemptId: "attempt.1", addUsd: 2 }), { ok: true, value: { attemptId: "run-2", budgetUsd: 7 } });
  assert.deepEqual(t.sent, [
    { type: AUTOMATION_PANEL_MESSAGES.taskOutcomes, projectId: "p1", attemptId: "attempt.1" },
    ASKED,
    { type: RUNTIME_MESSAGES.panelFluxNodeRun, op: "start", request: { resumeHandle: "handle-1", addBudgetUsd: 2 } }
  ]);
});

test("the secret inputs a person gave go with the carry on's start, in that one message and no other, and in no answer", async () => {
  const t = setup({ attempt: reply({ outcome: { attempt: attempt(), result: confirmed() } }), run: runsOf({ resumeHandle: "handle-1" }), start: reply({ runId: "run-2", name: "task.1" }) });
  const answer = await t.results.addBudgetAndCarryOn!({ projectId: "p1", attemptId: "attempt.1", addUsd: 0, secretInputs: { code: "hunter22-secret" } });
  assert.deepEqual(answer, { ok: true, value: { attemptId: "run-2", budgetUsd: 5 } });
  const holding = t.sent.filter((message) => JSON.stringify(message).includes("hunter22-secret"));
  assert.deepEqual(holding, [{ type: RUNTIME_MESSAGES.panelFluxNodeRun, op: "start", request: { resumeHandle: "handle-1", secretInputs: { code: "hunter22-secret" } } }]);
});

test("a refused carry on is told in Core's own words, not the panel's general sentence", async () => {
  const refused: PanelResult<unknown> = { ok: false, sentence: "FluxIQ couldn't finish that.", detail: 'The secret inputs given do not fit this run. Give the input "code" again to carry this run on.', code: "failed", coreCode: "invalid_inputs" };
  const t = setup({ attempt: reply({ outcome: { attempt: attempt(), result: confirmed() } }), run: runsOf({ resumeHandle: "handle-1" }), start: refused });
  const answer = await t.results.addBudgetAndCarryOn!({ projectId: "p1", attemptId: "attempt.1", addUsd: 0, secretInputs: {} });
  assert.equal(answer.ok, false);
  if (!answer.ok) assert.equal(answer.sentence, refused.detail);
});

test("an outcome whose run needs its secret inputs again, or a client, says so in Core's words; a run that cannot be read adds nothing", async () => {
  const waiting = { attempt: attempt({ status: "waiting_for_person", waitingFor: "interrupted", endedAtMs: undefined }) };
  const read = async (run: PanelResult<unknown>, thread = outcomes({ attempt: attempt({ attemptId: "attempt.0", startedAtMs: 1000, endedAtMs: 1500 }), result: confirmed("attempt.0") }, waiting)) => {
    const t = setup({ thread, attempt: reply({ outcome: waiting }), run });
    const answer = await t.results.readThread({ projectId: "p1", conversationId: "c1" });
    assert.ok(answer.ok);
    return { outcomes: answer.value.outcomes, sent: t.sent, results: t.results };
  };
  const needed = [{ name: "code", takes: "text" }];
  const asking = await read(runsOf({ resumeHandle: "handle-1", waitingFor: "Give them again.", waitingReason: "person", secretInputsNeeded: needed }));
  assert.deepEqual(asking.sent.slice(1), [ASKED], "only the task's newest attempt is asked about");
  assert.deepEqual([asking.outcomes[1]?.secretInputsNeeded, asking.outcomes[1]?.waitingWords], [needed, "Give them again."]);
  assert.equal(asking.outcomes[0]?.secretInputsNeeded, undefined);
  const one = await asking.results.readAttempt({ projectId: "p1", attemptId: "attempt.1" });
  assert.ok(one.ok);
  assert.deepEqual(one.value.secretInputsNeeded, needed);
  const client = await read(runsOf({ resumeHandle: "handle-1", waitingFor: "Connect a browser, then carry this on.", waitingReason: "client" }));
  assert.deepEqual([client.outcomes[1]?.waitingReason, client.outcomes[1]?.waitingWords], ["client", "Connect a browser, then carry this on."]);
  for (const nothing of [runsOf(undefined), runsOf({ resumeHandle: "handle-1", waitingFor: "Sign in.", waitingReason: "person" }), { ok: false as const, sentence: "FluxIQ could not be reached." }]) {
    const plain = await read(nothing);
    assert.deepEqual(Object.keys(plain.outcomes[1]!), ["attempt"]);
  }
  const ended = await read(runsOf({ resumeHandle: "handle-1", secretInputsNeeded: needed }), outcomes({ attempt: attempt(), result: confirmed() }));
  assert.equal(ended.sent.length, 1, "nothing to carry on, nothing is asked");
});

test("a carry-on with nothing to go on from says so, and starts nothing", async () => {
  const noHandle = setup({ attempt: reply({ outcome: { attempt: attempt(), result: confirmed() } }), run: runsOf(undefined) });
  assert.deepEqual(await noHandle.results.addBudgetAndCarryOn!({ projectId: "p1", attemptId: "attempt.1", addUsd: 0 }), { ok: false, sentence: "There is nothing to carry on from." });
  assert.equal(noHandle.sent.some((message) => message.op === "start"), false);
  const missing = setup({ attempt: { ok: false, sentence: "I could not find that attempt." } });
  assert.deepEqual(await missing.results.addBudgetAndCarryOn!({ projectId: "p1", attemptId: "attempt.9", addUsd: 1 }), { ok: false, sentence: "I could not find that attempt." });
});
