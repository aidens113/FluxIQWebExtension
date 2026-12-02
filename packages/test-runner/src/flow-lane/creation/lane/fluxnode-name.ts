/** Core's rule for one dotted part of a FluxNode name: lowercase a-z, 0-9, `_` and `-`, starting and ending with a letter or digit, at most 64 characters. */
const PART_MAX = 64;

function part(text: string): string {
  const cleaned = text.toLowerCase().replace(/[^a-z0-9_-]+/gu, "-").replace(/^[-_]+/u, "").slice(0, PART_MAX).replace(/[-_]+$/u, "");
  return cleaned === "" ? "x" : cleaned;
}

/**
 * The name of the FluxNode a direct (test-only) created-Flow run defines: `lab.<task>.<run>`, in Core's spelling. The
 * run's own id makes it a FluxNode no other run has saved a Flow under, so the first run explores rather than replays.
 */
export function labCreatedFluxNodeName(taskId: string, runId: string): string {
  return ["lab", part(taskId), part(runId)].join(".");
}
