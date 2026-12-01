// What a FluxNode run of a saved Flow did, read for the Lab's judges from the run's evidence (`getRunEvidence`): the
// attempt's runtime session (its run detail's action attempts, interventions and recovery, route decisions), its datasets
// with every row, and, where Core wrote no action records (an answer-first replay), the attempt's trail. Nothing here runs
// anything: the run goes through `fluxnode-run/run-lab-flow-target.ts`, the Lab's one door into Core's run engine.
import { parseAutomationStudioFailureRecord, type AutomationStudioFailureRecord, type LlmActionConsequence, type RunActionTiming, type RunExtractionRead, type RunHarnessRecovery } from "@fluxiq-web-extension/test-contracts";
import type { AutomationNodeTargetResolution } from "fluxiq/components/automation";
import { parseExistingRunDetail } from "../existing-fluxiq-control.js";
import { RunnerFailure } from "../failure.js";
import { comparisonStatusOf } from "./comparison-status.js";
import { extractionReadOf } from "./extraction-read.js";
import type { LabRunEvidence } from "./fluxnode-run/index.js";
import { attemptNodeId, evidencePacketsOf, hostTargetResolutionOf, readinessOf, retryOf, type PersistedEvidencePacket, type PersistedFlowActionReadiness, type PersistedFlowActionRetry, type PersistedHostTargetResolution } from "./persisted-attempt.js";
import { runActionStatus } from "../run-manifest/index.js";
import { harnessRecoveryOf, isResultCheckIntervention } from "./harness-recovery.js";
import { recoveredByNode } from "./node-recovery.js";
import { bypassedByNode, optionalBypassesOf, type PersistedOptionalBypass } from "./optional-bypass/index.js";
import { terminalRunEvidenceOf, stopWithoutFailedAttempt } from "./terminal/index.js";
import { onSkipRoute, skippedAttemptOf, stateRoutedOf, type PersistedFlowActionSkip, type PersistedStateRouted } from "./skipped-attempt.js";
import { stateRoutingAttemptOf, type PersistedStateRouting } from "./state-routing-attempt.js";
import { evidenceRunDatasets, type FlowRunDataset } from "./run-datasets.js";
import { readFlowRunRoute, type FlowRunRoute } from "./taken-route.js";
import { trailActionsOf } from "./trail-actions.js";

/**
 * The live-run intent words the Lab's live accounting (`live-llm/`) still names. Kept only for those readers: no run
 * carries an intent any more, since a FluxNode run decides for itself whether to replay, repair or explore.
 */
export type PersistedFlowLlmExecution = {
  intent: "diagnosis_only" | "diagnose_and_adapt" | "explore_and_adapt" | "verify_result";
  permittedConsequences: readonly LlmActionConsequence[];
};

export type LiveFlowAdaptationMode = "fully_adaptive" | "manual_approval";

/** The adaptation mode a live intent named; see `PersistedFlowLlmExecution`. Kept for `live-llm/flow-settings.ts` only. */
export function liveFlowAdaptationModeOf(intent: PersistedFlowLlmExecution["intent"] | "build_and_adapt"): LiveFlowAdaptationMode {
  return intent === "explore_and_adapt" ? "fully_adaptive" : "manual_approval";
}

