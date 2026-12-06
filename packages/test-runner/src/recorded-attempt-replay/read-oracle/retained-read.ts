import type { JsonObject } from "fluxiq/core";
import type { WebAutomationActionCommand, WebAutomationActionResult } from "@fluxiq-web-extension/domain/node";
import type { ClientGatewayTraceRecordedPayload } from "fluxiq/client-gateway";
import type { WebPageSnapshot, WebSnapshotPage, WebSnapshotSandboxObservations } from "../../offline-snapshot-page/index.js";

/** What the legacy retained-read harness returned for one recorded read before Core `environmentEvidenceRuntime` replaced it. */
export type RetainedRecordedRead = {
  detection: { resultCode: string | null; handle: string | null; fieldKeys: string[]; itemCount: number | null };
  namedKeys: { named: number; detected: number };
  execution: JsonObject | null;
  itemMatches: boolean | null;
  dynamicContent: boolean | null;
  commands: { actionType: string; status: string }[];
  observations: WebSnapshotSandboxObservations;
};

/**
 * Legacy `web.detect_repeating_structure` / `web.run_node` retained-read replay
 * was retired when web automation moved onto Core's `environmentEvidenceRuntime`.
 */
export async function runRetainedRecordedRead(_input: {
  page: WebSnapshotPage;
  snapshot: WebPageSnapshot;
  scope: { projectId: string; flowId: string };
  call: { callId: string; value: JsonObject };
  control: { action: WebAutomationActionCommand; result: WebAutomationActionResult; observations: WebSnapshotSandboxObservations };
  recordedResult: ClientGatewayTraceRecordedPayload;
}): Promise<RetainedRecordedRead> {
  throw new Error("recorded_oracle_legacy_evidence_runtime_retired");
}
