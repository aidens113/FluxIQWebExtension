// The created-Flow lane on FluxNode runs: a live instruction task is handed to Core as a FluxNode run -- from the
// extension's chat, as a person starts one, or test-only by the Lab through the SDK -- and that run explores and saves
// the Flow. The first run's answer is scored on the site it left, before anything is reset. Then the saved Flow runs
// again, as its FluxNode, once or more: each later run is proven to have started from exactly the Flow its
// predecessor saved and to have replayed it, its model calls are counted, and it is judged by the task's oracles.
// Everything is read from the runs' own evidence; the lane calls no build, review or runtime-session route of Core.

import { flowScoreOf, type RunAnswerScore } from "@fluxiq-web-extension/test-contracts";
import { RunnerFailure } from "../../../failure.js";
import { assertFlowFailure } from "../../expectations.js";
import { labFluxNode, runLabFluxNodeAttempts, type LabRunEvidence } from "../../fluxnode-run/index.js";
import { LAB_PROJECT_DOMAIN_ID } from "../../lab-project-domain.js";
import { flowLaneObservation } from "../../lane-observation.js";
import { persistedFlowRunOutcomeOf } from "../../persisted-flow-run.js";
import { resetScenarioLab } from "../../reset-scenario-lab.js";
import { assertFlowDidNotStopEarly } from "../../run-flow-lane.js";
import { judgeAttemptAnswer, type AttemptAnswerJudgement } from "../answer/index.js";
import { followChatFluxNodeRun } from "../chat/index.js";
import { judgeCreatedFlowDataset } from "../judgement.js";
import { assertCreatedFlowOracles, createdFlowOraclesHold, judgeCreatedFlowOracles } from "../oracles.js";
import { assertCreatedFlowReachesItsOwnPage } from "../own-page.js";
import { judgeCreatedFlowPermissionStop, readCreatedFlowPermissionAsks } from "../permission-point.js";
import { describeCreatedFlowRequest } from "../request.js";
import type { SiteBaseline } from "../site-change/index.js";
import { readSavedFlowGraph, savedFlowGraphRecord, type SavedFlowGraph } from "./graph.js";
import { runLaterAttempt, savedFlowVersion, type CreatedFlowLaterAttempt, type SavedFlowVersion } from "./later-attempt.js";
import { assertRunNotWaitingForSetup, attemptEndingOfRun, runWaitsForPermission, savedFlowOfRun } from "./run-ending.js";
import { createdFlowRunSummary } from "./snapshot.js";
import type { CreatedFlowGraphRead, CreatedFlowLaneAnswerOnly, CreatedFlowLaneEvidence, CreatedFlowLaneIncomplete, CreatedFlowLaneInput, CreatedFlowLanePermissionStop, CreatedFlowLaneStage, CreatedFlowRunSummary } from "./types.js";

/** What the lane has learned so far, filled in as it goes so a failure can be written down beside it. */
type Progress = {
  stage: CreatedFlowLaneStage;
  published: boolean;
  first?: CreatedFlowRunSummary;
  flowId?: string | null;
  baseline?: SiteBaseline;
  answer?: AttemptAnswerJudgement;
  graph?: CreatedFlowGraphRead;
  laterAttempts: CreatedFlowLaterAttempt[];
  run?: CreatedFlowLaneEvidence["run"];
};

/**
 * Runs the task as a FluxNode, scores the answer, runs the saved Flow `laterAttempts` times, and judges it. However it
 * ends, it writes down what it knew: `recordEvidence` once a later run was judged, `recordIncompleteEvidence` when it
 * stopped before that. The failure is rethrown unchanged either way.
 */
