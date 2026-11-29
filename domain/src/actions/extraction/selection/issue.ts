import type { WebAutomationExtractListRequest } from "../request";

/** The old parser clamped supplied limits to1000 and erased the larger request; never guess its intent. */
export function webAutomationExtractListSelectionIssue(request: WebAutomationExtractListRequest): string | undefined {
  return request.selection === undefined && request.maxItems === 1_000
    ? "web.extract_list.selection_rebuild_required: the legacy maxItems value may have been clamped; rebuild this read with explicit selection {version:1,limit}"
    : undefined;
}
