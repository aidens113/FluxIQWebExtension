import { persistedFlowRunOutcomeOf, type PersistedFlowRunOutcome, type PersistedFlowRunReading } from "../persisted-flow-run.js";
import type { LabFlowRunTarget } from "./flow-run-target.js";
import { runLabFlowTarget, type LabFlowRunOptions, type LabFlowRunSdk } from "./run-lab-flow-target.js";

export type LabFlowRunInput = LabFlowRunOptions & PersistedFlowRunReading & { target: LabFlowRunTarget };

/**
 * Runs a saved Flow as its FluxNode and reads what it did as the Lab's judges read a run (`PersistedFlowRunOutcome`):
 * the replacement for running a Flow through Core's runtime-session routes. A failed or unfinished run is an outcome, not
 * a fault, so its failure survives to be asserted; only a run with no evidence of what it did is refused.
 */
export async function executeLabFlowRun(sdk: LabFlowRunSdk, input: LabFlowRunInput): Promise<PersistedFlowRunOutcome> {
  const { target, actionTypes, candidateOrder, ...options } = input;
  const evidence = await runLabFlowTarget(sdk, target, options);
  return persistedFlowRunOutcomeOf(evidence, { ...(actionTypes ? { actionTypes } : {}), ...(candidateOrder ? { candidateOrder } : {}) });
}