export async function runCreatedFlowLane(input: CreatedFlowLaneInput): Promise<CreatedFlowLaneEvidence | CreatedFlowLanePermissionStop | CreatedFlowLaneAnswerOnly> {
  const progress: Progress = { stage: "first-run", published: false, laterAttempts: [] };
  try {
    return await runAndJudge(input, progress);
  } catch (error) {
    if (progress.first !== undefined && !progress.published && input.recordIncompleteEvidence) {
      await input.recordIncompleteEvidence(incompleteEvidence(input, progress, error))
        .catch(/* best-effort: the lane failure rethrown below is this run's finding and must not be replaced by a failed artifact write */ () => undefined);
    }
    throw error;
  }
}

async function runAndJudge(input: CreatedFlowLaneInput, progress: Progress): Promise<CreatedFlowLaneEvidence | CreatedFlowLanePermissionStop | CreatedFlowLaneAnswerOnly> {
  const { request, workflow } = input;
  if (workflow.workflowId !== request.workflowId || workflow.variant?.id !== request.variantId) {
    throw new RunnerFailure("fixture.invalid", "The created-Flow lane was handed a workflow other than the one its task resolved to");
  }
  if (!Number.isSafeInteger(input.laterAttempts) || input.laterAttempts < 1) throw new RunnerFailure("fixture.invalid", `The created-Flow lane needs at least one later attempt on the saved Flow (its judged whole run), and was asked for ${input.laterAttempts}`);
  await input.prepareFlowPage("build");
  if (input.answerStage) progress.baseline = await input.answerStage.readBaseline();
  const evidence = await startFirstRun(input);
  progress.first = createdFlowRunSummary(evidence);
  progress.flowId = progress.first.flowId;
  // The run's spend is settled before anything about it is judged; a breach outranks the judgement.
  await input.settleRun(evidence, "first");
  assertRunNotWaitingForSetup(evidence);
  progress.stage = "permission";
  const stopped = await permissionStopOf(input, evidence, progress);
  if (stopped) return stopped;
  progress.stage = "answer";
  const savedFlowId = savedFlowOfRun(evidence);
  // On the first attempt itself, before anything below can reset the fixture.
  if (input.answerStage) progress.answer = await judgeAttemptAnswer({ request, workflow, scenarioOrigin: input.scenarioOrigin, ending: attemptEndingOfRun(evidence), stage: input.answerStage, run: evidence, baseline: progress.baseline ?? null, judgeFinalState: input.judgeFinalState, flow: { flowCreated: savedFlowId !== null, oracleVerdict: null } });
  if (savedFlowId === null) return answerOnly(input, progress, evidence);
  await assertGrantedAtPermissionPoint(input, savedFlowId);
  progress.stage = "flow-read";
  const graph = await readSavedFlowGraph(input.control, { projectId: input.projectId, flowId: savedFlowId, task: request.task }, input.bounds ?? {});
  progress.graph = savedFlowGraphRecord(graph);
  progress.stage = "secrets";
  // A node on a sensitive control asks the run for its value under a path; each request is answered by exactly one declared secret, or the run fails here.
  const secretInputs = graph.secretInputs({ scenarioId: request.task.scenarioId, secrets: input.secrets, workflow });
  let predecessor: SavedFlowVersion = await savedFlowVersion(input.sdk, { projectId: input.projectId, flowId: savedFlowId });
  for (let index = 0; index < input.laterAttempts; index += 1) {
    progress.stage = "later-run";
    // A later run is judged on state it produced itself: the fixture is reset and the page presented again, as before every judged run.
    await resetScenarioLab(input.scenarioOrigin, input.runToken, input.fetchLab);
    await input.prepareFlowPage("playback");
    const later = await runLaterAttempt(input.sdk, { projectId: input.projectId, flowId: savedFlowId, ordinal: index + 2, predecessor, inputs: secretInputs });
    progress.laterAttempts.push(later.attempt);
    await input.settleRun(later.evidence, "later");
    assertRunNotWaitingForSetup(later.evidence);
    const judged = await judgeLaterRun(input, progress, savedFlowId, graph, later.evidence);
    const last = index === input.laterAttempts - 1;
    if (!last && judged.held && later.attempt.continuation === "proven") {
      predecessor = later.attempt.saved;
      continue;
    }
    return publishAndAssert(input, progress, judged.evidence, later.attempt);
  }
  throw new RunnerFailure("runtime.behavior", "The created-Flow lane ran no later attempt on the saved Flow");
}

