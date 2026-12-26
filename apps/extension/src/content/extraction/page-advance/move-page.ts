// `web.dom.next_page` on the page (contract C1, design 4.2(a)): one step of a
// list to its next page, as the read used to take between the pages it read.
//
// 1. The list must be here: its first item is waited for briefly, and a page
//    that shows none of it fails `list_vanished`, marked as the list absent
//    before anything was pressed (`listAbsent`, t1013) -- a Next page on a list
//    that is not there is not the list ending, and nothing was pressed.
// 2. The way forward is the request's `pagination`, or, where the list carried
//    none, the pager's Next found by walking up from the first item
//    (`../detect-pagination.ts`, `nextControlOnPage`): a Next, the following
//    page where Next leads to this same page or drops the list's narrowing
//    (`by: "following"`, `./follow-next.ts`), a numbered page, Load more, or
//    a scroll (`./step-page.ts`); where the list carried none and the page
//    shows no Next, the load-more control found around the list, or a scroll
//    where it shows neither (`./found-way.ts`). A scroll waits on while the
//    page shows the list still loading (`./list-loading.ts`). A Next that drops the narrowing with no
//    following page that keeps it fails `page_fault`, pressing nothing. A
//    numbered way whose pages match no control on a settled list has no
//    following page: `ended`.
// 3. A disabled or absent control is never pressed: the list has ended, and the
//    answer says why (`control_absent`, `control_disabled`,
//    `no_following_page`, `scrolled_to_end`) and, where the pager marks one,
//    the page it ended on (t1013).
// 4. Otherwise the page load is booked on the worker's pace, the press is
//    marked to the worker (`options.mark`), the control is pressed, and the
//    list must change, a cancelled link going by its own address
//    (`./list-change.ts`). A press that loads a new document takes this script
//    with it; the worker sends the command again with the mark, and the new
//    document answers for it (`./arrival.ts`).
//
// One step moves one page and has no bound; a Flow that wants every page loops
// over the step. A numbered pager that does not say which page is current
// fails `page_fault` rather than guessing: a step keeps no count of the pages
// before it, and a guess from page three would choose page two.

import type { WebAutomationNextPageRequest } from "../../../shared/protocol";
import { arriveAfterMove, awaitListItems } from "./arrival";
import { deadlineFor } from "./list-change";
import { failedMove, listAbsentMove, stoppedMove, type PageMoveOptions, type PageMoveOutcome } from "./move-outcome";
import { PaginationFault, paginationStopOf } from "./pagination-fault";
import { watchListLoading } from "./list-loading";
import { pageShownNow } from "./shown-page";
import { querySelectorDeep } from "../shadow-query";
import { stepPage } from "./step-page";
import type { PageStep, PaginationProgress } from "./types";
import { PageMovePersonCheck } from "./person-check";
import { loaderSettlement } from "./loader-progress";
import { recordMeaning } from "./record-meaning";
import { unreadRecordShown } from "./unread-record";

/** How long the list's first item is waited for before the step: the read before it has normally drawn it already. */
const LIST_WINDOW_MS = 5_000;

/** Moves the list to its next page, or says it has none; see the header. */
export async function movePage(request: WebAutomationNextPageRequest, options: PageMoveOptions = {}): Promise<PageMoveOutcome> {
  try {
    return await movePageNow(request, options);
  } catch (error) {
    if (error instanceof PageMovePersonCheck) return { outcome: "needs_person", sighting: error.sighting };
    throw error;
  }
}

async function movePageNow(request: WebAutomationNextPageRequest, options: PageMoveOptions): Promise<PageMoveOutcome> {
  const deadline = deadlineFor(options.timeoutMs);
  if (options.resume !== undefined) return await arriveAfterMove(request, options.resume, deadline, options);
  const shown = await awaitListItems(request.item, LIST_WINDOW_MS, deadline);
  if (shown === "timed_out") return { outcome: "timed_out", reason: "The time ran out before the list showed on the page." };
  if (shown.length === 0) return listAbsentMove(`No item matching ${JSON.stringify(request.item)} is on the page, so there is no list to move on.`);
  const way = request.pagination;
  const current = pageShownNow(way, request.item);
  if (way?.mode === "numbered" && current === undefined) {
    // No page control at all is a list that fits one page, not a pager that
    // does not say where it is: nothing is pressed and the list has ended. Only
    // a settled list says so; one still loading may not have drawn its pager.
    if (querySelectorDeep(way.pages) === null) {
      if (!watchListLoading(request.item, shown[0]).shown()) return { outcome: "ended", stop: "no_following_page" };
      return failedMove("page_fault", `The list is still loading and the pager ${JSON.stringify(way.pages)} has not shown, so whether a page follows is not known.`, undefined, true);
    }
    return failedMove("page_fault", `The pager ${JSON.stringify(way.pages)} does not say which page is showing, so the page after it is not known.`, undefined, true);
  }
  // What the items said before the move, not which elements held them: a page
  // that redraws the same items has brought none (`./unread-record.ts`).
  const before = shown.map(recordMeaning);
  const mark = options.mark;
  const progress: PaginationProgress = {
    item: request.item,
    shown,
    pagesRead: current ?? 1,
    scrolls: 0,
    deadline,
    hasUnreadItem: () => unreadRecordShown(before, document.querySelectorAll(request.item)),
    beforeFollow: mark === undefined ? undefined : (by) => mark({ by }),
    press: options.press
  };
  let step: PageStep;
  try {
    step = await stepPage(way, progress, undefined);
  } catch (error) {
    if (error instanceof PageMovePersonCheck) throw error;
    const outcome = stoppedMove(paginationStopOf(error), error instanceof Error ? error.message : "Moving the list to its next page failed.", error instanceof PaginationFault ? error.filtersDropped : undefined);
    loaderSettlement.transfer(error, outcome, request);
    return outcome;
  }
  switch (step.outcome) {
    case "advanced": {
      // The same items drawn again are the page it was on, not its next page (t885, R5; `./list-change.ts`).
      const now = Array.from(document.querySelectorAll(request.item));
      if (now.length === before.length && !unreadRecordShown(before, now)) {
        return failedMove("list_unchanged", "The list was drawn again holding the same items, so it did not move to another page.");
      }
      const page = pageShownNow(way, request.item);
      return { outcome: "moved", by: step.by, ...(page === undefined ? {} : { page }) };
    }
    case "timed_out":
      return { outcome: "timed_out", reason: "The time ran out before the list reached its next page." };
    case "truncated":
      return failedMove("list_unchanged", `Scrolling ${progress.scrolls} times brought no new item of the list, though the page was not at its bottom.`);
    default: {
      const stopped = stoppedMove(step.stop, `The move stopped on ${step.stop}.`);
      // An end says the page the pager marks current, where it marks one: the page it was seen on.
      return stopped.outcome === "ended" && current !== undefined ? { ...stopped, page: current } : stopped;
    }
  }
}
