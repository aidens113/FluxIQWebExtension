// How a list continues past the page it is showing, detected from the controls
// around it (C4).
//
// The search starts at the element holding the run and walks outward, because a
// pagination nav sits beside a list rather than inside it. Controls inside the
// run's own items are never candidates: a product card's own link is not a way
// to the next page. The first level of the page that offers a control answers,
// and what it offers is read in this order:
//
// - `a[rel~="next"]`, or a control labelled "Next" or "Next page", gives `next`;
// - "Load more" or "Show more" gives `loadMore`;
// - a run of controls labelled with digits gives `numbered`, its `pages`
//   selector naming exactly that run.
//
// **Where a page offers both a Next and numbered pages, Next is proposed,**
// because it is the one that reads every page. A numbered read can go only as
// far as the numbers the pager draws -- "1 2 3 … 40" shows no 4 from page 3 on
// some pagers -- while a Next goes on until the list ends, whatever window of
// numbers is shown; and a Next that leads back to its own page is already read
// through the pager's following number (`pagination.ts`, `pagerSuccessor`).
// Numbered pages are proposed where nothing is labelled Next: a pager whose
// arrow says only "›" or "Go to next search page", or draws its Next as a
// plain `div` (t194 G2, G4).
//
// **The numbered run is the pager's, current page included.** Digit-labelled
// controls are grouped by the pager slot they sit in -- the element holding
// them, through a wrapper when each sits alone in one (`ul > li > a`) -- rather
// than by their whole template, because a pager draws its current page as the
// same control with one class more (`a.pageLink.pageCurrent`), and a run that
// left it out named no current page for the read to go on from. And the
// selector is written under that holder, not under the level the walk reached:
// a pager is its own element beside the list (`nav > a`), one step or more below
// the level where the walk first meets it. Until 2026-10-01 both pagers of the
// t194 fixtures -- Hammerline's `nav[aria-label="Results pagination"]` and the
// Spain hubs' `div.pager` -- were proposed as no pagination at all, and a model
// that wrote one was refused because none had been detected.
//
// **`scroll` is never detected.** An infinite feed looks like an ordinary list
// that happens to end, so proposing a scroll would propose scrolling every list
// the page shows. Only the user picks it (the proposal contract says so).
//
// `maxPages` is what the page itself advertises -- the number of numbered page
// controls it shows -- or the domain's own page bound when the page advertises
// nothing. The user confirms it in the picker before anything runs, and the
// page holds it to `WEB_AUTOMATION_EXTRACT_MAX_PAGES` in either case.
//
// A control's label is its `aria-label` or its text, read through the one
// sensitive-text reader and used only to recognize the control. No label
// reaches the proposal (decision D3): what travels is the selector. A control
// that has neither -- a `div role=button` drawn as a circled plus whose only
// name is its `<svg aria-label="Load more comments">` -- is recognized as Load
// more by its accessible name, drawings included (`../identity/accessible-name.ts`),
// as a person's assistive technology names it; a drawn Next is not (`namedKind`
// says why). Until 2026-10-27 such a control was
// no control here: photo-social's comment thread was detected with no way on,
// its reads carried no fact that it went on, and a Next page on it found no
// Next, scrolled, and answered ended with Load more on screen (live run
// `run-mvebbeom-a60886e1`, priya-tags).
//
// **A pager the page drew as plain elements is a pager, and a form's step
// button is not one (t885, R4).** A booking widget pages its calendar by week
// with `<div>‹ Earlier</div>` and `<div>Later ›</div>`, and steps its booking
// form with Back and Next buttons in an action bar under the calendar. Only
// the buttons were controls here, so every detection proposed the form's Next
// as the calendar's pager; Next page pressed it, the form said "Choose a time."
// and drew the same week again (`run-mwc6ut8u-52e3c1b3`). Now:
//
// - an element the page drew as a control -- one the page view prints
//   `clickable` -- is a candidate when its label is a pager's
//   (`./pager-reading/drawn-control.ts`), at a level whose semantic controls
//   propose nothing, so a pager of links keeps the answer it had;
// - a control that moves a dated list one way, `Later` or `Older` (with a word
//   after it, `Older posts`), is its Next: a list starts at now, and a
//   calendar goes on into later dates as a feed goes on into older posts;
// - a Next beside a Back is a form's step control, never a pager: a pager says
//   Previous, and a step that is pressed with nothing chosen raises an error
//   rather than moving any list (`isStepControl`).

import type { WebAutomationExtractListPagination } from "@fluxiq-web-extension/domain/client";
import { accessibleNameFor } from "../identity";
import { selectorFor, shadowHostChain } from "../selector";
import { textOutsideSensitiveControls } from "../sensitive-text";
import { composedParent } from "../shadow-dom";
import { styleMemo } from "../style-memo";
import { generalizedItemSelector } from "./item-selector";
import {
  FORWARD_LABEL,
  PAGER_NEXT_LABEL,
  STEP_BACK_LABEL,
  collectLevelControls,
  controlLabelSource as readControlLabelSource,
  currentPageNumber,
  hasFastDrawnPagerLabel,
  isBarePageForward as isBarePageForwardLabel,
  isHiddenControl,
  isMarkedCurrentControl as isMarkedCurrent,
  isMorePageLink as isMorePageAnchor,
  isPageNumberArrow,
  pageDrawnControls,
  paginationKindForLabel,
  type PaginationControlKind
} from "./pager-reading";