/** One action attempt, carrying Core's own structured failure rather than a message. */
export type PersistedFlowAction = {
  actionType: string;
  /**
   * The Flow node this attempt ran, as Core names it, or `null` when Core
   * named none.
   *
   * It was deliberately left out until the recovery ladder existed: an action
   * carried no node id so that one could never reach a judgement, a failure's
   * details or the bundle. What changed is that a node is now attempted more
   * than once. Without the id, a node the ladder retried twice and a Flow that
   * authored the same action twice produce exactly the same list of actions,
   * so no rung can be attributed to anything and the whole measurement is
   * unreadable. The id is a Core-generated node identifier and is admitted
   * only when it has that shape (`NODE_ID`), so a value carrying page text is
   * treated as absent rather than published.
   */
  nodeId: string | null;
  /** This attempt's position in Core's attempt order for the run, from 0. */
  attemptIndex: number;
  status: RunActionTiming["status"];
  startedAt: string;
  durationMs?: number;
  /**
   * Which attempt of this node this is and which ladder rung asked for it,
   * from Core's `metadata.retry`. Present from the second attempt onwards, so
   * its absence says the Flow, not the ladder, put this node on the page.
   */
  retry?: PersistedFlowActionRetry;
  /**
   * What the run did about the state the node expected to find before it ran
   * (Core's `metadata.readiness`). `satisfied: false` is a mark, not a
   * failure: the recording is evidence the action was possible, so the node is
   * attempted at the deadline anyway.
   */
  readiness?: PersistedFlowActionReadiness;
  /**
   * How the *browser* found the element once the command arrived, from Core's
   * `metadata.hostTargetResolution`. This is the other target resolution, and
   * the two answer different questions: `targetResolution` below is Core's
   * pre-dispatch choice of candidate, and this is what the host actually did.
   *
   * It is the only evidence of the recovery that has no ladder rung. The
   * executor deliberately implements no re-resolve-the-target rung, because
   * the host has already re-resolved before Core is told anything failed, so a
   * `strategy` of `fingerprint` or `scored-candidate` on a **succeeded**
   * attempt is the record that a renamed control was recovered from.
   */
  hostTargetResolution?: PersistedHostTargetResolution;
  failure: AutomationStudioFailureRecord | null;
  /** Set when Core skipped this node rather than ran it: a sometimes-present step absent, or one routed past by page state (`skipped-attempt.ts`). */
  skipped?: PersistedFlowActionSkip;
  /**
   * What the runtime made of the page when this step could not run (Core t243, carried by the run detail since t250;
   * `state-routing-attempt.ts`): set on a routed step beside `skipped`, and on a failed step that consulted the page
   * and found no way on, which otherwise reads like one that never consulted it.
   */
  stateRouting?: PersistedStateRouting;
  /**
   * True when this attempt failed on something only a person can get past --
   * a robot check -- and a person cleared it: Core asked (`metadata.ask`,
   * `personNeeded`), the person answered, and the run went on down `success`.
   * Such an attempt does not end its node, so its failure is a recovered one,
   * never the run's (`node-recovery.ts`). Absent otherwise.
   */
  clearedByPerson?: true;
  /** Set on a failed optional step Core went on past by its own rule, to the node it went on at (`optional-bypass/`). Never the run's failure. */
  optionalBypass?: PersistedOptionalBypass;
  /**
   * Rows the attempt captured, from Core's `metadata.recordCount` (K5). Core
   * replaces a stored attempt's captured rows with a `$dataset` marker holding
   * this count, so it is the only thing an attempt says about an extraction —
   * the rows themselves are in the run's datasets. Absent when the attempt
   * captured none.
   */
  recordCount?: number;
  /**
   * What the read said about **itself**, from Core's `metadata.extraction`.
   *
   * `recordCount` above says how many rows the attempt captured and cannot say
   * why that was the number. This can: whether the list the read waited for was
   * ever on the page, which declared fields a row did not yield, whether a cap
   * cut the read short, and what each `where` condition kept and rejected. A
   * read of zero records is otherwise the same record whether its selector
   * named nothing, the page held nothing, or its conditions rejected every row
   * -- and those want three different repairs.
   *
   * Absent for every attempt that dispatched no list read, and for a read whose
   * summary this reader could not rebuild whole (`extractionReadOf`).
   */
  extraction?: RunExtractionRead;
  /**
   * Core's comparison of what the attempt did against the transition its node
   * expected, by Core's name for it (`matched`, `blocked`, ...; Core
   * `runtime/executor/contracts.ts`, `AutomationStudioTransitionComparisonStatus`).
   * The run detail carries it on the attempt itself (Core
   * `service/summaries/conversions.ts`, and `storage/project/runtime-stream-store.ts`
   * for a stored run). Absent when Core compared nothing.
   */
  comparisonStatus?: string;
  /** How Core resolved the attempt's element target before dispatching it; absent when the node dispatched none. */
  targetResolution?: PersistedTargetResolution;
  /** The sanitized evidence packets Core captured around the attempt, measured; absent when it captured none. */
  evidencePackets?: PersistedEvidencePacket[];
};

