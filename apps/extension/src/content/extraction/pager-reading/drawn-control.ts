// The controls a page draws as plain elements, for a pager's way forward
// (`../detect-pagination.ts`, t885 R4).
//
// A pager is looked for among the elements a page marks as controls -- a link,
// a button, an element whose role is one. A booking widget draws its week
// pager as `<div>Later ›</div>` with a pointer and a listener on the widget,
// so the week's way forward was no candidate, and the one control labelled
// Next near the list -- the booking form's own step button -- was proposed as
// its pager (`run-mwc6ut8u-52e3c1b3`). The page view prints that div
// `clickable`, by the signs the snapshot reads (`../../describe-element.ts`):
// the page listens for presses on it, it carries a click handler, or it sets
// a pointer cursor of its own (`../../evidence/press-cursor.ts`). A drawn
// control is a candidate on the same signs.
//
// Only what `says` accepts is asked about, and only elements small enough to
// be one control: asking the page world about every element of a page is not
// cheap, and a pager's control is a word or two, never a section.

import { hasClickHandler } from "../../element-traits";
import { ownPressCursor } from "../../evidence";
import { pageListensForPress } from "../../page-press";
import { currentShadowHostAncestors } from "./control-scan";
import { hasFastDrawnPagerLabel } from "./label";

const SEMANTIC_TAGS = new Set(["a", "button", "input", "select", "textarea"]);
const SEMANTIC_ROLES = new Set(["button", "link"]);

/** How many child elements a drawn control holds at most: its words, an arrow or an icon. */
const MAX_CHILDREN = 2;

const SKIP_DRAWN_TAGS = new Set(["script", "style", "noscript", "template", "svg", "path", "g", "img", "br", "hr", "meta", "link"]);

/** The page-drawn controls under `level` (piercing open shadow roots) that `says` accepts, in document order; see the header. */
export function pageDrawnControls(
  level: Element,
  says: (element: Element) => boolean,
  skipChild?: Element | null,
  includeRoot = false
): Element[] {
  const out: Element[] = [];
  const stack: Element[] = [];
  const shadowAncestors = currentShadowHostAncestors();
  if (includeRoot) {
    stack.push(level);
  } else {
    for (let i = level.children.length - 1; i >= 0; i -= 1) {
      const child = level.children[i]!;
      if (child !== skipChild) stack.push(child);
    }
    if (level.shadowRoot?.children && (shadowAncestors === undefined || shadowAncestors.has(level))) {
      for (let i = level.shadowRoot.children.length - 1; i >= 0; i -= 1) {
        stack.push(level.shadowRoot.children[i]!);
      }
    }
  }
  while (stack.length > 0) {
    const element = stack.pop()!;
    const tag = element.tagName.toLowerCase();
    if (SKIP_DRAWN_TAGS.has(tag)) continue;
    const childCount = element.children.length;
    if (
      childCount <= MAX_CHILDREN
      && (element.firstChild !== null || element.getAttribute("aria-label") !== null || element.getAttribute("title") !== null)
      && !matchesSemantic(element, tag)
      && says(element)
      && pageMadePressable(element)
    ) {
      out.push(element);
    }
    for (let i = childCount - 1; i >= 0; i -= 1) {
      stack.push(element.children[i]!);
    }
    if (element.shadowRoot?.children && (shadowAncestors === undefined || shadowAncestors.has(element))) {
      for (let i = element.shadowRoot.children.length - 1; i >= 0; i -= 1) {
        stack.push(element.shadowRoot.children[i]!);
      }
    }
  }
  return out;
}

function matchesSemantic(element: Element, tag: string): boolean {
  if (SEMANTIC_TAGS.has(tag)) return true;
  const role = element.getAttribute("role");
  if (!role) return false;
  const first = role.trim().toLowerCase().split(/\s+/u)[0];
  return first !== undefined && SEMANTIC_ROLES.has(first);
}

/** Whether the page made the element a control, by the signs the page view reads (header). A cursor is unknown where nothing computes styles. */
function pageMadePressable(element: Element): boolean {
  if (hasClickHandler(element) || pageListensForPress(element)) return true;
  return typeof getComputedStyle === "function" && ownPressCursor(element) === "pointer";
}

/** Memoized incremental scan for drawn pager controls under `level`, skipping `prevLevel` when already visited. */
export function cachedIncrementalDrawnControls(
  level: Element,
  prevLevel: Element | null,
  drawnCache: WeakMap<Element, readonly Element[]>,
  maxDrawnLabel: number
): Element[] {
  if (prevLevel === null) {
    return pageDrawnControls(level, (el) => hasFastDrawnPagerLabel(el, maxDrawnLabel));
  }
  if (level.shadowRoot) {
    return pageDrawnControls(level, (el) => hasFastDrawnPagerLabel(el, maxDrawnLabel), prevLevel);
  }
  const out: Element[] = [];
  const children = level.children;
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i]!;
    if (child === prevLevel) continue;
    let found = drawnCache.get(child);
    if (found === undefined) {
      found = pageDrawnControls(child, (el) => hasFastDrawnPagerLabel(el, maxDrawnLabel), null, true);
      drawnCache.set(child, found);
    }
    for (const el of found) out.push(el);
  }
  return out;
}
