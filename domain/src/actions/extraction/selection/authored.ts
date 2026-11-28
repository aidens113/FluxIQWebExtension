import type { WebAutomationExtractListRequest } from "../request";

/** Only fresh authoring resolution calls this; persisted legacy requests are never rewritten. */
export function webAutomationAuthoredReadSelection(request: WebAutomationExtractListRequest): WebAutomationExtractListRequest {
  if (request.maxItems === undefined) return request;
  const { maxItems, ...rest } = request;
  return { ...rest, selection: { version: 1, limit: request.selection?.limit ?? maxItems } };
}
