// What an interrupted command is reported to Core as (plan B3, Core C8).
//
// The browser's background worker stopped, or its channel to the page closed,
// while the command was in flight: the browser does not know whether the act
// happened, and a missing acknowledgement is `unknown`, never "did not happen".
// The wire's status vocabulary has no `interrupted` (Core
// `ClientGatewayActionResult`, whose durable ledger refuses any other word), so
// the browser's own account rides in the payload -- `status: "interrupted"`,
// `effect: "unknown"` -- and the wire status says what Core must do with it.
//
// One rule, whether the act can last or not: it answers `unknown` with
// `web.action.unknown`, effect `ambiguous`. That an act cannot last says what a
// second one would cost, never what the first one did. Core settles it by
// looking at the page after it, and makes it again only when the look shows it
// did nothing; one that can last and whose effect stays unknown is never made
// again. Nothing in this domain settles it a second way.
//
// The same outcome is built in the extension, for a command its worker lost
// (`./result.ts`), and in the domain's output dispatcher, for a result whose
// payload says `interrupted` (`./dispatch-reading.ts`).

import type { AutomationStudioFailureRecord } from "fluxiq/automation";
import { WEB_AUTOMATION_FAILURE_CODES, webAutomationFailureRecord } from "../../runtime/failure";

/** The wire status, record and words for an interrupted or never-received command. */
export type WebAutomationInterruptedOutcome = {
  status: "unknown" | "failed";
  failure: AutomationStudioFailureRecord;
  message: string;
};

export function webAutomationInterruptedOutcome(): WebAutomationInterruptedOutcome {
  const expected = "an answer from the browser for this action";
  const actual = "the browser was interrupted while the action was in flight, so whether it took effect is unknown";
  return {
    status: "unknown",
    failure: { ...webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.UNKNOWN, { expected, actual }), effect: "ambiguous" },
    message: "The browser was interrupted while this action was in flight; whether it took effect is unknown, so it is not made again unless the page shows it did nothing."
  };
}
