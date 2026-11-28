// A read captures the currently loaded page. Paging is explicit in the Flow.
// Keep intentional read dedupe/order/limit on the request so the browser can
// report selected counts and the host can seal selection for loop outputs.
// A positive minimum moves to answer validation; zero also tells the browser
// an absent list is permitted. No read limit is a capture/storage limit.
import type { JsonObject, JsonValue } from "fluxiq/core";
import type { WebAutomationExtractListRequest } from "../../actions/extraction";
import { webAutomationRecordOutputProcessOfRead, type WebAutomationRecordOutputProcess } from "./record-output-process";

/** The keys that leave a Flow's page request. */
const OFF_THE_PAGE = ["paginate", "minItems"] as const;

/** Preserve explicit read selection and return any answer minimum separately. */
export function webAutomationExtractListOnePageRead(sent: JsonObject, request: WebAutomationExtractListRequest): { page: JsonObject; process?: WebAutomationRecordOutputProcess; wholeRowDedupe: boolean } {
  const page: JsonObject = {};
  for (const [key, value] of Object.entries(sent)) {
    if (!(OFF_THE_PAGE as readonly string[]).includes(key) && value !== undefined) page[key] = value as JsonValue;
  }
  if (request.minItems === 0) page.minItems = 0;
  const { process, wholeRowDedupe } = webAutomationRecordOutputProcessOfRead(request);
  return Object.keys(process).length === 0 ? { page, wholeRowDedupe } : { page, process, wholeRowDedupe };
}
