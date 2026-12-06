import { isDeepStrictEqual } from "node:util";
import type { ClientGatewayTraceRecordedPayload, ClientGatewayTraceReevaluationRequest, ClientGatewayTraceReevaluator } from "fluxiq/client-gateway";
import type { JsonObject, JsonValue } from "fluxiq/core";
import { gatewayActionResultFromBrowserResult, webAutomationActionFromGatewayCommand, type WebAutomationActionResult } from "@fluxiq-web-extension/domain/node";
import type { WebPageSnapshot, WebPageSnapshotPart, WebSnapshotPage } from "../../offline-snapshot-page/index.js";

const OBSERVING_ACTION_TYPES: ReadonlySet<string> = new Set([
  "web.dom.extract_list",
  "web.dom.extract",
  "web.dom.capture_snapshot",
  "web.dom.wait_for_text",
  "web.dom.assert",
  "web-automation.read",
  "web-automation.read_list",
  "web-automation.wait_for_text",
]);

export type OfflineReadGatewayCommand = {
  commandId: string;
  actionType: string;
  parameters: JsonObject;
  target?: JsonObject;
  metadata?: JsonObject;
  timeoutMs?: number;
};

export type OfflineReadGatewayResult = ReturnType<typeof gatewayActionResultFromBrowserResult>;

/** Whether changing `fields` on `actionType` can be answered purely from a recorded snapshot. */
export function offlineReadEligible(actionType: string, fields: readonly string[]): boolean {
  return OBSERVING_ACTION_TYPES.has(actionType) && fields.every((field) => field === "parameters" || field.startsWith("parameters."));
}

/** Extracts a gateway command without `lasting` from a trace payload, or `undefined` if redacted/malformed. */
export function offlineReadGatewayCommand(recorded: unknown): OfflineReadGatewayCommand | undefined {
  const command = record(recorded);
  if (!command) return undefined;
  const commandId = typeof command.commandId === "string" && command.commandId !== "" ? command.commandId : undefined;
  const actionType = typeof command.actionType === "string" && command.actionType !== "" ? command.actionType : undefined;
  const parameters = record(command.parameters);
  if (!commandId || !actionType || !parameters) return undefined;
  const target = record(command.target);
  const metadata = record(command.metadata);
  const timeoutMs = typeof command.timeoutMs === "number" && Number.isFinite(command.timeoutMs) ? command.timeoutMs : undefined;
  return {
    commandId,
    actionType,
    parameters: parameters as JsonObject,
    ...(target ? { target: target as JsonObject } : {}),
    ...(metadata ? { metadata: metadata as JsonObject } : {}),
    ...(timeoutMs !== undefined ? { timeoutMs } : {}),
  };
}

/** Rebuilds the recorded `WebPageSnapshot` from a trace reevaluation request's artifacts. */
export async function offlineReadRecordedSnapshot(request: ClientGatewayTraceReevaluationRequest): Promise<WebPageSnapshot | undefined> {
  const recorded = request.recordedResult;
  const trace = record(record(recorded.metadata)?.trace);
  const entries = Array.isArray(trace?.artifacts) ? trace.artifacts.map(record).filter((entry): entry is Record<string, unknown> => entry !== undefined) : [];
  const primaryEntry = entries.find((entry) => entry.role === "primary" && typeof entry.sha256 === "string" && typeof entry.mediaType === "string");
  if (!primaryEntry) return undefined;
  const primaryBytes = await request.readArtifact(primaryEntry.sha256 as string);
  if (primaryBytes === undefined) return undefined;
  const url = typeof primaryEntry.source === "string"
    ? primaryEntry.source
    : (typeof record(recorded.payload)?.url === "string" ? record(recorded.payload)!.url as string : "");
  if (!url) return undefined;
  const primary: WebPageSnapshotPart = {
    role: "primary",
    sha256: primaryEntry.sha256 as string,
    mediaType: primaryEntry.mediaType as string,
    source: typeof primaryEntry.source === "string" ? primaryEntry.source : null,
    bytes: primaryBytes,
  };
  const resources: WebPageSnapshotPart[] = [];
  for (const entry of entries) {
    if (entry.role !== "resource" || typeof entry.sha256 !== "string" || typeof entry.mediaType !== "string") continue;
    const bytes = await request.readArtifact(entry.sha256);
    if (bytes === undefined) continue;
    resources.push({
      role: "resource",
      sha256: entry.sha256,
      mediaType: entry.mediaType,
      source: typeof entry.source === "string" ? entry.source : null,
      bytes,
    });
  }
  const unavailable = typeof trace?.unavailable === "number" && Number.isSafeInteger(trace.unavailable) ? trace.unavailable : 0;
  return { url, primary, resources, unavailable };
}

