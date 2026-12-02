// The `snapshots/flow-lane.json` document a created-Flow run writes. It keeps the recorded lane's `actions` shape,
// because that is where the evaluation reads evidence sizes from, and says instead of a recording what was asked,
// which FluxNode runs did the work, and what the saved Flow was made of: identifiers, closed names and counts, never
// a selector, page text or a value.

import { flowActionsSnapshot, flowExtractionSnapshot } from "../../run-flow-lane.js";
import type { LabRunEvidence } from "../../fluxnode-run/index.js";
import { describeCreatedFlowRequest } from "../request.js";
import { attemptOfRun } from "./run-ending.js";
import type { CreatedFlowLaneEvidence, CreatedFlowRunSummary } from "./types.js";

/** A FluxNode run as the snapshot names it, from its evidence. */
export function createdFlowRunSummary(evidence: LabRunEvidence): CreatedFlowRunSummary {
  const result = evidence.result;
  return Object.freeze({
    runId: evidence.runId, name: evidence.name, status: result?.status ?? null, waitingReason: result?.waitingReason ?? null,
    path: result?.path ?? null, route: attemptOfRun(evidence)?.route ?? null, flowId: evidence.flowId ?? result?.flowId ?? null,
    modelCalls: evidence.cost.calls, usd: evidence.cost.usd, gaps: evidence.gaps.map((gap) => `${gap.part}: ${gap.reason}`),
  });
}

/**
 * The complete document. `first` is the first FluxNode run (it explored and saved the Flow), `laterAttempts` every run
 * of the saved Flow with its continuation proof and model calls, and the run fields below are the later attempt the
 * lane judged. `graph` is the saved Flow's own graph: its shape, what each action node was told to do (screened), its
 * control nodes and edges, and whether it can reach its own page, or `no_action_nodes` for a Flow whose steps live in
 * the task's memory.
 */
export function createdFlowLaneSnapshot(evidence: CreatedFlowLaneEvidence) {
  return {
    lane: "created-flow" as const,
    complete: true as const,
    task: describeCreatedFlowRequest(evidence.request),
    // How the first run was started: typed into the extension's chat, as a person does, or by the Lab through the SDK, which is test-only and never a pass.
    buildEntry: evidence.buildEntry,
    flowId: evidence.flowId,
    first: evidence.first,
    laterAttempts: evidence.laterAttempts,
    flowShape: evidence.graph.shape,
    authoredNodes: evidence.graph.authoredNodes,
    authoredGraph: evidence.graph.authoredGraph,
    graphRead: evidence.graph.read,
    ownPage: evidence.graph.ownPage,
    fluxNodeRunId: evidence.run.fluxNode?.runId ?? null,
    runtimeRunId: evidence.run.runId,
    status: evidence.run.status,
    terminalEvidence: evidence.run.terminalEvidence ?? null,
    // Core's own word for whether the result was judged, and how it came out.
    resultVerification: evidence.run.resultVerification,
    reportedVerdict: evidence.observation.reportedVerdict,
    harnessActivations: evidence.run.harnessActivations,
    // The failure that decided the run; a fault the ladder recovered from is in `recoveredFailures`.
    failure: evidence.run.failure,
    recoveredFailures: evidence.run.recoveredFailures ?? [],
    bypassedOptionalFailures: evidence.run.bypassedOptionalFailures ?? [],
    stoppedWithoutFailedAttempt: evidence.run.stoppedWithoutFailedAttempt ?? null,
    route: evidence.run.route,
    harnessRecovery: evidence.run.harnessRecovery,
    oracleVerdict: evidence.observation.oracleVerdict,
    // The first attempt's own score, judged before any reset: the person's answer, apart from the Flow's later runs.
    answer: evidence.answer ?? null,
    oracles: evidence.oracles,
    extraction: evidence.extraction ? flowExtractionSnapshot(evidence.extraction) : null,
    actions: flowActionsSnapshot(evidence.run),
  };
}
