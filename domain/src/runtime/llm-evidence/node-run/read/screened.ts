// The one screen every value a read shows the model passes (`./result.ts`, `./row-preview.ts`).
import type { JsonObject, JsonValue } from "fluxiq/core";
import { webLlmEvidenceKeyIsDenied } from "../../denied-keys";
import { screenedText } from "../../withheld";

/**
 * `value` with every key this domain denies in evidence left out and every string shaped like a credential
 * withheld. Core refuses the whole decision request for one denied key anywhere in the evidence, so a read is held
 * to the declaration before it is returned rather than after (`../../denied-keys.ts`); Core's credential check reads
 * keys as well as values.
 */
export function webNodeScreenedReadValue(value: JsonValue): JsonValue {
  if (typeof value === "string") return screenedText(value);
  if (typeof value === "number" || typeof value === "boolean" || value === null) return value;
  if (Array.isArray(value)) return value.map(webNodeScreenedReadValue);
  const out: JsonObject = {};
  for (const [key, entry] of Object.entries(value)) {
    if (webLlmEvidenceKeyIsDenied(key) || entry === undefined) continue;
    out[screenedText(key)] = webNodeScreenedReadValue(entry as JsonValue);
  }
  return out;
}
