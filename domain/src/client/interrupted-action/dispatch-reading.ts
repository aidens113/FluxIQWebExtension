// The output dispatcher's reading of an interrupted command's result (plan B3).
//
// A result whose payload says `interrupted` is restated in this domain's words
// (`./outcome.ts`): `unknown`, whatever the act, as Core reads it. A result
// whose payload does not say `interrupted` is not this reading's to change --
// except one Core settled as `not_seen` after asking the browser by command id
// (C8): the browser never received it, so it is restated as this domain's
// failure that did nothing (`../reconcile/not-seen-outcome.ts`), whatever the
// act. Core has no other marker: an answer the browser could not give is
// `unknown` to Core whether the act can last or not, and is settled by looking.

import { webAutomationNotSeenOutcome } from "../reconcile";
import { webAutomationInterruptedOutcome, type WebAutomationInterruptedOutcome } from "./outcome";
import { WEB_AUTOMATION_INTERRUPTED_STATUS } from "./result";

/** Core's payload marker on a command it settled after the browser said it never received it. */
const NOT_SEEN_STATUS = "not_seen";

export function webAutomationInterruptedDispatchReading(resultPayload: unknown): WebAutomationInterruptedOutcome | undefined {
  const payload = typeof resultPayload === "object" && resultPayload !== null && !Array.isArray(resultPayload) ? resultPayload as Record<string, unknown> : undefined;
  if (payload?.status === NOT_SEEN_STATUS) return webAutomationNotSeenOutcome();
  if (payload?.status !== WEB_AUTOMATION_INTERRUPTED_STATUS) return undefined;
  return webAutomationInterruptedOutcome();
}
