// Active client-side filter or tab state scoping a list (`list-place/`):
// when switching tabs or filter pills on the same URL replaces a page's rows
// cleanly at offset=0, including that active tab keeps each tab's read at its
// own distinct place instead of collapsing onto `offset=0` and overwriting prior
// slices.

import { setApartFromLikeSiblings } from "../../evidence";
import { isWithinSensitiveControl, textOutsideSensitiveControls } from "../../sensitive-text";
import { queryComposedInOrder } from "../../shadow-dom";
import { styleMemo } from "../../style-memo";

const TAB_CANDIDATE_SELECTOR = '[aria-selected="true"], [aria-pressed="true"], [aria-current="true"]';
const TAB_PLACE_WIRE = /^[A-Za-z0-9_.~-]{1,128}$/u;
const BLOCK_DESCENDANT_SELECTOR = "h1, h2, h3, h4, h5, h6, article, ul, ol, table, p";
const NON_CHIP_TAGS = new Set([
  "html", "body", "head", "script", "style", "noscript", "template", "link", "meta",
  "table", "thead", "tbody", "tfoot", "tr", "td", "th", "caption", "colgroup", "col",
  "p", "h1", "h2", "h3", "h4", "h5", "h6", "section", "article", "main", "aside", "nav", "header", "footer",
  "form", "fieldset", "legend", "dl", "dt", "dd", "ul", "ol", "figure", "figcaption",
  "img", "picture", "source", "svg", "path", "g", "circle", "rect", "line", "polygon", "use",
  "sup", "sub", "i", "b", "em", "strong", "small", "code", "pre", "blockquote", "br", "hr",
  "abbr", "cite", "time", "mark", "input", "select", "option", "textarea", "iframe", "canvas", "video", "audio"
]);

/**
 * Sanitized active `[role="tab"][aria-selected="true"]`, `[aria-pressed="true"]`,
 * `[aria-current="true"]`, or CSS-`marked` filter chip/tab token safe for
 * `EnvironmentDataList.place` (`[A-Za-z0-9_.~-]{1,128}`), or `undefined` when none
 * is shown outside `listItems`.
 */
export function activeFilterPlaceValue(listItems: readonly Element[] = []): string | undefined {
  if (typeof document === "undefined" || typeof document.querySelectorAll !== "function") return undefined;
  return styleMemo.run(() => {
    const candidates = collectFilterCandidates();
    const listItemSet = new Set(listItems);
    const listDialog = closestDialog(listItems[0]);
    const tokens: string[] = [];
    const rawLabels: string[] = [];
    const seen = new Set<string>();
    const seenElements = new Set<Element>();
    for (const control of candidates) {
      if (seenElements.has(control)) continue;
      seenElements.add(control);
      if (!isActiveTabOrFilter(control)) continue;
      if (isInsideListItems(control, listItemSet)) continue;
      if (closestDialog(control) !== listDialog && closestDialog(control) !== undefined) continue;
      if (isHiddenControl(control) || isWithinSensitiveControl(control)) continue;
      const raw = readableLabel(control);
      if (!raw) continue;
      const token = sanitizePlaceToken(raw);
      if (!seen.has(token)) {
        seen.add(token);
        tokens.push(token);
        rawLabels.push(raw);
      }
    }
    if (tokens.length === 0) return undefined;
    const joined = tokens.join(".");
    if (TAB_PLACE_WIRE.test(joined)) return joined;
    return `t~${fnv128Hex(rawLabels.join("\n"))}`;
  });
}

function collectFilterCandidates(): Element[] {
  const aria = querySafe(TAB_CANDIDATE_SELECTOR);
  const classed = querySafe("[class]");
  return [...aria, ...classed];
}

function querySafe(selector: string): Element[] {
  try {
    return queryComposedInOrder(selector);
  } catch {
    return Array.from(document.querySelectorAll(selector));
  }
}

function isActiveTabOrFilter(control: Element): boolean {
  const role = control.getAttribute("role")?.trim().toLowerCase();
  if (role === "tab" && control.getAttribute("aria-selected") === "true") return true;
  if (control.getAttribute("aria-pressed") === "true") {
    // Dropdown, popover and accordion triggers often carry `aria-pressed="true"` while open; skip them.
    return !control.hasAttribute("aria-haspopup") && !control.hasAttribute("aria-expanded");
  }
  if (control.getAttribute("aria-current") === "true" && !isInsideNavOrPager(control)) {
    return !control.hasAttribute("aria-haspopup") && !control.hasAttribute("aria-expanded");
  }
  return isMarkedActiveFilterChip(control);
}

