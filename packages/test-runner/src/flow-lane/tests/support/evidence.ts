import type { LabRunEvidence } from "../../fluxnode-run/index.js";
import { persistedFlowRunOutcomeOf, type PersistedFlowRunOutcome, type PersistedFlowRunReading } from "../../persisted-flow-run.js";

/** A session status as the FluxNode ending a run with that session reports it: Core has no `failed` run, only these. */
const ENDING = { succeeded: "achieved", failed: "budget_out", cancelled: "stopped" } as const;
const ATTEMPT_STATUS = { achieved: "achieved", budget_out: "budget_out", stopped: "stopped_by_person", waiting_for_person: "waiting_for_person" } as const;

export type EvidenceOptions = {
  status?: keyof typeof ATTEMPT_STATUS;
  route?: string;
  calls?: number;
  trail?: Record<string, unknown>[];
  datasets?: Array<{ datasetId: string; runId?: string; recordCount: number; summary?: Record<string, unknown>; rows: unknown[] }>;
  gaps?: Array<{ part: string; reason: string }>;
  verdict?: "confirmed" | "refuted" | "unverified";
  /** The saved Flow's recorded runs inside the attempt (`attempts[].flowRuns`), oldest first. */
  flowRuns?: Array<{ sessionRunId: string; segmentRunId?: string; runDetail: Record<string, unknown> }>;
  /** No attempt at all, as Core reports a run stopped before its attempt began. */
  noAttempt?: boolean;
};

/**
 * A FluxNode run's evidence around one runtime session's run detail, shaped as `getRunEvidence` answers: the attempt the
 * result names, its session (`runDetail`, run id from the detail's summary), its trail and datasets. Only what the Lab's
 * reader reads is filled; the rest of Core's frame is irrelevant to it and left out.
 */
export function evidenceOf(runDetail: Record<string, unknown> | undefined, options: EvidenceOptions = {}): LabRunEvidence {
  const summary = runDetail?.summary as { runId?: unknown; status?: unknown } | undefined;
  const sessionRunId = typeof summary?.runId === "string" ? summary.runId : "run.one";
  const status = options.status ?? ENDING[summary?.status as keyof typeof ENDING] ?? "achieved";
  const attempt = {
    attemptId: "attempt.lab", flowId: "flow.new", ordinal: 1, route: options.route ?? "run_flow", path: "replayed", status: ATTEMPT_STATUS[status],
    spend: { calls: options.calls ?? 0, inputTokens: 0, outputTokens: 0, usd: 0, ms: 0 }, budgetUsd: 1, liveSteps: 0, loopsCaught: [], startedAt: 1_000, sessionRunId,
    trail: options.trail ?? [], steps: [], actions: [], runtimeEvents: [],
    flowRuns: (options.flowRuns ?? []).map((run) => ({ segmentRunId: "segment.one", actions: [], runtimeEvents: [], ...run })),
    datasets: (options.datasets ?? []).map((dataset) => ({ runId: sessionRunId, summary: {}, ...dataset })),
    ...(runDetail ? { runDetail } : {}),
  };
  return {
    runId: "fluxnode.run.one", name: "lab-task", state: status, startedAt: 1_000, cost: { usd: 0, calls: options.calls ?? 0 }, projectId: "project.web", flowId: "flow.new",
    result: { status, attemptId: "attempt.lab", projectId: "project.web", ...(options.verdict ? { verdict: { label: options.verdict } } : {}) },
    events: [], attempts: options.noAttempt ? [] : [attempt], gaps: options.gaps ?? [],
  } as unknown as LabRunEvidence;
}

/** What the Lab's judges read of that run (`persistedFlowRunOutcomeOf`), as a promise, so a refusal is asserted with `rejects`. */
export async function outcomeOfDetail(runDetail: Record<string, unknown> | undefined, reading: PersistedFlowRunReading = {}, options: EvidenceOptions = {}): Promise<PersistedFlowRunOutcome> {
  return persistedFlowRunOutcomeOf(evidenceOf(runDetail, options), reading);
}
