// The next-page verb, `web.dom.next_page` (contract C1): move a list to its
// next page, or say it has none. The move itself is the page's
// (`extraction/page-advance/`, granted as `deps.nextPage`); this turns its
// answer into the action result the domain lifts onto the wire.
//
// - `moved` succeeds with `nextPage: {outcome: "moved", by, page?}`.
// - `ended` succeeds too, with the stop word, the page the pager marks current
//   where it marks one, and `route: "ended"`: a list with
//   no next page is the loop over it ending, which Core routes down the node's
//   `ended` output, never the recovery ladder.
// - `failed` fails with the word and the closed set's code for it:
//   `list_unchanged` and `list_vanished` are OUTPUT_NOT_OBSERVED, `rate_limited`
//   RATE_LIMITED, `control_not_clickable` TARGET_NOT_ACTIONABLE, and
//   `page_fault` ACTION_FAILED; a page fault that is a Next dropping the
//   filters the page shows applied also carries how many, as `filtersDropped`
//   on the answer (t626), which the domain names to the model. None is retried by the page's recovery loop:
//   this verb moves the page. A fault the page decided before pressing anything carries `noEffect` and
//   fails as NO_EFFECT, so it never reads as a press whose outcome is uncertain (run-mwaf6gnt-638d90a0).
//   A list that is not on the page at all (`listAbsent`, found before anything was pressed) fails as
//   TARGET_NOT_FOUND: the step's list is not here, and the domain tells the model so by the list's handle (t1013,
//   bikes run-mwug2xjw-41f62603, where it came back as a move whose outcome was uncertain).
// - A move out of time is `timed_out`, with no answer, as every verb's is.
//
// Nothing read off the page is in the result: the words, how the list moved,
// the number its pager marks current, and a count of filters a Next would drop.

import {
  WEB_AUTOMATION_FAILURE_CODES,
  webAutomationFailureRecord,
  type WebAutomationFailureCarrier,
  type WebAutomationFailureCode,
  type WebAutomationFailureRecord
} from "@fluxiq-web-extension/domain/client";
import type { WebAutomationNextPageEnd, WebAutomationNextPageFault } from "../../shared/protocol";
import type { BrowserActionCommand, BrowserActionResult } from "../types";
import { parameterRef, resolveActionRef } from "./action-parameters";
import { inferredListPlan } from "./extract";
import type { ContentActionDependencies } from "./types";
import type { PageMoveOptions } from "../extraction/page-advance";
import { loaderSettlement } from "../extraction/page-advance/loader-progress";
import { portableActionability } from "../action-runtime/actionability/index";
import { commandHumanness, humanPagerPress, recordHumanness } from "../action-runtime/humanness";

const EXPECTED = "the list on its next page, or a list with no next page";

/** The closed set's code for each fault word (contract C1). */
const FAULT_CODES = {
  list_unchanged: WEB_AUTOMATION_FAILURE_CODES.OUTPUT_NOT_OBSERVED,
  list_vanished: WEB_AUTOMATION_FAILURE_CODES.OUTPUT_NOT_OBSERVED,
  rate_limited: WEB_AUTOMATION_FAILURE_CODES.RATE_LIMITED,
  control_not_clickable: WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_ACTIONABLE,
  page_fault: WEB_AUTOMATION_FAILURE_CODES.ACTION_FAILED
} as const satisfies Record<WebAutomationNextPageFault, WebAutomationFailureCode>;

/** A failed move, carrying the record its word maps to, which `deps.failure` reports as it is. */
class NextPageFault extends Error implements WebAutomationFailureCarrier {
  readonly failure: WebAutomationFailureRecord;

  constructor(stop: WebAutomationNextPageFault, reason: string, noEffect = false, listAbsent = false) {
    super(reason);
    this.name = "NextPageFault";
    const code = listAbsent ? WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND : noEffect ? WEB_AUTOMATION_FAILURE_CODES.NO_EFFECT : FAULT_CODES[stop];
    const record = webAutomationFailureRecord(code, { expected: EXPECTED, actual: `${stop}: ${reason}` });
    this.failure = noEffect || listAbsent || stop === "control_not_clickable" ? { ...record, effect: "unacted" } : record;
  }
}

class NextPageEnded extends Error implements WebAutomationFailureCarrier {
  readonly failure: WebAutomationFailureRecord;

  constructor(stop: WebAutomationNextPageEnd) {
    super(`The list has already reached its end (ended: ${stop}); no enabled pagination control moved it.`);
    this.name = "NextPageEnded";
    // Non-retryable & unacted so Core reports cleanly immediately instead of waiting on `environmentActEffect` and retrying `no_effect`.
    this.failure = webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.REFUSED_BY_PAGE, {
      expected: EXPECTED,
      actual: `ended (${stop}): the list has no next page`
    });
  }
}

/**
 * A command refused before any gesture: the request is missing, so nothing reached the page. It says so on its
 * record (`dispatch` stage, `effect: "unacted"`, mirroring playback's `invalidRequest`), so the domain's lasting-act
 * statement keeps a Next that never ran unacted instead of calling it ambiguous.
 */
class NextPageRefusal extends Error implements WebAutomationFailureCarrier {
  readonly failure: WebAutomationFailureRecord;

  constructor(reason: string) {
    super(reason);
    this.name = "NextPageRefusal";
    this.failure = {
      ...webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.INVALID_PARAMETER, { expected: "nextPage naming the list's item selector", actual: `${reason}; nothing was sent to the page` }),
      effect: "unacted"
    };
  }
}

