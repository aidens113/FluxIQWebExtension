import type { JsonValue } from "fluxiq/core";
import type { WebAutomationReadPreview } from "./preview";

/**
 * Raw reads publish counts only: a client never puts row values on the wire. The rows the model is shown are
 * rebuilt by the domain from the private capture, within the model-view token allowance
 * (`runtime/llm-evidence/node-run/read/row-preview.ts`, t1122).
 */
export function webAutomationReadSample(values: readonly JsonValue[], countKind: WebAutomationReadPreview["countKind"]): WebAutomationReadPreview {
  return { kind: "read_sample", countKind, totalCount: values.length, sampledCount: 0, omittedCount: values.length, values: [] };
}