/**
 * Core's own record of how it resolved an action's element target before
 * dispatch: `AutomationNodeTargetResolution`, imported from Core's public
 * `fluxiq/automation/nodes` export. `nodeAttemptFromResult` puts it on
 * the attempt and the run detail carries it at `metadata.targetResolution`
 * (Core `service/summaries/conversions.ts`). The run bundle kept none of it,
 * and Core's store is deleted when the run ends, so a finished run could not
 * say how any target was resolved.
 *
 * Each variant of Core's union, narrowed to the fields that cannot carry page
 * content: the closed `status` and its numbers. A no-candidates record keeps
 * only its count, because Core applied no confidence floor to it and records
 * none. A scored record keeps its floor, and its confidence and normalized
 * score when Core wrote them. `candidateId` is left behind because Core takes
 * it from a candidate's own `id` or `testId` attribute, and the two signal
 * lists because they name the fingerprint's paths; neither is a value, but
 * neither is needed to read the resolution, and a bundle has no redaction rule
 * for them.
 *
 * This is Core's resolution, not the browser's. The browser's
 * `WebAutomationTargetResolution` reaches Core inside the dispatched result,
 * which Core stores on the attempt's `outputs`, and the run detail drops
 * `outputs` -- so it travelled nowhere until Core began projecting it beside
 * this one, narrowed, at `metadata.hostTargetResolution`
 * (`service/summaries/host-target-resolution.ts`). That is the attempt's
 * `hostTargetResolution` above, and the two are kept apart because they answer
 * different questions: Core's pre-dispatch choice of candidate, and what the
 * host did with the command when it arrived.
 */
export type PersistedTargetResolution = PersistedFieldsOf<AutomationNodeTargetResolution>;


/** The fields that may travel. A field Core adds to its union stays behind until it is named here. */
type PersistedTargetResolutionField = "status" | "candidateCount" | "minimumConfidence" | "confidence" | "normalizedScore";

/** Narrows each variant separately, so a variant keeps only the fields it defines. */
type PersistedFieldsOf<Variant> = Variant extends unknown ? Pick<Variant, Extract<keyof Variant, PersistedTargetResolutionField>> : never;

type ScoredTargetResolutionStatus = Exclude<AutomationNodeTargetResolution["status"], "unresolved_no_candidates" | "unresolved_no_matcher">;

/**
 * Every status Core scores a candidate under, keyed by Core's own statuses, so
 * the type check fails when Core's union gains a status this reader does not
 * handle, or loses one it does.
 */
const SCORED_TARGET_RESOLUTION_STATUSES: { readonly [Status in ScoredTargetResolutionStatus]: true } = { matched: true, no_match: true, below_confidence: true };

/**
 * Where Core left the run's result: its own `resultVerification.status`
 * (`runtime/result-verification/verification-status.ts`).
 *
 * `confirmed` and `refuted` are judgements. `unverified` is the one that had
 * to become visible: there was a result, and nobody judged it, because the run
 * reached no model. Core leaves such a run's status as its steps earned it --
 * failing every deterministic replay for the absence of a judgement would
 * break working automations -- so the word is the only thing that separates a
 * result that was checked from one that merely did not fail. `no_result` is a
 * run that stored no record set and therefore had nothing to judge.
 *
 * `null` where Core recorded no verification at all, which is a different fact
 * again: not "nobody judged it" but "nothing says whether anyone did".
 */
export type PersistedResultVerification = "confirmed" | "refuted" | "unverified" | "no_result" | null;

