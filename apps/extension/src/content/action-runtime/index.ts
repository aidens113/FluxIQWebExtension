// The page-side half of action execution. `actions/` decides what each action
// type does; this directory supplies the capabilities it needs -- finding the
// target, judging whether it can be acted on, typing, waiting, reading values,
// and shaping the result the background worker receives.

export { captureSnapshotForResponse } from "./capture-snapshot-for-response";
export { challengeIn, robotCheckIn } from "./challenge-evidence";
export { dispatchClickGesture } from "./click-gesture";
export { actedClock } from "./acted-at";
export { actMarkSender } from "./act-mark";
export { executeAction } from "./execute-action";
export { extractElement } from "./extract";
export { waitUntil } from "./waits";
export { opensElsewhere, watchActionNavigation } from "./navigation-watch";
export { extraPressesMade, noteExtraPress, pressAgain, watchPressAnswered } from "./ignored-press";
export { recordedShadowHosts } from "./recorded-shadow-hosts";
export { actionRefOf, resolveTarget, resolveTargetByRef, TargetResolutionError } from "./resolve-target";
// The assertion's own page reads, shared with the fact check (`../facts/`).
export {
  firstMatch as firstMatchInScope,
  isEnabled as isEnabledControl,
  isInsideClosedContainer,
  isVisible as isVisibleElement,
  readText as readElementText
} from "./assertion-evaluation";
export { readChosenState } from "./checkable-state";
export { actionFailure } from "./results";

export type { ActionResultEvidence } from "./results";
export type { ClickPoint } from "./click-gesture";
export type { ActionabilityRejectionCode, ActionabilityReport } from "./actionability";
export type { AssertionOutcome, AssertionTarget } from "./assertion-evaluation";
export type { CheckableStateOutcome } from "./checkable-state";
export type { DialogControl, ObservedDialog } from "./dialog-control";
export type { ExtractedElementValue } from "./extract";
export type { FileInputOutcome } from "./file-input";
export type { IgnoredPressAnswer, IgnoredPressWatch, PressAnswered, PressSignal } from "./ignored-press";
export type { InPlaceEffect, InPlaceEffectWatch } from "./in-place-effect";
export type { KeyboardCapability, KeyPressOutcome } from "./keyboard";
export type { ActionNavigationWatch } from "./navigation-watch";
export type { RateLimitNotice, RateLimitWatch } from "./rate-limit-notice";
export type { ResolvedTarget } from "./resolve-target";
export type { RobotCheckSighting, RobotCheckWatch } from "./robot-check";
export type { WaitConditionOutcome, WaitConditionRequest } from "./wait-conditions";
