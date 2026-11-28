import type { AutomationStudioDatasetCaptureReceipt } from "fluxiq/automation";
import type { WebReadCapture } from "../../../extraction/read-capture";
import type { JsonObject } from "../../../types";

/** Action-decision unit port only; framing/storage integrity is tested by real producers separately. */
export function actionReadCapture() {
  const records: JsonObject[][] = [];
  const original: AutomationStudioDatasetCaptureReceipt = { version: 1, captureId: "capture.original", datasetId: "dataset.unit", state: "complete", recordCount: 0, byteCount: 0, chunkCount: 0, digest: "0".repeat(64), exclusions: { count: 0, reasons: [] }, issues: [] };
  const port: WebReadCapture = {
    watch: () => ({ check: () => undefined, close: () => undefined, excluded: () => false, attributeBlocked: () => false, stateBlocked: () => false }),
    hierarchy: async () => original,
    records: async (rows, check) => { 
    check(); 
    const captured = [...rows]; 
    records.push(captured); 
    return { ...original, captureId: `capture.rows.${records.length}`, recordCount: captured.length }; 
  }
  };
  return { port, original, records };
}
