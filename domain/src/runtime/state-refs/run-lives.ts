// How long the host keeps what it keeps for a run: one life object for each run,
// held strongly from the run's first attempt until Core says the run has ended
// (`runEnded`, t1131 finding 21). Nothing here reads a clock, counts, or waits
// for the collector, and no run ever ends what another keeps.
//
// Within a run the memory stays as small as what can still be asked for. Core
// gives every attempt with its run and the invocation of a graph it belongs to,
// and the attempts of one invocation follow one another, so:
//  - a page (a capture, whole) belongs to the attempt it bracketed. When the next
//    attempt of that invocation begins, the attempt before is over and its pages
//    go, but for the one Core offers the new attempt to begin on, which is the
//    new attempt's own from there. A step that calls another Flow keeps its page
//    however many attempts run inside it: those are another invocation's;
//  - a diffed attempt's pages are asked for once more at most, straight after the
//    diff or by the attempt that begins next, so they go when any other attempt
//    of the run begins;
//  - an attempt of an invocation being begun means every invocation begun inside
//    it is over, with all it kept;
//  - a capture that answers after its attempt is over keeps nothing.

import type { WebStateRef } from "./ref-memory";

/** The invocation of a graph an attempt belongs to, in the run it belongs to. */
export type WebInvocationScope = { readonly runId: string; readonly invocationId: string };

/** One attempt of one run. */
export type WebAttemptScope = WebInvocationScope & { readonly attemptId: string };

export type WebRunLives<Kept> = {
  /** The attempt begins, on `offered` when it is the page the attempt before it ended on. */
  begun(attempt: WebAttemptScope, offered?: WebStateRef): void;
  /** What is kept for the attempt's invocation, while that invocation is not over. */
  of(invocation: WebInvocationScope): Kept | undefined;
  /** `ref` is the attempt's page: where to keep what is kept for it, or nothing when the attempt is over. */
  captured(attempt: WebAttemptScope, ref: WebStateRef): Kept | undefined;
  /** The attempt was diffed. */
  diffed(attempt: WebAttemptScope): void;
  /** The run has ended: everything kept for it goes. */
  ended(runId: string): void;
  /** How many runs, invocations and pages are held now. */
  held(): { runs: number; invocations: number; pages: number };
};

type Attempt = { id: string; pages: Map<string, WebStateRef>; diffed: boolean };
type Invocation<Kept> = { id: string; kept: Kept; attempt?: Attempt };

/** `open` makes what one invocation keeps; `release` lets go of one of its pages. */
export function createWebRunLives<Kept>(open: () => Kept, release: (kept: Kept, ref: WebStateRef) => void): WebRunLives<Kept> {
  // Each run's invocations not yet over, outermost first.
  const runs = new Map<string, Invocation<Kept>[]>();
  const invocationOf = ({ runId, invocationId }: WebInvocationScope) => runs.get(runId)?.find(({ id }) => id === invocationId);
  const attemptOf = (scope: WebAttemptScope) => {
    const invocation = invocationOf(scope);
    return invocation?.attempt?.id === scope.attemptId ? { kept: invocation.kept, attempt: invocation.attempt } : undefined;
  };
  const letGo = ({ kept, attempt }: Invocation<Kept>, offered?: WebStateRef): void => {
    for (const [id, page] of attempt?.pages ?? []) {
      if (id === offered?.stateRef) continue;
      attempt!.pages.delete(id);
      release(kept, page);
    }
  };
  return {
    begun(scope, offered) {
      const invocations = runs.get(scope.runId) ?? [];
      runs.set(scope.runId, invocations);
      const at = invocations.findIndex(({ id }) => id === scope.invocationId);
      if (at >= 0) invocations.length = at + 1;
      const own = at >= 0 ? invocations[at]! : { id: scope.invocationId, kept: open() };
      if (at < 0) invocations.push(own);
      for (const other of invocations) if (other !== own && other.attempt?.diffed) letGo(other);
      letGo(own, offered);
      own.attempt = { id: scope.attemptId, pages: new Map(offered === undefined ? [] : [[offered.stateRef, offered]]), diffed: false };
    },
    of: (scope) => invocationOf(scope)?.kept,
    captured(scope, ref) {
      const found = attemptOf(scope);
      found?.attempt.pages.set(ref.stateRef, ref);
      return found?.kept;
    },
    diffed(scope) {
      const found = attemptOf(scope);
      if (found !== undefined) found.attempt.diffed = true;
    },
    ended(runId) {
      runs.delete(runId);
    },
    held() {
      const invocations = [...runs.values()].flat();
      return { runs: runs.size, invocations: invocations.length, pages: invocations.reduce((sum, { attempt }) => sum + (attempt?.pages.size ?? 0), 0) };
    }
  };
}
