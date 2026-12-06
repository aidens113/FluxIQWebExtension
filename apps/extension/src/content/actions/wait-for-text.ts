// The wait-for-text verb: wait until the page's rendered text satisfies a
// condition, and report what it showed.
//
// The conditions that read an element -- `enabled`, and `visible` with a
// selector -- are wait-for-selector's; this verb always waits on text, so it
// passes the text and never the command's selector. `present` (the default)
// waits for the text to appear, `absent` for it to go, and `url` and `stable`
// are about the page rather than either. As with wait-for-selector, running out
// of time reports `timed_out`, not `failed`.
//
// A wait for text to appear (`present` or `visible`) that ran out of time also
// says what the page held of it (t369): `hidden` when the document has the text
// but does not show it -- round 7 waited for "Cart (3)", which the page keeps
// only in a closed mini-cart -- or `absent`, with the shown text most like it.
// Read through `sightText` once the wait has failed, so a wait that succeeds is
// exactly what it was.

import { WEB_AUTOMATION_FAILURE_CODES } from "@fluxiq-web-extension/domain/client";
import type { BrowserActionCommand, BrowserActionResult, WebAutomationWaitCondition } from "../types";
import { parameterString } from "./action-parameters";
import type { ContentActionDependencies } from "./types";

/** How this verb talks about a condition: what it expected, what it says when it held, and when it did not. */
type WaitPhrases = { expected: string; satisfied: string; timedOut: string };

export async function waitForTextAction(action: BrowserActionCommand, deps: ContentActionDependencies, startedAt: number): Promise<BrowserActionResult> {
  const condition = action.wait?.condition ?? "present";
  const text = action.text ?? parameterString(action, "text") ?? action.value ?? "";
  const url = action.wait?.url ?? action.url;
  const outcome = await deps.waitForCondition({
    condition,
    text,
    url,
    timeoutMs: action.timeoutMs,
    stableForMs: action.wait?.stableForMs
  });
  const phrases = phrasesFor(condition, text, url);
  if (!outcome.ok) {
    const textSighting = (condition === "present" || condition === "visible") && text.trim() ? deps.sightText(text) : undefined;
    const validation = { status: "failed" as const, expected: phrases.expected, actual: outcome.actual };
    if (action.actionType === "web-automation.wait_for_text") {
      // Report `"failed"` with `TIMEOUT` instead of `"timed_out"` so Core never treats
      // a 0-match wait timeout as a lost mutating act that `.done`-landed on page change;
      // skip legacy `captureSnapshot()` since `execute.ts` attaches the merged `EnvironmentView`.
      const failureEvidence = textSighting ? { textSighting } : {};
      return deps.success(action, startedAt, phrases.timedOut, validation, failureEvidence, WEB_AUTOMATION_FAILURE_CODES.TIMEOUT);
    }
    const failureEvidence = {
      snapshot: deps.captureSnapshot(),
      ...(textSighting ? { textSighting } : {})
    };
    return deps.timedOut(action, startedAt, phrases.timedOut, validation, failureEvidence);
  }
  const successEvidence = action.actionType === "web-automation.wait_for_text"
    ? undefined
    : { snapshot: deps.captureSnapshot() };
  return deps.success(action, startedAt, phrases.satisfied, { status: "passed", expected: phrases.expected, actual: outcome.actual }, successEvidence);
}

function phrasesFor(condition: WebAutomationWaitCondition, text: string, url: string | undefined): WaitPhrases {
  if (condition === "visible") {
    return { expected: `visible page text containing ${text}`, satisfied: "The text is visible.", timedOut: `Timed out waiting for visible text: ${text}` };
  }
  if (condition === "absent") {
    return { expected: `no page text containing ${text}`, satisfied: "The text is gone.", timedOut: `Timed out waiting for the text to go: ${text}` };
  }
  if (condition === "url") {
    const address = url ?? "(no url)";
    return { expected: `the page URL to be ${address}`, satisfied: "The URL matched.", timedOut: `Timed out waiting for the URL: ${address}` };
  }
  if (condition === "stable") {
    return { expected: "the page to stop changing", satisfied: "The page is stable.", timedOut: "Timed out waiting for the page to stop changing." };
  }
  // `present`, in the wording this verb shipped with. `enabled` needs an
  // element, so the capability refuses it before any phrase is chosen.
  return { expected: `page text containing ${text}`, satisfied: "Text found.", timedOut: `Timed out waiting for text: ${text}` };
}