export { paginationKindForLabel, type PaginationControlKind };

/** Everything a page uses as a pagination control. */
const CONTROL_SELECTOR = 'a,button,[role="button"],[role="link"]';

/** How far out from the list the search goes before giving up, bounded by semantic landmarks. */
const MAX_ANCESTOR_LEVELS = 16;

/** The longest label a drawn control is read for. A pager's control is a word or two. */
const MAX_DRAWN_LABEL = 40;

/**
 * How many pages a proposal asks for: the one in front of it.
 *
 * This used to be every page the pager showed -- the count of its numbered
 * controls, or the domain's ceiling when it had none -- and that is the
 * detector answering a question only the instruction can answer. How a list
 * continues is a fact about the page, and how much of it to take is a fact
 * about what was asked for; proposing the maximum silently turns the first into
 * the second.
 *
 * Measured on 2026-09-24: `product-catalog-first-page-reworded-prices` and
 * `product-catalog-first-page-sparse-cards` each built a Flow whose single
 * `web.dom.extract_list` carried this proposal, walked all three catalog pages
 * and returned 23 records where the instruction said first page and the
 * expectation held 8. Two of the three runs that completed that day failed for
 * this and nothing else -- the extension read both pages perfectly, every
 * in-scope record matching field for field.
 *
 * So a proposal now asks for the page it is looking at, and a read that wants
 * more says so. Nothing is hidden by the change: a read stopped by this bound
 * reports `truncated`, which is the loop's own word for "the list could have
 * gone on", so a Flow that should have taken more pages says it took fewer
 * rather than quietly answering short.
 */
export const PROPOSED_MAX_PAGES = 1;

const PAGINATION_BOUNDARY_TAGS = new Set(["aside", "li", "tr", "article"]);
const PAGINATION_STOP_AFTER_TAGS = new Set(["main", "body"]);
const PAGINATION_BOUNDARY_ROLES = new Set(["complementary", "listitem", "row", "article"]);

function isStopAfterLevel(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  return PAGINATION_STOP_AFTER_TAGS.has(tag) || element.getAttribute("role")?.trim().toLowerCase() === "main";
}

function ancestorPaginationBoundary(container: Element): Element | null {
  for (let current: Element | null = container; current; current = current.parentElement) {
    const tag = current.tagName.toLowerCase();
    const role = current.getAttribute("role")?.trim().toLowerCase();
    if (PAGINATION_BOUNDARY_TAGS.has(tag) || (role !== undefined && PAGINATION_BOUNDARY_ROLES.has(role))) {
      return current;
    }
  }
  return null;
}

function isMorePageLink(control: Element, cache?: PaginationScanCache): boolean {
  return isMorePageAnchor(control, labelOf(control, cache));
}

function isBarePageForward(control: Element, peerControls: readonly Element[], cache?: PaginationScanCache): boolean {
  return isBarePageForwardLabel(control, peerControls, (el) => labelOf(el, cache));
}

function isDisabledControl(control: Element): boolean {
  return control.getAttribute("aria-disabled") === "true" || control.hasAttribute("disabled");
}

function isActionablePaginationControl(control: Element): boolean {
  if (isDisabledControl(control)) return false;
  const kind = kindOf(control);
  if (kind === "next" || kind === "loadMore") return true;
  return isPagerNext(control) || isPaginationArrowNext(control) || isMorePageLink(control);
}

/** Per-snapshot memoization state shared across list candidates in `analyzeListPagination`. */
export type PaginationScanCache = {
  readonly semantic: WeakMap<Element, readonly Element[]>;
  readonly disabled: WeakMap<Element, readonly Element[]>;
  readonly drawn: WeakMap<Element, readonly Element[]>;
  readonly hidden: WeakMap<Element, boolean>;
  readonly numberedCurrent: WeakMap<Element, Element | undefined>;
  readonly plainText: WeakMap<Element, string>;
  readonly actionable: WeakMap<Element, boolean>;
  readonly kind: WeakMap<Element, PaginationControlKind | undefined>;
  readonly pagerNext: WeakMap<Element, boolean>;
  readonly arrowNext: WeakMap<Element, boolean>;
  readonly numberText: WeakMap<Element, number | undefined>;
};

export type ListPaginationSummary = {
  readonly paginated: boolean;
  readonly controls: readonly Element[];
};

export type ListPaginationMatch = ListPaginationSummary & {
  /** Ancestor walk distance from `container` to the level where the pagination controls were matched. */
  readonly depth: number;
};

export function createPaginationScanCache(): PaginationScanCache {
  return {
    semantic: new WeakMap(),
    disabled: new WeakMap(),
    drawn: new WeakMap(),
    hidden: new WeakMap(),
    numberedCurrent: new WeakMap(),
    plainText: new WeakMap(),
    actionable: new WeakMap(),
    kind: new WeakMap(),
    pagerNext: new WeakMap(),
    arrowNext: new WeakMap(),
    numberText: new WeakMap()
  };
}

