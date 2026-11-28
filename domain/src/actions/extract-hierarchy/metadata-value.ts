import type { WebAutomationHierarchyMetadata } from "./metadata";

/** Source values stay untouched; only the versioned metadata contract is validated. */
export function webAutomationHierarchyMetadataValue(value: unknown): WebAutomationHierarchyMetadata | undefined {
  try {
    if (!object(value) || !only(value, ["format", "occurrence", "rootId", "coverage"]) || value.format !== "web.hierarchy.v1" || value.rootId !== 0) return undefined;
    const occurrence = value.occurrence, coverage = value.coverage;
    if (!object(occurrence) || !only(occurrence, ["id", "ordinal", "readId", "sourceId", "capturedAt"]) || ![occurrence.id, occurrence.readId, occurrence.sourceId].every((entry) => typeof entry === "string" && entry.length > 0) || !integer(occurrence.ordinal) || !integer(occurrence.capturedAt)) return undefined;
    if (!object(coverage) || !only(coverage, ["scope", "closedShadow", "issues", "exclusions"]) || coverage.scope !== "loaded_roots" || coverage.closedShadow !== "not_observable" || !codes(coverage.issues)) return undefined;
    const exclusions = coverage.exclusions;
    if (!object(exclusions) || !only(exclusions, ["count", "reasons"]) || !integer(exclusions.count) || !codes(exclusions.reasons) || (exclusions.count === 0) !== (exclusions.reasons.length === 0)) return undefined;
    return { format: "web.hierarchy.v1", rootId: 0, occurrence: { id: occurrence.id as string, ordinal: occurrence.ordinal, readId: occurrence.readId as string, sourceId: occurrence.sourceId as string, capturedAt: occurrence.capturedAt }, coverage: { scope: "loaded_roots", closedShadow: "not_observable", issues: [...coverage.issues], exclusions: { count: exclusions.count, reasons: [...exclusions.reasons] } } };
  } catch { throw new Error("source.hierarchy_metadata_unreadable"); }
}

function object(value: unknown): value is Record<string, unknown> { return typeof value === "object" && value !== null && !Array.isArray(value) && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null); }
function only(value: Record<string, unknown>, allowed: readonly string[]): boolean { return Object.keys(value).every((key) => allowed.includes(key)); }
function integer(value: unknown): value is number { return typeof value === "number" && Number.isSafeInteger(value) && value >= 0; }
function codes(value: unknown): value is string[] { if (!Array.isArray(value)) return false;
  for (const entry of value) if (typeof entry !== "string" || !/^[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)+$/u.test(entry)) return false;
  return true; }
