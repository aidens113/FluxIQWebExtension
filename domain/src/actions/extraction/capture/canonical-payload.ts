import type { JsonObject } from "fluxiq/core";
import { webAutomationReadMetadataPayload } from "./metadata-payload";

/** The server-settled top level grants capture provenance; legacy nested client claims grant none. */
export function webAutomationCanonicalCapturePayload(payload: JsonObject): JsonObject {
  const captured = Object.hasOwn(payload, "recordsCapture") && Array.isArray(payload.datasetCaptures);
  const original = without(payload, captured ? ["recordSelection", "extracted"] : ["recordSelection"]);
  const top = captured ? webAutomationReadMetadataPayload(original) : original;
  const nested = payload.result;
  if (typeof nested !== "object" || nested === null || Array.isArray(nested)) return top;
  const retained = without(nested, captured ? ["datasetCaptures", "recordsCapture", "recordSelection", "extracted"] : ["datasetCaptures", "recordsCapture", "recordSelection"]);
  const result = captured ? webAutomationReadMetadataPayload(retained) : retained;
  if (result === nested) return top;
  const output = without(top, ["result"]);
  Object.defineProperty(output, "result", { value: result, enumerable: true, configurable: true, writable: true });
  return output;
}

/** Preserve private symbols/data outputs and skip obsolete getters without reading their values. */
function without(value: JsonObject, keys: readonly string[]): JsonObject {
  if (!keys.some((key) => Object.hasOwn(value, key))) return value;
  const result: JsonObject = {};
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key === "string" && keys.includes(key)) continue;
    Object.defineProperty(result, key, Object.getOwnPropertyDescriptor(value, key)!);
  }
  return result;
}
