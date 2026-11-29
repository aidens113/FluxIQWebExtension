import type { WebAutomationReadPreview } from "./preview";

/** A wire preview is always rebuilt through the model-only sample allowance. */
export function webAutomationReadPreviewValue(value: unknown): WebAutomationReadPreview | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  const item = value as Record<string, unknown>;
  if (item.kind !== "read_sample" || !["logical_rows", "scalar_values", "root_occurrences"].includes(item.countKind as string) || typeof item.totalCount !== "number" || !Number.isSafeInteger(item.totalCount) || item.totalCount < 0 || !Array.isArray(item.values)) return undefined;
  const selectedCount = typeof item.selectedCount === "number" && Number.isSafeInteger(item.selectedCount) && item.selectedCount >= 0 && item.selectedCount <= item.totalCount ? item.selectedCount : undefined;
  return { kind: "read_sample", countKind: item.countKind as WebAutomationReadPreview["countKind"], totalCount: item.totalCount, ...(selectedCount === undefined ? {} : { selectedCount }), sampledCount: 0, omittedCount: item.totalCount, values: [] };
}
