import { styleMemo } from "../style-memo";

type GetComputedStyleFn = (elt: Element, pseudoElt?: string | null) => CSSStyleDeclaration;

type PatchedTarget = {
  readonly obj: Record<string, unknown>;
  readonly descriptor: PropertyDescriptor | undefined;
  readonly hadOwn: boolean;
  readonly original: GetComputedStyleFn;
};

let activeMemo: WeakMap<Element, CSSStyleDeclaration> | undefined;

function patchTarget(
  obj: Record<string, unknown> | null | undefined,
  memo: WeakMap<Element, CSSStyleDeclaration>,
  restores: Array<() => void>
): GetComputedStyleFn | undefined {
  if (!obj) return undefined;
  const current = obj.getComputedStyle;
  if (typeof current !== "function") return undefined;
  const original = current as GetComputedStyleFn;
  const descriptor = Object.getOwnPropertyDescriptor(obj, "getComputedStyle");
  if (descriptor && !descriptor.writable && !descriptor.configurable) return original;
  const hadOwn = descriptor !== undefined;
  const entry: PatchedTarget = { obj, descriptor, hadOwn, original };
  const memoized: GetComputedStyleFn = (element, pseudoElt) => {
    if (pseudoElt != null) return entry.original.call(obj, element, pseudoElt);
    const cached = memo.get(element);
    if (cached !== undefined) return cached;
    const computed = entry.original.call(obj, element);
    memo.set(element, computed);
    return computed;
  };
  try {
    if (hadOwn && descriptor && !descriptor.writable) {
      Object.defineProperty(obj, "getComputedStyle", { value: memoized, configurable: true, writable: true });
    } else {
      obj.getComputedStyle = memoized;
    }
    restores.push(() => {
      if (entry.hadOwn && entry.descriptor) {
        Object.defineProperty(entry.obj, "getComputedStyle", entry.descriptor);
      } else {
        Reflect.deleteProperty(entry.obj, "getComputedStyle");
      }
    });
  } catch {
    return original;
  }
  return original;
}

/**
 * Returns the computed style of `element`, hitting the active capture `WeakMap` memo when present.
 */
export function getCachedComputedStyle(element: Element): CSSStyleDeclaration | undefined {
  if (activeMemo) {
    const cached = activeMemo.get(element);
    if (cached !== undefined) return cached;
  }
  const view = element.ownerDocument?.defaultView ?? (typeof window !== "undefined" ? window : undefined);
  const fn = view?.getComputedStyle ?? (typeof getComputedStyle === "function" ? getComputedStyle : undefined);
  if (typeof fn !== "function") return undefined;
  const computed = fn.call(view ?? globalThis, element);
  activeMemo?.set(element, computed);
  return computed;
}

/**
 * Runs one `environment-view` capture pass with a shared `WeakMap` cache for
 * `getComputedStyle(element)` across `renderedElements`, `layers`, `state`, and `evidence`.
 */
export function withEnvironmentViewStyleMemo<T>(doc: Document, fn: () => T): T {
  return styleMemo.run(() => {
    if (activeMemo) return fn();
    const memo = new WeakMap<Element, CSSStyleDeclaration>();
    const restores: Array<() => void> = [];
    activeMemo = memo;
    patchTarget(globalThis as unknown as Record<string, unknown>, memo, restores);
    const view = doc.defaultView as unknown as Record<string, unknown> | null;
    if (view && view !== (globalThis as unknown as Record<string, unknown>)) {
      patchTarget(view, memo, restores);
    }
    try {
      return fn();
    } finally {
      activeMemo = undefined;
      for (let i = restores.length - 1; i >= 0; i -= 1) {
        restores[i]!();
      }
    }
  });
}
