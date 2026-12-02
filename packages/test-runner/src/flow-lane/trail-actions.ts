import { parseAutomationStudioFailureRecord, type RunActionTiming } from "@fluxiq-web-extension/test-contracts";
import { runActionStatus } from "../run-manifest/index.js";
import type { PersistedFlowAction } from "./persisted-flow-run.js";

/** What a trail step may name itself by: Core's definition id or tool word. Anything else (a withheld step) reads `unknown`. */
const WORD = /^[A-Za-z0-9._:-]{1,128}$/u;

/**
 * An answer-first attempt's actions, read from its trail where its session kept no action record (Core's answer-first
 * replay writes none; t1114 B13). Each trail step is one action, in the order it ran: its type is what the step did
 * (`did`: the node's definition id for a saved Flow's step, the tool for a call), its status and failure are the
 * framework's own facts (`framework.status`, `framework.failure`, `framework.skipped`), never the domain's words.
 *
 * A trail names no node, no attempt time, no retry rung, readiness or target resolution, so these actions carry
 * `nodeId: null` and the attempt's start, and recovery attribution reads every one as the Flow's own step.
 */
export function trailActionsOf(trail: readonly Readonly<Record<string, unknown>>[], attemptStartedAt: number): PersistedFlowAction[] {
  const startedAt = new Date(attemptStartedAt).toISOString();
  return trail.map((step, attemptIndex) => {
    const framework = plain(step.framework);
    const failure = parseAutomationStudioFailureRecord(framework?.failure) ?? null;
    return {
      actionType: typeof step.did === "string" && WORD.test(step.did) ? step.did : "unknown",
      nodeId: null,
      attemptIndex,
      status: statusOf(framework, failure !== null),
      startedAt,
      failure,
    };
  });
}

function statusOf(framework: Record<string, unknown> | undefined, failed: boolean): RunActionTiming["status"] {
  if (framework?.skipped !== undefined && framework.skipped !== false) return "skipped";
  if (typeof framework?.status === "string") return runActionStatus(framework.status);
  return failed ? "failed" : "unknown";
}

function plain(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}
