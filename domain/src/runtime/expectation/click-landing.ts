// The expected state a recorded click claims: the path it landed on.
//
// The recorder sends a click's landing as a non-executable `web.page.navigated`
// with `metadata.transition: "explained"`. It names the click two ways: by the
// recording event id the click was itself sent under (`explainedByEventId`), and
// by the click's sequence (`explainedBy`). Core hands a recording mapper the
// entries that follow each observation, so the click's own mapper call can find
// its landing there and propose it as the state the click must leave. A replayed
// click that lands anywhere else then fails, rather than passing because it did
// not throw. Every click's landing is found in one walk of the recording's
// entries (`webAutomationClickLandings`), so a recording costs one reading
// however many clicks it holds.
//
// A click recorded through its action input reaches the mapper as Core's `action`
// entry instead. Core keeps the event id the click was sent under on that entry's
// metadata (`eventId`), and nothing of the page it was on, so such a click is named
// by that stored id alone.
//
// The claim is a path and nothing else: no query, hash, selector, element text
// or typed value. The URL check is a substring test, so a path still holds when a
// run serves the same pages from another origin.

import type { JsonObject } from "fluxiq/core";
import { WEB_AUTOMATION_EVENTS, createWebAutomationRecordingEvent } from "../../client";

/** A recorded event as the mapper reads it: nested event type and payload already unwrapped, metadata merged. */
type RecordedStep = { eventType: string; timestamp: number; payload: JsonObject; metadata: JsonObject };

/** The same window the assert verb waits by default, and the recorder's own explanation window. */
const LANDING_WAIT_MS = 5_000;

const EXPLAINED_TRANSITION = "explained";

/** The entry type Core gives a click recorded through its action input. */
const ACTION_ENTRY = "action";

/**
 * The URL claim of every click in one recording, read in one walk of its
 * entries: given a click's place in `steps`, its claim, or `undefined` when it
 * has none to make. The entries are walked once however many clicks ask, so a
 * recording is read once rather than once for each click in it.
 *
 * The landing is the **last** explained navigation after the click that names
 * it, because a client redirect inside the recorder's window can commit twice
 * and the page settles on the second. A landing names the click when its
 * `explainedByEventId` equals the click's own event id, rebuilt by the domain's
 * recording event builder from the click's sequence and timestamp. A landing
 * with no event id names the nearest preceding click in the same tab whose
 * sequence equals its `explainedBy`; the sequence alone is not unique, because
 * the content script restarts it in every document.
 *
 * A click's `action` entry is named only by the event id Core stored on it
 * (`metadata.eventId`): the sequence rule needs a recorded click event, which the
 * entry is not. The entry carries no page URL, so its claim cannot be refused
 * for landing on the click page's own path.
 *
 * Nothing is claimed when no landing names the click, or when the landing's path
 * is the click page's own path or `/`, since such a claim would prove nothing,
 * or when either URL cannot be read as a path.
 */
export function webAutomationClickLandings(steps: readonly RecordedStep[]): (place: number) => JsonObject | undefined {
  // The place of the last landing that names each event id, and of the last that names each click by sequence and tab.
  const lastNamingEventId = new Map<string, number>();
  const lastNamingClickAt = new Map<number, number>();
  // The nearest click so far for each tab and sequence: the one a landing with no event id names.
  const nearestClick = new Map<string, number>();
  for (const [place, step] of steps.entries()) {
    if (step.eventType === WEB_AUTOMATION_EVENTS.elementClicked) {
      const named = tabAndSequence(step.metadata.sourceId, step.payload.sequence);
      if (named !== undefined) nearestClick.set(named, place);
    }
    if (!isExplainedLanding(step)) continue;
    const explainedByEventId = step.metadata.explainedByEventId;
    if (typeof explainedByEventId === "string") {
      lastNamingEventId.set(explainedByEventId, place);
      continue;
    }
    const named = tabAndSequence(step.metadata.sourceId, step.metadata.explainedBy);
    const click = named === undefined ? undefined : nearestClick.get(named);
    if (click !== undefined) lastNamingClickAt.set(click, place);
  }
  return (place) => {
    const click = steps[place];
    if (click === undefined) return undefined;
    const storedEntry = click.eventType === ACTION_ENTRY;
    const clickPath = urlPath(click.payload.url);
    if (clickPath === undefined && !storedEntry) return undefined;
    const clickEventId = storedEntry ? storedEventId(click) : recordedClickEventId(click);
    const byEventId = clickEventId === undefined ? undefined : lastNamingEventId.get(clickEventId);
    // A landing recorded before the click is not where the click led, whatever it names.
    const landingPlace = later(byEventId !== undefined && byEventId > place ? byEventId : undefined, lastNamingClickAt.get(place));
    const landingPath = landingPlace === undefined ? undefined : urlPath(steps[landingPlace]?.payload.url);
    if (landingPath === undefined || landingPath === "/" || landingPath === clickPath) return undefined;
    return { conditions: [{ assert: { kind: "url", expected: landingPath } }], mode: "all", timeoutMs: LANDING_WAIT_MS };
  };
}

function isExplainedLanding(step: RecordedStep): boolean {
  return step.eventType === WEB_AUTOMATION_EVENTS.pageNavigated && step.metadata.transition === EXPLAINED_TRANSITION;
}

/**
 * One name for a tab and a sequence in it, or `undefined` when either is
 * missing: a click event is known by its own, and a landing with no event id
 * names a click by the same two.
 */
function tabAndSequence(sourceId: unknown, sequence: unknown): string | undefined {
  const tab = tabOf(sourceId);
  return tab === undefined || typeof sequence !== "number" || Number.isNaN(sequence) ? undefined : `${tab} ${sequence}`;
}

function later(one: number | undefined, other: number | undefined): number | undefined {
  if (one === undefined) return other;
  return other === undefined || one > other ? one : other;
}

/**
 * The event id the click was sent under, from the one builder that makes it, so
 * the id's spelling lives in `client/gateway-mapping.ts` alone. Core keeps the
 * click's sequence in its payload and the event's timestamp as the entry's own.
 */
function recordedClickEventId(click: RecordedStep): string | undefined {
  const sequence = click.payload.sequence;
  if (typeof sequence !== "number") return undefined;
  return createWebAutomationRecordingEvent({ kind: "dom.click", sequence, url: "", title: "", eventTimestampMs: click.timestamp }).eventId;
}

/**
 * The event id Core stored on a click's `action` entry, verbatim, or `undefined`
 * when it holds no non-blank one. It cannot be rebuilt: the entry keeps neither
 * the click's sequence nor its timestamp, since Core stamps it when appended.
 */
function storedEventId(click: RecordedStep): string | undefined {
  const eventId = click.metadata.eventId;
  return typeof eventId === "string" && eventId.trim() ? eventId : undefined;
}

/**
 * The tab a source id names. A click is sourced from its frame
 * (`tab:7:frame:0`) and its landing from the tab (`tab:7`), so the two compare by
 * tab. An absent source id names no tab, and so names no click.
 */
function tabOf(sourceId: unknown): string | undefined {
  if (typeof sourceId !== "string") return undefined;
  return /^tab:\d+(?=$|:)/u.exec(sourceId)?.[0];
}

/** A URL's path, or `undefined` when the value is not a URL with a hierarchical path. */
function urlPath(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  try {
    const pathname = new URL(value).pathname;
    return pathname.startsWith("/") ? pathname : undefined;
  } catch {
    return undefined;
  }
}
