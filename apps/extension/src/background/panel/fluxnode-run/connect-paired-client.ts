import { FluxIQ } from "@fluxiq/sdk/client";
import { DEFAULT_CORE_API_URL } from "../../../shared/constants";
import type { FluxNodeRunClient } from "./run-client";

/** The address and pairing token the connection holds (`FluxIQConnection.coreApiCredentials()`). */
type PairedCredentials = { readonly coreApiUrl: string; readonly token: string | undefined };

/**
 * The SDK client for the server this browser is paired with: `FluxIQ.connect` with the paired-client credential.
 * The token lives in the background and goes only here; the panel reaches the client through messages
 * (`relay-fluxnode-run.ts`) and never holds it. Undefined while the browser is not paired. The SDK refuses an
 * address it may not send a token to (plain http off this computer) with its own sentence, on the first call.
 */
export async function connectPairedFluxNodeClient(credentials: PairedCredentials): Promise<FluxNodeRunClient | undefined> {
  if (!credentials.token) return undefined;
  const client = await FluxIQ.connect({ url: credentials.coreApiUrl || DEFAULT_CORE_API_URL, credential: { kind: "paired-client", token: credentials.token } });
  return {
    startRun: (request) => client.startRun(request as Parameters<typeof client.startRun>[0]),
    startFlowRun: (flowId, home, request) => client.startFlowRun(flowId, home, request as Parameters<typeof client.startFlowRun>[2]),
    follow: (runId, after, signal) => client.follow(runId, after, signal),
    answer: (runId, answer) => client.answer(runId, answer as Parameters<typeof client.answer>[1]),
    stop: (runId, reason) => client.stop(runId, reason),
    control: (runId, action) => client.control(runId, action),
    getRun: (runId) => client.getRun(runId),
    listRuns: (query) => client.listRuns(query as Parameters<typeof client.listRuns>[0])
  };
}