export type PersistedFlowRunOutcome = {
  runId: string;
  status: "succeeded" | "failed" | "cancelled" | "unknown";
  actions: PersistedFlowAction[];
  /** Core's own account of whether the result was judged, and how it came out. */
  resultVerification: PersistedResultVerification;
  /**
   * The failure that decided the run: the first structured failure Core
   * recorded on a node whose last attempt did **not** succeed. `null` when the
   * run met no failure, and `null` when it met one and every node it met one on
   * still ended on a successful attempt.
   *
   * It was the first failure record on any attempt, and that reported a run's
   * headline failure as whatever it stumbled over first, however completely the
   * ladder then rescued it. Measured on `run-mudwci8d-de88aa32` (2026-09-23):
   * the first click missed a dialog the fixture opens on a 4-second timer,
   * attempt 2 found it 2.4 seconds later and the run went on to produce its
   * records -- and `web.target.not_found` became the run's `automationFailure`,
   * the campaign's only issue code and its `firstFailure` line, while the defect
   * that actually decided the run, twelve wrong records, was readable only
   * inside `extraction.steps[0]`.
   *
   * A recovered failure is still evidence of what the page did, so it is kept:
   * it moves to `recoveredFailures` rather than being dropped.
   */
  failure: AutomationStudioFailureRecord | null;
  /**
   * Every failure Core recorded on a node that then ended on a successful
   * attempt, in attempt order. Absent when the run recovered from none, so its
   * presence is the positive statement "this run met these faults and absorbed
   * them" rather than a silence.
   */
  recoveredFailures?: AutomationStudioFailureRecord[];
  /** Each failure on an optional step Core went on past (`PersistedFlowAction.optionalBypass`), in attempt order: a note, not the run's failure. Absent when none. */
  bypassedOptionalFailures?: { nodeId: string | null; failure: AutomationStudioFailureRecord }[];
  /** LLM interventions Core recorded for the run. Week 1 runs provider-free, so this must stay 0. */
  harnessActivations: number;
  /**
   * What Core's recovery harness did during the run: each intervention, each
   * runtime patch attempt, and the adaptations and change proposals the run
   * created (`readHarnessRecovery`); `attempted: false` when it did nothing.
   * Core deletes an isolated run's workspace afterwards, so this is the only
   * record of whether a patch was preflighted, executed or only proposed.
   */
  harnessRecovery: RunHarnessRecovery;
  /**
   * The datasets the run stored, read whole from Core (K5, K8). This is where
   * a Flow run's extracted records are: an attempt carries a record count and
   * a `$dataset` marker, never the rows.
   */
  extracted: FlowRunDataset[];
  /** Every dataset's `nonStringValues`, summed: the values its records leave out. Counts only (D6). */
  extractedNonStringValues: number;
  /**
   * How long each node's attempts took, summed per node, so an extraction's
   * duration can be attributed to the dataset its node wrote.
   */
  extractionDurationsByNode: Map<string, number>;
  /** Which route the run's Router took and each rule's reason; `null` for a run no Router decided. */
  route: FlowRunRoute | null;
  /**
   * Set only when Core failed the run, each attempted node ended well, and at least one
   * of the Flow's action nodes was never attempted: the run stopped early rather
   * than failing an action. Absent otherwise, and absent when no action map was
   * given, because then the Flow's action nodes are unknown.
   */
  stoppedWithoutFailedAttempt?: FlowStopWithoutFailedAttempt;
  /** Closed terminal categories, opaque node id and trace-message presence; never Core's free text. */
  terminalEvidence?: NonNullable<ReturnType<typeof terminalRunEvidenceOf>>;
  /** The FluxNode run behind this outcome, as Core's evidence states it; see `PersistedFluxNodeRun`. */
  fluxNode: PersistedFluxNodeRun;
  /**
   * Where the run started, as a position in the recording's candidate order:
   * the position `candidateOrder` gives the node of the run's first attempt, in
   * Core's attempt order, that the order names. 0 is the recording's first
   * action, and an attempt on a node the order does not name is passed over. A
   * position, never a node id. Absent when no order was given, or when no
   * attempt landed on a node it names.
   */
  startCandidateIndex?: number;
  stateRouted?: PersistedStateRouted;
};

/**
 * A run Core failed with no failed attempt, counted over the Flow's action
 * nodes. W28's shape in `i-w15-w28-flow-order`: the run started at the chain's
 * last scroll, which succeeded and had no outgoing edge, and Core failed the run
 * with three nodes unvisited. No attempt failed, so the run had no failure
 * record. Counts only: node ids and Core's message stay behind.
 */
export type FlowStopWithoutFailedAttempt = { attemptedActions: number; unvisitedActions: number };

/**
 * The FluxNode run an outcome was read from. `runId` is the FluxNode run (the outcome's own `runId` is the runtime session
 * it ran under, which is what Core's datasets, recordings and discards are keyed by). `route` is how the attempt went
 * (`run_flow`, `run_flow_then_repair`, `run_flow_then_explore`, `explore`): a repair inside the run shows here, since Core
 * repairs inside the run rather than through a separate proposal. `modelCalls` and `usd` are the attempt's spend as Core
 * counted it, never assumed. `actionsFrom` says where the actions came from: the session's action records, or, where Core
 * wrote none (an answer-first replay), the attempt's trail, which names each step by what it did and carries no node id,
 * retry rung, readiness or target resolution. `gaps` are the parts of the evidence Core could not read, in its words.
 */
export type PersistedFluxNodeRun = {
  runId: string;
  status: string;
  route: string;
  path: string;
  modelCalls: number;
  usd: number;
  actionsFrom: "session" | "trail";
  /** The run's verdict on its result; the outcome's `resultVerification` falls back to it where the session kept none. */
  verdict?: "confirmed" | "refuted" | "unverified";
  offline?: { verdict: string; flags: number };
  gaps: string[];
};

/** Which attempt's account to read, and how its actions map onto the Flow's own nodes. */
export type PersistedFlowRunReading = {
  /** Attempt node id to the output its Flow node dispatches; the lane's join (`flow-action-types.ts`). */
  actionTypes?: ReadonlyMap<string, string>;
  /** The recording's candidate order, for where the run started (`startCandidateIndex`). */
  candidateOrder?: ReadonlyMap<string, number>;
};

