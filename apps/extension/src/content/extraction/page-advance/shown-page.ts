// Which page of a list the document shows, as its pager marks it: the number
// a next-page step reports after it moves (`page` in contract C1's answer),
// and the page a numbered step counts on from. Only numbers are read, and only
// to report and compare them; no word of the page is carried anywhere.

import type { WebAutomationNextPageWay } from "../../../shared/protocol";
import { backControlOnPage, nextControlOnPage } from "../detect-pagination";
import { currentPageNumber, readPager } from "../pager-reading";
import { querySelectorAllDeep, querySelectorDeep } from "../shadow-query";

/**
 * The number the pager marks current, or `undefined` where it marks none or
 * the list continues by loading more or scrolling, which shows no pages. A
 * numbered pager is read from its own controls; any other from the pager
 * around the Next (or final-page Previous) control found from the list.
 */
export function pageShownNow(way: WebAutomationNextPageWay | undefined, item: string): number | undefined {
  if (way?.mode === "loadMore" || way?.mode === "scroll") return undefined;
  if (way?.mode === "numbered") {
    const controls = querySelectorAllDeep(way.pages);
    const first = controls[0];
    return currentPageNumber(controls) ?? (first instanceof HTMLElement ? readPager(first)?.current : undefined);
  }
  const items = querySelectorAllDeep(item);
  const named = way === undefined ? null : querySelectorDeep(way.next);
  const found = nextControlOnPage(named, items);
  if (found?.control instanceof HTMLElement) return readPager(found.control)?.current;
  const back = backControlOnPage(items);
  return back instanceof HTMLElement ? readPager(back)?.current : undefined;
}
