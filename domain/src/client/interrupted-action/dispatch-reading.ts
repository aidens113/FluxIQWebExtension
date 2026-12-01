// The output dispatcher's reading of an interrupted command's result (plan B3).
//
// The extension decided committing from the record it kept; the dispatcher
// decides it again from the command it sent, with this domain's one rule
// (`./commits.ts`), and that answer is the one Core acts on. A result whose
// payload does not say `interrupted` is not this reading's to change -- except
// one Core settled as `not_seen` after asking the browser by command id (C8):
// the browser never received it, so it is restated as this domain's failure
// that did nothing (`../reconcile/not-seen-outcome.ts`), whatever the act; and
// one Core settled as `unknown_not_lasting`: the browser could not say what
// became of it but said its act cannot last. That is read like an interrupted
// act, by this domain's own rule, so an act the dispatcher counts as committing
// stays unknown whatever the browser said.

import type { JsonObject } from "fluxiq/core";
import { webAutomationNotSeenOutcome } from "../reconcile";
import { webAutomationActionCommits } from "./commits";
import { webAutomationInterruptedOutcome, type WebAutomationInterruptedOutcome } from "./outcome";
import { WEB_AUTOMATION_INTERRUPTED_STATUS } from "./result";

/** Core's payload marker on a command it settled after the browser said it never received it. */
const NOT_SEEN_STATUS = "not_seen";
/** Core's payload marker on a command it settled after the browser said it could not know, and that its act cannot last. */
const UNKNOWN_NOT_LASTING_STATUS = "unknown_not_lasting";

export function webAutomationInterruptedDispatchReading(
  outputId: string,
  parameters: JsonObject | undefined,
  resultPayload: unknown
): WebAutomationInterruptedOutcome | undefined {
  const payload = typeof resultPayload === "object" && resultPayload !== null && !Array.isArray(resultPayload) ? resultPayload as Record<string, unknown> : undefined;
  if (payload?.status === NOT_SEEN_STATUS) return webAutomationNotSeenOutcome();
  if (payload?.status !== WEB_AUTOMATION_INTERRUPTED_STATUS && payload?.status !== UNKNOWN_NOT_LASTING_STATUS) return undefined;
  return webAutomationInterruptedOutcome(webAutomationActionCommits(outputId, parameters));
}
