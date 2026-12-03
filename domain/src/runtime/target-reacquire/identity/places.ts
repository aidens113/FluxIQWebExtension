import type { AutomationStudioHostStateSnapshotRef } from "fluxiq/automation";
import { createWebStateRefMemory } from "../../state-refs";
import type { WebTargetCaptureProvenance } from "./provenance";
import type { WebTargetScope } from "./scope";

type State = Pick<AutomationStudioHostStateSnapshotRef, "stateRef" | "stateSnapshotId">;
type Captured = { stateSnapshotId: string; provenance: WebTargetCaptureProvenance };
/** What an attempt began on, and the whole read of its own child frame when one was made. */
type Began = Captured & { stateRef: string; scoped?: { requested: string; provenance: WebTargetCaptureProvenance } };

/**
 * Private actual captures and their before-action attempt correlations; no page or target data is retained.
 * One for each invocation of a run (`../../state-refs/run-lives.ts`): a capture stays while its attempt does, an
 * attempt keeps what it began on however many follow it, and all of it goes with the run.
 */
export function createWebTargetPlaces() {
  const captures = createWebStateRefMemory<Captured>();
  const attempts = new Map<string, Began>();
  const actual = (state: State) => {
    const capture = captures.of(state);
    return capture?.stateSnapshotId === state.stateSnapshotId ? capture : undefined;
  };
  const began = (attemptId: string, state: State) => {
    const found = attempts.get(attemptId);
    return found?.stateRef === state.stateRef && found.stateSnapshotId === state.stateSnapshotId ? found : undefined;
  };
  return {
    keep(state: State, provenance: WebTargetCaptureProvenance): void {
      captures.keep(state, { stateSnapshotId: state.stateSnapshotId, provenance: provenanceOnly(provenance) });
    },
    /** The capture's attempt is over: it begins no other attempt. */
    drop: (state: Pick<State, "stateRef">): void => captures.drop(state),
    /** A reused ref grants only the provenance of that exact actual capture. */
    bind(attemptId: string, state: State): void {
      const capture = actual(state);
      if (capture !== undefined) attempts.set(attemptId, { ...capture, stateRef: state.stateRef });
    },
    captured(state: State): WebTargetCaptureProvenance | undefined {
      return actual(state)?.provenance;
    },
    keepScoped(attemptId: string, state: State, requested: WebTargetScope, provenance: WebTargetCaptureProvenance): void {
      const bound = began(attemptId, state);
      if (bound !== undefined) bound.scoped = { requested: scopeKey(requested), provenance: provenanceOnly(provenance) };
    },
    of(previous: { attemptId: string; beforeAction?: AutomationStudioHostStateSnapshotRef }, requested: WebTargetScope): WebTargetCaptureProvenance | undefined {
      const bound = previous.beforeAction === undefined ? undefined : began(previous.attemptId, previous.beforeAction);
      if (bound === undefined) return undefined;
      if (bound.scoped?.requested === scopeKey(requested)) return structuredClone(bound.scoped.provenance);
      const top = bound.provenance;
      if ((requested.browserFrameId ?? 0) !== 0 || requested.browserFrameUrlPath !== undefined || top.scope.browserFrameId !== 0 || (requested.browserTabId !== undefined && requested.browserTabId !== top.scope.browserTabId)) return undefined;
      return structuredClone(top);
    }
  };
}

function provenanceOnly(provenance: WebTargetCaptureProvenance): WebTargetCaptureProvenance {
  return { scope: structuredClone(provenance.scope), coverage: provenance.coverage, includesHidden: provenance.includesHidden };
}

function scopeKey(scope: WebTargetScope): string {
  return `${scope.browserTabId ?? ""}\0${scope.browserFrameId ?? ""}\0${scope.browserFrameUrlPath ?? ""}`;
}
