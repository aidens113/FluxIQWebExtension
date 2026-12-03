import type { PanelRelayResponse } from "../../../shared/protocol";
import { refusalWords } from "./refusal-words";

/**
 * A refused or dropped SDK call as the relay's failure: the SDK's own sentence, with what Core named wrong about the inputs
 * given, and `refused` for a 401 or 403. Core's own refusal names its code (`coreCode`), so the panel says Core's words.
 * Never a token, and never an input's value.
 */
export function relayFailureOf(error: unknown): Extract<PanelRelayResponse, { ok: false }> {
  const status = (error as { status?: unknown } | null)?.status;
  const { apiCode, issues } = (error ?? {}) as { apiCode?: unknown; issues?: unknown };
  const sentence = error instanceof Error && error.message.trim() !== "" ? refusalWords(error.message, issues) : "FluxIQ did not answer that. Try again.";
  if (typeof status === "number") return { ok: false, code: status === 401 || status === 403 ? "refused" : "failed", httpStatus: status, error: sentence, ...(typeof apiCode === "string" ? { coreCode: apiCode } : {}) };
  return { ok: false, code: "failed", error: sentence };
}

/** The answer when no client could be made: this browser is not paired. */
export const NOT_PAIRED: Extract<PanelRelayResponse, { ok: false }> = { ok: false, code: "not_paired", error: "This browser is not paired with FluxIQ yet." };