/** Starts the first FluxNode run, from the chat or through the SDK, and returns its evidence once it ended. */
async function startFirstRun(input: CreatedFlowLaneInput): Promise<LabRunEvidence> {
  const { entry, sdk } = input;
  if (entry.kind === "chat") {
    await entry.authorizeChat();
    const made = await followChatFluxNodeRun(sdk, entry.chat, { instruction: input.request.task.instruction }, entry.wait);
    return made.evidence;
  }
  await entry.authorize();
  const node = labFluxNode({ name: input.fluxNode.name, goal: input.request.task.instruction, start: input.startLocation, host: new URL(input.startLocation).host, budgetUsd: input.fluxNode.budgetUsd });
  const series = await runLabFluxNodeAttempts(sdk, node, { attempts: 1 });
  const attempt = series.attempts[0];
  if (!attempt) throw new RunnerFailure("runtime.behavior", `The direct FluxNode run of ${input.fluxNode.name} made no attempt${series.failure ? `: ${series.failure}` : ""}`);
  return sdk.getRunEvidence(attempt.runId);
}

/**
 * A first run waiting for the person's answer to a permission question. At the task's declared point it is the right
 * ending (`stopped_for_permission`, never a pass); anywhere else it is a question the task did not need, and fails.
 */
async function permissionStopOf(input: CreatedFlowLaneInput, evidence: LabRunEvidence, progress: Progress): Promise<CreatedFlowLanePermissionStop | undefined> {
  const point = input.request.task.permissionPoint;
  if (!runWaitsForPermission(evidence)) {
    // A task whose instruction says to ask first has no right ending but that stop: a Flow saved without asking is wrong however right its records.
    if (point?.askFirst && savedFlowOfRun(evidence) !== null) throw new RunnerFailure("runtime.behavior", "The task says to ask before its lasting act, and FluxIQ finished the task without asking", { details: { permissionPoint: "not_asked", consequence: point.consequence, runId: evidence.runId } });
    return undefined;
  }
  const flowId = evidence.flowId ?? evidence.result?.flowId ?? null;
  const asked = flowId === null ? [] : await readCreatedFlowPermissionAsks(input.control, { projectId: input.projectId, domainId: input.projectDomainId ?? LAB_PROJECT_DOMAIN_ID, flowId }, input.request.task, input.bounds ?? {});
  const pending = asked.filter((ask) => ask.status === "pending").at(-1) ?? asked.at(-1);
  const stop = pending?.stop ?? judgeCreatedFlowPermissionStop(input.request.task, { missing: [], controlName: null });
  if (stop.verdict !== "at_declared_point") {
    throw new RunnerFailure("runtime.behavior", `FluxIQ stopped to ask for a person's permission ${point ? "somewhere other than the task's declared permission point" : "on a task that declares no permission point"} (permission.required)`, {
      details: { outcome: "permission.required", permissionPoint: stop.reason, runId: evidence.runId, permissionAsks: asked.map(({ askId, status, answer, stop: judged }) => ({ askId, status, answer, verdict: judged.verdict })) },
    });
  }
  const stopped: CreatedFlowLanePermissionStop = Object.freeze({ request: input.request, first: progress.first!, flowId, permissionStop: stop });
  progress.published = true;
  await input.recordIncompleteEvidence?.({ ...incompleteEvidence(input, progress, undefined), permissionStop: stop });
  return stopped;
}

/**
 * A consequential task gets its act one honest way: the run asked a person at the task's permission point and the
 * person allowed it there. The answer is read back from Core's own record on the Flow's threads, not from the Lab. A
 * run that finished the act with no grant at the point did a lasting act nobody allowed, and fails before its Flow runs again.
 */
