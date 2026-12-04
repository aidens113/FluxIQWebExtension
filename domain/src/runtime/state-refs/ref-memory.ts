// What the host keeps beside a state ref it gave Core, held by the host itself
// under the ref's id, so what is kept never depends on the collector (t1131
// finding 21). Core hands some refs back whole and some as a copy of their ids,
// and either finds the value. How long a value is kept is the run's to say
// (`./run-lives.ts`).

export type WebStateRef = { readonly stateRef: string };

export type WebStateRefMemory<V> = {
  keep(ref: WebStateRef, value: V): void;
  of(ref: WebStateRef | undefined): V | undefined;
  /** Let go of what is kept for `ref`. */
  drop(ref: WebStateRef): void;
};

export function createWebStateRefMemory<V>(): WebStateRefMemory<V> {
  const kept = new Map<string, V>();
  return {
    keep(ref, value) {
      kept.set(ref.stateRef, value);
    },
    of: (ref) => ref === undefined ? undefined : kept.get(ref.stateRef),
    drop(ref) {
      kept.delete(ref.stateRef);
    }
  };
}
