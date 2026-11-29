import type { JsonObject, JsonValue } from "fluxiq/core";
import { isJsonRecord } from "../../untrusted-json";
import { webAutomationReadMetadataPayload } from "../../../../actions/extraction";

/** Remove obsolete raw value hints before parallel captured-read metadata consumers inspect them. */
export function webNodeCapturedReadMetadata(payload: JsonValue | undefined): JsonObject | undefined {
  if (!isJsonRecord(payload) || !Object.hasOwn(payload, "recordsCapture") && !Object.hasOwn(payload, "datasetCaptures")) return undefined;
  return webAutomationReadMetadataPayload(payload);
}