/**
 * What a FluxNode run of a saved Flow did, as the Lab judges it, from the run's evidence.
 *
 * The attempt read is the one the run's result names (Core's evidence holds that one). Its actions are the runtime
 * session's action attempts, with Core's structured `failure`, retry rung, readiness and target resolution, exactly as
 * before; where the session kept none (Core's answer-first replay writes no action records), they are the attempt's
 * trail, and `fluxNode.actionsFrom` says so. A run whose evidence holds neither is refused rather than read as an empty
 * success. The datasets are the evidence's own, every row; the recovery is read from the same run detail, with no
 * second read. A run that has not ended, or that kept no attempt, is refused with Core's own gap words.
 */
export function persistedFlowRunOutcomeOf(evidence: LabRunEvidence, reading: PersistedFlowRunReading = {}): PersistedFlowRunOutcome {
  const gaps = evidence.gaps.map((gap) => `${gap.part}: ${gap.reason}`);
  if (!evidence.result) throw new RunnerFailure("runtime.behavior", `FluxNode run ${evidence.runId} has not ended, so it has no outcome to judge`);
  const attempt = evidence.attempts.find((candidate) => candidate.attemptId === evidence.result?.attemptId) ?? evidence.attempts.at(-1);
  if (!attempt) throw new RunnerFailure("runtime.behavior", `FluxNode run ${evidence.runId} kept no attempt to judge${gaps.length ? `: ${gaps.join("; ")}` : ""}`, { details: { runId: evidence.runId, gaps } });
  const projectId = evidence.projectId ?? evidence.result.projectId;
  const actionTypes = reading.actionTypes ?? new Map<string, string>();
  // The saved Flow's recorded run inside the attempt (the newest, preferring the attempt's own session) is read first;
  // the attempt's single run detail is the fallback where Core recorded no Flow run.
  const flowRuns = attempt.flowRuns ?? [];
  const flowRun = [...flowRuns].reverse().find((candidate) => candidate.sessionRunId === attempt.sessionRunId) ?? flowRuns.at(-1);
  const flowRunDetail = flowRun === undefined ? undefined : readRunDetail(flowRun.runDetail, flowRun.sessionRunId, actionTypes);
  const useFlowRun = flowRunDetail !== undefined && flowRunDetail.actions.length > 0;
  const runId = (useFlowRun ? flowRun?.sessionRunId : undefined) ?? attempt.sessionRunId ?? evidence.runId;
  const detail = useFlowRun ? flowRunDetail : attempt.runDetail === undefined ? flowRunDetail : readRunDetail(attempt.runDetail, runId, actionTypes);
  const fromSession = detail !== undefined && detail.actions.length > 0;
  const actions = fromSession ? detail.actions : trailActionsOf(attempt.trail, attempt.startedAt);
  if (!actions.length) throw new RunnerFailure("action.dispatch", `FluxNode run ${evidence.runId} kept no action record and no trail step, so nothing says what its Flow did${gaps.length ? `: ${gaps.join("; ")}` : ""}`, { details: { runId: evidence.runId, gaps } });
  const runDetail = detail?.runDetail ?? attempt.runDetail ?? {};
  const harnessRecovery = harnessRecoveryOf(runDetail, () => {
    if (projectId === undefined) throw new RunnerFailure("runtime.behavior", `FluxNode run ${evidence.runId} recorded a recovery but names no project to read it in`);
    return parseExistingRunDetail(runDetail, { projectId, runId });
  });
  const fluxNode: PersistedFluxNodeRun = {
    runId: evidence.runId, status: evidence.result.status, route: attempt.route, path: attempt.path,
    modelCalls: attempt.spend.calls, usd: attempt.spend.usd, actionsFrom: fromSession ? "session" : "trail",
    ...(evidence.result.verdict ? { verdict: evidence.result.verdict.label } : {}),
    ...(attempt.simulation ? { offline: { ...attempt.simulation } } : {}), gaps,
  };
  return outcomeFromDetail(runId, detail ?? EMPTY_DETAIL, actions, { datasets: evidenceRunDatasets(attempt.datasets), harnessRecovery }, fluxNodeStatus(evidence.result.status), reading, fluxNode);
}

/** A FluxNode run's ending in the run vocabulary the Lab judges: only an achieved run succeeded, and a Stop is a cancel. */
function fluxNodeStatus(status: string): PersistedFlowRunOutcome["status"] {
  return status === "achieved" ? "succeeded" : status === "stopped" ? "cancelled" : status === "budget_out" || status === "waiting_for_person" ? "failed" : "unknown";
}

type TerminalReads = { datasets: FlowRunDataset[]; harnessRecovery: RunHarnessRecovery };

