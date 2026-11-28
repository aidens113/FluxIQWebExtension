import type { JsonValue } from "fluxiq/core";
import type { WebAutomationReadPreview } from "./preview";

/** Raw reads publish counts only. Any later row preview belongs to central token-allowance presentation. */
export function webAutomationReadSample(values: readonly JsonValue[], countKind: WebAutomationReadPreview["countKind"]): WebAutomationReadPreview {
  return { kind: "read_sample", countKind, totalCount: values.length, sampledCount: 0, omittedCount: values.length, values: [] };
}
