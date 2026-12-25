// The waits a list read makes on the page: the poll every other wait is built
// from, and the one that decides a one-page list is *complete* rather than
// merely present. `pagination.ts` polls with it for a list to change after a
// control is followed, and `page-render.ts` for a page the read reached to show
// its records.
//
// **Present is not complete, and until 2026-09-23 a read stopped at present.**
// `page-render.ts` waits for the page to hold the items the request requires,
// then for that list to stop growing on its own. A results page that loads its
// last results only when the bottom of the list scrolls into view is stable at
// that moment and is not finished: nothing is arriving, and nothing will,
// because the page is waiting to be scrolled. The everything store draws twelve
// of its sixteen first-page results and fetches the rest from a sentinel under
// the twelfth, so a built Flow read twelve rows where sixteen were expected
// (`run-mudwci8d-de88aa32`) -- right columns, right filter, four rows short.
//
// **So the read reveals the end of the list itself.** The alternative was a
// `web.dom.scroll` node the model must remember to author before its
// extraction, and in every live build so far it never has: a recording carries
// an explicit scroll step because a person scrolled while recording, while a
// Flow assembled from nodes carries only what the model wrote. Completeness is
// a property of reading a list, not a step of the Flow, so it belongs here --
// where it holds for every Flow, the ones the model forgets to scroll included.
//
// What a reveal is: the element after the list's last item scrolled to the
// bottom of the viewport, or the last item itself when it is the last thing in
// its container. That is the smallest movement that brings a loader sitting
// under the list into reach, it fires the scroll the page is listening for, and
// it scrolls whatever ancestor actually scrolls -- a window, a pane, a dialog --
// because `scrollIntoView` scrolls each of them. It deliberately does not
// scroll to the end of the *document*: a virtualised list unmounts what it has
// scrolled past, and the read has not read these items yet.
//
// A reveal that moves nothing reveals nothing, so a page whose list already
// ends on screen pays neither a scroll nor a wait -- which is most pages, and
// is why this is not a fixed cost on every read. A reveal that moves and grows
// the list is followed by another, because a list that loads in parts loads the
// next part the same way; `LIST_REVEALS` bounds that, so a feed that goes on
// for ever is not swept by a read that never asked to page. A read that pages
// by scrolling, or by a load-more control, has its own bounded mechanism
// (`pagination.ts`) and does not come here at all.
//
// **Every page of a page-by-page read is revealed too** (`awaitPageComplete`).
// Until 2026-09-30 only a read of one page was: a read that followed `next` or
// numbered pages waited for each page's first item and read it, so the store's
// last four results on every page were never loaded, and a five-page read was
// four rows short of thirteen (`run-munw7ffn-fe1cecd2`). A page reached by a
// control is a whole page like the first, and so is one reached in a new
// document through the worker's checkpoint.
//
// **The page says when a reveal brought all it will** (task speed S10, t893).
// A reveal that moved waited its whole `LIST_GROWTH_WINDOW_MS` for growth that,
// on a list already at its end, never comes: on local-classifieds most of a
// replayed read's time (`run-mwaqjkxp-ae3d862c`). Now the page world is asked
// (`action-runtime/page-work/`): two frames after the reveal, once its scroll
// and intersection handlers have run, the page has either begun to load more --
// a timer, a request, a frame the page world counts until it is done -- or
// begun nothing. When that work is done and the document held still a task,
// the window closes; growth it brought is seen first. A page that cannot say --
// no page world, a hidden tab that draws no frames -- keeps the window.
//
// **A reveal that ran out while the list still grew says so (`"growing"`).**
// `LIST_REVEALS` keeps a read of one page from sweeping an endless feed, so the
// last reveal growing the list is the page showing that the list goes on past
// what the read will read; a reveal that brought nothing is the list's end as
// far as the page shows it. The read reports the first as its list continuing
// (`read-coverage/`, F8) -- a declared feed that stopped growing reports
// nothing, since the declaration alone cannot say the list has not ended.
// Every other caller reads `"growing"` as complete: it is the whole of what
// this read of one page reads.
//
// A reveal the command's deadline cut short says so (`"timed_out"`), and the
// read then ends as any read the deadline ends -- `timedOut`, with the
// `deadline` stop -- rather than reading the part of the page it saw as the
// whole of it. An element that cannot scroll or say where it is (a test's
// stand-in) is not revealed, which is a reveal that moved nothing.
//
// **A part of the list that failed to load is asked for again** (t194-w24).
// A feed whose next batch failed shows no new item and a "Try again" under the
// list, and a reveal that saw nothing arrive called that list complete: nine of
// twelve rows. So while a reveal waits, and once more where it moved nothing,
// the read looks for the Retry the list offers under itself
// (`load-retry.ts`, `offeredListRetry`), presses it, and gives it
// `RETRY_GROWTH_WINDOW_MS` to bring the part it reloads -- at most
// `LIST_LOAD_RETRIES` presses in one read, shared with a scroll-paged read's
// own (`pagination.ts`). A press that fails again is pressed again only while
// that budget lasts; then the list is read as it stands.

