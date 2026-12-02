// What one FluxNode run spent, in the shape the budget and provider checks
// already judge, read from the run's own evidence (`GET runs/{id}/evidence`).
//
// A FluxNode run is the only way the Lab builds, runs or repairs a Flow, so it
// is the one thing a live run settles. Core counts its calls, tokens and billed
// dollars on the run (`cost`) and on each attempt (`spend`); this reads those
// and nothing else. Per-call rows are not in the evidence: they come from the
// run's step log (`./call-rows.ts`), which the snapshot reads beside this.

import type { LabRunEvidence } from "../flow-lane/index.js";
import type { LiveLlmObservedUsage } from "./observed-usage.js";

/**
 * The run's calls and dollars as Core counted them. A run that reached no provider
 * carries a gate saying why, in Core's words: a run waiting for setup (a model key
 * the person has not added) is the one Core names outright.
 */
export function liveLlmFluxNodeUsage(evidence: LabRunEvidence): LiveLlmObservedUsage {
  const calls = evidence.cost.calls;
  const inputTokens = evidence.attempts.reduce((sum, attempt) => sum + attempt.spend.inputTokens, 0);
  const outputTokens = evidence.attempts.reduce((sum, attempt) => sum + attempt.spend.outputTokens, 0);
  const result = evidence.result;
  return {
    calls,
    interventions: 0,
    observedCalls: [],
    perCallRecords: "not recorded",
    unrecordedCalls: null,
    totalEstimatedCostUsd: evidence.cost.usd,
    accounting: { calls, inputTokens, outputTokens, totalTokens: evidence.cost.tokens, estimatedCostUsd: evidence.cost.usd, budgetBreaches: 0, pendingCalls: 0 },
    gate: calls > 0
      ? { invoked: true }
      : {
          invoked: false,
          reason: result?.status === "waiting_for_person" && result.waitingReason === "setup"
            ? "The FluxNode run is waiting for setup (a model key the person has not added) and made no model call."
            : `The FluxNode run ${result ? `ended ${result.status}` : "has not ended"} and Core counted no model call.`,
          ...(result?.status === "waiting_for_person" && result.waitingReason ? { code: `fluxnode.waiting.${result.waitingReason}` } : {}),
        },
  };
}

/**
 * One FluxNode run as `snapshots/live-llm.json` lists it: identifiers, closed words and
 * figures only, never the run's outputs, its waiting text or any page value.
 */
export type LiveLlmFluxNodeRunRecord = Readonly<{
  runId: string;
  name: string;
  /** Which part of the lane it was: the first attempt, which explores, or a later attempt on the saved Flow. */
  phase: "first" | "later";
  status: string | null;
  waitingReason: string | null;
  path: string | null;
  verdict: string | null;
  flowId: string | null;
  cost: Readonly<{ calls: number; tokens: number; usd: number }>;
  attempts: ReadonlyArray<Readonly<{ attemptId: string; ordinal: number; route: string; path: string; status: string; waitingFor: string | null; calls: number; usd: number; ms: number; budgetUsd: number; simulation: string | null }>>;
  gaps: number;
}>;

export function liveLlmFluxNodeRunRecord(evidence: LabRunEvidence, phase: LiveLlmFluxNodeRunRecord["phase"]): LiveLlmFluxNodeRunRecord {
  const result = evidence.result;
  return Object.freeze({
    runId: evidence.runId,
    name: evidence.name,
    phase,
    status: result?.status ?? null,
    waitingReason: result?.waitingReason ?? null,
    path: result?.path ?? null,
    verdict: result?.verdict.label ?? null,
    flowId: evidence.flowId ?? result?.flowId ?? null,
    cost: { calls: evidence.cost.calls, tokens: evidence.cost.tokens, usd: evidence.cost.usd },
    attempts: evidence.attempts.map((attempt) => ({
      attemptId: attempt.attemptId, ordinal: attempt.ordinal, route: attempt.route, path: attempt.path, status: attempt.status,
      waitingFor: attempt.waitingFor ?? null, calls: attempt.spend.calls, usd: attempt.spend.usd, ms: attempt.spend.ms,
      budgetUsd: attempt.budgetUsd, simulation: attempt.simulation?.verdict ?? null,
    })),
    gaps: evidence.gaps.length,
  });
}
