import type { PanelFluxNodeRunRequest } from "../../../../../shared/protocol";

/** Where a failing background is waited on before the failure is thrown: the follower follows again, so this paces it, and ends nothing. */
const RETRY_PAUSE_MS = 1_000;

type Call = (message: PanelFluxNodeRunRequest) => Promise<Record<string, unknown>>;

const sequenceOf = (event: unknown): number => {
  const seq = (event as { seq?: unknown } | null)?.seq;
  return typeof seq === "number" && Number.isSafeInteger(seq) ? seq : 0;
};

/**
 * A run's events as the SDK's `follow` gives them, over the background's batches: each ask returns the events that
 * arrived after the last sequence seen, and the loop asks again until a batch says the run ended or `signal`
 * aborts. An empty batch is a wait that ran out, not an ending. A failed ask is thrown after a pause, so the
 * chat's follower reads the run and follows again.
 */
export async function* pollRunEvents(call: Call, runId: string, after: number, signal?: AbortSignal): AsyncGenerator<unknown> {
  let cursor = after;
  while (signal?.aborted !== true) {
    let batch: Record<string, unknown>;
    try {
      batch = await call({ op: "events", runId, after: cursor });
    } catch (error) {
      await new Promise<void>((resolve) => setTimeout(resolve, RETRY_PAUSE_MS));
      throw error;
    }
    const events = Array.isArray(batch.events) ? batch.events : [];
    for (const event of events) {
      cursor = Math.max(cursor, sequenceOf(event));
      yield event;
    }
    if (batch.ended === true) return;
  }
}