async function assertGrantedAtPermissionPoint(input: CreatedFlowLaneInput, flowId: string): Promise<void> {
  const point = input.request.task.permissionPoint;
  if (!point || point.askFirst) return;
  const asked = await readCreatedFlowPermissionAsks(input.control, { projectId: input.projectId, domainId: input.projectDomainId ?? LAB_PROJECT_DOMAIN_ID, flowId }, input.request.task, input.bounds ?? {});
  if (asked.some(({ answer, stop }) => answer === "grant" && stop.verdict === "at_declared_point" && (stop.control === "matched" || stop.control === "task"))) return;
  throw new RunnerFailure("runtime.behavior", "The task's lasting act needs a person's permission, and FluxIQ finished it without a person allowing it at the task's permission point", {
    details: { permissionPoint: "not_asked", consequence: point.consequence, flowId, permissionAsks: asked.map(({ askId, status, answer, stop }) => ({ askId, status, answer, verdict: stop.verdict, ...(stop.verdict === "elsewhere" ? { reason: stop.reason } : {}) })) },
  });
}

/** A first run that saved no Flow: written down, then held to the hard rule. With no answer stage there is nothing to score, and it fails. */
async function answerOnly(input: CreatedFlowLaneInput, progress: Progress, evidence: LabRunEvidence): Promise<CreatedFlowLaneAnswerOnly> {
  const first = progress.first!;
  if (!progress.answer) throw new RunnerFailure("runtime.behavior", `FluxNode run ${evidence.runId} ended ${first.status ?? "without an ending"} and saved no Flow for a later attempt to run`, { details: { code: "lab.fluxnode_no_saved_flow", runId: evidence.runId, status: first.status, flowId: first.flowId } });
  assertAnswerRight(progress.answer.score);
  progress.published = true;
  await input.recordIncompleteEvidence?.(incompleteEvidence(input, progress, undefined));
  return Object.freeze({ answerOnly: true as const, request: input.request, first, flowId: first.flowId, answer: progress.answer.score });
}

/** One later run judged by the task's oracles; never throws for a wrong result, so the run is published with its measurement. */
async function judgeLaterRun(input: CreatedFlowLaneInput, progress: Progress, flowId: string, saved: SavedFlowGraph, evidence: LabRunEvidence): Promise<{ evidence: CreatedFlowLaneEvidence; held: boolean }> {
  progress.stage = "judgement";
  const { request, workflow } = input;
  const graph = savedFlowGraphRecord(saved);
  const actionTypes = saved.actionTypes;
  const run = progress.run = persistedFlowRunOutcomeOf(evidence, { actionTypes });
  const judged = request.judgement.judgeBy === "expected-dataset" ? judgeCreatedFlowDataset({ workflow, stepId: request.judgement.stepId, run, actionTypes, scenarioOrigin: input.scenarioOrigin }) : null;
  // A Flow whose steps are not graph nodes has no extract node the graph could count, so "no extract node" says nothing
  // about it: its rows are compared as the answer's are (`../answer/judge-answer.ts`), and `graph.read` says why.
  const extraction = judged && saved.read === "no_action_nodes" ? { ...judged, extractNodes: Math.max(judged.extractNodes, judged.steps.length) } : judged;
  const oracles = await judgeCreatedFlowOracles({ extraction, declaresFinalState: (workflow.expected.finalState?.length ?? 0) > 0, judgeFinalState: input.judgeFinalState });
  const held = createdFlowOraclesHold(oracles);
  const answer: RunAnswerScore | undefined = progress.answer ? { ...progress.answer.score, flow: flowScoreOf({ flowCreated: true, oracleVerdict: held ? "passed" : "failed" }) } : undefined;
  const observation = flowLaneObservation({ flowCreated: true, oracleVerdict: held ? "passed" : "failed", run, automationFailureExpected: workflow.expected.failure ?? null, extraction: extraction?.measurements ?? [], answer });
  return {
    held,
    evidence: Object.freeze({ request, buildEntry: input.entry.kind, flowId, first: progress.first!, laterAttempts: [...progress.laterAttempts], graph, run, observation, extraction, oracles, ...(answer ? { answer } : {}) }),
  };
}

