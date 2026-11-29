import type { AutomationStudioDatasetCaptureReceipt } from "fluxiq/automation";

/** Copy the neutral stored receipt vocabulary only; raw parts never pass this result seam. */
export function webAutomationCaptureReceipts(value: unknown): AutomationStudioDatasetCaptureReceipt[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const receipts: AutomationStudioDatasetCaptureReceipt[] = [];
  for (const entry of value) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) return undefined;
    const item = entry as Record<string, unknown>;
    if (item.version !== 1 || !text(item.captureId) || !text(item.datasetId) || !["complete", "incomplete", "failed", "legacy_unknown"].includes(item.state as string) || !count(item.recordCount) || !count(item.byteCount) || !count(item.chunkCount)) return undefined;
    if (item.digest !== undefined && (typeof item.digest !== "string" || !/^[a-f0-9]{64}$/u.test(item.digest))) return undefined;
    const exclusions = item.exclusions as Record<string, unknown> | null;
    if (!exclusions || typeof exclusions !== "object" || !count(exclusions.count) || !strings(exclusions.reasons) || !strings(item.issues)) return undefined;
    receipts.push({ version: 1, captureId: item.captureId as string, datasetId: item.datasetId as string, state: item.state as AutomationStudioDatasetCaptureReceipt["state"], recordCount: item.recordCount as number, byteCount: item.byteCount as number, chunkCount: item.chunkCount as number, ...(item.digest === undefined ? {} : { digest: item.digest as string }), exclusions: { count: exclusions.count as number, reasons: [...exclusions.reasons] }, issues: [...item.issues] });
  }
  return receipts;
}

function text(value: unknown): value is string { return typeof value === "string" && value.length > 0; }
function count(value: unknown): value is number { return typeof value === "number" && Number.isSafeInteger(value) && value >= 0; }
function strings(value: unknown): value is string[] { return Array.isArray(value) && value.every(text); }
