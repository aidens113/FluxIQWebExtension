import { connectPanelSessionSdk, executeLabFlowRun, type LabFlowRunSdk, type PersistedFlowRunOutcome } from "../flow-lane/index.js";

/** The panel session `lab replay` holds: its SDK client is opened over it, unless a test hands one in. */
export type ReplayFlowSession = { origin: string; sessionCookieValue(): string };

/**
 * `lab replay`'s run of the saved Flow: the Flow run as itself through the FluxNode API (`startFlowRun`), followed to its
 * end and read back from its evidence, so the accounting it reports is the one Core recorded for the ended run. Whether
 * the replay called a model is Core's own count (`outcome.fluxNode.modelCalls`), never assumed.
 */
export async function runProviderFreeReplayFlow(session: ReplayFlowSession, input: {
  projectId: string; flowId: string; facilityRunId: string;
  actionTypes: ReadonlyMap<string, string>; inputs: Record<string, unknown>;
  sdk?: LabFlowRunSdk;
}): Promise<PersistedFlowRunOutcome> {
  const sdk = input.sdk ?? await connectPanelSessionSdk(session);
  return await executeLabFlowRun(sdk, { target: { projectId: input.projectId, flowId: input.flowId }, actionTypes: input.actionTypes, inputs: input.inputs });
}
