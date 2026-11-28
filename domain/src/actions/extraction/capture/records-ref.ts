import type { AutomationStudioDatasetCaptureRef } from "fluxiq/automation";

/** A reference travels beside the same result's authoritative receipts; Core rechecks ownership. */
export function webAutomationRecordsCaptureRef(value: unknown): AutomationStudioDatasetCaptureRef | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  const item = value as Record<string, unknown>;
  return item.version === 1 && typeof item.captureId === "string" && item.captureId.length > 0 && typeof item.datasetId === "string" && item.datasetId.length > 0
    ? { version: 1, captureId: item.captureId, datasetId: item.datasetId } : undefined;
}
