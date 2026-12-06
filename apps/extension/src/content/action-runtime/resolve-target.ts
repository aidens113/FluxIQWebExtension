// Direct ref-based target resolution (`environment-view/`).
//
// Targets are identified and scored by Core (`defineEnvironment`) and named to
// the client strictly by their environment node `ref` (`<frameId>:<token>`).
// On-page CSS/XPath/fingerprint re-finding and candidate scoring are deleted: a
// missing, malformed, cross-frame, or disconnected `ref` refuses immediately
// with `TARGET_NOT_FOUND` and `effect: "unacted"`.

import {
  WEB_AUTOMATION_FAILURE_CODES,
  webAutomationFailureRecord,
  type WebAutomationFailureCarrier,
  type WebAutomationFailureRecord
} from "@fluxiq-web-extension/domain/client";
import { parseEnvironmentRef, resolveEnvironmentRef } from "../environment-view";
import type { BrowserActionCommand, BrowserActionTargetResolution, BrowserActionTargetStrategy } from "../types";

/** The element an action acts on, with the resolution record for the command result. */
export type ResolvedTarget = {
  element: Element;
  resolution: BrowserActionTargetResolution;
};

/** Thrown when an action target ref cannot be resolved cleanly; carries `effect: "unacted"`. */
export class TargetResolutionError extends Error implements WebAutomationFailureCarrier {
  readonly failure: WebAutomationFailureRecord;
  readonly resolution: BrowserActionTargetResolution;

  constructor(message: string, failure: WebAutomationFailureRecord, resolution: BrowserActionTargetResolution) {
    super(message);
    this.name = "TargetResolutionError";
    this.failure = { ...failure, effect: "unacted" };
    this.resolution = resolution;
  }
}

type RefSourceAction = BrowserActionCommand & {
  readonly target?: { readonly ref?: unknown } | undefined;
  readonly parameters?: Readonly<Record<string, unknown>> | undefined;
  readonly ref?: unknown;
};

/** Reads the environment node `ref` carried on `action`, preferring `preferredKey` when named. */
export function actionRefOf(
  action: BrowserActionCommand,
  preferredKey: "target" | "list" | "control" = "target"
): string | undefined {
  const typed = action as RefSourceAction;
  const params = typed.parameters;
  if (preferredKey === "list") {
    return refValue(params?.list) ?? refValue(typed.target?.ref) ?? refValue(typed.ref);
  }
  if (preferredKey === "control") {
    return refValue(params?.control) ?? refValue(typed.target?.ref) ?? refValue(typed.ref);
  }
  const direct = refValue(typed.target?.ref) ?? refValue(params?.target) ?? refValue(typed.ref);
  if (direct !== undefined) return direct;
  if (action.actionType === "web-automation.read_list") return refValue(params?.list);
  if (action.actionType === "web-automation.next_page") return refValue(params?.control) ?? refValue(params?.list);
  return undefined;
}

/**
 * Resolves `action` strictly via its environment node `ref`.
 * Throws `TargetResolutionError` (`effect: "unacted"`) when the `ref` is
 * absent, malformed, belongs to another frame, or no longer resolves to a live element.
 */
export function resolveTarget(action: BrowserActionCommand): ResolvedTarget {
  return resolveTargetByRef(actionRefOf(action), action.frameId);
}

/** Resolves a specific environment node `ref` to its connected DOM element. */
export function resolveTargetByRef(
  ref: string | undefined,
  expectedFrameId?: number,
  expectedDescription = "an environment node matching ref"
): ResolvedTarget {
  const resolution: BrowserActionTargetResolution = {
    strategy: "ref" as BrowserActionTargetStrategy,
    candidateCount: 0
  };
  if (ref === undefined) {
    throw notFoundError(
      "No target ref was supplied; nothing was acted on.",
      expectedDescription,
      "the command carried no node ref",
      resolution
    );
  }
  const parsed = parseEnvironmentRef(ref);
  if (!parsed) {
    throw notFoundError(
      `Invalid target ref: ${ref}.`,
      expectedDescription,
      `the target ref ${ref} is malformed`,
      resolution
    );
  }
  if (typeof expectedFrameId === "number" && Number.isSafeInteger(expectedFrameId) && parsed.frameId !== expectedFrameId) {
    throw notFoundError(
      `Target ref ${ref} does not belong to frame ${expectedFrameId}.`,
      expectedDescription,
      `the target ref ${ref} belongs to another frame`,
      resolution
    );
  }
  const element = resolveEnvironmentRef(ref);
  if (!element || element.isConnected === false) {
    throw notFoundError(
      `Target ref ${ref} was not found in the current view.`,
      expectedDescription,
      `the node ref ${ref} is missing or disconnected from the document`,
      resolution
    );
  }
  return {
    element,
    resolution: {
      strategy: "ref" as BrowserActionTargetStrategy,
      candidateCount: 1
    }
  };
}

function refValue(value: unknown): string | undefined {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    const nested = (value as { ref?: unknown }).ref;
    if (typeof nested === "string") {
      const trimmed = nested.trim();
      return trimmed.length > 0 ? trimmed : undefined;
    }
  }
  return undefined;
}

function notFoundError(
  message: string,
  expected: string,
  actual: string,
  resolution: BrowserActionTargetResolution
): TargetResolutionError {
  return new TargetResolutionError(
    message,
    {
      ...webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND, { expected, actual }),
      effect: "unacted"
    },
    resolution
  );
}
