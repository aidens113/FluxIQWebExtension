// A name for an object somebody else owns. The index never keeps the object: it
// is found by its name while its owner holds it, and its name goes when the
// owner lets it go. Nothing is counted and nothing is evicted.

export type WebWeakIndex<T extends object> = {
  set(name: string, value: T): void;
  of(name: string): T | undefined;
  delete(name: string): void;
};

export function createWebWeakIndex<T extends object>(): WebWeakIndex<T> {
  const named = new Map<string, WeakRef<T>>();
  const released = new FinalizationRegistry<{ name: string; held: WeakRef<T> }>(({ name, held }) => {
    // A name given again meanwhile is the newer object's.
    if (named.get(name) === held) named.delete(name);
  });
  return {
    set(name, value) {
      const held = new WeakRef(value);
      named.set(name, held);
      released.register(value, { name, held });
    },
    of: (name) => named.get(name)?.deref(),
    delete(name) {
      named.delete(name);
    }
  };
}
