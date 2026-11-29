import type { JsonObject } from "fluxiq/core";
import type { WebFailedActionResult } from "../action-failure";
import type { WebLlmDatasetCaptureReadPort } from "../dataset-capture";

type ClientActionResult = WebFailedActionResult & { payload?: JsonObject; error?: string };

/** Browser command dispatch and authorized private reads supplied by the trusted host. */
export type WebLlmEvidenceGateway = {
  readDatasetCaptureRecords?: WebLlmDatasetCaptureReadPort;
  eligibleSessionIds(): string[];
  /** Eligible clients that explicitly declare repeating-structure detection. */
  structureDetectionSessionIds?(): string[];
  executeAction(sessionId: string, command: { actionType: string; parameters: JsonObject; metadata: JsonObject; timeoutMs?: number }): Promise<ClientActionResult>;
};
