import type { LabRunEvidence } from "../../flow-lane/index.js";

/** What a test sets on a FluxNode run's evidence; everything else is a plain achieved explore. */
export type FluxNodeEvidenceOptions = {
  runId?: string;
  status?: "achieved" | "budget_out" | "stopped" | "waiting_for_person";
  waitingReason?: "person" | "setup";
  path?: "explored" | "replayed" | "repaired";
  calls?: number;
  usd?: number;
  flowId?: string;
};

/** A FluxNode run's evidence (`getRunEvidence`) as Core answers it, ended, with one attempt. */
export function fluxNodeEvidence(options: FluxNodeEvidenceOptions = {}): LabRunEvidence {
  const runId = options.runId ?? "fluxnode.run.one";
  const status = options.status ?? "achieved";
  const path = options.path ?? "explored";
  const calls = options.calls ?? 3;
  const usd = options.usd ?? 0.003;
  const flowId = options.flowId ?? "flow-1";
  const attemptStatus = status === "stopped" ? "stopped_by_person" : status;
  return {
    runId, name: "chat.synthetic", state: status, startedAt: 1_000, cost: { calls, tokens: calls * 1_000, usd }, projectId: "project-1", flowId,
    result: {
      runId, name: "chat.synthetic", flowId, flowPath: "nodes/chat/synthetic", status, verdict: { label: "unverified" }, path,
      cost: { calls, tokens: calls * 1_000, usd }, timings: { startedAt: 1_000, endedAt: 2_000, durationMs: 1_000 }, projectId: "project-1", attemptId: "attempt-1",
      ...(status === "waiting_for_person" ? { waitingFor: "Add a model key in the panel.", waitingReason: options.waitingReason ?? "person", resumeHandle: "resume-handle-0123456789" } : {}),
      ...(status === "budget_out" ? { resumeHandle: "resume-handle-0123456789" } : {}),
    },
    events: [],
    attempts: [{
      attemptId: "attempt-1", flowId, ordinal: 1, route: path === "explored" ? "explore" : "run_flow", path, status: attemptStatus,
      spend: { calls, inputTokens: calls * 900, outputTokens: calls * 100, usd, ms: 1_000 }, budgetUsd: 5, liveSteps: 2, loopsCaught: [], startedAt: 1_000, endedAt: 2_000,
      trail: [], steps: [], actions: [], runtimeEvents: [], flowRuns: [], datasets: [],
    }],
    gaps: [],
  } as unknown as LabRunEvidence;
}