/** Converts an offline browser evaluation result into the gateway payload shape for comparison. */
export function offlineReadAnsweredResult(
  result: WebAutomationActionResult,
  _recordedResult: ClientGatewayTraceRecordedPayload
): OfflineReadGatewayResult {
  return gatewayActionResultFromBrowserResult(result);
}

/** Checks whether an offline control run reproduced the live recorded result. */
export function offlineReadControlReproduced(
  answered: OfflineReadGatewayResult,
  recordedResult: ClientGatewayTraceRecordedPayload
): boolean {
  if (answered.status !== recordedResult.status) return false;
  const answeredFailure = record(answered.failure)?.code ?? null;
  const recordedFailure = record(recordedResult.failure)?.code ?? null;
  if (answeredFailure !== recordedFailure) return false;
  const answeredPayload = record(answered.payload);
  const recordedPayload = record(recordedResult.payload);
  if (!isDeepStrictEqual(answeredPayload?.extracted, recordedPayload?.extracted)) return false;
  return isDeepStrictEqual(answeredPayload?.value, recordedPayload?.value);
}

/** Projects raw extracted rows to the model-visible relative links + page origin. */
export function offlineReadModelResult(
  actualPayload: unknown,
  _parameters: unknown
): { origin?: string; extracted?: JsonValue } | undefined {
  const payload = record(actualPayload);
  if (!payload) return undefined;
  const base = tryUrl(typeof payload.url === "string" ? payload.url : undefined);
  const rows = Array.isArray(payload.extracted) ? payload.extracted : undefined;
  if (!rows) return undefined;
  let origin: string | undefined;
  const extracted = rows.map((entry) => {
    const row = record(entry);
    if (!row || typeof row.link !== "string" || !base) return entry as JsonValue;
    const resolved = tryUrl(row.link, base);
    if (resolved && resolved.origin === base.origin) {
      origin = base.origin;
      return { ...row, link: `${resolved.pathname}${resolved.search}${resolved.hash}` } as JsonValue;
    }
    return row as JsonValue;
  });
  return { ...(origin ? { origin } : {}), extracted };
}

/** Offline `ClientGatewayTraceReevaluator` backed by `WebSnapshotPage`. */
export function createOfflineReadReevaluator(page: WebSnapshotPage): ClientGatewayTraceReevaluator {
  return {
    async reevaluate(request) {
      if (!offlineReadEligible(request.operation.actionType, request.fields)) {
        return { status: "declined" };
      }
      const command = offlineReadGatewayCommand(request.command);
      if (!command) return { status: "declined" };
      const action = webAutomationActionFromGatewayCommand(command);
      if ("status" in action) return { status: "declined" };
      const snapshot = await offlineReadRecordedSnapshot(request);
      if (!snapshot) return { status: "gap", reason: "snapshot_unavailable", fields: [...request.fields] };
      const evaluation = await page.evaluate(snapshot, action);
      if (evaluation.status === "unavailable") {
        return { status: "gap", reason: "snapshot_unavailable", fields: [...request.fields] };
      }
      const answered = offlineReadAnsweredResult(evaluation.result, request.recordedResult);
      return { status: "answered", result: answered as unknown as ClientGatewayTraceRecordedPayload };
    },
  };
}

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function tryUrl(value: string | undefined, base?: URL): URL | undefined {
  if (!value) return undefined;
  const valid = base ? URL.canParse(value, base) : URL.canParse(value);
  if (!valid) return undefined;
  return base ? new URL(value, base) : new URL(value);
}
