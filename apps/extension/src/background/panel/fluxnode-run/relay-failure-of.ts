import type { PanelRelayResponse } from "../../../shared/protocol";

/** A refused or dropped SDK call as the relay's failure: the SDK's own sentence, and `refused` for a 401 or 403. Never a token. */
export function relayFailureOf(error: unknown): Extract<PanelRelayResponse, { ok: false }> {
  const status = (error as { status?: unknown } | null)?.status;
  const sentence = error instanceof Error && error.message.trim() !== "" ? error.message : "FluxIQ did not answer that. Try again.";
  if (typeof status === "number") return { ok: false, code: status === 401 || status === 403 ? "refused" : "failed", httpStatus: status, error: sentence };
  return { ok: false, code: "failed", error: sentence };
}

/** The answer when no client could be made: this browser is not paired. */
export const NOT_PAIRED: Extract<PanelRelayResponse, { ok: false }> = { ok: false, code: "not_paired", error: "This browser is not paired with FluxIQ yet." };
