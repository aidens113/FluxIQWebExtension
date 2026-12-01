import assert from "node:assert/strict";
import test from "node:test";
import { RunnerFailure } from "../../failure.js";
import type { LabRunEvidence } from "../fluxnode-run/index.js";
import { persistedFlowRunOutcomeOf } from "../persisted-flow-run.js";
import { attempt, evidenceOf, outcomeOfDetail } from "./support/index.js";

// What a FluxNode run of a saved Flow did, read for the Lab's judges from the run's evidence (`getRunEvidence`).

const detail = (actionAttempts: unknown[] = [attempt()], extra: Record<string, unknown> = {}, status = "succeeded") => ({
  summary: { runId: "run.one", projectId: "project.web", flowId: "flow.new", status, routeDecisionCount: 0, subflowEntryCount: 0, actionAttemptCount: actionAttempts.length, updatedAt: 2_000 },
  routeDecisions: [], subflows: [], actionAttempts, interventions: [], ...extra,
});

test("an attempt is identified by its node, because every recorded action shares one node definition", async () => {
  const outcome = await outcomeOfDetail(detail([attempt({ nodeId: "node.type", definitionId: "builtin.policy.action" })]), { actionTypes: new Map([["node.type", "web.dom.type"]]) });
  assert.deepEqual(outcome.actions.map((action) => [action.actionType, action.nodeId, action.status]), [["web.dom.type", "node.type", "succeeded"]]);
});

test("a clean run reports its actions, no failure, and the FluxNode run behind it, read from the session", async () => {
  const outcome = await outcomeOfDetail(detail(), {}, { route: "run_flow", calls: 0 });
  assert.equal(outcome.runId, "run.one", "the outcome's run is the session the run worked under");
  assert.equal(outcome.status, "succeeded");
  assert.equal(outcome.failure, null);
  assert.equal(outcome.actions.length, 1);
  assert.deepEqual(outcome.fluxNode, { runId: "fluxnode.run.one", status: "achieved", route: "run_flow", path: "replayed", modelCalls: 0, usd: 0, actionsFrom: "session", gaps: [] });
});

test("a failed run is a result, not a runner fault: the ending is the FluxNode run's and the structured failure survives", async () => {
  const failure = { category: "auth_required", code: "session.expired", retryable: false };
  const outcome = await outcomeOfDetail(detail([attempt({ status: "failed", failure })], {}, "failed"));
  assert.equal(outcome.status, "failed");
  assert.equal(outcome.fluxNode.status, "budget_out");
  assert.deepEqual(outcome.failure, failure);
  assert.equal(outcome.actions[0]?.status, "failed");
  // A Stop is a cancel, and only an achieved run succeeded.
  assert.equal((await outcomeOfDetail(detail(), {}, { status: "stopped" })).status, "cancelled");
  assert.equal((await outcomeOfDetail(detail(), {}, { status: "waiting_for_person" })).status, "failed");
});

test("a refuted result's attempt is the result's verification, not a failed action of the step Core filed it under", async () => {
  const refutation = { category: "output_not_observed", code: "core.result.does_not_answer_request", retryable: false, stage: "verification" };
  const actionTypes = new Map([["node.s5", "web.dom.click"], ["node.s6", "web.browser.navigate"]]);
  const steps = [attempt({ attemptId: "attempt.s5", nodeId: "node.s5", order: 1, startedAt: 1_000, finishedAt: 1_100 }), attempt({ attemptId: "attempt.s6", nodeId: "node.s6", order: 2, startedAt: 1_100, finishedAt: 1_400 })];
  const outcome = await outcomeOfDetail(detail([...steps, attempt({ attemptId: "result-verification.run.one", nodeId: "node.s6", order: 3, status: "failed", startedAt: 1_400, finishedAt: 2_628, failure: refutation })], {}, "failed"), { actionTypes });
  assert.deepEqual(outcome.actions.map((action) => [action.actionType, action.nodeId, action.status]), [["web.dom.click", "node.s5", "succeeded"], ["web.browser.navigate", "node.s6", "succeeded"], ["result_verification", null, "failed"]]);
  assert.deepEqual(outcome.failure, refutation);
  assert.equal(outcome.extractionDurationsByNode.get("node.s6"), 300);
});

