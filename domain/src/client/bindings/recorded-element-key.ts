import type { JsonObject } from "fluxiq/core";

export function webAutomationRecordedElementKey(payload: JsonObject): string | undefined {
  const element = objectValue(payload.element);
  const attributes = objectValue(element?.attributes);
  const statePath = stringValue(objectValue(payload.visualTarget)?.statePath);
  const fromStatePath = statePath?.startsWith("web.elements.") ? statePath.slice("web.elements.".length) : undefined;
  const identity = fromStatePath
    ?? stringValue(element?.testId)
    ?? stringValue(attributes?.["data-testid"])
    ?? stringValue(attributes?.["data-test"])
    ?? stringValue(attributes?.["data-cy"])
    ?? stringValue(element?.id)
    ?? stringValue(attributes?.id)
    ?? stringValue(element?.name)
    ?? stringValue(attributes?.name)
    ?? stringValue(element?.selector)
    ?? stringValue(payload.selector);
  const key = sanitizeRecordedElementKey(identity ?? "");
  return key.length ? key : undefined;
}

function sanitizeRecordedElementKey(value: string): string {
  const folded = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, "");
  return folded.length <= RECORDED_KEY_LENGTH ? folded : `${folded.slice(0, RECORDED_KEY_LENGTH - DIGEST_LENGTH - 1)}-${digestOf(folded)}`;
}

const RECORDED_KEY_LENGTH = 120;
const DIGEST_LENGTH = 14;

function digestOf(text: string): string {
  let first = 0xdeadbeef;
  let second = 0x41c6ce57;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    first = Math.imul(first ^ code, 2654435761);
    second = Math.imul(second ^ code, 1597334677);
  }
  first = Math.imul(first ^ (first >>> 16), 2246822507) ^ Math.imul(second ^ (second >>> 13), 3266489909);
  second = Math.imul(second ^ (second >>> 16), 2246822507) ^ Math.imul(first ^ (first >>> 13), 3266489909);
  return (4294967296 * (2097151 & second) + (first >>> 0)).toString(16).padStart(14, "0").slice(0, DIGEST_LENGTH);
}

function objectValue(value: unknown): JsonObject | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : undefined;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}
