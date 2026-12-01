import type { FluxIQ } from "@fluxiq/sdk";
import type { LabFluxNodeAttempt } from "./attempt-record.js";
import { offlineSettingsOffReason } from "./offline-settings-on.js";

type Node = Parameters<FluxIQ["run"]>[0];

/** The part of the SDK client a series needs; a test hands in a stand-in. */
export type LabFluxNodeSdk = Pick<FluxIQ, "run" | "exportFlow">;

export type LabFluxNodeSeries = { attempts: LabFluxNodeAttempt[]; passed: boolean; failure?: string };

/**
 * `lab attempt --attempts N` on FluxNodes: the first attempt builds (it explores and saves the Flow), every later one runs the
 * Flow its predecessor saved. Each later attempt is proven to have started from exactly that Flow (same id, version and steps
 * digest) and to have replayed it, and every attempt's model calls are counted, never assumed. The series ends at the first
 * attempt that does not achieve its result, whose continuation is broken, or whose run reports a rule-breaking setting.
 */
export async function runLabFluxNodeAttempts(sdk: LabFluxNodeSdk, node: Node, options: { attempts: number; signal?: AbortSignal; onAttempt?: (attempt: LabFluxNodeAttempt) => void }): Promise<LabFluxNodeSeries> {
  const attempts: LabFluxNodeAttempt[] = [];
  let predecessor: LabFluxNodeAttempt["saved"] | undefined;
  for (let ordinal = 1; ordinal <= options.attempts; ordinal++) {
    const before = predecessor ? await sdk.exportFlow(node.name) : undefined;
    const result = await sdk.run(node, {}, options.signal ? { signal: options.signal } : {});
    const after = await sdk.exportFlow(node.name);
    const saved = { flowId: after.flowId, flowVersion: after.flowVersion, stepsDigest: after.stepsDigest };
    const sameStart = predecessor === undefined || (before !== undefined && predecessor.stepsDigest !== undefined && before.flowId === predecessor.flowId && before.flowVersion === predecessor.flowVersion && before.stepsDigest === predecessor.stepsDigest);
    const replayed = predecessor === undefined || (result.flowId === predecessor.flowId && result.path === "replayed");
    const reason = result.status !== "achieved" ? `Attempt ${ordinal} ended ${result.status}, not achieved.`
      : !sameStart ? `Attempt ${ordinal} did not start from the Flow attempt ${ordinal - 1} saved.`
      : !replayed ? `Attempt ${ordinal} did not replay the Flow attempt ${ordinal - 1} saved (it ${result.path === "explored" ? "explored again" : `went the ${result.path} way`}).`
      : offlineSettingsOffReason(result) ?? undefined;
    const offline = result.offline ? { ran: result.offline.ran, passed: result.offline.passed, failed: result.offline.failed, notCovered: result.offline.notCovered, ...(result.offline.note ? { note: result.offline.note } : {}) } : undefined;
    const attempt: LabFluxNodeAttempt = {
      name: node.name, ordinal, runId: result.runId, status: result.status, path: result.path, flowId: result.flowId,
      modelCalls: result.cost.calls, usd: result.cost.usd, durationMs: result.timings.durationMs, outputs: result.outputs, saved,
      predecessor: predecessor ?? null,
      continuation: !predecessor ? "not-applicable" : sameStart && replayed ? "proven" : "broken",
      ...(reason ? { reason } : {}), ...(offline ? { offline } : {}),
    };
    attempts.push(attempt);
    options.onAttempt?.(attempt);
    if (reason) return { attempts, passed: false, failure: reason };
    predecessor = saved;
  }
  return { attempts, passed: true };
}