export async function nextPageAction(action: BrowserActionCommand, deps: ContentActionDependencies, startedAt: number): Promise<BrowserActionResult> {
  let resolvedListElement: Element | undefined;
  let resolvedControlElement: Element | undefined;
  // On a document loaded after clicking Next (`nextPageResumed`), the prior
  // document's list/control node refs belong to the unloaded page and the
  // pagination Next link may be absent on the landed last page.
  if (!deps.nextPageResumed) {
    const listRef = parameterRef(action, "list");
    if (listRef !== undefined) {
      resolvedListElement = resolveActionRef(action, deps, listRef).element;
    }
    const controlRef = parameterRef(action, "control");
    if (controlRef !== undefined) {
      const resolvedControl = resolveActionRef(action, deps, controlRef);
      resolvedControlElement = resolvedControl.element;
      const report = deps.checkActionability(resolvedControlElement);
      if (!report.actionable) {
        if (
          action.actionType === "web-automation.next_page"
          && (resolvedControlElement.getAttribute("aria-disabled") === "true" || resolvedControlElement.getAttribute("disabled") !== null)
        ) {
          return endedEnvironmentMove(action, deps, startedAt, { outcome: "ended", stop: "control_disabled" });
        }
        return deps.rejected(action, startedAt, report.code, "a pagination control that can be pressed", report.detail, {
          element: deps.describeElement(resolvedControlElement),
          snapshot: deps.captureSnapshot(),
          resolution: resolvedControl.resolution,
          actionability: portableActionability(report),
          ...(report.point ? { blockedAt: report.point } : {}),
          target: resolvedControlElement,
          refusedBeforeDispatch: true
        });
      }
    }
  }

  const request = action.nextPage ?? (resolvedListElement ? inferredListPlan(resolvedListElement, resolvedControlElement).nextPage : undefined);
  if (!request) return deps.failure(action, new NextPageRefusal("next_page needs a list ref or nextPage parameters."), startedAt);
  // Above humanness 0 the pager's control is pressed as a person presses it, and the result says how
  // (`action-runtime/humanness/pager-press.ts`); at 0 the step and its result are exactly as before.
  const human = commandHumanness(action);
  if (human === undefined) return await nextPageMove(action, deps, startedAt, request, { timeoutMs: action.timeoutMs });
  const press = humanPagerPress(action, human, startedAt, deps.checkActionability);
  const result = await nextPageMove(action, deps, startedAt, request, { timeoutMs: action.timeoutMs, press });
  const record = press.record();
  return recordHumanness(result, human, record.aimed, record.misclick);
}

async function nextPageMove(
  action: BrowserActionCommand,
  deps: ContentActionDependencies,
  startedAt: number,
  request: NonNullable<BrowserActionCommand["nextPage"]>,
  options: PageMoveOptions
): Promise<BrowserActionResult> {
  try {
    const answer = await deps.nextPage(request, options);
    switch (answer.outcome) {
      case "needs_person":
        return deps.needsPerson(action, startedAt, answer.sighting);
      case "moved": {
        const page = answer.page === undefined ? "" : ` to page ${answer.page}`;
        const result = deps.success(action, startedAt, "The list moved to its next page.", { status: "passed", expected: EXPECTED, actual: `moved by ${answer.by}${page}` });
        return { ...result, nextPage: { outcome: "moved", by: answer.by, ...(answer.page === undefined ? {} : { page: answer.page }) } };
      }
      case "ended": {
        const nextPage = { outcome: "ended" as const, stop: answer.stop, ...(answer.page === undefined ? {} : { page: answer.page }) };
        if (action.actionType === "web-automation.next_page") {
          return endedEnvironmentMove(action, deps, startedAt, nextPage);
        }
        const result = deps.success(action, startedAt, "The list has no next page.", { status: "passed", expected: EXPECTED, actual: `ended: ${answer.stop}` });
        return { ...result, nextPage, route: "ended" };
      }
      case "failed":
        return failed(action, deps, startedAt, answer.stop, answer.reason, answer.filtersDropped, loaderSettlement.consume(answer, request) || answer.noEffect === true, answer.listAbsent === true);
      default:
        return deps.timedOut(action, startedAt, answer.reason, { status: "failed", expected: EXPECTED, actual: "the time ran out before the move finished" });
    }
  } catch (error) {
    return failed(action, deps, startedAt, "page_fault", error instanceof Error ? error.message : "Moving the list to its next page failed.");
  }
}

function endedEnvironmentMove(
  action: BrowserActionCommand,
  deps: ContentActionDependencies,
  startedAt: number,
  nextPage: { outcome: "ended"; stop: WebAutomationNextPageEnd; page?: number }
): BrowserActionResult {
  return { ...deps.failure(action, new NextPageEnded(nextPage.stop), startedAt), nextPage };
}

function failed(action: BrowserActionCommand, deps: ContentActionDependencies, startedAt: number, stop: WebAutomationNextPageFault, reason: string, filtersDropped?: number, noEffect = false, listAbsent = false): BrowserActionResult {
  const nextPage = stop === "page_fault" && filtersDropped !== undefined ? { outcome: "failed" as const, stop, filtersDropped } : { outcome: "failed" as const, stop };
  return { ...deps.failure(action, new NextPageFault(stop, reason, noEffect, listAbsent), startedAt), nextPage };
}
