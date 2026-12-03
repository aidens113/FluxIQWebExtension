// When a page the host captured is no longer needed whole: once the attempt it
// bracketed is over.
//
// A whole page held for every snapshot of a long run is memory without end, and
// a fixed number of pages cuts whatever needs an older one: a step that calls
// another Flow is judged on the page it began on, however many steps ran inside
// it. So a page belongs to its attempt. An attempt is over once its diff was
// computed and another attempt begins; the page it ended on passes to that next
// attempt when Core offers it back, and is otherwise over too. An attempt that
// has not been diffed keeps its pages, whatever runs meanwhile; one that never
// is (it was abandoned) gives them up with its refs (`./ref-memory.ts`).

import type { WebStateRef } from "./ref-memory";

export type WebAttemptLife = {
  /** The attempt between these two captures was diffed. */
  diffed(...refs: ReadonlyArray<WebStateRef | undefined>): void;
  /** Another attempt begins, on `offered` when Core gave it the page the last one ended on. */
  begun(offered?: WebStateRef): void;
};

/** `drop` lets go of what is kept for a ref whose attempt is over. */
export function createWebAttemptLife(drop: (ref: WebStateRef) => void): WebAttemptLife {
  const over = new Map<string, WebStateRef>();
  return {
    diffed(...refs) {
      for (const ref of refs) if (ref !== undefined) over.set(ref.stateRef, ref);
    },
    begun(offered) {
      if (offered !== undefined) over.delete(offered.stateRef);
      for (const ref of over.values()) drop(ref);
      over.clear();
    }
  };
}
