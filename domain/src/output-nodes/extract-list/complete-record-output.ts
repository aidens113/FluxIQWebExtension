import type { JsonValue } from "fluxiq/core";

/** maxRecords was infrastructure, regardless of its number. Answer limits belong only in explicit process.limit. */
export function webAutomationCompleteRecordOutput(value: JsonValue): JsonValue {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return value;
  const { maxRecords: _retired, ...output } = value;
  return output;
}
