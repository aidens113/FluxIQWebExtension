// Read-output selection and answer processing are separate contracts. Only the
// read's minimum contributes an answer validation rule here; dedupe/order/limit
// are host-owned recordSelection, never an implicit answer-process overwrite.
import type { AutomationStudioRecordOutput } from "fluxiq/components/automation";
import { type WebAutomationExtractListRequest } from "../../actions/extraction";

/** A record output's post-processing: Core's `AutomationStudioRecordProcessing`. */
export type WebAutomationRecordOutputProcess = NonNullable<AutomationStudioRecordOutput["process"]>;

/** Only a read minimum contributes to answer validation; read selection stays separate. */
export function webAutomationRecordOutputProcessOfRead(request: WebAutomationExtractListRequest): { process: WebAutomationRecordOutputProcess; wholeRowDedupe: boolean } {
  const wholeRowDedupe = false;
  const process: WebAutomationRecordOutputProcess = {
    ...(request.minItems !== undefined ? { minRows: request.minItems } : {})
  };
  return { process, wholeRowDedupe };
}