/**
 * Combines pagination detection and actionable next-page control lookup into one
 * memoized ancestor scan over semantic pagination candidates (`CONTROL_SELECTOR` +
 * `[aria-disabled="true"]`), avoiding full-subtree `querySelectorAll("*")` + `getComputedStyle`.
 */
export function analyzeListPagination(
  run: readonly Element[],
  container: Element,
  cache: PaginationScanCache = createPaginationScanCache()
): ListPaginationSummary {
  const match = analyzeListPaginationWithDepth(run, container, cache);
  return { paginated: match.paginated, controls: match.controls };
}

/**
 * Same memoized ancestor scan as `analyzeListPagination`, additionally returning
 * the ancestor walk `depth` where the pagination controls were matched so
 * callers can assign shared pagination controls to the nearest list container.
 */
export function analyzeListPaginationWithDepth(
  run: readonly Element[],
  container: Element,
  cache: PaginationScanCache = createPaginationScanCache()
): ListPaginationMatch {
  if (run.length === 0 || typeof (container as { querySelectorAll?: unknown }).querySelectorAll !== "function") {
    return { paginated: false, controls: [], depth: Number.POSITIVE_INFINITY };
  }
  const boundary = ancestorPaginationBoundary(container);
  const outsideRun = outsideRunPredicate(run);
  let level: Element | null = container;
  let prevLevel: Element | null = null;
  for (let depth = 0; level && depth < MAX_ANCESTOR_LEVELS; depth += 1) {
    if (prevLevel !== null && level.children.length === 1 && level.children[0] === prevLevel) {
      if (level === boundary || isStopAfterLevel(level)) break;
      prevLevel = level;
      level = level.parentElement;
      continue;
    }
    const outsideControls = cachedIncrementalControls(cache.semantic, level, prevLevel, CONTROL_SELECTOR).filter(outsideRun);
    const explicitDirect = outsideControls.filter((control) => isActionableCached(control, cache) && !isHiddenControl(control, cache.hidden));
    if (explicitDirect.length > 0) return { paginated: true, controls: explicitDirect, depth };
    const bareForward = outsideControls.filter((control) =>
      !isDisabledControl(control) && isBarePageForward(control, outsideControls, cache) && !isHiddenControl(control, cache.hidden)
    );
    if (bareForward.length > 0) return { paginated: true, controls: bareForward, depth };

    const visibleDigitControls = outsideControls.filter((control) => shownNumberCached(control, cache) !== undefined && !isHiddenControl(control, cache.hidden));
    const numbered = numberedControlsCached(visibleDigitControls, cache);
    if (numbered && numbered.controls.length > 1) {
      const pages = generalizedItemSelector(numbered.controls, `${selectorWithShadowHosts(numbered.holder)}${numbered.via}`);
      if (pages) {
        const following = numberedAfterCurrent(level, visibleDigitControls, outsideRun, cache);
        return following && !isDisabledControl(following)
          ? { paginated: true, controls: [following], depth }
          : { paginated: false, controls: [], depth };
      }
    }

    const drawn = cachedIncrementalDrawnControls(level, prevLevel, cache)
      .filter((element) => outsideRun(element) && !isDisabledControl(element) && (drawnKind(element) !== undefined || isPagerNextCached(element, cache)) && !isHiddenControl(element, cache.hidden));
    if (drawn.length > 0) return { paginated: true, controls: drawn, depth };

    const ended = cachedIncrementalControls(cache.disabled, level, prevLevel, '[aria-disabled="true"]')
      .find((control) => outsideRun(control) && isPagerNextCached(control, cache) && !isHiddenControl(control, cache.hidden));
    if (
      ended !== undefined ||
      outsideControls.some((control) =>
        (kindCached(control, cache) !== undefined || isPagerNextCached(control, cache) || isArrowNextCached(control, cache)) && !isHiddenControl(control, cache.hidden))
    ) {
      return { paginated: false, controls: [], depth };
    }
    if (level === boundary || isStopAfterLevel(level)) break;
    prevLevel = level;
    level = level.parentElement;
  }
  return { paginated: false, controls: [], depth: Number.POSITIVE_INFINITY };
}

/** How the run's list continues, or `undefined` when nothing around it says. */
export function detectPagination(run: readonly Element[], container: Element): WebAutomationExtractListPagination | undefined {
  return styleMemo.run(() => {
    const boundary = ancestorPaginationBoundary(container);
    const outsideRun = outsideRunPredicate(run);
    const hiddenMemo = new WeakMap<Element, boolean>();
    let level: Element | null = container;
    let prevLevel: Element | null = null;
    for (let depth = 0; level && depth < MAX_ANCESTOR_LEVELS; depth += 1) {
      const controls = collectLevelControls(level, CONTROL_SELECTOR, prevLevel).filter(outsideRun);
      const found = proposalAmong(controls, lastPageNext(level, outsideRun, hiddenMemo, prevLevel), hiddenMemo)
        ?? proposalAmong(
          pageDrawnControls(level, (el) => hasFastDrawnPagerLabel(el, MAX_DRAWN_LABEL) && outsideRun(el) && drawnKind(el) !== undefined && !isHiddenControl(el, hiddenMemo), prevLevel),
          undefined,
          hiddenMemo
        );
      if (found) return found;
      if (level === boundary || isStopAfterLevel(level)) break;
      prevLevel = level;
      level = level.parentElement;
    }
    return undefined;
  });
}

