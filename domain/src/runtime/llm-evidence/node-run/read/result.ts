// Project captured reads to neutral receipts and labelled presentation metadata
// before denied-key or credential screening. Arbitrary private graph keys and
// complete computational records are never recursively inspected here.
import type { JsonObject, JsonValue } from "fluxiq/core";
import { webLlmEvidenceKeyIsDenied } from "../../denied-keys";
import { screenedText } from "../../withheld";
import { webNodeReadProjection } from "./projection";

/** One read's payload, screened, or nothing when there is nothing to show. */
export function webNodeReadResult(payload: JsonValue | undefined): JsonValue | undefined {
  if (payload === undefined || payload === null) return undefined;
  return screened(webNodeReadProjection(payload));
}

function screened(value: JsonValue): JsonValue {
  if (typeof value === "string") return screenedText(value);
  if (typeof value === "number" || typeof value === "boolean" || value === null) return value;
  if (Array.isArray(value)) return value.map(screened);
  const out: JsonObject = {};
  for (const [key, entry] of Object.entries(value)) {
    // Core refuses the whole decision request for one denied key anywhere in
    // the evidence, so a read is held to the declaration before it is
    // returned rather than after (`../denied-keys.ts`).
    if (webLlmEvidenceKeyIsDenied(key) || entry === undefined) continue;
    // Core's credential check reads keys as well as values.
    out[screenedText(key)] = screened(entry as JsonValue);
  }
  return out;
}
