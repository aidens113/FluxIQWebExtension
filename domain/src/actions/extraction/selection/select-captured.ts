import { selectAutomationStudioRecordRows, type AutomationStudioRecordSchema } from "fluxiq/components/automation";
import type { AutomationStudioDatasetCaptureDataValue } from "fluxiq/automation";
import type { JsonObject } from "fluxiq/core";
import { webAutomationExtractListReadSelection } from "./read";
import { webAutomationExtractListSelectionIssue } from "./issue";
import type { WebAutomationExtractListRequest } from "../request";

/** Keep complete qualified source rows and deliberately selected private read outputs as separate values. */
export function webAutomationSelectCapturedRead(data: AutomationStudioDatasetCaptureDataValue, request: WebAutomationExtractListRequest, schema: AutomationStudioRecordSchema, now?: number): { data: AutomationStudioDatasetCaptureDataValue; rows: JsonObject[] } {
  const issue = webAutomationExtractListSelectionIssue(request);
  if (issue !== undefined) throw new Error(issue);
  const selection = webAutomationExtractListReadSelection(request);
  if (selection === undefined) return { data, rows: data.records };
  const selected = selectAutomationStudioRecordRows({ rows: data.records, schema, selection, ...(now === undefined ? {} : { now }) });
  return { data: { ...data, selection }, rows: selected.rows };
}