type RunDetailRead = ReturnType<typeof readRunDetail>;

/** The detail of an attempt whose session kept no run detail: no attempts, no datasets, no verdict on record. */
const EMPTY_DETAIL: RunDetailRead = { summaryStatus: undefined, actions: [], attemptNodeIds: [], harnessActivations: 0, durationsByNode: new Map(), resultVerification: null, runDetail: {} };

function outcomeFromDetail(
  runId: string,
  detail: RunDetailRead,
  actions: PersistedFlowAction[],
  { datasets, harnessRecovery }: TerminalReads,
  status: PersistedFlowRunOutcome["status"],
  { actionTypes, candidateOrder }: PersistedFlowRunReading,
  fluxNode: PersistedFluxNodeRun,
): PersistedFlowRunOutcome {
  // Which attempts belong to a node that recovered, so the run's failure is the
  // one that decided it and a recovered one is legible as recovered.
  const recovered = recoveredByNode(actions);
  // A node Core went on past by its optional way-on did not fail the run either; its failures are kept as a note.
  const bypassed = bypassedByNode(actions);
  const failure = actions.find((action, index) => action.failure !== null && recovered[index] !== true && bypassed[index] !== true)?.failure ?? null;
  const bypassedOptionalFailures = actions.flatMap(({ nodeId, failure: record }, index) => (record !== null && recovered[index] !== true && bypassed[index] === true ? [{ nodeId, failure: record }] : []));
  const recoveredFailures = actions.flatMap((action, index) => (action.failure !== null && recovered[index] === true ? [action.failure] : []));
  const stop = stopWithoutFailedAttempt(status, actions, new Set(detail.attemptNodeIds), actionTypes);
  const terminalEvidence = terminalRunEvidenceOf(detail.runDetail);
  // The attempts are in Core's `order`, so the first one on a node the recording's order names is where the run started.
  const startNodeId = detail.attemptNodeIds.find((nodeId) => candidateOrder?.has(nodeId) === true);
  const startCandidateIndex = startNodeId === undefined ? undefined : candidateOrder?.get(startNodeId);
  return {
    runId,
    status,
    actions,
    resultVerification: detail.resultVerification ?? fluxNode.verdict ?? null,
    failure,
    ...(recoveredFailures.length === 0 ? {} : { recoveredFailures }),
    ...(bypassedOptionalFailures.length === 0 ? {} : { bypassedOptionalFailures }),
    harnessActivations: detail.harnessActivations,
    harnessRecovery,
    extracted: datasets,
    extractedNonStringValues: datasets.reduce((sum, dataset) => sum + dataset.nonStringValues, 0),
    extractionDurationsByNode: detail.durationsByNode,
    route: readFlowRunRoute(detail.runDetail),
    ...(stop ? { stoppedWithoutFailedAttempt: stop } : {}),
    ...(terminalEvidence ? { terminalEvidence } : {}),
    ...(startCandidateIndex === undefined ? {} : { startCandidateIndex }),
    ...stateRoutedOf(actions),
    fluxNode,
  };
}

/** The session's run detail, as the evidence carries it, read into the lane's attempts. A detail of another run is refused. */
function readRunDetail(
  value: unknown,
  runId: string,
  actionTypes: ReadonlyMap<string, string>,
): { summaryStatus: string | undefined; actions: PersistedFlowAction[]; attemptNodeIds: readonly string[]; harnessActivations: number; durationsByNode: Map<string, number>; resultVerification: PersistedResultVerification; runDetail: Readonly<Record<string, unknown>> } {
  const detail = asRecord(value, "runDetail");
  const summary = asRecord(detail.summary, "runDetail.summary");
  if (summary.runId !== runId) throw new RunnerFailure("runtime.behavior", "Core returned a run detail for a different run");
  const attempts = (Array.isArray(detail.actionAttempts) ? detail.actionAttempts : [])
    .map((value, index) => asRecord(value, `runDetail.actionAttempts[${index}]`))
    .sort((left, right) => numberOf(left.order) - numberOf(right.order));
  const interventions = Array.isArray(detail.interventions) ? detail.interventions : [];
  const bypasses = optionalBypassesOf(attempts);
  const actions = attempts.map((attempt, index) => flowAction(attempt, actionTypes, index, bypasses[index]));
  // A refuted result's attempt ran no node, so it names none here and adds no time to one.
  const nodeAttempts = attempts.filter((attempt) => !isResultVerificationAttempt(attempt));
  // In attempt order, one entry per attempt that names a node, so a retried node appears once per attempt.
  const attemptNodeIds = nodeAttempts.flatMap((attempt) => (typeof attempt.nodeId === "string" ? [attempt.nodeId] : []));
  // A post-run result check is filed as an intervention too: a check, not an activation (run-murwd8le-79e735a8, Cause 12).
  return { summaryStatus: typeof summary.status === "string" ? summary.status : undefined, actions, attemptNodeIds, harnessActivations: interventions.filter((item) => !isResultCheckIntervention(item)).length, durationsByNode: attemptDurationsByNode(nodeAttempts), resultVerification: resultVerificationOf(detail), runDetail: detail };
}