import { askPageQuiet } from "../action-runtime/page-work";
import { newRetryBudget, offeredListRetry, RETRY_GROWTH_WINDOW_MS, spendRetry, type RetryBudget } from "./load-retry";
import { querySelectorAllDeep } from "./shadow-query";

/** What a wait saw: its condition, nothing within its window, or the command's deadline. */
export type WaitOutcome = "changed" | "unchanged" | "timed_out";

/**
 * Whether a reveal finished -- nothing more came, or nothing more was wanted --
 * ran out of reveals while the list was still growing, or was cut short by the
 * command's deadline. See the header.
 */
export type ListCompletion = "complete" | "growing" | "timed_out";

/** How long a revealed list has to grow, where the page cannot say it is done: the window `pagination.ts` gives a lazy feed after a scroll. */
const LIST_GROWTH_WINDOW_MS = 900;
const LIST_GROWTH_POLL_MS = 50;
/**
 * How many times one read reveals the end of its list. A page that loads its
 * list in parts is finished in one or two; the bound is what keeps a read that
 * never asked to page from sweeping an endless feed.
 */
const LIST_REVEALS = 4;
/** Subpixel layout differences are not a scroll, as `pagination.ts` says of a scroller at its bottom. */
const MOVED_PX = 2;

/**
 * Polls `condition` until it holds, its window closes, or the command's
 * deadline passes, and says which: the window closing first is the page not
 * responding, the deadline passing first is the read running out of time.
 *
 * `quiet`, where a caller asks it, is the page's own answer to whether it has
 * finished what it set in motion (`action-runtime/page-work/`): its settling
 * closes the window as `"unchanged"` at once, after `condition` is asked once
 * more. A page that cannot say leaves the window to decide.
 */
export async function waitUntil(condition: () => boolean, windowMs: number, pollMs: number, actionDeadline: number | undefined, quiet?: Promise<boolean>): Promise<WaitOutcome> {
  const windowEnd = Date.now() + windowMs;
  const commandEndsFirst = actionDeadline !== undefined && actionDeadline <= windowEnd;
  const end = commandEndsFirst ? actionDeadline : windowEnd;
  // The page saying it has finished what it set in motion closes the window: nothing more is coming on its own (`quiet`, t893).
  const page: { quiet: "asking" | "settled" | "cannot_say" } = { quiet: quiet === undefined ? "cannot_say" : "asking" };
  const answered = quiet?.then((settled) => { page.quiet = settled ? "settled" : "cannot_say"; });
  while (!condition()) {
    if (page.quiet === "settled") return "unchanged";
    const now = Date.now();
    if (now >= end) return commandEndsFirst ? "timed_out" : "unchanged";
    const poll = new Promise<void>((resolve) => { setTimeout(resolve, Math.min(pollMs, end - now)); });
    await (page.quiet === "asking" && answered !== undefined ? Promise.race([poll, answered]) : poll);
  }
  return "changed";
}

/**
 * Brings the whole of a page's list onto the page: reveals its end and waits
 * for what that brings, until a reveal brings nothing, nothing moves, the list
 * holds as many items as the read can use, the reveals run out -- `"growing"`,
 * the last of them having grown it -- or the command's deadline passes -- the
 * one ending that answers `"timed_out"`. See the header.
 *
 * `wanted` is how many items the read could still use. A read that already sees
 * its own `maxItems` has nothing to gain by revealing more and does not touch
 * the page for them -- which is what keeps the picker's five-row preview from
 * scrolling the page a person is looking at. Only a read with no `where` can
 * say that from the page, since a filtered read's items are not its records.
 *
 * Running out is not a failure: the read goes on and reads the list as it
 * stands, so what it reports is still the page rather than an error invented
 * here, exactly as `awaitListPresent` does.
 *
 * `retries` is what the read has left of its Retry presses (see the header);
 * a caller that passes none gives this call a budget of its own.
 */
