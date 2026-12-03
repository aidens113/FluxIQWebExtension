import type { EnvironmentNodeIdentity } from "@fluxiq/contracts/environment-nodes";

/**
 * What a node's id is hashed from: the frame it stands in, what its author named
 * it by, what it is, and what it says. The thresholds are Core's defaults, which
 * are the web resolver's own.
 */
export const webEnvironmentIdentity: EnvironmentNodeIdentity = {
  idFrom: ["frame", "testId", "elementId", "role", "tag", "text"]
};
