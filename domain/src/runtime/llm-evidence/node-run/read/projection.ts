import type { JsonObject, JsonValue } from "fluxiq/core";
import { webAutomationCaptureReceipts, webAutomationRecordsCaptureRef, webAutomationReadPreviewValue, webAutomationExtractionPlaceValue } from "../../../../actions/extraction";
import type { WebLlmViewProjectionOptions } from "../../page-view";
// The lean view's own barrel, not page-view's: that one's published page reaches back here through the judge's state.
import { WEB_LLM_MODEL_VIEW_ALLOWANCE } from "../../page-view/lean";
import { webNodeReadPrivateRows } from "./private-rows";
import { webNodeReadRowPreview } from "./row-preview";

/**
 * Select public receipt/sample fields before any recursive model scanner can touch private graph keys. The preview's
 * rows are the read's own returned rows from its private capture, as many as fit `allowance` (`./row-preview.ts`, t1122).
 */
export function webNodeReadProjection(payload: JsonValue, allowance: WebLlmViewProjectionOptions = WEB_LLM_MODEL_VIEW_ALLOWANCE): JsonValue {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload) || (!Object.hasOwn(payload, "datasetCaptures") && !Object.hasOwn(payload, "recordsCapture"))) return payload;
  const captures = webAutomationCaptureReceipts(payload.datasetCaptures);
  const records = webAutomationRecordsCaptureRef(payload.recordsCapture);
  const preview = webAutomationReadPreviewValue(payload.readPreview);
  const rows = webNodeReadPrivateRows(payload);
  const projected: JsonObject = { kind: "captured_read", coverage: "currently_loaded_sources" };
  if (captures !== undefined) projected.datasetCaptures = captures as unknown as JsonValue;
  if (records !== undefined) projected.recordsCapture = records as unknown as JsonValue;
  if (preview !== undefined) projected.preview = (rows === undefined ? preview : webNodeReadRowPreview(preview, rows, allowance)) as unknown as JsonValue;
  const account = payload.extraction;
  if (typeof account === "object" && account !== null && !Array.isArray(account)) {
    const counts: JsonObject = {};
    for (const key of ["recordCount", "pagesRead", "itemsSeen", "notRenderedItems"]) if (count(account[key])) counts[key] = account[key];
    const conditions = account.conditions;
    if (typeof conditions === "object" && conditions !== null && !Array.isArray(conditions) && count(conditions.applied) && count(conditions.kept) && Array.isArray(conditions.rejected) && conditions.rejected.every(count)) counts.conditions = { applied: conditions.applied, kept: conditions.kept, rejected: conditions.rejected, unfiltered: conditions.unfiltered === true };
    const place = webAutomationExtractionPlaceValue(account.place);
    if (place !== undefined) counts.place = place as unknown as JsonValue;
    projected.readCounts = counts;
  }
  return projected;
}

function count(value: unknown): value is number { return typeof value === "number" && Number.isSafeInteger(value) && value >= 0; }
