// The rows a trusted read answer carries privately, for the model's preview of them (`./row-preview.ts`, t1122).
import { automationStudioDatasetCaptureData } from "fluxiq/automation";
import type { JsonValue } from "fluxiq/core";

/**
 * The rows the read returns to the Flow: its selected rows where it selected (`outputs.records`, which this domain
 * attaches beside the capture, `../retries/dispatch.ts`), else every captured row. Nothing when the payload carries
 * no capture this domain attached: a value the client sent never becomes a row the model is shown.
 */
export function webNodeReadPrivateRows(payload: object): readonly JsonValue[] | undefined {
  const captured = automationStudioDatasetCaptureData.of(payload);
  if (captured === undefined) return undefined;
  // Read through descriptors, so no getter a payload carries is run.
  const outputs: unknown = Object.getOwnPropertyDescriptor(payload, "outputs")?.value;
  const selected: unknown = typeof outputs === "object" && outputs !== null ? Object.getOwnPropertyDescriptor(outputs, "records")?.value : undefined;
  return Array.isArray(selected) ? selected as JsonValue[] : captured.records;
}