/** Actionable Next / Load more controls around `container`'s run in document order for `next_page`. */
export function paginationControls(run: readonly Element[], container: Element): Element[] {
  if (run.length === 0 || typeof (container as { querySelectorAll?: unknown }).querySelectorAll !== "function") return [];
  return styleMemo.run(() => {
    const boundary = ancestorPaginationBoundary(container);
    const outsideRun = outsideRunPredicate(run);
    const hiddenMemo = new WeakMap<Element, boolean>();
    let level: Element | null = container;
    let prevLevel: Element | null = null;
    for (let depth = 0; level && depth < MAX_ANCESTOR_LEVELS; depth += 1) {
      const controls = collectLevelControls(level, CONTROL_SELECTOR, prevLevel).filter(outsideRun);
      const explicitDirect = controls.filter((c) => isActionablePaginationControl(c) && !isHiddenControl(c, hiddenMemo));
      const bareForward = explicitDirect.length > 0 ? [] : controls.filter((c) => !isDisabledControl(c) && isBarePageForward(c, controls) && !isHiddenControl(c, hiddenMemo));
      const drawn = pageDrawnControls(
        level,
        (el) => hasFastDrawnPagerLabel(el, MAX_DRAWN_LABEL) && outsideRun(el) && !isDisabledControl(el) && (drawnKind(el) !== undefined || isPagerNext(el)) && !isHiddenControl(el, hiddenMemo),
        prevLevel
      );
      const found = [...new Set([...explicitDirect, ...bareForward, ...drawn])];
      if (found.length > 0) return found;
      const numbered = proposalAmong(controls, undefined, hiddenMemo);
      if (numbered?.mode === "numbered") {
        const visibleDigits = controls.filter((c) => isNumberLabelled(c) && !isHiddenControl(c, hiddenMemo));
        const following = numberedAfterCurrent(level, visibleDigits, outsideRun);
        return following && !isDisabledControl(following) ? [following] : [];
      }
      if (lastPageNext(level, outsideRun, hiddenMemo, prevLevel) !== undefined) return [];
      if (level === boundary || isStopAfterLevel(level)) break;
      prevLevel = level;
      level = level.parentElement;
    }
    return [];
  });
}

function cachedIncrementalDrawnControls(
  level: Element,
  prevLevel: Element | null,
  cache: PaginationScanCache
): Element[] {
  if (prevLevel === null) {
    return pageDrawnControls(level, (el) => hasFastDrawnPagerLabel(el, MAX_DRAWN_LABEL));
  }
  if (level.shadowRoot) {
    return pageDrawnControls(level, (el) => hasFastDrawnPagerLabel(el, MAX_DRAWN_LABEL), prevLevel);
  }
  const out: Element[] = [];
  const children = level.children;
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i]!;
    if (child === prevLevel) continue;
    let found = cache.drawn.get(child);
    if (found === undefined) {
      found = pageDrawnControls(child, (el) => hasFastDrawnPagerLabel(el, MAX_DRAWN_LABEL), null, true);
      cache.drawn.set(child, found);
    }
    for (const el of found) out.push(el);
  }
  return out;
}

function cachedBranchControls(
  cache: WeakMap<Element, readonly Element[]>,
  branch: Element,
  selector: string
): readonly Element[] {
  const existing = cache.get(branch);
  if (existing !== undefined) return existing;
  const queried = collectLevelControls(branch, selector, null);
  if (typeof branch.matches === "function" && branch.matches(selector)) {
    queried.unshift(branch);
  }
  cache.set(branch, queried);
  return queried;
}

function cachedIncrementalControls(
  cache: WeakMap<Element, readonly Element[]>,
  level: Element,
  prevLevel: Element | null,
  selector: string
): Element[] {
  if (prevLevel === null || level.shadowRoot) {
    return collectLevelControls(level, selector, prevLevel);
  }
  const out: Element[] = [];
  const children = level.children;
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i]!;
    if (child === prevLevel) continue;
    for (const el of cachedBranchControls(cache, child, selector)) out.push(el);
  }
  return out;
}

function selectorWithShadowHosts(element: Element): string {
  const local = selectorFor(element);
  const hosts = shadowHostChain(element);
  return hosts && hosts.length > 0 ? `${hosts.join(" >> ")} >> ${local}` : local;
}

function outsideRunPredicate(run: readonly Element[]): (element: Element) => boolean {
  if (run.length === 0) return () => true;
  const runSet = new Set(run);
  const ancestorMemo = new WeakMap<Element, boolean>();
  return (element: Element): boolean => {
    for (let current: Element | null = element; current; current = composedParent(current)) {
      if (runSet.has(current)) return false;
      const cached = ancestorMemo.get(current);
      if (cached !== undefined) {
        ancestorMemo.set(element, cached);
        return cached;
      }
    }
    ancestorMemo.set(element, true);
    return true;
  };
}

