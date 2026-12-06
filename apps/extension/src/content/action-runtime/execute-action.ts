// Runs one browser action on this page: the verbs in `actions/`, handed the
// page-side capabilities this directory provides. Every capability is wired
// here and nowhere else, so a verb can only reach the page through something
// this file granted it.
//
// `extractionContinuation` is what the worker sent beside the action when it
// wants a paginated list read to survive a navigation; it changes only the list
// read the verbs are granted (`extraction-continuation.ts`), and the next-page
// move (`extraction/page-advance/continued-move.ts`), from the same member.

import { executeContentAction } from "../actions";
import { contentDatasetCapture } from "../dataset-capture";
import { createWebReadCapture } from "../extraction/read-capture";
import { captureSnapshot } from "../dom-snapshot";
import { describeElement } from "../describe-element";
import { captureEnvironmentView } from "../environment-view";
import type { BrowserActionCommand, BrowserActionResult, DomSnapshot } from "../types";
import { resolveTarget, resolveTargetByRef } from "./resolve-target";
import { extractElement } from "./extract";
import { scrollElementIntoView } from "./scroll-element-into-view";
import { setElementValue } from "./set-element-value";
import { dispatchInputEvents } from "./input-events";
import { checkActionability } from "./actionability";
import { keyboard } from "./keyboard";
import { setCheckedState } from "./checkable-state";
import { detectStructureWhenPresent } from "../extraction";
import { hasResumedPageMove, pageMoveFor } from "../extraction/page-advance";
import { setInputFiles } from "./file-input";
import { dialogControl } from "./dialog-control";
import { evaluateAssertion } from "./assertion-evaluation";
import { waitForCondition } from "./wait-conditions";
import { sightText } from "./text-sighting";
import { watchInPlaceEffect } from "./in-place-effect";
import { watchIgnoredPress, watchPressAnswered } from "./ignored-press";
import { watchPressReadiness } from "./press-readiness";
import { watchRateLimitNotice } from "./rate-limit-notice";
import { watchRobotCheck } from "./robot-check";
import { actionFailure, actionNeedsPerson, actionNotImplemented, actionRateLimited, actionRefusedByPage, actionRejected, actionTimedOut, success } from "./results";
import { listReadFor } from "./extraction-continuation";
import { hoverState } from "./hover-state";
import { actMarkSender } from "./act-mark";
import { workerProgress } from "./progress";
import type { ActionProgressPort } from "../../shared/action-progress";

export async function executeAction(action: BrowserActionCommand, extractionContinuation?: unknown, actMark?: unknown): Promise<BrowserActionResult> {
  // A hover lasts until the next action that acts, as a resting pointer lasts until the hand moves (t903).
  hoverState.releaseFor(action.actionType);
  // What this command waits on, told to the worker by its id until it has its result (t1099).
  const progress = workerProgress(action.commandId);
  try {
    return await executeWithProgress(action, extractionContinuation, actMark, progress);
  } finally {
    progress.close();
  }
}

function executeWithProgress(action: BrowserActionCommand, extractionContinuation: unknown, actMark: unknown, progress: ActionProgressPort): Promise<BrowserActionResult> {
  const access = contentDatasetCapture(action.commandId);
  const skipLegacySnapshot = action.actionType.startsWith("web-automation.");
  return executeContentAction(action, {
    readCapture: access === undefined ? undefined : createWebReadCapture(access),
    captureSnapshot: skipLegacySnapshot ? (() => undefined as unknown as DomSnapshot) : captureSnapshot,
    captureView: (options) => captureEnvironmentView({ ...(typeof action.frameId === "number" ? { frameId: action.frameId } : {}), ...options }),
    resolveTarget,
    resolveRef: resolveTargetByRef,
    describeElement,
    extractElement,
    scrollElementIntoView,
    setElementValue,
    dispatchInputEvents,
    checkActionability,
    keyboard,
    setCheckedState,
    detectStructure: detectStructureWhenPresent,
    extractList: listReadFor(extractionContinuation),
    nextPage: pageMoveFor(extractionContinuation),
    nextPageResumed: hasResumedPageMove(extractionContinuation),
    setInputFiles,
    dialogControl,
    evaluateAssertion,
    waitForCondition,
    sightText: (text) => sightText(text),
    watchInPlaceEffect,
    watchRateLimitNotice: (pressed) => watchRateLimitNotice(pressed, undefined, progress),
    watchRobotCheck: (pressed) => watchRobotCheck(pressed),
    watchIgnoredPress: (pressed) => watchIgnoredPress(pressed),
    watchPressReadiness,
    watchPressAnswered: (pressed) => watchPressAnswered(pressed),
    progress,
    success,
    failure: actionFailure,
    rejected: actionRejected,
    rateLimited: actionRateLimited,
    refusedByPage: actionRefusedByPage,
    needsPerson: actionNeedsPerson,
    timedOut: actionTimedOut,
    notImplemented: actionNotImplemented
  }, actMarkSender(actMark));
}