test("the run's failure is the one that decided it, and a fault the ladder recovered from is reported as recovered", async () => {
  const missed = { category: "target_not_found", code: "web.target.not_found", retryable: true };
  const outcome = await outcomeOfDetail(detail([
    attempt({ attemptId: "a.1", nodeId: "node.click", order: 0, status: "failed", failure: missed }),
    attempt({ attemptId: "a.2", nodeId: "node.click", order: 1, status: "succeeded", metadata: { retry: { attempt: 2, rung: "retry" } } }),
  ]));
  assert.equal(outcome.failure, null);
  assert.deepEqual(outcome.recoveredFailures, [missed]);
});

test("a failure record Core's own parser rejects is treated as absent, never half-read", async () => {
  const outcome = await outcomeOfDetail(detail([attempt({ status: "failed", failure: { category: 7, code: ["not", "a", "code"] } })], {}, "failed"));
  assert.equal(outcome.actions[0]?.failure, null);
  assert.equal(outcome.failure, null);
});

test("harness activations come from the session's interventions, leaving out Core's post-run result checks", async () => {
  const interventions = [
    { interventionId: "intervention.one", kind: "diagnosis", validation: { ok: true, issues: [] } },
    { interventionId: "intervention.check", kind: "diagnosis", metadata: { source: "verifyAutomationStudioRunResult" }, validation: { ok: true, issues: [] } },
  ];
  const outcome = await outcomeOfDetail(detail([attempt()], { interventions }));
  assert.equal(outcome.harnessActivations, 1);
});

test("a run's rows are the evidence's datasets, every row, with a field another row has restored as null and a non-string counted", async () => {
  const outcome = await outcomeOfDetail(detail(), {}, { datasets: [{ datasetId: "dataset.read", recordCount: 3, summary: { nodeIds: ["node.read"], truncated: false, invalidCount: 0 }, rows: [{ name: "A", price: "1" }, { name: "B" }, { name: "C", price: 3 }] }] });
  assert.deepEqual(outcome.extracted.map((dataset) => [dataset.datasetId, dataset.nodeIds, dataset.recordCount, dataset.pages]), [["dataset.read", ["node.read"], 3, 1]]);
  assert.deepEqual(outcome.extracted[0]?.records, [{ name: "A", price: "1" }, { name: "B", price: null }, { name: "C" }]);
  assert.equal(outcome.extractedNonStringValues, 1);
  assert.deepEqual((await outcomeOfDetail(detail())).extracted, [], "a run that stored no dataset reads none");
});

test("a dataset whose rows do not add up to the count Core stored is refused", async () => {
  await assert.rejects(outcomeOfDetail(detail(), {}, { datasets: [{ datasetId: "dataset.read", recordCount: 5, rows: [{ name: "A" }] }] }), (error: unknown) => error instanceof RunnerFailure && /stored 5 record\(s\) for a run dataset and its evidence carried 1/u.test(error.message));
});

test("where the session kept no action record, the attempt's trail is what the Flow did, in Core's own facts", async () => {
  const failure = { category: "target_not_found", code: "web.target.not_found", retryable: true };
  const trail = [
    { did: "web.dom.click", on: "Search", framework: { status: "succeeded" } },
    { did: "web.dom.extract", framework: { status: "failed", failure } },
    { did: "(withheld)", framework: { skipped: { reason: "absent" } } },
  ];
  const outcome = await outcomeOfDetail(detail([]), {}, { trail, status: "budget_out" });
  assert.equal(outcome.fluxNode.actionsFrom, "trail");
  assert.deepEqual(outcome.actions.map((action) => [action.actionType, action.nodeId, action.status]), [["web.dom.click", null, "succeeded"], ["web.dom.extract", null, "failed"], ["unknown", null, "skipped"]]);
  assert.deepEqual(outcome.failure, failure);
  // An answer-first replay keeps a run detail with no attempts; a run with no session at all reads the same way.
  assert.equal((await outcomeOfDetail(undefined, {}, { trail })).fluxNode.actionsFrom, "trail");
});

test("a run that kept neither an action record nor a trail step is refused, with Core's gap words, never read as an empty success", async () => {
  const gaps = [{ part: "actions", reason: "Core could not read the action records of the session this attempt ran under." }];
  await assert.rejects(outcomeOfDetail(detail([]), {}, { gaps }), (error: unknown) => error instanceof RunnerFailure && error.category === "action.dispatch" && error.message.includes("could not read the action records"));
});

