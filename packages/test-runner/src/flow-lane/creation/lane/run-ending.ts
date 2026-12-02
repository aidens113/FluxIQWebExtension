// How a FluxNode run ended, in the words the created-Flow lane judges by. A run ends one of four ways and none of them
// is "failed" (`achieved`, `budget_out`, `stopped`, `waiting_for_person`); what the lane makes of each is here.

import { RunnerFailure } from "../../../failure.js";
import type { LabRunEvidence } from "../../fluxnode-run/index.js";
import type { AttemptEndingFact } from "../answer/index.js";

type RunAttempt = LabRunEvidence["attempts"][number];

/** The attempt the run's result names, or its last when the result names none; `undefined` for a run that kept none. */
export function attemptOfRun(evidence: LabRunEvidence): RunAttempt | undefined {
  return evidence.attempts.find((attempt) => attempt.attemptId === evidence.result?.attemptId) ?? evidence.attempts.at(-1);
}

/** The run's ending as the answer's hard rule reads it: a spent budget and a person's Stop excuse it; waiting is `other`. */
export function attemptEndingOfRun(evidence: LabRunEvidence): AttemptEndingFact {
  switch (evidence.result?.status) {
    case "achieved": return "finished";
    case "budget_out": return "budget_out";
    case "stopped": return "stopped_by_person";
    default: return "other";
  }
}

/** Whether the run waits for a person's answer to a permission question, as its attempt says. */
export function runWaitsForPermission(evidence: LabRunEvidence): boolean {
  return evidence.result?.status === "waiting_for_person" && attemptOfRun(evidence)?.waitingFor === "permission";
}

/**
 * A run that waits for setup (`waitingReason: "setup"`: a model key the person has not added, or similar) did not
 * start its task, so the Lab's setup is what failed, not the product: a connected client has model access once its key
 * is in place (2026-11-14), and the Lab installs it before every run. Reported as `environment.missing` with Core's
 * words, never as a task that ended without its result.
 */
export function assertRunNotWaitingForSetup(evidence: LabRunEvidence): void {
  const result = evidence.result;
  if (result?.status !== "waiting_for_person" || result.waitingReason !== "setup") return;
  throw new RunnerFailure("environment.missing", `FluxNode run ${evidence.runId} is waiting for setup before it can start its task${result.waitingFor ? `: ${result.waitingFor}` : ""}. The run's model key did not reach the person's client`, {
    details: { code: "lab.fluxnode_waiting_for_setup", runId: evidence.runId, status: result.status, waitingReason: result.waitingReason, ...(attemptOfRun(evidence)?.waitingFor ? { attemptWaitingFor: attemptOfRun(evidence)!.waitingFor } : {}) },
  });
}

/**
 * The Flow the run saved for later attempts, or `null`: only an achieved run whose attempt kept its draft leaves one
 * (`draftKept` names why an ending that wrote steps has none). A budget gone, a Stop or a wait leave nothing proven.
 */
export function savedFlowOfRun(evidence: LabRunEvidence): string | null {
  if (evidence.result?.status !== "achieved") return null;
  const attempt = attemptOfRun(evidence);
  if (attempt?.draftKept !== undefined) return null;
  return evidence.flowId ?? evidence.result.flowId;
}
