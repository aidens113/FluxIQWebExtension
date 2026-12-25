// Fast ancestor-level control scanning and memoized visibility checks for
// pagination detection (`../detect-pagination.ts`). Skipping the previously
// scanned child subtree at each ancestor level ensures every DOM element is
// visited at most once as the search walks outward from a list container.

import { styleMemo } from "../../style-memo";

/** Memoized visibility check walking ancestors once per element in `memo`. */
export function isHiddenControl(control: Element, memo?: WeakMap<Element, boolean>): boolean {
  const cached = memo?.get(control);
  if (cached !== undefined) return cached;
  let hidden = false;
  if (control.getAttribute("hidden") !== null || control.getAttribute("aria-hidden")?.trim().toLowerCase() === "true") {
    hidden = true;
  } else {
    const view = control.ownerDocument?.defaultView ?? (typeof window !== "undefined" ? window : undefined);
    const style = view && typeof view.getComputedStyle === "function"
      ? styleMemo.computedStyle(control, view)
      : (typeof getComputedStyle === "function" ? getComputedStyle(control) : undefined);
    if (style?.display === "none" || style?.visibility === "hidden" || style?.visibility === "collapse") {
      hidden = true;
    } else if (control.parentElement) {
      hidden = isHiddenControl(control.parentElement, memo);
    }
  }
  memo?.set(control, hidden);
  return hidden;
}

/** Queries `selector` under `level`, skipping the child subtree already scanned at `prevLevel`. */
export function collectLevelControls(level: Element, selector: string, prevLevel: Element | null): Element[] {
  if (prevLevel === null) return Array.from(level.querySelectorAll(selector));
  const out: Element[] = [];
  for (const child of Array.from(level.children)) {
    if (child === prevLevel) continue;
    if (typeof child.matches === "function" && child.matches(selector)) out.push(child);
    if (typeof child.querySelectorAll === "function") {
      for (const descendant of Array.from(child.querySelectorAll(selector))) out.push(descendant);
    }
  }
  return out;
}