test("a run that has not ended, or kept no attempt, has no outcome to judge", () => {
  const running = { ...evidenceOf(detail()), result: undefined };
  assert.throws(() => persistedFlowRunOutcomeOf(running as unknown as LabRunEvidence), /has not ended/u);
  const gaps = [{ part: "attempt", reason: "Core keeps no record of this run's attempt." }];
  assert.throws(() => persistedFlowRunOutcomeOf(evidenceOf(detail(), { noAttempt: true, gaps })), /kept no attempt to judge: attempt: Core keeps no record/u);
});

test("the result's verification is the session's where it kept one, else the FluxNode run's verdict", async () => {
  assert.equal((await outcomeOfDetail(detail([attempt()], { metadata: { resultVerification: { status: "refuted" } } }), {}, { verdict: "confirmed" })).resultVerification, "refuted");
  assert.equal((await outcomeOfDetail(detail(), {}, { verdict: "confirmed" })).resultVerification, "confirmed");
  assert.equal((await outcomeOfDetail(detail())).resultVerification, null);
});

test("a detail of another run than the session the attempt names is refused", async () => {
  const other = { summary: { runId: "run.other", status: "succeeded" }, actionAttempts: [attempt()], interventions: [] };
  const evidence = evidenceOf(other);
  const attemptOf = evidence.attempts[0] as { sessionRunId?: string };
  attemptOf.sessionRunId = "run.one";
  assert.throws(() => persistedFlowRunOutcomeOf(evidence), /different run/u);
});

test("the run's start is the recording position of its first attempt on a recorded node", async () => {
  const candidateOrder = new Map([["node.b", 1], ["node.c", 2]]);
  const outcome = await outcomeOfDetail(detail([attempt({ nodeId: "node.x", order: 0 }), attempt({ attemptId: "a.2", nodeId: "node.b", order: 1 })]), { candidateOrder });
  assert.equal(outcome.startCandidateIndex, 1);
  assert.equal(Object.hasOwn(await outcomeOfDetail(detail()), "startCandidateIndex"), false);
});

test("the Flow run recorded inside the attempt is read first, ahead of the attempt's own run detail", async () => {
  const inner = { ...detail([attempt({ nodeId: "node.inner", definitionId: "builtin.policy.action" })]), summary: { runId: "run.inner", projectId: "project.web", flowId: "flow.new", status: "succeeded", routeDecisionCount: 0, subflowEntryCount: 0, actionAttemptCount: 1, updatedAt: 2_000 } };
  const outcome = await outcomeOfDetail(detail([attempt({ nodeId: "node.outer" })]), { actionTypes: new Map([["node.inner", "web.dom.click"]]) }, { flowRuns: [{ sessionRunId: "run.inner", runDetail: inner }] });
  assert.equal(outcome.runId, "run.inner");
  assert.deepEqual(outcome.actions.map((action) => [action.actionType, action.nodeId]), [["web.dom.click", "node.inner"]]);
  assert.equal(outcome.fluxNode.actionsFrom, "session");
});

test("the newest Flow run is the one read, and a Flow run with no action attempts falls back to the attempt's run detail", async () => {
  const run = (id: string, node: string) => ({ ...detail([attempt({ nodeId: node })]), summary: { runId: id, status: "succeeded" } });
  const newest = await outcomeOfDetail(detail(), {}, { flowRuns: [{ sessionRunId: "run.a", runDetail: run("run.a", "node.a") }, { sessionRunId: "run.b", runDetail: run("run.b", "node.b") }] });
  assert.deepEqual(newest.actions.map((action) => action.nodeId), ["node.b"]);
  const empty = { summary: { runId: "run.empty", status: "succeeded" }, actionAttempts: [], interventions: [] };
  const fallback = await outcomeOfDetail(detail([attempt({ nodeId: "node.outer" })]), {}, { flowRuns: [{ sessionRunId: "run.empty", runDetail: empty }] });
  assert.equal(fallback.runId, "run.one");
  assert.deepEqual(fallback.actions.map((action) => action.nodeId), ["node.outer"]);
});
