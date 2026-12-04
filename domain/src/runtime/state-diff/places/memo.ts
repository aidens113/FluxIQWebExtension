// The host runtime's memory of the places of its own snapshots (t609).
//
// Core hands `inspectStateDiff` the two snapshot refs it was given, and a ref's
// summary is the page as a model reads it: it is returned to a recovery model
// as `core.state_snapshot`, so it may carry neither a selector nor a page's
// worth of opaque tokens. The places (`./snapshot.ts`) are therefore kept here,
// beside the summaries rather than in them, for the ref Core hands back, one
// memory for each invocation of a run, until the attempt the snapshot bracketed
// is over (`../../state-refs/run-lives.ts`). A ref this memory does not hold --
// one whose attempt is over, one restored from a saved run -- has no places, and
// its diff names none.

import { createWebStateRefMemory, type WebStateRefMemory } from "../../state-refs";
import type { WebStateSnapshotPlaces } from "./snapshot";

export type WebStatePlacesMemo = WebStateRefMemory<WebStateSnapshotPlaces>;

export function createWebStatePlacesMemo(): WebStatePlacesMemo {
  return createWebStateRefMemory<WebStateSnapshotPlaces>();
}
