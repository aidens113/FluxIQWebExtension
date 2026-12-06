import type { EnvironmentActions, EnvironmentDefinition } from "@fluxiq/contracts/environment-nodes";
import { webEnvironmentChangedNothing } from "./changed-nothing";
import { webEnvironmentTracePlace } from "./place";
import { webEnvironmentViewMove } from "./view-move";

export const webEnvironmentTrace: NonNullable<EnvironmentDefinition<EnvironmentActions>["trace"]> = {
  place: webEnvironmentTracePlace,
  viewMove: webEnvironmentViewMove,
  changedNothing: webEnvironmentChangedNothing
};