function plainTextCached(control: Element, cache?: PaginationScanCache): string {
  if (!cache) return textOutsideSensitiveControls(control);
  const existing = cache.plainText.get(control);
  if (existing !== undefined) return existing;
  const text = textOutsideSensitiveControls(control);
  cache.plainText.set(control, text);
  return text;
}

function controlLabelSource(control: Element, cache?: PaginationScanCache): string {
  return readControlLabelSource(control, (el) => plainTextCached(el, cache));
}

function kindCached(control: Element, cache: PaginationScanCache): PaginationControlKind | undefined {
  if (cache.kind.has(control)) return cache.kind.get(control);
  const rel = control.getAttribute("rel") ?? undefined;
  const said = controlLabelSource(control, cache);
  let value = said.trim() ? paginationKindForLabel(said, rel) : namedKind(control, rel);
  if (value === undefined && isMorePageLink(control, cache)) value = "next";
  else if (value === "next" && isStepControl(control, cache)) value = undefined;
  cache.kind.set(control, value);
  return value;
}

function isPagerNextCached(control: Element, cache: PaginationScanCache): boolean {
  const cached = cache.pagerNext.get(control);
  if (cached !== undefined) return cached;
  const rel = control.getAttribute("rel");
  let value = rel !== null && rel.trim().toLowerCase().split(/\s+/u).includes("next");
  if (!value) {
    const label = controlLabelSource(control, cache).replace(/\s+/gu, " ").trim().toLowerCase();
    value = (PAGER_NEXT_LABEL.test(label) || FORWARD_LABEL.test(label) || isPageNumberArrow(label)) && !isStepControl(control, cache);
  }
  cache.pagerNext.set(control, value);
  return value;
}

function isArrowNextCached(control: Element, cache: PaginationScanCache): boolean {
  const cached = cache.arrowNext.get(control);
  if (cached !== undefined) return cached;
  let value = false;
  if (control.getAttribute("aria-disabled") !== "true" && !control.hasAttribute("disabled")) {
    const text = plainTextCached(control, cache).replace(/\s+/gu, " ").trim();
    if (ARROW_NEXT_GLYPHS.has(text)) {
      value = control.closest('nav[aria-label*="pagination" i],[role="navigation"][aria-label*="pagination" i],.pagination,[class*="pagination"]') !== null;
    }
  }
  cache.arrowNext.set(control, value);
  return value;
}

function isActionableCached(control: Element, cache: PaginationScanCache): boolean {
  const cached = cache.actionable.get(control);
  if (cached !== undefined) return cached;
  let value = false;
  if (!isDisabledControl(control)) {
    const kind = kindCached(control, cache);
    value = kind === "next" || kind === "loadMore" || isPagerNextCached(control, cache) || isArrowNextCached(control, cache);
  }
  cache.actionable.set(control, value);
  return value;
}

function shownNumberCached(control: Element, cache?: PaginationScanCache): number | undefined {
  if (!cache) return shownNumber(control);
  if (cache.numberText.has(control)) return cache.numberText.get(control);
  const text = plainTextCached(control, cache).trim();
  const value = /^\d+$/u.test(text) ? Number(text) : undefined;
  cache.numberText.set(control, value);
  return value;
}

function numberedControlsCached(controls: readonly Element[], cache: PaginationScanCache): NumberedRun | undefined {
  return numberedControls(controls, (control) => shownNumberCached(control, cache) !== undefined);
}

/** What these controls of one level propose, in the header's order, or `undefined` when they propose nothing. */
function proposalAmong(controls: readonly Element[], ended: Element | undefined, hiddenMemo?: WeakMap<Element, boolean>): WebAutomationExtractListPagination | undefined {
  if (controls.length === 0 && !ended) return undefined;
  const visible = (control: Element): boolean => !isHiddenControl(control, hiddenMemo);
  const next = controls.find((control) => (kindOf(control) === "next" || isBarePageForward(control, controls)) && visible(control)) ?? ended;
  if (next) return { mode: "next", next: selectorWithShadowHosts(next), maxPages: PROPOSED_MAX_PAGES };
  const loadMore = controls.find((control) => kindOf(control) === "loadMore" && visible(control));
  if (loadMore) return { mode: "loadMore", control: selectorWithShadowHosts(loadMore), maxPages: PROPOSED_MAX_PAGES };
  const numbered = numberedControls(controls, (control) => isNumberLabelled(control) && visible(control));
  const pages = numbered && numbered.controls.length > 1 ? generalizedItemSelector(numbered.controls, `${selectorWithShadowHosts(numbered.holder)}${numbered.via}`) : undefined;
  if (pages) return { mode: "numbered", pages: pages.selector, maxPages: PROPOSED_MAX_PAGES };
  const nextByPager = controls.find((control) => (isPagerNext(control) || isPaginationArrowNext(control)) && visible(control));
  return nextByPager ? { mode: "next", next: selectorWithShadowHosts(nextByPager), maxPages: PROPOSED_MAX_PAGES } : undefined;
}

/** What a drawn element's short label says, read only to recognize it (D3); `undefined` for a long or silent one. */
function drawnKind(element: Element): PaginationControlKind | undefined {
  const said = controlLabelSource(element);
  return said.length > MAX_DRAWN_LABEL ? undefined : paginationKindForLabel(said, undefined);
}