function isMarkedActiveFilterChip(control: Element): boolean {
  const tag = control.tagName.toLowerCase();
  if (NON_CHIP_TAGS.has(tag)) return false;
  if (control.classList.length < 2) return false;
  if (control.hasAttribute("aria-haspopup") || control.hasAttribute("aria-expanded")) return false;
  if (control.hasAttribute("disabled") || control.getAttribute("aria-disabled") === "true") return false;
  const current = control.getAttribute("aria-current")?.trim().toLowerCase();
  if (current === "page" || current === "step") return false;
  const role = control.getAttribute("role")?.trim().toLowerCase();
  if (tag === "a" && role !== "tab" && role !== "button") {
    const href = control.getAttribute("href")?.trim();
    if (href !== undefined && href !== "" && !href.startsWith("#")) return false;
  }
  if (!hasLikeSiblingLackingClass(control)) return false;
  if (isInsideNavOrPager(control)) return false;
  if (typeof control.querySelector === "function" && control.querySelector(BLOCK_DESCENDANT_SELECTOR) !== null) return false;
  return setApartFromLikeSiblings(control);
}

/** Fast structural pre-check: an element can only be set apart when a same-tag sibling shares one class and lacks another. */
function hasLikeSiblingLackingClass(element: Element): boolean {
  const parent = element.parentElement;
  if (!parent) return false;
  const siblings = parent.children;
  if (siblings.length < 2) return false;
  const ownSet = new Set(element.classList);
  if (ownSet.size < 2) return false;
  for (let i = 0; i < siblings.length; i += 1) {
    const sibling = siblings[i]!;
    if (sibling === element || sibling.tagName !== element.tagName) continue;
    const siblingClasses = sibling.classList;
    if (siblingClasses.length === 0) continue;
    let shared = 0;
    for (const name of siblingClasses) {
      if (ownSet.has(name)) shared += 1;
    }
    if (shared > 0 && shared < ownSet.size) return true;
  }
  return false;
}

function isInsideNavOrPager(element: Element): boolean {
  let current: Element | null = element;
  while (current) {
    const tag = current.tagName?.toLowerCase();
    const role = current.getAttribute?.("role")?.trim().toLowerCase();
    if (tag === "nav" || tag === "header" || tag === "footer" || role === "navigation") {
      if (element.getAttribute("role")?.trim().toLowerCase() !== "tab") return true;
    }
    current = current.parentElement;
  }
  return false;
}

function isInsideListItems(control: Element, listItemSet: ReadonlySet<Element>): boolean {
  if (listItemSet.size === 0) return false;
  for (let current: Element | null = control; current; current = current.parentElement) {
    if (listItemSet.has(current)) return true;
  }
  return false;
}

function closestDialog(element: Element | undefined): Element | undefined {
  let current: Element | null | undefined = element;
  while (current) {
    const tag = current.tagName?.toLowerCase();
    const role = current.getAttribute?.("role")?.trim().toLowerCase();
    if (tag === "dialog" || role === "dialog" || role === "alertdialog") return current;
    current = current.parentElement;
  }
  return undefined;
}

function isHiddenControl(element: Element): boolean {
  const view = element.ownerDocument?.defaultView ?? (typeof window !== "undefined" ? window : undefined);
  let current: Element | null = element;
  while (current) {
    if (current.getAttribute("hidden") !== null || current.getAttribute("aria-hidden") === "true") return true;
    const style = view && typeof view.getComputedStyle === "function"
      ? styleMemo.computedStyle(current, view)
      : (typeof getComputedStyle === "function" ? getComputedStyle(current) : undefined);
    if (style && (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0)) return true;
    current = current.parentElement;
  }
  if (typeof element.getClientRects === "function" && element.getClientRects().length === 0) {
    if (typeof element.getBoundingClientRect !== "function") return true;
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return true;
  }
  return false;
}

function readableLabel(control: Element): string {
  const explicit = control.getAttribute("aria-label") ?? textOutsideSensitiveControls(control) ?? control.textContent ?? "";
  return explicit.replace(/\s+/gu, " ").trim();
}

function sanitizePlaceToken(raw: string): string {
  const spaceUnderscored = raw.replace(/\s+/gu, "_");
  const ascii = spaceUnderscored.replace(/[^A-Za-z0-9_.~-]+/gu, "_").replace(/^_+|_+$/gu, "");
  if (ascii.length === 0) return `t~${fnv128Hex(raw)}`;
  if (/[^A-Za-z0-9_.~-]/u.test(spaceUnderscored)) {
    const tagged = `${ascii}~${fnv64Hex(raw)}`;
    return TAB_PLACE_WIRE.test(tagged) ? tagged : `t~${fnv128Hex(raw)}`;
  }
  return TAB_PLACE_WIRE.test(ascii) ? ascii : `t~${fnv128Hex(raw)}`;
}

function fnv64Hex(input: string, seedHi = 0xcbf29ce4, seedLo = 0x84222325): string {
  let hi = seedHi;
  let lo = seedLo;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    lo = Math.imul(lo ^ ch, 0x000001b3) >>> 0;
    hi = Math.imul(hi ^ (ch + i), 0x01000193) >>> 0;
  }
  return `${hi.toString(16).padStart(8, "0")}${lo.toString(16).padStart(8, "0")}`;
}

function fnv128Hex(input: string): string {
  return `${fnv64Hex(input)}${fnv64Hex(input, 0x100001b3, 0x9e3779b9)}`;
}
