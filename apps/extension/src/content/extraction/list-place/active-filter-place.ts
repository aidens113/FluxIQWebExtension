// Active client-side filter or tab state scoping a list (`list-place/`):
// when switching tabs or filter pills on the same URL replaces a page's rows
// cleanly at offset=0, including that active tab keeps each tab's read at its
// own distinct place instead of collapsing onto `offset=0` and overwriting prior
// slices.

import { isWithinSensitiveControl, textOutsideSensitiveControls } from "../../sensitive-text";
import { queryComposedInOrder } from "../../shadow-dom";

const TAB_CANDIDATE_SELECTOR = '[aria-selected="true"], [aria-pressed="true"]';
const TAB_PLACE_WIRE = /^[A-Za-z0-9_.~-]{1,128}$/u;

/**
 * Sanitized active `[role="tab"][aria-selected="true"]` / `[aria-pressed="true"]`
 * token safe for `EnvironmentDataList.place` (`[A-Za-z0-9_.~-]{1,128}`), or
 * `undefined` when none is shown outside `listItems`.
 */
export function activeFilterPlaceValue(listItems: readonly Element[] = []): string | undefined {
  if (typeof document === "undefined" || typeof document.querySelectorAll !== "function") return undefined;
  let candidates: Element[];
  try {
    candidates = queryComposedInOrder(TAB_CANDIDATE_SELECTOR);
  } catch {
    candidates = Array.from(document.querySelectorAll(TAB_CANDIDATE_SELECTOR));
  }
  const listDialog = closestDialog(listItems[0]);
  const tokens: string[] = [];
  const rawLabels: string[] = [];
  const seen = new Set<string>();
  for (const control of candidates) {
    if (!isActiveTabOrFilter(control)) continue;
    if (isInsideListItems(control, listItems)) continue;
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
}

function isActiveTabOrFilter(control: Element): boolean {
  const role = control.getAttribute("role")?.trim().toLowerCase();
  if (role === "tab" && control.getAttribute("aria-selected") === "true") return true;
  if (control.getAttribute("aria-pressed") !== "true") return false;
  // Dropdown, popover and accordion triggers often carry `aria-pressed="true"` while open; skip them.
  return !control.hasAttribute("aria-haspopup") && !control.hasAttribute("aria-expanded");
}

function isInsideListItems(control: Element, listItems: readonly Element[]): boolean {
  for (const item of listItems) {
    if (item === control) return true;
    if (typeof item.contains === "function" && item.contains(control)) return true;
    let current = control.parentElement;
    while (current) {
      if (current === item) return true;
      current = current.parentElement;
    }
    if (containsElement(item, control)) return true;
  }
  return false;
}

function containsElement(root: Element, target: Element): boolean {
  for (const child of Array.from(root.children ?? [])) {
    if (child === target || containsElement(child, target)) return true;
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
  let current: Element | null = element;
  while (current) {
    if (current.getAttribute("hidden") !== null || current.getAttribute("aria-hidden") === "true") return true;
    if (typeof getComputedStyle === "function") {
      const style = getComputedStyle(current);
      if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return true;
    }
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
