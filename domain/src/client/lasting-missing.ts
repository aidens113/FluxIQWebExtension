// A gateway command that does not say whether its act can last
// (`ClientGatewayActionCommand.lasting`, which every command carries) is
// refused before anything is recorded or sent to a page: the browser records
// that fact before acting and carries out an act that can last only once the
// record is kept, so a command without it cannot be carried out rightly. The
// browser decides nothing about it from a rule of its own.

import { WEB_AUTOMATION_FAILURE_CODES, webAutomationFailureRecord } from "../runtime/failure";
import type { WebAutomationActionRejection } from "./gateway-mapping";

/** The rejection for a command that does not say whether its act can last; undefined when it says. */
export function webAutomationLastingMissingRejection(command: { commandId: string; actionType: string; lasting?: unknown }): WebAutomationActionRejection | undefined {
  if (typeof command.lasting === "boolean") return undefined;
  const failure = {
    ...webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.INVALID_PARAMETER, {
      expected: "a command that says whether its action can make a lasting change",
      actual: "the command did not say, so the action was not dispatched"
    }),
    effect: "unacted" as const
  };
  return { commandId: command.commandId, status: "rejected", actionType: command.actionType, message: "Not dispatched: the command did not say whether its action can make a lasting change.", failure };
}
