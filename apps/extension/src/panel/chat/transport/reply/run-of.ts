import type { ChatRunStarted } from "@fluxiq/ui-components";
import { asRecord } from "./as-record";

/**
 * The FluxNode run a turn's answer started, as Core wrote it (`response.run`, or `run` on the payload itself):
 * `{ runId, name? }`, or undefined when the turn started none. The chat follows the run through `ChatTransport.fluxNodes`.
 */
export function runOf(payload: Record<string, unknown>): ChatRunStarted | undefined {
  const run = asRecord(asRecord(payload.response)?.run) ?? asRecord(payload.run);
  const runId = run?.runId;
  if (typeof runId !== "string" || runId === "") {
    return undefined;
  }
  return typeof run?.name === "string" && run.name !== "" ? { runId, name: run.name } : { runId };
}