/**
 * Whether a control is a form's step button: labelled Next, beside a control
 * labelled Back (header). Its label is read only to recognize it.
 */
function isStepControl(control: Element, cache?: PaginationScanCache): boolean {
  const siblings = Array.from(control.parentElement?.children ?? []);
  return siblings.some((sibling) => sibling !== control && STEP_BACK_LABEL.test(labelOf(sibling, cache)));
}

/**
 * A pager's Next drawn as disabled text, as a pager draws it on its last page:
 * the list ending, not a list with no pager. Live run `run-muwansvz-a2b4a987`
 * (lane C, round 2): its repair looked at the page the build's test left, the
 * store's last results page, where Next is a disabled `span` and the numbers
 * share the Previous link's tag and class, so detection proposed no pagination
 * at all. The handle it minted carried none, and every rerun of the read that
 * paged was refused as malformed until the build's money ran out. Read with the
 * same strict label as a `next` read's own fallback (`isPagerNext`), so a
 * disabled "Next day delivery" is not one; and on any other page the read finds
 * the pager's live Next by that label (`nextControlOnPage`).
 */
function lastPageNext(level: Element, outsideRun: (control: Element) => boolean, hiddenMemo?: WeakMap<Element, boolean>, prevLevel: Element | null = null): Element | undefined {
  return collectLevelControls(level, '[aria-disabled="true"]', prevLevel)
    .find((control) => outsideRun(control) && isPagerNext(control) && !isHiddenControl(control, hiddenMemo));
}

function kindOf(control: Element): PaginationControlKind | undefined {
  const rel = control.getAttribute("rel") ?? undefined;
  const said = controlLabelSource(control);
  const kind = said.trim() ? paginationKindForLabel(said, rel) : namedKind(control, rel);
  if (kind === undefined && isMorePageLink(control)) return "next";
  return kind === "next" && isStepControl(control) ? undefined : kind;
}

/**
 * What a wordless control offers, read from its accessible name -- the name of
 * the labelled icon it is drawn as (header) -- and only when that name says
 * Load more. A drawn Next is not taken: an icon named "Next" is as often a
 * carousel's slide arrow as a pager's, and the very post whose thread taught
 * this rule draws one beside it (photo-social's giveaway carousel), which a
 * Next page on the thread then followed as its pager. A load-more name says
 * which list it grows.
 */
function namedKind(control: Element, rel: string | undefined): PaginationControlKind | undefined {
  const byRel = paginationKindForLabel("", rel);
  if (byRel) return byRel;
  // Wordless `<a href><img/></a>` links carry no icon `<svg>` or form `<label>`; skip full-document `label[for]` lookup unless a naming signal exists.
  if (
    control.tagName.toLowerCase() === "a" &&
    !control.hasAttribute("aria-labelledby") &&
    !control.hasAttribute("title") &&
    !control.hasAttribute("alt") &&
    !control.hasAttribute("role") &&
    !hasChildTag(control, "svg")
  ) {
    return undefined;
  }
  return paginationKindForLabel(accessibleNameFor(control) ?? "", undefined) === "loadMore" ? "loadMore" : undefined;
}

function hasChildTag(root: Element, tagName: string): boolean {
  const stack: Element[] = Array.from(root.children);
  while (stack.length > 0) {
    const el = stack.pop()!;
    if (el.tagName.toLowerCase() === tagName) return true;
    for (const child of el.children) stack.push(child);
  }
  return false;
}

/**
 * Digit-labelled controls in one pager slot: the element holding them, and the
 * step from it to each control when every control sits alone in a wrapper of
 * its own (` > li`), or nothing when they are its children.
 */
type NumberedRun = { controls: Element[]; holder: Element; via: string };

/**
 * The biggest run of digit-labelled controls of one tag and role in one pager
 * slot: the page's own numbered controls, the current page among them however
 * it is styled. See the header for why a slot rather than a template.
 */
function numberedControls(
  controls: readonly Element[],
  isDigitControl: (control: Element) => boolean = isNumberLabelled
): NumberedRun | undefined {
  const runs: Array<NumberedRun & { kind: string }> = [];
  for (const control of controls) {
    if (!isDigitControl(control)) continue;
    const slot = pagerSlotOf(control);
    if (!slot) continue;
    const kind = `${control.tagName}|${control.getAttribute("role") ?? ""}|${slot.via}`;
    const run = runs.find((candidate) => candidate.holder === slot.holder && candidate.kind === kind);
    if (run) run.controls.push(control);
    else runs.push({ controls: [control], ...slot, kind });
  }
  // The first of the largest: a list with a pager above and below it is named by the one above.
  return runs.reduce<NumberedRun | undefined>((largest, run) => largest === undefined || run.controls.length > largest.controls.length ? run : largest, undefined);
}

/** Where a numbered control sits in its pager; see `NumberedRun`. */
function pagerSlotOf(control: Element): { holder: Element; via: string } | undefined {
  const parent = control.parentElement;
  if (!parent) return undefined;
  const wrapped = parent.children.length === 1 && parent.parentElement !== null;
  return wrapped ? { holder: parent.parentElement!, via: ` > ${parent.tagName.toLowerCase()}` } : { holder: parent, via: "" };
}

