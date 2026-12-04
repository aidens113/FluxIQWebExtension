// Where each step of a run found the page, as this host captured it (t786, D3):
// the location a re-run of a stale target's source step must stand on.
//
// Only a location the run itself recorded is used (decision 10): the `from`
// token of a state snapshot this host took for the attempt
// (`../host-runtime.ts`, `{ location }`, written only for an address the
// packet publishes whole). The capture before the step acted is where it ran;
// a later capture of the same attempt fills in only when there was none.
//
// One memory for each invocation of a run (`../state-refs/run-lives.ts`): every
// step of it has its place however long the run is, no other run's attempt of the
// same id is ever read as its own, and all of it goes with the run.

import type { JsonValue } from "fluxiq/core";

/** The before-action capture point, which says where a step ran. */
const BEFORE_ACTION = "before_action";

type Placed = { readonly from?: JsonValue | undefined };

export type WebSourcePlaces = {
  /** Remember where `attemptId` found the page, from the `from` token of the state ref Core is given. */
  keep(attemptId: string, point: string, state: Placed): void;
  /** Where `attemptId` ran, when this host recorded it. */
  of(attemptId: string): string | undefined;
};

export function createWebSourcePlaces(): WebSourcePlaces {
  const placed = new Map<string, string>();
  return {
    keep(attemptId, point, state) {
      const location = locationOf(state);
      if (location === undefined || (point !== BEFORE_ACTION && placed.has(attemptId))) return;
      placed.set(attemptId, location);
    },
    of: (attemptId) => placed.get(attemptId)
  };
}

function locationOf({ from }: Placed): string | undefined {
  return typeof from === "object" && from !== null && !Array.isArray(from) && typeof from.location === "string" && from.location !== "" ? from.location : undefined;
}
