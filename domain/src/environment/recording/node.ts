import type { JsonObject } from "@fluxiq/contracts/core";
import type { EnvironmentNode } from "@fluxiq/contracts/environment-nodes";

/** Whether `value` is a plain JSON record rather than null or an array. */
export function isJsonRecord(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Whether `node` marks any withheld secret attribute (`secret` array or non-empty string). */
export function hasSecretNode(node: EnvironmentNode): boolean {
  const secret: unknown = node.secret;
  return (Array.isArray(secret) && secret.length > 0) || (typeof secret === "string" && secret !== "");
}

/** Extracts an `EnvironmentNode` from a recording event target or wrapped `environmentNode`. */
export function extractRecordedNode(target: JsonObject | undefined): EnvironmentNode | undefined {
  if (!isJsonRecord(target)) return undefined;
  const nested = target.environmentNode;
  if (isJsonRecord(nested) && isJsonRecord(nested.attributes)) {
    return nested as unknown as EnvironmentNode;
  }
  if (!isJsonRecord(target.attributes)) return undefined;
  const hasNodeShape =
    typeof target.ref === "string" ||
    typeof target.id === "string" ||
    Array.isArray(target.secret) ||
    typeof target.secret === "string" ||
    Array.isArray(target.actions) ||
    Array.isArray(target.children) ||
    target.hidden === true ||
    target.tagName === undefined;
  return hasNodeShape ? (target as unknown as EnvironmentNode) : undefined;
}

/** Lowercases a string attribute from a node when present. */
export function readLowerAttr(node: EnvironmentNode, key: string): string | undefined {
  const value = node.attributes[key];
  return typeof value === "string" ? value.trim().toLowerCase() : undefined;
}

/** Reads an HTML attribute (such as `type`) whether encoded as record, pair string, or pair array. */
export function readEmbeddedHtmlAttr(node: EnvironmentNode, attrName: string): string | undefined {
  const raw = node.attributes.attributes;
  const target = attrName.toLowerCase();
  if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (k.toLowerCase() === target && typeof v === "string") return v.trim().toLowerCase();
    }
    return undefined;
  }
  const entries = typeof raw === "string" ? raw.split(/[\s\r\n]+/u) : Array.isArray(raw) ? raw : [];
  for (const entry of entries) {
    if (typeof entry !== "string") continue;
    const eq = entry.indexOf("=");
    if (eq <= 0) continue;
    if (entry.slice(0, eq).trim().toLowerCase() === target) {
      return entry.slice(eq + 1).trim().toLowerCase();
    }
  }
  return undefined;
}
