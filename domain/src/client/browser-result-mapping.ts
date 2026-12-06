// The gateway result a content result becomes: the `client.action_result`
// payload the extension's background answers a live command with, and the one
// the offline reevaluator (`runtime/offline-reads/`) answers a changed read
// with, so both are built by the same code. Moved here from the extension's
// `runtime/result-mapping.ts` (t749); every field below was already a domain
// function's.
//
// Generic over the producer's element and snapshot shapes: the extension's
// `BrowserActionResult` binds them to its DOM descriptors, the domain's own
// result to JSON objects, and both are read through the same domain readers.

import type { ClientGatewayActionResult, ClientGatewayReportedActionResult } from "@fluxiq/contracts/client-gateway";
import type { AutomationStudioFailureRecord } from "fluxiq/automation";
import type { JsonObject } from "fluxiq/core";
import { webAutomationClearedCheckWaitValue } from "../actions/cleared-check-wait";
import type { WebAutomationActionResult } from "../actions/types";
import { webAutomationActionTargetFromElement, webAutomationActionVisualTargetFromElement, type WebAutomationElementStateInput } from "./web-state";
import { WEB_AUTOMATION_FAILURE_CODES } from "../runtime/failure";
import { webAutomationActionResultPayload, type WebAutomationActionResultPayloadInput } from "./gateway-mapping";

export type BrowserActionResultInput = WebAutomationActionResultPayloadInput;

/** Refusals decided before acting and target-resolution failures always leave the environment unchanged. */
const PRE_ACT_OR_TARGET_FAILURE_CODES: ReadonlySet<string> = new Set([
  WEB_AUTOMATION_FAILURE_CODES.ACTION_REJECTED,
  WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_ACTIONABLE,
  WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_SHOWN,
  WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND,
  WEB_AUTOMATION_FAILURE_CODES.TARGET_AMBIGUOUS,
  WEB_AUTOMATION_FAILURE_CODES.OPTION_NOT_CHOSEN,
  WEB_AUTOMATION_FAILURE_CODES.BLOCKED_BY_DIALOG,
  WEB_AUTOMATION_FAILURE_CODES.BROWSER_PERMISSION_DENIED,
  WEB_AUTOMATION_FAILURE_CODES.UNSUPPORTED_TYPE,
  WEB_AUTOMATION_FAILURE_CODES.NOT_IMPLEMENTED,
  WEB_AUTOMATION_FAILURE_CODES.INVALID_PARAMETER
]);

export function gatewayActionResultFromBrowserResult(
  result: WebAutomationActionResult<unknown, unknown>,
  source?: { tabId?: number | undefined; frameId?: number | undefined }
): ClientGatewayActionResult;
export function gatewayActionResultFromBrowserResult(
  result: BrowserActionResultInput,
  source?: { tabId?: number | undefined; frameId?: number | undefined }
): ClientGatewayReportedActionResult;
export function gatewayActionResultFromBrowserResult(
  result: BrowserActionResultInput,
  source?: { tabId?: number | undefined; frameId?: number | undefined }
): ClientGatewayReportedActionResult {
  const element = result.element as WebAutomationElementStateInput | undefined;
  const visualTarget = result.visualTarget ?? (element ? webAutomationActionVisualTargetFromElement(element) : undefined);
  const status = result.personNeeded === true || result.status === "person_needed" ? "person_needed" : result.status;
  return compactObject({
    commandId: result.commandId,
    status,
    startedAt: result.startedAt,
    completedAt: result.finishedAt,
    clearedWait: webAutomationClearedCheckWaitValue(result.checkWait),
    message: result.message,
    target: element ? webAutomationActionTargetFromElement(element) as unknown as JsonObject : undefined,
    payload: compactObject({
      ...webAutomationActionResultPayload(result),
      // Worker-owned context, never a field read from the page's result.
      sourceId: browserSourceId(source?.tabId, source?.frameId),
      visualTarget: visualTarget as unknown as JsonObject
    }) as JsonObject,
    // Every status that is not a success carries its message as the error.
    error: status === "succeeded" ? undefined : result.message,
    // Every pre-act refusal and target failure states `effect: "unacted"`; failures
    // where the act may have been made keep `"ambiguous"` or omit `effect`.
    failure: normalizedFailureEffect(result.failure)
  }) as ClientGatewayReportedActionResult;
}

function normalizedFailureEffect(failure: AutomationStudioFailureRecord | undefined): AutomationStudioFailureRecord | undefined {
  if (failure === undefined || failure.effect !== undefined) return failure;
  if (
    failure.stage === "dispatch"
    || failure.stage === "target_resolution"
    || failure.category === "target_not_found"
    || failure.category === "target_ambiguous"
    || PRE_ACT_OR_TARGET_FAILURE_CODES.has(failure.code)
  ) {
    return { ...failure, effect: "unacted" };
  }
  return failure;
}

function browserSourceId(tabId: number | undefined, frameId: number | undefined): string | undefined {
  const frame = frameId ?? 0;
  if (tabId === undefined || !Number.isSafeInteger(tabId) || tabId < 0 || !Number.isSafeInteger(frame) || frame < 0) return undefined;
  return `tab:${tabId}:frame:${frame}`;
}

function compactObject<T extends Record<string, unknown>>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as T;
}
