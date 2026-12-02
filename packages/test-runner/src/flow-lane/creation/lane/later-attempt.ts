// A later attempt at the task: a FluxNode run of the Flow an earlier attempt saved, proven to have started from exactly
// that Flow and to have replayed it (the continuation proof), with its model calls counted as Core counted them.

import type { FluxIQ } from "@fluxiq/sdk";
import { runLabFlowTarget, type LabFlowRunSdk, type LabRunEvidence } from "../../fluxnode-run/index.js";
import { attemptOfRun } from "./run-ending.js";

/** The part of the SDK client a later attempt needs; a test hands in a stand-in. */
export type CreatedFlowLaterAttemptSdk = LabFlowRunSdk & Pick<FluxIQ, "exportFlow">;

/** A saved Flow's identity as Core exports it: the Flow, its version and the digest of its steps. */
export type SavedFlowVersion = Readonly<{ flowId: string; flowVersion: number; stepsDigest: string | undefined }>;

/**
 * One later attempt's account. `continuation` is `proven` only when the Flow stood exactly as its predecessor left it
 * when the run began (same id, version and steps digest), the run replayed it (`path: "replayed"` on that Flow), and,
 * where Core names the steps the attempt began from, they are those steps. `modelCalls` is Core's count, never assumed;
 * a replay of a working Flow makes none but its judge's.
 */
export type CreatedFlowLaterAttempt = Readonly<{
  ordinal: number;
  runId: string;
  status: string | null;
  path: string | null;
  route: string | null;
  modelCalls: number;
  usd: number;
  predecessor: SavedFlowVersion;
  saved: SavedFlowVersion;
  continuation: "proven" | "broken";
  reason?: string;
}>;

/** The Flow as Core exports it now, from the project it lives in. */
export async function savedFlowVersion(sdk: Pick<FluxIQ, "exportFlow">, scope: Readonly<{ projectId: string; flowId: string }>): Promise<SavedFlowVersion> {
  const exported = await sdk.exportFlow({ flowId: scope.flowId, home: scope.projectId });
  return Object.freeze({ flowId: exported.flowId, flowVersion: exported.flowVersion, stepsDigest: exported.stepsDigest });
}

/**
 * Runs the saved Flow as its FluxNode (`startFlowRun`, through `runLabFlowTarget`) and proves the continuation. A run
 * that did not achieve, or broke the continuation, is an account, not a fault: the lane judges it. Only a run with no
 * ending, or a stream that closed before it ended, throws.
 */
export async function runLaterAttempt(sdk: CreatedFlowLaterAttemptSdk, input: Readonly<{
  projectId: string;
  flowId: string;
  ordinal: number;
  predecessor: SavedFlowVersion;
  inputs?: Record<string, unknown>;
  onRunIdentified?: (runId: string) => void;
}>): Promise<Readonly<{ evidence: LabRunEvidence; attempt: CreatedFlowLaterAttempt }>> {
  const scope = { projectId: input.projectId, flowId: input.flowId };
  const before = await savedFlowVersion(sdk, scope);
  const evidence = await runLabFlowTarget(sdk, scope, { ...(input.inputs && Object.keys(input.inputs).length > 0 ? { inputs: input.inputs } : {}), ...(input.onRunIdentified ? { onRunIdentified: input.onRunIdentified } : {}) });
  const saved = await savedFlowVersion(sdk, scope);
  const { predecessor, ordinal } = input;
  const result = evidence.result;
  const attempt = attemptOfRun(evidence);
  const sameStart = predecessor.stepsDigest !== undefined && before.flowId === predecessor.flowId && before.flowVersion === predecessor.flowVersion && before.stepsDigest === predecessor.stepsDigest;
  const startedFromSaved = attempt?.startedFrom === undefined || attempt.startedFrom.stepsDigest === predecessor.stepsDigest;
  const replayed = result?.path === "replayed" && result.flowId === predecessor.flowId;
  const reason = !sameStart ? `Attempt ${ordinal} did not start from the Flow attempt ${ordinal - 1} saved (it stood at version ${before.flowVersion}, digest ${before.stepsDigest ?? "none"}; attempt ${ordinal - 1} left version ${predecessor.flowVersion}, digest ${predecessor.stepsDigest ?? "none"}).`
    : !startedFromSaved ? `Attempt ${ordinal} began from steps ${attempt?.startedFrom?.stepsDigest ?? "unnamed"}, not the steps attempt ${ordinal - 1} saved (${predecessor.stepsDigest ?? "none"}).`
    : !replayed ? `Attempt ${ordinal} did not replay the Flow attempt ${ordinal - 1} saved (it ${result?.path === "explored" ? "explored again" : `went the ${result?.path ?? "unknown"} way`}).`
    : undefined;
  return Object.freeze({
    evidence,
    attempt: Object.freeze({
      ordinal, runId: evidence.runId, status: result?.status ?? null, path: result?.path ?? null, route: attempt?.route ?? null,
      modelCalls: evidence.cost.calls, usd: evidence.cost.usd, predecessor, saved,
      continuation: reason === undefined ? "proven" as const : "broken" as const, ...(reason ? { reason } : {}),
    }),
  });
}
