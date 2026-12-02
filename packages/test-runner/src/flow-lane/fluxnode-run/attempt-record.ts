type SavedFlow = { flowId: string; flowVersion: number; stepsDigest: string | undefined };

/** One attempt's account: what ran, what it cost in model calls, and whether it ran its predecessor's saved Flow. */
export type LabFluxNodeAttempt = {
  name: string;
  ordinal: number;
  runId: string;
  status: string;
  /** `explored` for a build, `replayed` for a run of the saved Flow as it stood, `repaired` when the run changed it. */
  path: string;
  flowId: string;
  /** Model calls the run made, as Core counted them; a replay of a working Flow makes none. */
  modelCalls: number;
  usd: number;
  durationMs: number;
  outputs: unknown;
  /** The Flow the run left saved. */
  saved: SavedFlow;
  /** The predecessor's saved Flow, for any attempt after the first. */
  predecessor: SavedFlow | null;
  /** `not-applicable` for the first attempt; otherwise whether the run started from exactly the Flow its predecessor saved and replayed it. */
  continuation: "not-applicable" | "proven" | "broken";
  /** Why the run did not achieve, or why its continuation is broken, in plain words. */
  reason?: string;
  /** What Core reported about the offline engine for this run. */
  offline?: { ran: boolean; passed: number; failed: number; notCovered: number; note?: string };
};