function isNumberLabelled(control: Element): boolean {
  return /^\d+$/u.test(textOutsideSensitiveControls(control).trim());
}

// ## Which control a `next` read follows on the page it is on
//
// A proposal's `next` is `selectorFor` the control it saw, and where that
// control carries no id or test id the selector is a position:
// `nav > a:nth-of-type(6)`. A position holds only while the pager keeps it, and
// a pager that shows a different set of links on every page does not. The
// everything store's Previous is a link from page two on and plain text on page
// one, and the numbers it shows move with the page, so its Next is the fourth
// link on page one, the fifth on page two and the sixth on pages three and four.
// Live run `run-munv53gt-a0e6f545` authored its read while the store showed page
// three or four, got `a:nth-of-type(6)`, and played it back from page one, where
// that names nothing: one page read, stopped on `control_absent` -- the word for
// a list that ended -- while the page showed Next. Re-authored as
// `a:nth-of-type(4)`, the same read names Next on page one and "5" on page two.
//
// So the authored selector is where the read starts, not the last word, the way
// a click target is re-resolved when its selector drifts. It is followed as it
// is when it names a control that could be the way forward. When it names
// nothing, or names what is plainly another page's control -- a page number,
// the current page, Previous, First, Last -- the pager around it and around the
// list is asked for its own way forward: the control labelled Next or carrying
// `rel="next"`, a disabled one included, so a last page still ends on
// `control_disabled`; or, where the pager labels none, the numbered control
// after the current page. That page is the one marked `aria-current`, or among
// the pager's numbered controls the one `./pager-reading` decides on, so this
// never disagrees with what the step reports: run `run-mw0jw263-0251c104`'s pager
// draws Next as a plain div and marks its page only by a class, and the step
// said the list had no next page with two more showing. Labels are read here
// only to recognize a control, as in detection (decision D3); none leaves the page.

/** How a `next` read found the control it follows: the authored selector, the pager's Next label, or the page number after the current one. */
export type NextControlSource = "selector" | "label" | "number";

/** The control a `next` read follows on this page, and how it was found. */
export type NextControlChoice = { control: Element; by: NextControlSource };

/**
 * What a pager's controls are when a read looks for its way forward: detection's
 * controls, and an element marked disabled, since a pager draws its last page's
 * Next as disabled text and that is the list ending rather than no pager at all.
 */
const PAGER_CONTROL_SELECTOR = `${CONTROL_SELECTOR},[aria-disabled="true"]`;

const ARROW_NEXT_GLYPHS = new Set(["›", "»", "→", ">"]);

function isPaginationArrowNext(control: Element): boolean {
  if (control.getAttribute("aria-disabled") === "true" || control.hasAttribute("disabled")) return false;
  const text = textOutsideSensitiveControls(control).replace(/\s+/gu, " ").trim();
  if (!ARROW_NEXT_GLYPHS.has(text)) return false;
  return control.closest('nav[aria-label*="pagination" i],[role="navigation"][aria-label*="pagination" i],.pagination,[class*="pagination"]') !== null;
}

/**
 * A label that plainly names another page: a number, the current or a numbered
 * page, Previous, First, Last or Back, or a dated list's way back, Earlier or
 * Newer -- which a positional selector written beside Later names once the
 * list has moved on and Earlier is drawn before it (t885, R4).
 */
const OTHER_PAGE_LABEL = /^(?:(?:go\s+to\s+)?(?:current\s+)?page,?\s+(?:page\s+)?)?\d+$|\bprev(?:ious)?\b|\bfirst\b|\blast\b|\bback\b|^\W*(?:earlier|newer)\b/u;

/**
 * The control a `next` read follows on this page, or `undefined` when neither
 * the authored control nor the pager offers a way forward. `named` is what the
 * authored selector names here (`null` for nothing) and `run` the items the
 * page shows; see the header above for the order it is decided in.
 */
export function nextControlOnPage(named: Element | null, run: readonly Element[]): NextControlChoice | undefined {
  if (named && !namesAnotherPage(named)) return { control: named, by: "selector" };
  return styleMemo.run(() => {
    const outsideRun = outsideRunPredicate(run);
    const hiddenMemo = new WeakMap<Element, boolean>();
    for (const start of [named?.parentElement ?? null, run[0]?.parentElement ?? null]) {
      let level: Element | null = start;
      let prevLevel: Element | null = null;
      for (let depth = 0; level && depth < MAX_ANCESTOR_LEVELS; depth += 1, prevLevel = level, level = level.parentElement) {
        const controls = collectLevelControls(level, PAGER_CONTROL_SELECTOR, prevLevel).filter(outsideRun);
        const labelled = controls.find((c) => (isPagerNext(c) || isBarePageForward(c, controls)) && !isHiddenControl(c, hiddenMemo))
          ?? pageDrawnControls(level, (el) => hasFastDrawnPagerLabel(el, MAX_DRAWN_LABEL) && outsideRun(el) && isPagerNext(el) && !isHiddenControl(el, hiddenMemo), prevLevel)[0];
        if (labelled) return { control: labelled, by: "label" };
        const visibleDigits = controls.filter((c) => shownNumber(c) !== undefined && !isHiddenControl(c, hiddenMemo));
        const following = numberedAfterCurrent(level, visibleDigits, outsideRun);
        if (following) return { control: following, by: "number" };
        if (isStopAfterLevel(level)) break;
      }
    }
    return undefined;
  });
}