export async function awaitListComplete(item: string, wanted: number | undefined, actionDeadline: number | undefined, retries: RetryBudget = newRetryBudget()): Promise<ListCompletion> {
  for (let reveal = 0; reveal < LIST_REVEALS; reveal += 1) {
    const before = matchCount(item);
    if (before === 0 || (wanted !== undefined && before >= wanted)) return "complete";
    // A reveal that moved nothing waits for nothing, but a Retry already on
    // screen is still pressed: the failed part may be what the list ends on.
    const moved = revealListEnd(item);
    // The page answers when what the reveal set in motion is done, after the frames that run its scroll and intersection handlers.
    const quiet = moved ? askPageQuiet(Math.min(Date.now() + LIST_GROWTH_WINDOW_MS, actionDeadline ?? Number.MAX_SAFE_INTEGER), { afterFrames: true }) : undefined;
    let grew: WaitOutcome;
    try {
      grew = await awaitArrivalOrRetry(() => matchCount(item) > before, () => matches(item), moved ? LIST_GROWTH_WINDOW_MS : 0, retries, actionDeadline, quiet?.settled);
    } finally {
      quiet?.stop();
    }
    if (grew === "timed_out") return "timed_out";
    if (grew === "unchanged") {
      if (actionDeadline !== undefined && Date.now() >= actionDeadline) return "timed_out";
      // Observe already queued page work once; this is not another growth window.
      await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
      if (actionDeadline !== undefined && Date.now() >= actionDeadline) return "timed_out";
      if (matchCount(item) <= before) return "complete";
    }
  }
  // Every reveal grew the list, the last included: it goes on past what this read reads (header).
  return "growing";
}

/**
 * Waits up to `windowMs` for `arrived` -- the list bringing what the read waits
 * for -- and presses the Retry the list offers under itself when one appears
 * while the read's budget lasts, each press with `RETRY_GROWTH_WINDOW_MS` to
 * answer. `shown` is the run as the page draws it now, which is where the Retry
 * is looked for. The Retry just pressed is not pressed again while it is still
 * there: it is loading, or the page ignored it, and either way the window
 * decides. A fresh Retry after the budget is spent is the part failing again,
 * and the wait ends there as `"unchanged"` rather than waiting out a load that
 * will not come. A scroll-paged read waits here too (`pagination.ts`).
 */
export async function awaitArrivalOrRetry(arrived: () => boolean, shown: () => readonly Element[], windowMs: number, retries: RetryBudget, actionDeadline: number | undefined, quiet?: Promise<boolean>): Promise<WaitOutcome> {
  let pressed: HTMLElement | undefined;
  let waitMs = windowMs;
  // The page's answer is about what came before the first wait: a Retry pressed sets new work in motion, and its window decides.
  let asked = quiet;
  for (;;) {
    const offered: { retry: HTMLElement | undefined } = { retry: undefined };
    const outcome = await waitUntil(() => {
      if (arrived()) return true;
      const retry = offeredListRetry(shown());
      offered.retry = retry === pressed ? undefined : retry;
      return offered.retry !== undefined;
    }, waitMs, LIST_GROWTH_POLL_MS, actionDeadline, asked);
    asked = undefined;
    if (outcome !== "changed" || offered.retry === undefined) return outcome;
    if (!spendRetry(retries)) return "unchanged";
    pressed = offered.retry;
    pressed.click();
    waitMs = RETRY_GROWTH_WINDOW_MS;
  }
}

/** What one page of a page-by-page read can still use. */
export type PageWant = {
  /** Whether the read keeps reading whatever it has: conditions, a dedupe or a sort decide only once the rows are read. */
  everything: boolean;
  /** Records the read can still keep under its bound. */
  records: number;
  /** Whether an item on the page was read already, which a page that appends rather than replaces still shows. */
  taken(element: Element): boolean;
};

/**
 * Brings the whole of one page of a `next` or numbered read onto the page
 * before it is read (see the header). The wanted count is the read of one
 * page's rule, with the records left under the bound in place of `maxItems`,
 * plus the items already read on a page that appended its next ones, since
 * those fill no place.
 */
export async function awaitPageComplete(item: string, want: PageWant, actionDeadline: number | undefined, retries?: RetryBudget): Promise<ListCompletion> {
  const wanted = want.everything ? Number.MAX_SAFE_INTEGER : Math.max(1, want.records) + matches(item).filter((element) => want.taken(element)).length;
  return await awaitListComplete(item, wanted, actionDeadline, retries);
}

/**
 * Scrolls the end of the list into view and says whether anything moved. What
 * is scrolled to is the element after the last item -- the loader, where a page
 * puts one -- and the last item itself where there is none.
 */
function revealListEnd(item: string): boolean {
  const items = matches(item);
  const last = items[items.length - 1];
  if (!last) return false;
  const target = last.nextElementSibling ?? last;
  if (typeof last.getBoundingClientRect !== "function" || typeof target.scrollIntoView !== "function") return false;
  const before = last.getBoundingClientRect().top;
  target.scrollIntoView({ block: "end", behavior: "instant" });
  return Math.abs(last.getBoundingClientRect().top - before) > MOVED_PX;
}

/**
 * The elements the item selector names. A selector the browser cannot parse
 * throws here as it does in the read's own loop, which is where a request
 * carrying one fails today: this wait does not turn it into a list of nothing,
 * because a read that then reported "no records" would be reporting a page
 * rather than a request it could not run.
 */
function matches(item: string): Element[] {
  return querySelectorAllDeep(item);
}

function matchCount(item: string): number {
  return matches(item).length;
}
