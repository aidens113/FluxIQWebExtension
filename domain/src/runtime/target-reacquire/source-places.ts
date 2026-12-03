// Where each step of a run found the page, as this host captured it (t786, D3):
// the location a re-run of a stale target's source step must stand on.
//
// Only a location the run itself recorded is used (decision 10): the `from`
// token of a state snapshot this host took for the attempt
// (`../host-runtime.ts`, `{ location }`, written only for an address the
// packet publishes whole). The capture before the step acted is where it ran;
// a later capture of the same attempt fills in only when there was none.
//
// The run owns them: an attempt's location is read off the state ref its run
// holds (`../state-refs/weak-index.ts`), so every step of the run has its place
// however long the run is, and they go when the run's attempts do. An attempt id
// names a node and a number, not a run, so an attempt that begins again under
// an id (`begin`) starts with no place: the last run's is never its own.

import type { JsonValue } from "fluxiq/core";
import { createWebWeakIndex, type WebStateRef } from "../state-refs";

/** The before-action capture point, which says where a step ran. */
const BEFORE_ACTION = "before_action";

type Placed = WebStateRef & { readonly from?: JsonValue | undefined };

export type WebSourcePlaces = {
  /** `attemptId` begins: whatever an earlier run's attempt of that id left is not its place. */
  begin(attemptId: string): void;
  /** Remember where `attemptId` found the page, from the `from` token of the state ref Core is given. */
  keep(attemptId: string, point: string, state: Placed): void;
  /** Where `attemptId` ran, when this host recorded it. */
  of(attemptId: string): string | undefined;
};

export function createWebSourcePlaces(): WebSourcePlaces {
  const placed = createWebWeakIndex<Placed>();
  return {
    begin: (attemptId) => placed.delete(attemptId),
    keep(attemptId, point, state) {
      if (locationOf(state) === undefined || (point !== BEFORE_ACTION && placed.of(attemptId) !== undefined)) return;
      placed.set(attemptId, state);
    },
    of(attemptId) {
      const state = placed.of(attemptId);
      return state === undefined ? undefined : locationOf(state);
    }
  };
}

function locationOf({ from }: Placed): string | undefined {
  return typeof from === "object" && from !== null && !Array.isArray(from) && typeof from.location === "string" && from.location !== "" ? from.location : undefined;
}
