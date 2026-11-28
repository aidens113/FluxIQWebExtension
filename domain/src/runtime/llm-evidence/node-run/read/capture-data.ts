import { automationStudioDatasetCaptureData, type AutomationStudioDatasetCaptureDataValue } from "fluxiq/automation";
import type { JsonValue } from "fluxiq/core";
import { webAutomationCaptureReceipts, webAutomationReadRequiresCapture, webAutomationRecordsCaptureRef } from "../../../../actions/extraction";
import type { WebNodeRun } from "../context";
import type { WebLlmDatasetCaptureReadPort } from "../../dataset-capture";
import { present } from "../../present";

/** Complete source hydration stays in the trusted host capability and outside model evidence. */
export async function webNodeReadCaptureData(run: Pick<WebNodeRun, "gateway" | "request">, actionType: string, payload: JsonValue | undefined): Promise<AutomationStudioDatasetCaptureDataValue | undefined> {
  if (!webAutomationReadRequiresCapture(actionType)) return undefined;
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) throw new Error("capture.required_receipts_missing");
  const datasetCaptures = webAutomationCaptureReceipts(payload.datasetCaptures);
  if (!datasetCaptures?.length || datasetCaptures.some((receipt) => receipt.state !== "complete")) throw new Error("capture.source_incomplete");
  const recordsCapture = webAutomationRecordsCaptureRef(payload.recordsCapture);
  const held = automationStudioDatasetCaptureData.of(payload);
  if (held !== undefined) {
    if (recordsCapture === undefined || recordsCapture.captureId !== held.recordsCapture.captureId || recordsCapture.datasetId !== held.recordsCapture.datasetId || JSON.stringify(datasetCaptures) !== JSON.stringify(webAutomationCaptureReceipts(held.datasetCaptures))) throw new Error("capture.private_source_conflict");
    return held;
  }
  if (recordsCapture === undefined || run.gateway.readDatasetCaptureRecords === undefined) throw new Error("capture.records_reader_required");
  return await run.gateway.readDatasetCaptureRecords(present<Parameters<WebLlmDatasetCaptureReadPort>[0]>({ projectId: run.request.projectId, recordsCapture, datasetCaptures, signal: run.request.signal }));
}
