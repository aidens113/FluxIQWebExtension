// What the host keeps beside a state ref it gave Core: held by the ref itself,
// so it lives exactly as long as Core holds that ref (its run's attempts do),
// and goes with it. Core hands some refs back whole and some as a copy of their
// ids, so a ref is also found by its `stateRef` while the one given is alive.

import { createWebWeakIndex } from "./weak-index";

export type WebStateRef = { readonly stateRef: string };

export type WebStateRefMemory<V> = {
  /** Keep `value` for `ref`, which must be the ref object Core is given. */
  keep(ref: WebStateRef, value: V): void;
  of(ref: WebStateRef | undefined): V | undefined;
  /** Let go of what is kept for `ref` now, before Core lets the ref go. */
  drop(ref: WebStateRef): void;
};

export function createWebStateRefMemory<V>(): WebStateRefMemory<V> {
  const given = createWebWeakIndex<WebStateRef>();
  const kept = new WeakMap<WebStateRef, V>();
  const own = (ref: WebStateRef): WebStateRef | undefined => kept.has(ref) ? ref : given.of(ref.stateRef);
  return {
    keep(ref, value) {
      kept.set(ref, value);
      given.set(ref.stateRef, ref);
    },
    of(ref) {
      const found = ref === undefined ? undefined : own(ref);
      return found === undefined ? undefined : kept.get(found);
    },
    drop(ref) {
      const found = own(ref);
      if (found !== undefined) kept.delete(found);
    }
  };
}
