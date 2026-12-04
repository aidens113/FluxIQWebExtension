import { webAutomationCheckWaitParameters } from "../../../../actions/check-wait";
import type { WebLlmEvidenceGateway } from "../../capture";
import { present } from "../../present";

/** The gateway every command a build sends goes out through: each is given its check allowance just before it is sent. */
export function webNodeFinalGateway(sessions: WebLlmEvidenceGateway): WebLlmEvidenceGateway {
  return present<WebLlmEvidenceGateway>({
    eligibleSessionIds: () => sessions.eligibleSessionIds(),
    structureDetectionSessionIds: sessions.structureDetectionSessionIds?.bind(sessions),
    readDatasetCaptureRecords: sessions.readDatasetCaptureRecords?.bind(sessions),
    executeAction: (sessionId, command) => sessions.executeAction(sessionId, { ...command, parameters: webAutomationCheckWaitParameters(command.actionType, command.parameters) })
  });
}
