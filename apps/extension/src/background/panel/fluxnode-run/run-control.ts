// Stop, Take over and Hand back for the panel's runs that the chat's FluxNode wrapper does not follow (the
// automations list, a run the activity feed names): each is a FluxNode run call through the SDK client.
//
// Stop with a run named stops that run. Stop with none stops every run that has not ended: a person pressing Stop
// means "stop what FluxIQ is doing here". Stopping removes nothing, so no permission is asked. Take over and Hand
// back hold a run with the page handed to the person and let it go on; both need the run named.

import type { PanelHandBackRunRequest, PanelRelayResponse, PanelStopRunRequest, PanelTakeOverRunRequest } from "../../../shared/protocol";
import { relayFailure } from "../relay-failure";
import { NOT_PAIRED, relayFailureOf } from "./relay-failure-of";
import type { FluxNodeRunClient } from "./run-client";

/** How many running runs one Stop looks at: the newest first. */
const ACTIVE_RUN_LIMIT = 25;

const STOP_REASON = "Stopped from the browser extension.";

export async function stopRun(message: Partial<PanelStopRunRequest>, client: FluxNodeRunClient | undefined): Promise<PanelRelayResponse> {
  if (client === undefined) return NOT_PAIRED;
  const runId = text(message.runId);
  try {
    if (runId !== undefined) {
      await client.stop(runId, STOP_REASON);
      return { ok: true, payload: { stopped: [runId], cancellationRequested: true } };
    }
    const listed = await client.listRuns({ state: "running", limit: ACTIVE_RUN_LIMIT });
    const stopped: string[] = [];
    for (const run of listed.runs) {
      await client.stop(run.runId, STOP_REASON);
      stopped.push(run.runId);
    }
    return { ok: true, payload: { stopped, cancellationRequested: stopped.length > 0 } };
  } catch (error) {
    return relayFailureOf(error);
  }
}

export async function takeOverRun(message: Partial<PanelTakeOverRunRequest>, client: FluxNodeRunClient | undefined): Promise<PanelRelayResponse> {
  return hold(message.runId, "take_over", client, "Take over needs the run it is for.");
}

export async function handBackRun(message: Partial<PanelHandBackRunRequest>, client: FluxNodeRunClient | undefined): Promise<PanelRelayResponse> {
  return hold(message.runId, "hand_back", client, "Hand back needs the run it is for.");
}

async function hold(runId: unknown, action: "take_over" | "hand_back", client: FluxNodeRunClient | undefined, missing: string): Promise<PanelRelayResponse> {
  const id = text(runId);
  if (id === undefined) return relayFailure("invalid_request", missing);
  if (client === undefined) return NOT_PAIRED;
  try {
    await client.control(id, action);
    return { ok: true, payload: {} };
  } catch (error) {
    return relayFailureOf(error);
  }
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}
