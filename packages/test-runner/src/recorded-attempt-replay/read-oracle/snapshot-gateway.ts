import { randomUUID } from "node:crypto";
import type { JsonObject } from "fluxiq/core";
import { gatewayActionResultFromBrowserResult, webAutomationActionFromGatewayCommand, type WebAutomationActionCommand } from "@fluxiq-web-extension/domain/node";
import type { WebPageSnapshot, WebSnapshotPage, WebSnapshotPageEvaluation } from "../../offline-snapshot-page/index.js";

/** One command sent through the snapshot gateway, as the domain mapped it, and what the sandbox answered. */
export type RecordedSnapshotCommand = Readonly<{ action: WebAutomationActionCommand; evaluation: WebSnapshotPageEvaluation }>;

export type RecordedSnapshotGateway = Readonly<{
  eligibleSessionIds(): readonly string[];
  structureDetectionSessionIds(): readonly string[];
  executeAction(
    sessionId: string,
    command: { actionType: string; parameters?: JsonObject; metadata?: JsonObject; timeoutMs?: number }
  ): Promise<{ status: string; error?: string | undefined; failure?: unknown }>;
}>;

/**
 * One recorded page as an offline client gateway. Every command sent is mapped by the
 * domain's own gateway mapping and run by the extension's content code over that snapshot, page scripts and network
 * off; the answer is built by the same builder the extension's background answers a live command with. A command the
 * domain rejects is answered as rejected; a snapshot the sandbox cannot run throws, so nothing is invented.
 */
export function recordedSnapshotGateway(input: { page: WebSnapshotPage; snapshot: WebPageSnapshot; sessionId: string }): { gateway: RecordedSnapshotGateway; commands: RecordedSnapshotCommand[] } {
  const commands: RecordedSnapshotCommand[] = [];
  const gateway: RecordedSnapshotGateway = {
    eligibleSessionIds: () => [input.sessionId],
    structureDetectionSessionIds: () => [input.sessionId],
    async executeAction(sessionId, command) {
      if (sessionId !== input.sessionId) throw new Error("recorded_oracle_session_unknown");
      const commandId = randomUUID();
      const action = webAutomationActionFromGatewayCommand({
        commandId,
        actionType: command.actionType,
        parameters: command.parameters ?? {},
        metadata: command.metadata ?? {},
        ...(command.timeoutMs === undefined ? {} : { timeoutMs: command.timeoutMs }),
      });
      if ("status" in action) return { status: action.status, error: action.message, failure: action.failure };
      const evaluation = await input.page.evaluate(input.snapshot, action);
      commands.push({ action, evaluation });
      if (evaluation.status === "unavailable") throw new Error(`recorded_oracle_snapshot_${evaluation.reason}`);
      return gatewayActionResultFromBrowserResult(evaluation.result);
    },
  };
  return { gateway, commands };
}
