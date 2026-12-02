import type { FluxIQ } from "@fluxiq/sdk";
import type { AuthoredFlowGraph, AuthoredFlowNode, ResolvedScenarioWorkflow, RunAnswerScore } from "@fluxiq-web-extension/test-contracts";
import type { RunnerFailureCategory } from "../../../failure.js";
import type { FluxIQHttpOptions } from "../../../http-control/index.js";
import type { DeclaredSecret } from "../../declared-secrets.js";
import type { FlowExtractionJudgement } from "../../expectations.js";
import type { LabRunEvidence } from "../../fluxnode-run/index.js";
import type { RunLaneObservation } from "../../lane-observation.js";
import type { PersistedFlowRunOutcome } from "../../persisted-flow-run.js";
import type { RecordingProposalControl } from "../../recording-flow-proposal.js";
import type { LabResetFetch } from "../../reset-scenario-lab.js";
import type { CreatedFlowAnswerStage } from "../answer/index.js";
import type { CreatedFlowShape } from "../flow-shape.js";
import type { FinalStateVerdict } from "../final-state-facts.js";
import type { CreatedFlowOracles } from "../oracles.js";
import type { CreatedFlowOwnPage } from "../own-page.js";
import type { CreatedFlowPermissionStop } from "../permission-point.js";
import type { CreatedFlowRequest, describeCreatedFlowRequest } from "../request.js";
import type { CreatedFlowLaneEntry } from "./entry.js";
import type { CreatedFlowLaterAttempt } from "./later-attempt.js";

/** The SDK calls the lane makes: the chat's run found and followed, a direct run, and later runs of the saved Flow. */
export type CreatedFlowLaneSdk = Pick<FluxIQ, "listRuns" | "follow" | "getRunEvidence" | "run" | "exportFlow" | "startFlowRun" | "stop">;

/** The Core reads the lane makes besides FluxNode runs: the saved Flow's graph, and the permission questions on its threads. */
export type CreatedFlowLaneControl = RecordingProposalControl;

/** Which part of the lane a FluxNode run was: the first attempt, which explores, or a later one on the saved Flow. */
export type CreatedFlowRunPhase = "first" | "later";

export type CreatedFlowLaneInput = {
  sdk: CreatedFlowLaneSdk;
  control: CreatedFlowLaneControl;
  projectId: string;
  /** The project's domain, for the permission threads; the Lab's own by default. */
  projectDomainId?: string;
  request: CreatedFlowRequest;
  /** The workflow `request` resolved to, with its variant applied: its expectations judge the run. */
  workflow: ResolvedScenarioWorkflow;
  scenarioOrigin: string;
  /** The fixture's entry point: where a direct run's FluxNode starts, told to Core so the run has to reach it itself. */
  startLocation: string;
  runToken: string;
  /** The declared secrets the task's workflow needs; a later run of the saved Flow is given each value its nodes ask for. */
  secrets: readonly DeclaredSecret[];
  entry: CreatedFlowLaneEntry;
  /** A direct run's FluxNode: its name (the same name is the same Flow) and its purse. A chat run's FluxNode is the chat's own. */
  fluxNode: Readonly<{ name: string; budgetUsd: number }>;
  /**
   * Later attempts on the saved Flow, at least one: the first is the judged whole run every finished Flow needs, and each
   * one after it is a further deterministic run whose continuation is proven and whose model calls are counted.
   */
  laterAttempts: number;
  /**
   * Settles one FluxNode run from its evidence: publishes what it spent and holds it to its caps. Called once per run,
   * after it ended and before anything about it is judged; it throws on a breach, and a breach outranks the lane's own
   * judgement of that run.
   */
  settleRun: (evidence: LabRunEvidence, phase: CreatedFlowRunPhase) => Promise<void>;
  /**
   * Presents the task's rendering: arms its variant, if any, loads the start page and checks the armed facts. Called
   * before the first run, and again before each later run once the fixture is reset. At `"playback"` a task whose
   * instruction begins by going somewhere is left the blank tab a browser opens on (`lane-rules/flow-start-page.ts`).
   */
  prepareFlowPage: (moment: "build" | "playback") => Promise<void>;
  /** Records what the Flow did, before any expectation is judged. */
  recordEvidence: (evidence: CreatedFlowLaneEvidence) => Promise<void>;
  /** Records what the lane knew when it could not finish; the lane's own failure is rethrown either way. */
  recordIncompleteEvidence?: (evidence: CreatedFlowLaneIncomplete) => Promise<unknown>;
  /** The fixture oracle: a goal task's whole judgement, and a dataset task's second one where its workflow declares a final state. */
  judgeFinalState: () => Promise<FinalStateVerdict>;
  /** Scores the person's answer on the first attempt, before any reset. Absent, the run states no answer. */
  answerStage?: CreatedFlowAnswerStage;
  bounds?: FluxIQHttpOptions;
  fetchLab?: LabResetFetch;
};

