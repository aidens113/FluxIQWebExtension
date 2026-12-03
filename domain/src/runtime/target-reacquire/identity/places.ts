import type { AutomationStudioHostStateSnapshotRef } from "fluxiq/automation";
import { createWebStateRefMemory } from "../../state-refs";
import type { WebTargetCaptureProvenance } from "./provenance";
import type { WebTargetScope } from "./scope";

type State = Pick<AutomationStudioHostStateSnapshotRef, "stateRef" | "stateSnapshotId">;
/** The attempts that began on the capture, each with the whole read of its own child frame when one was made. */
type Attempts = Map<string, { scoped?: { requested: string; provenance: WebTargetCaptureProvenance } }>;
type Captured = { stateSnapshotId: string; provenance: WebTargetCaptureProvenance; attempts: Attempts };

/**
 * Private actual captures and their before-action attempt correlations; no page or target data is retained.
 * Each is held by the state ref Core was given (`../../state-refs/ref-memory.ts`), so a run's every attempt
 * keeps its place however many follow it, and all of them go when Core lets the run's refs go.
 */
export function createWebTargetPlaces() {
  const captures = createWebStateRefMemory<Captured>();
  const actual = (state: State) => {
    const capture = captures.of(state);
    return capture?.stateSnapshotId === state.stateSnapshotId ? capture : undefined;
  };
  return {
    keep(state: State, provenance: WebTargetCaptureProvenance): void {
      captures.keep(state, { stateSnapshotId: state.stateSnapshotId, provenance: provenanceOnly(provenance), attempts: new Map() });
    },
    /** A reused ref grants only the provenance of that exact actual capture. */
    bind(attemptId: string, state: State): void {
      actual(state)?.attempts.set(attemptId, {});
    },
    captured(state: State): WebTargetCaptureProvenance | undefined {
      return actual(state)?.provenance;
    },
    keepScoped(attemptId: string, state: State, requested: WebTargetScope, provenance: WebTargetCaptureProvenance): void {
      const bound = actual(state)?.attempts.get(attemptId);
      if (bound !== undefined) bound.scoped = { requested: scopeKey(requested), provenance: provenanceOnly(provenance) };
    },
    of(previous: { attemptId: string; beforeAction?: AutomationStudioHostStateSnapshotRef }, requested: WebTargetScope): WebTargetCaptureProvenance | undefined {
      const captured = previous.beforeAction === undefined ? undefined : actual(previous.beforeAction);
      const bound = captured?.attempts.get(previous.attemptId);
      if (captured === undefined || bound === undefined) return undefined;
      if (bound.scoped?.requested === scopeKey(requested)) return structuredClone(bound.scoped.provenance);
      const top = captured.provenance;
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
