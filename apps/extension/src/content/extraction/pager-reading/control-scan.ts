// Fast ancestor-level control scanning and memoized visibility checks for
// pagination detection (`../detect-pagination.ts`). Skipping the previously
// scanned child subtree at each ancestor level ensures every DOM element is
// visited at most once as the search walks outward from a list container.

import { composedParent } from "../../shadow-dom";
import { styleMemo } from "../../style-memo";

const DOCUMENT_FRAGMENT_NODE = 11;

let activeShadowAncestors: ReadonlySet<Element> | undefined;

/** Scopes a precomputed set of elements containing open shadow roots so `collectLevelControls` skips shadow-free subtrees in O(1). */
export function withShadowHostAncestors<T>(ancestors: ReadonlySet<Element>, fn: () => T): T {
  const prev = activeShadowAncestors;
  activeShadowAncestors = ancestors;
  try {
    return fn();
  } finally {
    activeShadowAncestors = prev;
  }
}

/** Returns the active precomputed shadow-host ancestor set, or `undefined` outside a capture. */
export function currentShadowHostAncestors(): ReadonlySet<Element> | undefined {
  return activeShadowAncestors;
}

/** Memoized visibility check walking composed ancestors once per element in `memo`. */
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
    } else {
      const parent = composedParent(control);
      if (parent) hidden = isHiddenControl(parent, memo);
    }
  }
  memo?.set(control, hidden);
  return hidden;
}

/**
 * Queries `selector` under `level` (piercing open shadow roots), skipping the
 * child subtree already scanned at `prevLevel`.
 */
export function collectLevelControls(level: Element, selector: string, prevLevel: Element | null): Element[] {
  const out: Element[] = [];
  const shadowIndex = activeShadowAncestors;
  const mayHaveShadow = shadowIndex === undefined || shadowIndex.has(level);
  if (prevLevel === null) {
    if (typeof level.querySelectorAll === "function") {
      for (const match of Array.from(level.querySelectorAll(selector))) out.push(match);
    }
    if (mayHaveShadow) collectShadowControls(level, selector, out, shadowIndex);
    return out;
  }
  if (mayHaveShadow && level.shadowRoot) {
    collectFromShadowRoot(level.shadowRoot, selector, out, shadowIndex);
  }
  const children = level.children;
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i]!;
    if (child === prevLevel) continue;
    if (matchesAnySelector(child, selector)) out.push(child);
    if (typeof child.querySelectorAll === "function") {
      for (const descendant of Array.from(child.querySelectorAll(selector))) out.push(descendant);
    }
    if (mayHaveShadow && (shadowIndex === undefined || shadowIndex.has(child))) {
      collectShadowControls(child, selector, out, shadowIndex);
    }
  }
  return out;
}

function matchesAnySelector(element: Element, selector: string): boolean {
  if (typeof element.matches !== "function") return false;
  try {
    return element.matches(selector);
  } catch {
    if (!selector.includes(",")) return false;
    return selector.split(",").some((part) => {
      try {
        return element.matches(part.trim());
      } catch {
        return false;
      }
    });
  }
}

function collectShadowControls(
  root: Element,
  selector: string,
  out: Element[],
  shadowIndex: ReadonlySet<Element> | undefined
): void {
  if (shadowIndex !== undefined && !shadowIndex.has(root)) return;
  const stack: Array<Element | ShadowRoot> = [];
  if (root.shadowRoot) stack.push(root.shadowRoot);
  const rootChildren = root.children;
  if (rootChildren) {
    for (let i = rootChildren.length - 1; i >= 0; i -= 1) {
      const child = rootChildren[i]!;
      if (shadowIndex === undefined || shadowIndex.has(child)) stack.push(child);
    }
  }
  drainShadowStack(stack, selector, out, shadowIndex);
}

function collectFromShadowRoot(
  shadowRoot: ShadowRoot,
  selector: string,
  out: Element[],
  shadowIndex: ReadonlySet<Element> | undefined
): void {
  drainShadowStack([shadowRoot], selector, out, shadowIndex);
}

function drainShadowStack(
  stack: Array<Element | ShadowRoot>,
  selector: string,
  out: Element[],
  shadowIndex: ReadonlySet<Element> | undefined
): void {
  while (stack.length > 0) {
    const node = stack.pop()!;
    if (node.nodeType === DOCUMENT_FRAGMENT_NODE && "host" in node) {
      if (typeof node.querySelectorAll === "function") {
        for (const match of Array.from(node.querySelectorAll(selector))) out.push(match);
      }
      const shadowChildren = node.children;
      if (shadowChildren) {
        for (let i = shadowChildren.length - 1; i >= 0; i -= 1) {
          const child = shadowChildren[i]!;
          if (shadowIndex === undefined || shadowIndex.has(child)) stack.push(child);
        }
      }
      continue;
    }
    const element = node as Element;
    if (element.shadowRoot) stack.push(element.shadowRoot);
    const children = element.children;
    if (children) {
      for (let i = children.length - 1; i >= 0; i -= 1) {
        const child = children[i]!;
        if (shadowIndex === undefined || shadowIndex.has(child)) stack.push(child);
      }
    }
  }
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

/** Memoized incremental sibling-branch scan over `level`, skipping `prevLevel` when already visited. */
export function cachedIncrementalControls(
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

/** Memoized predicate returning `true` when `element` sits outside every item in `run` (through composed ancestors). */
export function outsideRunPredicate(run: readonly Element[]): (element: Element) => boolean {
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

/**
 * Digit-labelled controls in one pager slot: the element holding them, and the
 * step from it to each control when every control sits alone in a wrapper of
 * its own (` > li`), or nothing when they are its children.
 */
export type NumberedRun = { controls: Element[]; holder: Element; via: string };

/**
 * The biggest run of digit-labelled controls of one tag and role in one pager
 * slot: the page's own numbered controls, the current page among them however
 * it is styled.
 */
export function numberedControls(
  controls: readonly Element[],
  isDigitControl: (control: Element) => boolean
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