/** A FluxNode run as the lane's snapshot names it: identifiers, closed words and Core's counts. */
export type CreatedFlowRunSummary = Readonly<{
  runId: string;
  name: string;
  status: string | null;
  waitingReason: string | null;
  path: string | null;
  route: string | null;
  flowId: string | null;
  modelCalls: number;
  usd: number;
  gaps: readonly string[];
}>;

/**
 * The saved Flow's own graph, read once the first run saved it. An answer-first Flow may keep its steps in the task's
 * memory rather than as graph nodes; such a Flow reads `no_action_nodes`, and its own-page check is then not judged.
 */
export type CreatedFlowGraphRead = Readonly<{
  shape: CreatedFlowShape;
  authoredNodes: readonly AuthoredFlowNode[];
  authoredGraph: AuthoredFlowGraph;
  ownPage: CreatedFlowOwnPage | null;
  read: "action_nodes" | "no_action_nodes";
}>;

/** `extraction` is the dataset judgement, `null` for a task judged by its playback goal. */
export type CreatedFlowLaneEvidence = Readonly<{
  request: CreatedFlowRequest;
  buildEntry: CreatedFlowLaneEntry["kind"];
  flowId: string;
  first: CreatedFlowRunSummary;
  laterAttempts: readonly CreatedFlowLaterAttempt[];
  graph: CreatedFlowGraphRead;
  /** The later attempt judged here: the last one, or the first that failed its judgement or its continuation. */
  run: PersistedFlowRunOutcome;
  observation: RunLaneObservation;
  extraction: FlowExtractionJudgement | null;
  oracles: CreatedFlowOracles;
  /** The first attempt's own score, judged before any reset; absent when the run had no answer stage. */
  answer?: RunAnswerScore;
}>;

/**
 * A first run that ended waiting for the person's answer at the task's declared permission point: it asked where it
 * should, so no Flow was saved or run. The run is `stopped_for_permission`, never a pass.
 */
export type CreatedFlowLanePermissionStop = Readonly<{
  request: CreatedFlowRequest;
  first: CreatedFlowRunSummary;
  flowId: string | null;
  permissionStop: Extract<CreatedFlowPermissionStop, { verdict: "at_declared_point" }>;
}>;

/**
 * A first run that ended with its answer judged and no Flow saved for a later attempt: a budget gone, a Stop, or an
 * ending that kept no draft. Returned when the answer is right or excused; the Flow score says `unproven`.
 */
export type CreatedFlowLaneAnswerOnly = Readonly<{
  answerOnly: true;
  request: CreatedFlowRequest;
  first: CreatedFlowRunSummary;
  flowId: string | null;
  answer: RunAnswerScore;
}>;

/** Where a lane that could not finish stopped, in the order the lane does the work. */
export type CreatedFlowLaneStage = "first-run" | "permission" | "answer" | "flow-read" | "secrets" | "later-run" | "judgement" | "publish" | "expectations";

/**
 * The `snapshots/flow-lane.json` a lane that could not finish writes: `complete: false`, the stage it stopped at, the
 * failure that stopped it, and `null` for everything never reached. `build` is the first run's ending in the shape the
 * run's observation reads it (`selectLaneObservation`), and `review` is always `null`: a FluxNode run is never reviewed.
 */
export type CreatedFlowLaneIncomplete = Readonly<{
  lane: "created-flow";
  complete: false;
  stoppedAt: CreatedFlowLaneStage;
  failure: { category: RunnerFailureCategory | null; message: string } | null;
  permissionStop?: CreatedFlowLanePermissionStop["permissionStop"];
  answer: RunAnswerScore | null;
  task: ReturnType<typeof describeCreatedFlowRequest>;
  buildEntry: CreatedFlowLaneEntry["kind"];
  flowId: string | null;
  build: Readonly<{ outcome: string; runId: string }> | null;
  review: null;
  first: CreatedFlowRunSummary | null;
  laterAttempts: readonly CreatedFlowLaterAttempt[];
  graph: CreatedFlowGraphRead | null;
  runtimeRunId: string | null;
  status: PersistedFlowRunOutcome["status"] | null;
  runFailure: PersistedFlowRunOutcome["failure"];
}>;