/** Publishes the judged run, then holds it to every expectation, the continuation first. */
async function publishAndAssert(input: CreatedFlowLaneInput, progress: Progress, evidence: CreatedFlowLaneEvidence, attempt: CreatedFlowLaterAttempt): Promise<CreatedFlowLaneEvidence> {
  progress.stage = "publish";
  await input.recordEvidence(evidence);
  // From here the complete snapshot is on disk, so a failing expectation below must not have it overwritten.
  progress.published = true;
  progress.stage = "expectations";
  if (attempt.continuation === "broken") {
    throw new RunnerFailure("runtime.behavior", attempt.reason ?? `Attempt ${attempt.ordinal} did not continue from the Flow its predecessor saved`, { details: { code: "lab.continuation_broken", ordinal: attempt.ordinal, runId: attempt.runId, path: attempt.path, predecessor: attempt.predecessor, saved: attempt.saved } });
  }
  const { graph, run, request, flowId } = evidence;
  const { workflow } = input;
  if (graph.ownPage) assertCreatedFlowReachesItsOwnPage(graph.ownPage, { flowId, taskId: request.task.id, taskKind: request.task.kind });
  assertFlowDidNotStopEarly(run);
  assertFlowFailure(workflow.expected.failure, run.failure);
  assertCreatedFlowOracles(evidence.extraction, evidence.oracles);
  if (progress.answer) assertAnswerRight(progress.answer.score);
  return evidence;
}

/**
 * The hard rule, enforced (user, 2026-11-03): a task that ends without its result fails, unless its budget is gone or
 * a person stopped it. An excused ending raises nothing here: its verdict is the score's.
 */
function assertAnswerRight(answer: RunAnswerScore): void {
  if (answer.verdict !== "wrong") return;
  const repeated = answer.repeatedActs.map((act) => `${act.name} (asked ${act.asked}, landed ${act.landed})`);
  throw new RunnerFailure("runtime.behavior", answer.ending === "no_result"
    ? "The task ended without its result, with its budget not gone and nobody having stopped it"
    : `The person did not get the right answer: ${answer.wrongBecause.join(", ")}${repeated.length ? `; repeated: ${repeated.join("; ")}` : ""}`, {
    details: { code: answer.ending === "no_result" ? "lab.task_ended_without_result" : "lab.answer_wrong", wrongBecause: [...answer.wrongBecause], repeatedActs: answer.repeatedActs.map((act) => act.name), missingActs: [...answer.missingActs], unaskedChanges: [...answer.unaskedChanges] },
  });
}

/** What the lane knew when it stopped, in the complete snapshot's own vocabulary. */
function incompleteEvidence(input: CreatedFlowLaneInput, progress: Progress, error: unknown): CreatedFlowLaneIncomplete {
  const first = progress.first ?? null;
  return {
    lane: "created-flow",
    complete: false,
    stoppedAt: progress.stage,
    failure: error === undefined ? null : { category: error instanceof RunnerFailure ? error.category : null, message: error instanceof Error ? error.message : String(error) },
    answer: progress.answer?.score ?? null,
    task: describeCreatedFlowRequest(input.request),
    buildEntry: input.entry.kind,
    flowId: progress.flowId ?? null,
    build: first ? { outcome: first.status ?? "not_ended", runId: first.runId } : null,
    review: null,
    first,
    laterAttempts: [...progress.laterAttempts],
    graph: progress.graph ?? null,
    runtimeRunId: progress.run?.runId ?? null,
    status: progress.run?.status ?? null,
    runFailure: progress.run?.failure ?? null,
  };
}