/** Find a backward pager control ("Previous", "Earlier", `rel="prev"`) outside `run`. */
export function backControlOnPage(run: readonly Element[]): Element | undefined {
  return styleMemo.run(() => {
    const outsideRun = outsideRunPredicate(run);
    const hiddenMemo = new WeakMap<Element, boolean>();
    let level = run[0]?.parentElement ?? null;
    let prevLevel: Element | null = null;
    for (let depth = 0; level && depth < MAX_ANCESTOR_LEVELS; depth += 1, prevLevel = level, level = level.parentElement) {
      const backward = (el: Element): boolean => outsideRun(el) && isPagerBack(el) && !isHiddenControl(el, hiddenMemo);
      const control = collectLevelControls(level, PAGER_CONTROL_SELECTOR, prevLevel).find(backward)
        ?? pageDrawnControls(level, (el) => {
          const text = el.getAttribute("aria-label") ?? el.textContent ?? "";
          return text.trim().length > 0 && text.trim().length <= MAX_DRAWN_LABEL && backward(el);
        }, prevLevel)[0];
      if (control) return control;
      if (isStopAfterLevel(level)) break;
    }
    return undefined;
  });
}

/** A pager can remain on its last page with only a way back; absence of Next does not make the list static. */
export function hasPagerOnPage(run: readonly Element[]): boolean {
  return nextControlOnPage(null, run) !== undefined || backControlOnPage(run) !== undefined;
}

function isPagerBack(control: Element): boolean {
  if (isStepControl(control)) return false;
  const rel = control.getAttribute("rel")?.trim().toLowerCase().split(/\s+/u);
  if (rel?.includes("prev")) return true;
  return /\bprev(?:ious)?\s+(?:(?:\p{L}+\s+){0,2})?page\b|^[^\p{L}\p{N}]*(?:prev(?:ious)?|earlier|newer)(?:\s+\p{L}+)?[^\p{L}\p{N}]*$/u.test(labelOf(control));
}

function labelOf(control: Element, cache?: PaginationScanCache): string {
  return controlLabelSource(control, cache).replace(/\s+/gu, " ").trim().toLowerCase();
}

function isPagerNext(control: Element): boolean {
  const rel = control.getAttribute("rel");
  if (rel !== null && rel.trim().toLowerCase().split(/\s+/u).includes("next")) return true;
  const label = labelOf(control);
  return (PAGER_NEXT_LABEL.test(label) || FORWARD_LABEL.test(label) || isPageNumberArrow(label)) && !isStepControl(control);
}

/**
 * Whether the authored control is plainly not the way forward: it is marked as
 * the current page, or its label or text is a page number, Previous, First,
 * Last or Back. A control labelled next never is, and one whose label says
 * nothing a pager says -- an icon, a script's own button -- is the author's
 * choice and is followed.
 */
function namesAnotherPage(control: Element): boolean {
  if (kindOf(control) === "next") return false;
  if (isMarkedCurrent(control)) return true;
  return OTHER_PAGE_LABEL.test(labelOf(control)) || isNumberLabelled(control);
}

/** The number an element shows as its whole text, or `undefined` for anything else. */
function shownNumber(element: Element): number | undefined {
  const text = textOutsideSensitiveControls(element).trim();
  return /^\d+$/u.test(text) ? Number(text) : undefined;
}

/**
 * The enabled control numbered one more than the current page at this level, or
 * `undefined` when nothing there says which that is or nothing follows it. A page
 * marked `aria-current` says so; failing that, the current page among this level's
 * numbered controls (see the header). A number merely drawn as text does not
 * count: it could be anything a page shows beside its list.
 */
function numberedAfterCurrent(
  level: Element,
  controls: readonly Element[],
  outsideRun: (element: Element) => boolean,
  cache?: PaginationScanCache
): Element | undefined {
  let marked: Element | undefined;
  if (cache) {
    const currentInLevel = cachedCurrentMarked(cache.numberedCurrent, level);
    marked = currentInLevel && outsideRun(currentInLevel) && shownNumberCached(currentInLevel, cache) !== undefined
      ? currentInLevel
      : undefined;
  } else {
    marked = collectLevelControls(level, "[aria-current]", null).find((element) => outsideRun(element) && isMarkedCurrent(element) && shownNumber(element) !== undefined);
  }
  const number = marked === undefined ? currentPageNumber(numberedControls(controls, (c) => shownNumberCached(c, cache) !== undefined)?.controls ?? []) : shownNumberCached(marked, cache);
  if (number === undefined) return undefined;
  return controls.find((control) => shownNumberCached(control, cache) === number + 1 && control.getAttribute("aria-disabled") !== "true");
}

function cachedCurrentMarked(cache: WeakMap<Element, Element | undefined>, level: Element): Element | undefined {
  if (cache.has(level)) return cache.get(level);
  const found = collectLevelControls(level, "[aria-current]", null).find(isMarkedCurrent);
  cache.set(level, found);
  return found;
}
