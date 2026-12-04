import type { FluxNodeSdkClient } from "@fluxiq/ui-components";
import { RUNTIME_MESSAGES } from "../../../../../shared/constants";
import type { PanelFluxNodeRunRequest } from "../../../../../shared/protocol";
import type { PanelStore } from "../../../../state";
import { namedFailureOf, payloadOf } from "../../reply";
import { pollRunEvents } from "./poll-run-events";

/** An SDK call the background refused or could not make, thrown with its sentence (and code) for the port to answer as a failed result. */
function refusal(failure: { sentence: string; code?: string }): Error {
  return Object.assign(new Error(failure.sentence), failure.code === undefined ? {} : { code: failure.code });
}

/**
 * The SDK client (`@fluxiq/sdk/client`'s `FluxIQ`) as the panel sees it: the same calls, each made by the background
 * through `panelFluxNodeRun`, because the client carries the paired-client credential and the panel never holds the
 * pairing token. Every call is the SDK's own; a refusal is thrown, as the SDK throws, and `fluxNodeRunPortOverSdk`
 * answers it as a failed result.
 */
export function sdkClientOverMessages(request: PanelStore["request"]): FluxNodeSdkClient {
  const call = async (message: PanelFluxNodeRunRequest): Promise<Record<string, unknown>> => {
    const result = await request({ type: RUNTIME_MESSAGES.panelFluxNodeRun, ...message });
    // Core's own refusal is said in Core's words: the panel's general sentence would not say what to put right.
    const named = !result.ok && result.coreCode !== undefined && result.code === "failed" ? namedFailureOf(result) : undefined;
    const answered = named ?? payloadOf(result);
    if (!answered.ok) throw refusal(answered);
    return answered.value;
  };
  return {
    startRun: async (run) => {
      const started = await call({ op: "start", request: run });
      if (typeof started.runId !== "string" || typeof started.name !== "string") throw new Error("FluxIQ's answer to starting the run could not be read.");
      return { runId: started.runId, name: started.name };
    },
    follow: (runId, after, signal) => pollRunEvents(call, runId, after ?? 0, signal),
    answer: (runId, answer) => call({ op: "answer", runId, eventId: answer.eventId, outcome: answer.outcome, ...(answer.note === undefined ? {} : { note: answer.note }) }),
    stop: (runId) => call({ op: "stop", runId }),
    control: (runId, action) => call({ op: "control", runId, action }),
    getRun: (runId) => call({ op: "read", runId })
  };
}
