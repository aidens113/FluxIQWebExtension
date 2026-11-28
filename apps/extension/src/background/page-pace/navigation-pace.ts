// The pace consulted before a navigation FluxIQ performs (`web.browser.navigate`,
// which is also how a dry run resets its page): the worker books the load on the
// destination's origin and waits out the booking itself, since it is the one
// about to load the page. A destination that is not an http or https address is
// not paced.
//
// With `progress`, a booking long enough to notice is told with its seconds
// (t1099): as the site asking FluxIQ to slow down while a refusal's hold lasts,
// and as loads spaced on the site otherwise.

import { reportedWait, type ActionProgressPort } from "../../shared/action-progress";
import type { OriginPace } from "./origin-pace";
import { PaceTally } from "./pace-tally";
import { originOf } from "./page-origin";

export async function paceNavigation(pace: OriginPace, url: string, pause: (ms: number) => Promise<void> = sleep, progress?: ActionProgressPort): Promise<PaceTally> {
  const tally = new PaceTally();
  const origin = originOf(url);
  if (origin === undefined) return tally;
  const { waitMs, afterRefusal } = pace.reserveTurn(origin);
  tally.booked(waitMs, pace.spacingOf(origin));
  if (waitMs > 0) await reportedWait(progress, "site_pace", afterRefusal ? "rate_limited" : "loads_spaced", () => pause(waitMs), waitMs);
  return tally;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => { setTimeout(resolve, ms); });
}