/**
 * Core's attempt-id prefix for the attempt a refuted result amounts to (Core
 * `runtime/recovery/refuted-result/attempt.ts`,
 * `AUTOMATION_STUDIO_REFUTED_RESULT_ATTEMPT_PREFIX`, plus its separator).
 */
const RESULT_VERIFICATION_ATTEMPT_PREFIX = "result-verification.";

/**
 * The action type the lane gives that attempt: the verification of the run's
 * result, never a failed action of the node Core filed it under.
 *
 * Core filed it under the last step that succeeded when no step stored
 * records, so live run 38 (`run-muqilf9s-c3211328`) listed a navigate that ran
 * and matched as a failed navigate, and every reader after it -- `run.json`,
 * `evaluation.json`, the brief -- said the Flow's last navigate failed. Read by
 * the attempt id rather than the node, so a run Core recorded either way reads
 * the same.
 */
const RESULT_VERIFICATION_ACTION_TYPE = "result_verification";

function isResultVerificationAttempt(attempt: Record<string, unknown>): boolean {
  return typeof attempt.attemptId === "string" && attempt.attemptId.startsWith(RESULT_VERIFICATION_ATTEMPT_PREFIX);
}

/**
 * Core's `metadata.resultVerification.status`, or `null` when the run detail
 * carries none.
 *
 * Only the four words Core writes are read. An unknown one is `null` rather
 * than passed through, because this value decides whether a run reads as
 * confirmed, and a word this runner does not understand is not a confirmation.
 */
function resultVerificationOf(detail: Record<string, unknown>): PersistedResultVerification {
  const metadata = detail.metadata;
  if (typeof metadata !== "object" || metadata === null || Array.isArray(metadata)) return null;
  const verification = (metadata as Record<string, unknown>).resultVerification;
  if (typeof verification !== "object" || verification === null || Array.isArray(verification)) return null;
  const status = (verification as Record<string, unknown>).status;
  return status === "confirmed" || status === "refuted" || status === "unverified" || status === "no_result" ? status : null;
}

/**
 * Every recorded action runs through the same `builtin.policy.action` node
 * definition, so `definitionId` cannot identify one; the node id resolved
 * through the Flow's own nodes can. The definition id remains the fallback,
 * which is what a node outside the recorded set reports.
 */
function flowAction(attempt: Record<string, unknown>, actionTypes: ReadonlyMap<string, string>, attemptIndex: number, optionalBypass: PersistedOptionalBypass | undefined): PersistedFlowAction {
  const startedAt = numberOf(attempt.startedAt);
  // The result's verification: no node, and no action latency, because no action ran.
  const verification = isResultVerificationAttempt(attempt);
  const finishedAt = !verification && typeof attempt.finishedAt === "number" && Number.isFinite(attempt.finishedAt) ? attempt.finishedAt : undefined;
  const nodeId = !verification && typeof attempt.nodeId === "string" ? attempt.nodeId : "";
  const recordCount = optionalRecord(attempt.metadata)?.recordCount;
  const targetResolution = targetResolutionOf(attempt);
  const hostTargetResolution = hostTargetResolutionOf(attempt);
  const retry = retryOf(attempt);
  const readiness = readinessOf(attempt);
  const evidencePackets = evidencePacketsOf(attempt);
  const comparisonStatus = comparisonStatusOf(attempt);
  const extraction = extractionReadOf(attempt);
  const skipped = verification ? undefined : skippedAttemptOf(attempt, startedAt, finishedAt);
  const stateRouting = verification ? undefined : stateRoutingAttemptOf(attempt, startedAt, finishedAt);
  return {
    actionType: verification ? RESULT_VERIFICATION_ACTION_TYPE : actionTypes.get(nodeId) ?? (typeof attempt.definitionId === "string" ? attempt.definitionId : "unknown"),
    nodeId: attemptNodeId(nodeId),
    attemptIndex,
    // A skipped step did not run: Core writes `succeeded`, which is not what it was.
    status: skipped || (!verification && onSkipRoute(attempt)) ? "skipped" : runActionStatus(attempt.status),
    startedAt: new Date(startedAt).toISOString(),
    ...(finishedAt === undefined ? {} : { durationMs: Math.max(0, Math.round(finishedAt - startedAt)) }),
    // Core's own record, parsed by Core's parser. A record Core would reject is treated as absent.
    failure: parseAutomationStudioFailureRecord(attempt.failure) ?? null,
    ...(skipped ? { skipped } : {}),
    ...(stateRouting ? { stateRouting } : {}),
    ...(clearedByPerson(attempt) ? { clearedByPerson: true as const } : {}),
    ...(optionalBypass ? { optionalBypass } : {}),
    ...(isFiniteNumber(recordCount) ? { recordCount } : {}),
    ...(extraction ? { extraction } : {}),
    ...(comparisonStatus ? { comparisonStatus } : {}),
    ...(retry ? { retry } : {}),
    ...(readiness ? { readiness } : {}),
    ...(targetResolution ? { targetResolution } : {}),
    ...(hostTargetResolution ? { hostTargetResolution } : {}),
    ...(evidencePackets.length ? { evidencePackets } : {}),
  };
}

