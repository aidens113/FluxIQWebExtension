export const EVIDENCE_SCHEMA_VERSION = "0.1" as const;
export type EvidenceTrigger = "step.start" | "step.complete" | "gateway.action" | "runtime.dispatch" | "runtime.settle" | "navigation" | "state.change" | "error" | "checkpoint" | "final";
export type EvidenceEvent = {
  schemaVersion: typeof EVIDENCE_SCHEMA_VERSION;
  sequence: number;
  timestamp: string;
  trigger: EvidenceTrigger;
  scenarioStepId?: string;
  correlationId?: string;
  summary: string;
  imageSha256?: string;
  duplicateOfSha256?: string;
  details?: Record<string, unknown>;
};
/**
 * `maxScreenshots` and `maxBytes` of a run that captures every moment its policy schedules: the evidence
 * controller's quota is never reached. A run's evidence is its own directory's, reclaimed by run-artifact cleanup,
 * and identical frames are deduplicated, so no count or byte total stops capture.
 */
export const EVIDENCE_UNCAPPED = Number.MAX_SAFE_INTEGER;
export type EvidencePolicy = {
  screenshots: "none" | "checkpoints" | "events";
  trace: "off" | "failure" | "always";
  video: "off" | "failure" | "always";
  sampleFps: number;
  maxScreenshots: number;
  maxBytes: number;
  reviewRequired: boolean;
};
