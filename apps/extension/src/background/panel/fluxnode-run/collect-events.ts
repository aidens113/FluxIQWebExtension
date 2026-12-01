import type { FluxNodeRunClient, RunEventRecord } from "./run-client";

/** How long one batch waits for a first event before answering empty; the panel asks again. Under the worker's idle limit. */
const BATCH_WAIT_MS = 20_000;
/** After the first event, how long to gather those that follow it before answering. */
const GATHER_MS = 150;

/**
 * One batch of a run's events after `after`: the events that arrive until a short quiet gap, the run's `ended`, or
 * the wait runs out. The panel's follower asks again from the last sequence it saw, so a long run is a series of
 * these, and nothing the panel holds is the token. `ended` says the run's last event was in this batch.
 */
export async function collectEvents(client: FluxNodeRunClient, runId: string, after: number): Promise<{ events: RunEventRecord[]; ended: boolean }> {
  const events: RunEventRecord[] = [];
  const stop = new AbortController();
  const waiting = setTimeout(() => stop.abort(), BATCH_WAIT_MS);
  let gathering: ReturnType<typeof setTimeout> | undefined;
  let ended = false;
  try {
    for await (const event of client.follow(runId, after, stop.signal)) {
      events.push(event);
      if (event.type === "ended") {
        ended = true;
        break;
      }
      gathering ??= setTimeout(() => stop.abort(), GATHER_MS);
    }
  } catch (error) {
    // The batch's own timers ending the stream are the end of the batch; any other failure is the caller's.
    if (!stop.signal.aborted) throw error;
  } finally {
    clearTimeout(waiting);
    if (gathering !== undefined) clearTimeout(gathering);
  }
  return { events, ended };
}
