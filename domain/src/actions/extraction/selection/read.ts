import type { AutomationStudioRecordSelection } from "fluxiq/automation";
import type { WebAutomationExtractListRequest } from "../request";

/** Trusted adapter declaration for a read's private outputs, independent of answer-only processing. */
export function webAutomationExtractListReadSelection(request: WebAutomationExtractListRequest): AutomationStudioRecordSelection | undefined {
  const limit = request.selection?.limit ?? (request.maxItems === 1_000 ? undefined : request.maxItems);
  const selection: AutomationStudioRecordSelection = {};
  if (limit !== undefined) selection.limit = limit;
  if (request.dedupe !== undefined) selection.dedupe = { by: [...request.dedupe.by] };
  if (request.sort?.length) selection.sort = request.sort.map((key) => {
    const selected: NonNullable<AutomationStudioRecordSelection["sort"]>[number] = { field: key.field, order: key.order };
    if (key.as !== undefined) selected.as = key.as;
    return selected;
  });
  return Object.keys(selection).length ? selection : undefined;
}
