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

const STOP_REASON = "Stopped from the browser extension.";

export async function stopRun(message: Partial<PanelStopRunRequest>, client: FluxNodeRunClient | undefined): Promise<PanelRelayResponse> {
  if (client === undefined) return NOT_PAIRED;
  const runId = text(message.runId);
  try {
    if (runId !== undefined) {
      await client.stop(runId, STOP_REASON);
      return { ok: true, payload: { stopped: [runId], cancellationRequested: true } };
    }
    const stopped = new Set<string>();
    // Listed again after each round: a run that ends while its page's cursor is
    // followed ends the listing early, so one listing may miss runs behind it.
    // It is over once a listing shows no run this Stop has not already reached.
    for (;;) {
      const waiting = (await runningRuns(client)).filter((runId) => !stopped.has(runId));
      if (waiting.length === 0) break;
      for (const runId of waiting) {
        await client.stop(runId, STOP_REASON);
        stopped.add(runId);
      }
    }
    return { ok: true, payload: { stopped: [...stopped], cancellationRequested: stopped.size > 0 } };
  } catch (error) {
    return relayFailureOf(error);
  }
}

/** Every run listed as running, page after page to the end; a cursor already followed ends it. */
async function runningRuns(client: FluxNodeRunClient): Promise<string[]> {
  const found = new Set<string>();
  const followed = new Set<string>();
  let cursor: string | undefined;
  do {
    const page = await client.listRuns({ state: "running", ...(cursor !== undefined ? { cursor } : {}) });
    for (const run of page.runs) found.add(run.runId);
    cursor = page.nextCursor !== undefined && !followed.has(page.nextCursor) ? page.nextCursor : undefined;
    if (cursor !== undefined) followed.add(cursor);
  } while (cursor !== undefined);
  return [...found];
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