/**
 * Whether Core's `metadata.ask` says a person cleared this attempt: the
 * person-needed question, answered, and the run sent on down `success`. Closed
 * words only; the question and the answer are never in the record.
 */
function clearedByPerson(attempt: Record<string, unknown>): boolean {
  const ask = optionalRecord(optionalRecord(attempt.metadata)?.ask);
  return ask?.personNeeded === true && ask.status === "answered" && ask.route === "success";
}

function optionalRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

/**
 * Core's `metadata.targetResolution`, rebuilt field by field for its variant
 * rather than copied, so a field Core adds later is not carried into the
 * bundle unexamined. A record with an unknown status, or without the fields
 * its variant requires, is not one Core writes, and is treated as absent
 * rather than half-read.
 */
function targetResolutionOf(attempt: Record<string, unknown>): PersistedTargetResolution | undefined {
  const record = optionalRecord(optionalRecord(attempt.metadata)?.targetResolution);
  if (!record) return undefined;
  if (record.status === "unresolved_no_candidates") return record.candidateCount === 0 ? { status: "unresolved_no_candidates", candidateCount: 0 } : undefined;
  if (record.status === "unresolved_no_matcher") {
    const candidateCount = record.candidateCount;
    return isFiniteNumber(candidateCount) && Number.isSafeInteger(candidateCount) && candidateCount >= 0
      ? { status: "unresolved_no_matcher", candidateCount }
      : undefined;
  }
  const { status, candidateCount, minimumConfidence, confidence, normalizedScore } = record;
  if (!isScoredStatus(status) || !isFiniteNumber(candidateCount) || !isFiniteNumber(minimumConfidence)) return undefined;
  return {
    status,
    candidateCount,
    minimumConfidence,
    ...(isFiniteNumber(confidence) ? { confidence } : {}),
    ...(isFiniteNumber(normalizedScore) ? { normalizedScore } : {}),
  };
}

function isScoredStatus(value: unknown): value is ScoredTargetResolutionStatus {
  return typeof value === "string" && Object.hasOwn(SCORED_TARGET_RESOLUTION_STATUSES, value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/**
 * Each node's attempts summed, from Core's raw attempts rather than from the
 * lane's actions. It predates the action's own `nodeId` and is kept because it
 * answers a different question: this is the node's *total* time across every
 * attempt the ladder made, which is what a dataset's step is paired with,
 * while the action carries one attempt's own duration. An attempt with no
 * finish time contributes nothing, as it does to every other latency the lane
 * reports.
 */
function attemptDurationsByNode(attempts: readonly Record<string, unknown>[]): Map<string, number> {
  const durations = new Map<string, number>();
  for (const attempt of attempts) {
    const nodeId = attempt.nodeId;
    const startedAt = numberOf(attempt.startedAt);
    const finishedAt = attempt.finishedAt;
    if (typeof nodeId !== "string" || !nodeId || typeof finishedAt !== "number" || !Number.isFinite(finishedAt)) continue;
    durations.set(nodeId, (durations.get(nodeId) ?? 0) + Math.max(0, Math.round(finishedAt - startedAt)));
  }
  return durations;
}

function asRecord(value: unknown, at: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new RunnerFailure("runtime.behavior", `${at} must be an object`);
  return value as Record<string, unknown>;
}
function numberOf(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}
