type StyleMemoScope = {
  stylesByView: WeakMap<object, WeakMap<Element, CSSStyleDeclaration | undefined>>;
  withinSensitive: WeakMap<Element, boolean>;
  sensitiveDescendant: WeakMap<Element, boolean>;
  zeroSized: WeakMap<Element, boolean>;
  subtreeHidden: WeakMap<object, WeakMap<Element, boolean>>;
  ownVisibilityHidden: WeakMap<object, WeakMap<Element, boolean>>;
  pairedAriaHidden: WeakMap<Element, boolean>;
  hiddenDescendant: WeakMap<Element, boolean>;
  ariaHiddenDescendant: WeakMap<Element, boolean>;
  openShadowDescendant: WeakMap<Element, boolean>;
  extractionHidden: WeakMap<Element, Map<Element | null, boolean>>;
  selectorCounts: WeakMap<Element, Map<string, number>>;
  selectorElements: WeakMap<Element, Map<string, Element | null>>;
  pathSteps: WeakMap<Element, unknown>;
};

const NO_VIEW = {};
let active: StyleMemoScope | undefined;

function createScope(): StyleMemoScope {
  return {
    stylesByView: new WeakMap(),
    withinSensitive: new WeakMap(),
    sensitiveDescendant: new WeakMap(),
    zeroSized: new WeakMap(),
    subtreeHidden: new WeakMap(),
    ownVisibilityHidden: new WeakMap(),
    pairedAriaHidden: new WeakMap(),
    hiddenDescendant: new WeakMap(),
    ariaHiddenDescendant: new WeakMap(),
    openShadowDescendant: new WeakMap(),
    extractionHidden: new WeakMap(),
    selectorCounts: new WeakMap(),
    selectorElements: new WeakMap(),
    pathSteps: new WeakMap()
  };
}

function viewBool(
  outer: WeakMap<object, WeakMap<Element, boolean>>,
  view: Window | undefined,
  element: Element,
  compute: () => boolean
): boolean {
  if (!active) return compute();
  const key = (view ?? NO_VIEW) as object;
  let inner = outer.get(key);
  if (!inner) {
    inner = new WeakMap();
    outer.set(key, inner);
  }
  const hit = inner.get(element);
  if (hit !== undefined) return hit;
  const value = compute();
  inner.set(element, value);
  return value;
}

function elementBool(
  map: WeakMap<Element, boolean>,
  element: Element,
  compute: () => boolean
): boolean {
  if (!active) return compute();
  const hit = map.get(element);
  if (hit !== undefined) return hit;
  const value = compute();
  map.set(element, value);
  return value;
}

/** Runs synchronous extraction work under one `WeakMap`-backed layout/selector cache; nested calls share the active scope. */
function run<T>(fn: () => T): T {
  if (active) return fn();
  active = createScope();
  try {
    return fn();
  } finally {
    active = undefined;
  }
}

/** Replaces the active scope with empty caches when an action mutates the page mid-read (e.g. text disclosure). */
function invalidate(): void {
  if (active) active = createScope();
}

function computedStyle(element: Element, view: Window | undefined): CSSStyleDeclaration | undefined {
  if (!view || typeof view.getComputedStyle !== "function") return undefined;
  if (!active) return view.getComputedStyle(element);
  let byElement = active.stylesByView.get(view);
  if (!byElement) {
    byElement = new WeakMap();
    active.stylesByView.set(view, byElement);
  }
  if (byElement.has(element)) return byElement.get(element);
  const style = view.getComputedStyle(element);
  byElement.set(element, style);
  return style;
}

function withinSensitiveControl(element: Element, compute: () => boolean): boolean {
  return active ? elementBool(active.withinSensitive, element, compute) : compute();
}

function hasSensitiveDescendant(element: Element, compute: () => boolean): boolean {
  return active ? elementBool(active.sensitiveDescendant, element, compute) : compute();
}

function zeroSizedBox(element: Element, compute: () => boolean): boolean {
  return active ? elementBool(active.zeroSized, element, compute) : compute();
}

function subtreeCssHidden(element: Element, view: Window | undefined, compute: () => boolean): boolean {
  return active ? viewBool(active.subtreeHidden, view, element, compute) : compute();
}

function ownVisibilityHidden(element: Element, view: Window | undefined, compute: () => boolean): boolean {
  return active ? viewBool(active.ownVisibilityHidden, view, element, compute) : compute();
}

function pairedAriaHidden(element: Element, compute: () => boolean): boolean {
  return active ? elementBool(active.pairedAriaHidden, element, compute) : compute();
}

function hasHiddenDescendant(element: Element, compute: () => boolean): boolean {
  return active ? elementBool(active.hiddenDescendant, element, compute) : compute();
}

function hasAriaHiddenDescendant(element: Element, compute: () => boolean): boolean {
  return active ? elementBool(active.ariaHiddenDescendant, element, compute) : compute();
}

function hostsOpenShadowRoot(element: Element, compute: () => boolean): boolean {
  return active ? elementBool(active.openShadowDescendant, element, compute) : compute();
}

function extractionHidden(element: Element, stopAt: Element | undefined, compute: () => boolean): boolean {
  if (!active) return compute();
  const stopKey = stopAt ?? null;
  let byStop = active.extractionHidden.get(element);
  if (!byStop) {
    byStop = new Map();
    active.extractionHidden.set(element, byStop);
  }
  const hit = byStop.get(stopKey);
  if (hit !== undefined) return hit;
  const value = compute();
  byStop.set(stopKey, value);
  return value;
}

function selectorCount(root: Element, selector: string, compute: () => number): number {
  if (!active) return compute();
  let bySelector = active.selectorCounts.get(root);
  if (!bySelector) {
    bySelector = new Map();
    active.selectorCounts.set(root, bySelector);
  }
  const hit = bySelector.get(selector);
  if (hit !== undefined) return hit;
  const count = compute();
  bySelector.set(selector, count);
  return count;
}

function cachedFieldElement(item: Element, key: string, compute: () => Element | null): Element | null {
  if (!active) return compute();
  let byKey = active.selectorElements.get(item);
  if (!byKey) {
    byKey = new Map();
    active.selectorElements.set(item, byKey);
  }
  if (byKey.has(key)) return byKey.get(key)!;
  const found = compute();
  byKey.set(key, found);
  return found;
}

function cachedPathStep<T>(element: Element, compute: () => T): T {
  if (!active) return compute();
  if (active.pathSteps.has(element)) return active.pathSteps.get(element) as T;
  const step = compute();
  active.pathSteps.set(element, step);
  return step;
}

/** Per-pass `WeakMap` memoization for computed styles, visibility, sensitivity, and selector queries during extraction. */
export const styleMemo = {
  run,
  invalidate,
  computedStyle,
  withinSensitiveControl,
  hasSensitiveDescendant,
  zeroSizedBox,
  subtreeCssHidden,
  ownVisibilityHidden,
  pairedAriaHidden,
  hasHiddenDescendant,
  hasAriaHiddenDescendant,
  hostsOpenShadowRoot,
  extractionHidden,
  selectorCount,
  cachedFieldElement,
  cachedPathStep,
  enter(): { dispose(): void } {
    if (active) return { dispose: () => undefined };
    active = createScope();
    return {
      dispose: () => {
        active = undefined;
      }
    };
  }
};
