import type { FluxIQ } from "@fluxiq/sdk";
import { RunnerFailure } from "../../failure.js";
import type { LabRunEvidence } from "./evidence-types.js";
import type { LabFlowRunTarget } from "./flow-run-target.js";

/** The part of the SDK client a run of a saved Flow needs; a test hands in a stand-in. */
export type LabFlowRunSdk = Pick<FluxIQ, "startFlowRun" | "follow" | "stop" | "getRunEvidence">;

export type LabFlowRunOptions = {
  inputs?: Record<string, unknown>;
  /** Aborting it stops the run through the SDK, and the run then ends `stopped` with what it has. */
  signal?: AbortSignal;
  /** Told the FluxNode run id the moment Core names it, before anything that can throw reads the run back. */
  onRunIdentified?: (runId: string) => void;
};

/**
 * Runs a saved Flow as itself (`startFlowRun`: Core's `flow: { flowId, start? }` request in its home project), follows the
 * run to its `ended` event, and reads back what it did (`getRunEvidence`). `follow` answers no event: a run of a saved Flow
 * has no program-side check or transform, and a question for a person is answered in the panel, as the Lab's person does it.
 *
 * Nothing caps the run: it ends with its result, its budget, or a Stop. A stream that closes without `ended` is a fault,
 * named; an abort is reported as one (`details.bounded: "abort"`), so a caller can say whether it stopped the run.
 */
export async function runLabFlowTarget(sdk: LabFlowRunSdk, target: LabFlowRunTarget, options: LabFlowRunOptions = {}): Promise<LabRunEvidence> {
  // The Lab's inputs are the task's JSON values; the SDK checks them against the contract before sending.
  const inputs = (options.inputs ?? {}) as NonNullable<NonNullable<Parameters<LabFlowRunSdk["startFlowRun"]>[2]>["inputs"]>;
  const started = await sdk.startFlowRun(target.flowId, target.projectId, { inputs, ...(target.start === undefined ? {} : { start: target.start }) });
  options.onRunIdentified?.(started.runId);
  // The Stop the abort sends, and how it went: a refused Stop is reported with the abort, never dropped.
  const stopping: { refused?: string } = {};
  const stop = (): void => {
    sdk.stop(started.runId, "Stopped by the Lab").catch((error: unknown) => {
      stopping.refused = error instanceof Error ? error.message : String(error);
    });
  };
  options.signal?.addEventListener("abort", stop, { once: true });
  try {
    let ended = started.state !== "running";
    if (!ended) {
      for await (const event of sdk.follow(started.runId, 0, options.signal)) {
        if (event.type !== "ended") continue;
        ended = true;
        break;
      }
    }
    if (!ended && options.signal?.aborted) throw new RunnerFailure("runtime.behavior", `The Lab stopped FluxNode run ${started.runId} before it ended`, { details: { bounded: "abort", runId: started.runId, ...(stopping.refused === undefined ? {} : { stopRefused: stopping.refused }) } });
    if (!ended) throw new RunnerFailure("runtime.behavior", `The event stream of FluxNode run ${started.runId} closed before the run ended`, { details: { runId: started.runId } });
  } finally {
    options.signal?.removeEventListener("abort", stop);
  }
  return await sdk.getRunEvidence(started.runId);
}
