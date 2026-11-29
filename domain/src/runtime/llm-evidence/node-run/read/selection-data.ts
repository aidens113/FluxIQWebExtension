import type { AutomationStudioDatasetCaptureDataValue } from "fluxiq/automation";
import { parseAutomationStudioRecordOutput } from "fluxiq/components/automation";
import type { JsonObject } from "fluxiq/core";
import { webAutomationExtractListRequestValue, webAutomationSelectCapturedRead } from "../../../../actions/extraction";
import { webAutomationExtractListDispatch } from "../../../../output-nodes/extract-list";

/** Only trusted resolved request parameters choose read output rows, never a browser result declaration. */
export function webNodeReadSelectionData(data: AutomationStudioDatasetCaptureDataValue, parameters: JsonObject, now?: number): { data: AutomationStudioDatasetCaptureDataValue; rows: JsonObject[] } {
  const request = webAutomationExtractListRequestValue(parameters.extractList);
  if (request === undefined) return { data, rows: data.records };
  const dispatch = webAutomationExtractListDispatch(parameters, now);
  const output = dispatch.ok ? parseAutomationStudioRecordOutput(dispatch.payload.recordOutput) : undefined;
  if (output?.ok !== true) throw new Error("capture.selection_schema_missing");
  return webAutomationSelectCapturedRead(data, request, output.output.schema, now ?? request.now);
}
