// The result a lasting act is answered with when the browser could not keep
// its record of the command before carrying it out. Carried out unrecorded, a
// lost answer could later read as never received and Core might make the act
// twice, so the browser does not carry it out: it did nothing, and Core's
// ordinary retry may make it again. The payload names the command and nothing
// about the page.

import type { ClientGatewayActionResult } from "@fluxiq/client-gateway-websocket";
import { WEB_AUTOMATION_FAILURE_CODES, webAutomationFailureRecord } from "../../runtime/failure";

export function webAutomationRecordNotKeptActionResult(commandId: string, at: number): ClientGatewayActionResult {
  const message = "The browser could not keep its record of this action before carrying it out, so it did not act; it may be made again.";
  return {
    commandId,
    status: "failed",
    startedAt: at,
    completedAt: at,
    message,
    error: message,
    failure: {
      ...webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.TRANSPORT_TRANSIENT, {
        expected: "the browser to keep a record of the action before carrying it out",
        actual: "the record could not be kept, so the action was not carried out"
      }),
      effect: "unacted"
    },
    payload: { commandId, status: "record_not_kept" }
  };
}
