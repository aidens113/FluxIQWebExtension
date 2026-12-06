// The result the background worker receives for an action: what happened, the
// post-condition that proves it happened, and -- when it did not -- the closed
// failure code that says why.
//
// Every result carries a validation (decision D4), so an action cannot report
// success without saying what it checked. `success()` takes one as an argument
// rather than defaulting it: a verb that has no post-condition yet has to say
// so in the call, which is what makes the gap visible instead of silent. A
// failed validation is not a successful action -- it becomes a `failed` result
// carrying `OUTPUT_NOT_OBSERVED`, or `STATE_MISMATCH` when the claim that did
// not hold was the Flow's own `web.dom.assert` rather than the verb's.
//
// Every failure record is built by `webAutomationFailureRecord` from a code in
// the domain's closed set (Phase 1.5 step 3). No wire string is written here:
// the code decides the Core category, the retryable flag and the stage, so a
// record assembled at a call site cannot contradict one of Core's consistency
// rules and be dropped whole by its parser -- which loses the failure rather
// than reporting it. `classifyWebAutomationFailure` covers the one case with no
// code known in advance, an action that threw.
//
// A failure also carries the page as it stood at that instant: `buildResult`
// captures a snapshot for every non-succeeded result whether or not snapshot
// capture is on, because the domain builds the sanitized `web-llm-evidence.v1`
// packet from it (Phase 1.5 step 4) and a snapshot taken later, at diagnosis
// time, describes a page that has since moved on.
//
// Some codes are decided from the page rather than from the verb, and they sit
// here because this is the single point every result passes through.
// `authGateFailure` reports AUTH_REQUIRED when the target (or a list read's
// item selector) matched nothing, or a URL claim did not hold, and what is on
// the page is a sign-in wall. `challengeGateFailure` reports
// USER_INTERVENTION_REQUIRED on the same condition when the page is a robot
// check or a code prompt instead. And a target refused as covered or inert
// while a dialog stands over the page is BLOCKED_BY_DIALOG, or
// USER_INTERVENTION_REQUIRED when that dialog asks for what only a person can
// give; `blocking-dialog.ts` draws that line.
//
// What a validation implies for the status is decided in
// `validation-outcome.ts`; this module assembles it with what the page can
// tell us.

import {
  WEB_AUTOMATION_FAILURE_CODES,
  classifyWebAutomationFailure,
  isWebAutomationFailureCode,
  webAutomationClearedCheckWaitValue,
  webAutomationFailureRecord,
  webActionabilityProperty,
  type WebAutomationActionType,
  type WebAutomationClearedCheckWait,
  type WebAutomationFailureCode,
  type WebAutomationTextSighting
} from "@fluxiq-web-extension/domain/client";
import type { EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { captureSettings } from "../capture-settings";
import { captureSnapshot } from "../dom-snapshot";
import type {
  BrowserActionCommand,
  BrowserActionResult,
  BrowserActionTargetResolution,
  BrowserActionValidation,
  DomElementDescriptor,
  DomSnapshot,
  JsonValue
} from "../types";
import type { ActionabilityRejectionCode } from "./actionability";
import { blockingDialog } from "./blocking-dialog";
import { obstructionBehind, rateLimitObstruction } from "./obstruction";
import { noteRefusedControl } from "./recovery";
import { noteUnshownTarget } from "./reveal";
import { challengeIn } from "./challenge-evidence";
import type { RateLimitNotice } from "./rate-limit-notice";
import type { RobotCheckSighting } from "./robot-check";
import { boundValidation, statusForValidation } from "./validation-outcome";

type FailureRecord = NonNullable<BrowserActionResult["failure"]>;

/**
 * What an action observed while it ran, all optional and all independent of
 * whether it passed.
 *
 * `resolution` is the measurement that chose the target, and every verb that
 * resolves one now passes it: `resolveTarget` returns it beside the element, so
 * a *successful* resolution reports its strategy, its candidate count and --
 * when scoring decided it -- its scores, which is what D1 promised for every
 * action result and what a bare `Element` return type quietly withheld. It is
 * absent only where nothing was resolved: a keypress with no named target, an
 * assertion about a selector, a scroll to a position.
 *
 * `extracted` holds only what a read took off the page. `web.dom.extract_list`
 * gives an account of its read beside it on `extraction`: counts, a flag and
 * the declared field keys, never page text (C2). A native dialog handled before
 * the action rides on `dialog`, never on `extracted`.
 */
export type ActionResultEvidence = {
  actionability?: BrowserActionResult["actionability"];
  element?: DomElementDescriptor | undefined;
  snapshot?: DomSnapshot | undefined;
  view?: EnvironmentView | undefined;
  data?: JsonValue | undefined;
  checkWait?: WebAutomationClearedCheckWait | undefined;
  extracted?: JsonValue | undefined;
  datasetCaptures?: BrowserActionResult["datasetCaptures"];
  recordsCapture?: BrowserActionResult["recordsCapture"];
  readPreview?: BrowserActionResult["readPreview"];
  extraction?: BrowserActionResult["extraction"];
  dialog?: BrowserActionResult["dialog"];
  /** A snapshot asked to detect a structure: what it found, or why nothing. Structure only, never a value (D3). */
  structure?: BrowserActionResult["structure"];
  resolution?: BrowserActionTargetResolution | undefined;
  /**
   * A failed text wait's or text assertion's account of the text it wanted:
   * hidden or absent, and the shown text most like it (`text-sighting.ts`).
   * Copied onto the result as `textPresence` and `visibleNear`.
   */
  textSighting?: WebAutomationTextSighting | undefined;
  /**
   * Where the hit test landed on something other than the target, for a target
   * refused as `covered`. It decides what covered it (`blocking-dialog.ts`) and
   * never leaves the page: a point says nothing a snapshot would not.
   */
  blockedAt?: { x: number; y: number } | undefined;
  /**
   * Set by an actionability gate that refused the target before the verb
   * dispatched anything: no gesture, value, key or file reached the page. Read
   * by `actionRejected` alone, which states it on the record as Core's own
   * closed `effect: "unacted"` -- the field Core's parser already admits, where
   * a new key would make it drop the record whole -- so in-page recovery can
   * wait out a control the page disables for a moment
   * (`recovery/fault.ts`) without retrying a verb that had already acted.
   * Never set after a verb acted: a `disabled` from `check.ts` after
   * `setCheckedState`, or `upload.ts` after `setInputFiles`, leaves it out.
   */
  refusedBeforeDispatch?: true | undefined;
  /**
   * Explicit effect override when a caller knows an act may have landed
   * (`"ambiguous"`) or demonstrably did not (`"unacted"`).
   */
  actEffect?: "unacted" | "ambiguous" | undefined;
  /**
   * The refused element itself, for a target refused as `covered` or `hidden`:
   * a dialog that holds it is the one the step is working in, never the one in
   * its way (`blocking-dialog.ts`). For a gate's `disabled`, how it looked is
   * noted for recovery as a fingerprint (`recovery/refused-control.ts`). It
   * never leaves the page: `buildResult` copies only the fields above it by
   * name.
   */
  target?: Element | undefined;
};

/**
 * An action that threw. The thrown value is the only evidence, so it is read
 * for everything it carries.
 *
 * A thrower that already classified itself wins: `resolve-target.ts` raises a
 * `TargetResolutionError` carrying a TARGET_NOT_FOUND or TARGET_AMBIGUOUS
 * record and the resolution that produced it, and both ride onto the result
 * this function returns rather than being flattened into a sentence -- which is
 * what happened before this seam existed, and why a Flow could not tell an
 * ambiguous target from a missing one. Both then leave the browser, by
 * different doors: `runtime/result-mapping.ts` puts the record on the gateway
 * result's own `failure` field, and `webAutomationActionResultPayload` carries
 * the measurement inside the payload as `resolution`. So the scores a Flow
 * reads are fields, not only the prose the record's `expected` and `actual`
 * spell out. The record is read structurally rather than by class, because the
 * code is what has to be trusted and the class may be a bundled copy; a code
 * outside the closed set is not trusted at all.
 * Failing that, the domain's classifier reads the same attachment itself, so
 * this lift is a shortcut rather than a second mechanism; anything else is an
 * action that ran and failed for a reason no code names.
 */
export function actionFailure(action: BrowserActionCommand, error: unknown, startedAt = Date.now(), evidence: ActionResultEvidence = {}): BrowserActionResult {
  const message = error instanceof Error ? error.message : "Action failed.";
  const reported = reportedFailure(error);
  const classified = reported ?? classifyWebAutomationFailure(error, {
    status: "failed",
    actionType: action.actionType as WebAutomationActionType,
    message
  });
  let failure = classified ?? webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.UNKNOWN, { actual: message });
  if (evidence.actEffect !== undefined) failure = { ...failure, effect: evidence.actEffect };
  else if (evidence.refusedBeforeDispatch && failure.effect === undefined) failure = { ...failure, effect: "unacted" };
  const resolution = reportedResolution(error);
  return buildResult(action, startedAt, {
    status: "failed",
    validation: { status: "none", reason: "not-yet-validated" },
    message,
    failure
  }, { ...evidence, ...(resolution ? { resolution } : {}) });
}

/** The failure record a thrower attached, when its code is one the closed set names. */
function reportedFailure(error: unknown): FailureRecord | undefined {
  const failure = property(error, "failure");
  const code = property(failure, "code");
  return isWebAutomationFailureCode(code) ? failure as FailureRecord : undefined;
}

/** The target diagnostics a thrower attached: which strategy was tried, and how many candidates it weighed. */
function reportedResolution(error: unknown): BrowserActionTargetResolution | undefined {
  const resolution = property(error, "resolution");
  if (typeof property(resolution, "strategy") !== "string") return undefined;
  return typeof property(resolution, "candidateCount") === "number" ? resolution as BrowserActionTargetResolution : undefined;
}

function property(value: unknown, name: string): unknown {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>)[name] : undefined;
}

/**
 * The result of an action that ran. `validation` decides the status: a passed
 * or skipped validation succeeds, a failed one reports `failed` with the two
 * values that disagreed.
 *
 * `failureCode` names a failed validation's code when the verb knows more than
 * "the post-condition did not hold": a select asked for an option it does not
 * offer is OPTION_NOT_OFFERED, which is not retryable (t464). Without one the
 * code is the verb's own unobserved output, as below.
 *
 * A failed `web.dom.assert` is STATE_MISMATCH, not OUTPUT_NOT_OBSERVED. The
 * distinction is the whole point of the pair: the assert verb's post-condition
 * is the Flow's claim about the page, so a failure means the page is in a state
 * other than the asserted one, while OUTPUT_NOT_OBSERVED means an action ran
 * without its own effect appearing. A Flow recovers from them differently.
 */
export function success(
  action: BrowserActionCommand,
  startedAt: number,
  message: string,
  validation: BrowserActionValidation,
  evidence: ActionResultEvidence = {},
  failureCode?: WebAutomationFailureCode
): BrowserActionResult {
  const bounded = boundValidation(validation);
  let failure = bounded.status === "failed"
    ? webAutomationFailureRecord(failureCode ?? unobservedOutputCode(action), { expected: bounded.expected, actual: bounded.actual })
    : undefined;
  if (failure !== undefined) {
    if (evidence.actEffect !== undefined) failure = { ...failure, effect: evidence.actEffect };
    else if (evidence.refusedBeforeDispatch && failure.effect === undefined) failure = { ...failure, effect: "unacted" };
  }
  return buildResult(action, startedAt, {
    status: statusForValidation(bounded),
    validation: bounded,
    message,
    failure
  }, evidence);
}

/** The gate's reason word for a control the page will not let anything use yet (`actionability.ts`). */
const DISABLED_REASON = "disabled";

/** The gate's reason word for a target that is there and not shown (`actionability.ts`). */
const HIDDEN_REASON = "hidden";

/**
 * The reasons that are the page's state rather than a refusal anyone decided:
 * the actionability gate's three (`actionability.ts`), each with its code.
 * ACTION_REJECTED is kept for what is refused on purpose. Lane A's run 40
 * (t174) failed playback on a button hidden inside a closed chooser, and Core,
 * told `blocked_by_capability_or_policy`, refused the repair as needing a person.
 *
 * `disabled` and `covered` are TARGET_NOT_ACTIONABLE, Core's `unexpected_state`,
 * which a repair may answer. `hidden` is TARGET_NOT_SHOWN, Core's
 * `target_not_found`: a control nobody can see is a step that is not available,
 * and Core finds the current step by page state for that category alone. Under
 * the shared code a chat card's hidden close button went to the recovery ladder
 * instead (`run-murwdp4f-35f976d2`, t193-1002m R1-C2). Every `hidden` refusal is
 * the gate's, decided before any verb dispatched.
 */
const PAGE_STATE_CODES: Readonly<Record<ActionabilityRejectionCode, WebAutomationFailureCode>> = Object.freeze({
  disabled: WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_ACTIONABLE,
  covered: WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_ACTIONABLE,
  hidden: WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_SHOWN
});

/** The code a refusal's reason word travels under: the page's state where the gate wrote it, otherwise a refusal on purpose. */
function refusalCode(reason: string): WebAutomationFailureCode {
  return Object.hasOwn(PAGE_STATE_CODES, reason) ? PAGE_STATE_CODES[reason as ActionabilityRejectionCode] : WEB_AUTOMATION_FAILURE_CODES.ACTION_REJECTED;
}

/**
 * An action refused before it ran: the target was disabled, hidden, or covered.
 *
 * `reason` is the verb's own word for the refusal -- `disabled`, `covered`,
 * `hidden`, `not_checkable` -- and it travels in the record's `actual`, not in
 * its code. The code is one of three, never one per reason: a reason invented
 * at a call site would be outside the closed set. The gate's own words choose
 * TARGET_NOT_ACTIONABLE or TARGET_NOT_SHOWN (`PAGE_STATE_CODES`); every other
 * reason is ACTION_REJECTED.
 *
 * One refusal is not that failure at all, and it is another place a code is
 * decided from the page rather than from the verb: a target the page will not
 * let anything touch *because a dialog is standing over it*. That is
 * BLOCKED_BY_DIALOG -- the page is in a state the step did not expect, and
 * recovery may answer or close the dialog -- unless the dialog asks for what
 * only a person can give, which is USER_INTERVENTION_REQUIRED. Reporting a
 * dialog as ACTION_REJECTED would tell Core a gate refused the action on
 * purpose (`blocked_by_capability_or_policy`), which no dialog is.
 * `blocking-dialog.ts` draws the line and says what it deliberately does not
 * claim.
 */
export function actionRejected(
  action: BrowserActionCommand,
  startedAt: number,
  reason: string,
  expected: string,
  actual: string,
  evidence: ActionResultEvidence = {}
): BrowserActionResult {
  const validation = boundValidation({ status: "failed", expected, actual });
  const observed = validation.status === "failed" ? validation.actual : actual;
  const dialog = blockingDialog(reason, evidence.blockedAt, evidence.target);
  if (dialog) {
    const isPerson = dialog.kind === "person";
    const code = isPerson
      ? WEB_AUTOMATION_FAILURE_CODES.USER_INTERVENTION_REQUIRED
      : WEB_AUTOMATION_FAILURE_CODES.BLOCKED_BY_DIALOG;
    return withObstruction(buildResult(action, startedAt, {
      status: (isPerson ? "person_needed" : "failed") as BrowserActionResult["status"],
      ...(isPerson ? { personNeeded: true as const } : {}),
      validation,
      message: `Action blocked: ${observed}; ${dialog.sentence}`,
      failure: refusalRecord(code, { expected, actual: `${reason}: ${observed}; ${dialog.sentence}` }, evidence)
    }, evidence), reason, evidence);
  }
  const result = buildResult(action, startedAt, {
    status: "failed",
    validation,
    message: `Action rejected: ${observed}`,
    failure: refusalRecord(refusalCode(reason), { expected, actual: `${reason}: ${observed}` }, evidence)
  }, evidence);
  withObstruction(result, reason, evidence);
  // A control the gate refused as disabled: recovery waits at it only while it
  // shows it is changing, so how it looked is noted beside the result -- as a
  // fingerprint, in this frame, never on the record (`recovery/refused-control.ts`).
  if (evidence.refusedBeforeDispatch && reason === DISABLED_REASON && evidence.target) noteRefusedControl(result, evidence.target);
  // A target refused as not shown: recovery scrolls toward where it would be
  // before the next attempt, as a person would, so a page that draws it once
  // it is scrolled to gets that scroll (`reveal/`). The element is kept beside
  // the result, in this frame, never on the record. A scroll repeats no act,
  // so this does not wait for `refusedBeforeDispatch`.
  if (reason === HIDDEN_REASON && evidence.target) noteUnshownTarget(result, evidence.target);
  return result;
}

/**
 * The result, with the layer behind a `covered` or `hidden` refusal reported as
 * its `obstruction` (CC7): the layer's kind, id and ways out, read here, before
 * the recovery presses anything. Nothing is added when no layer explains it.
 */
function withObstruction(result: BrowserActionResult, reason: string, evidence: ActionResultEvidence): BrowserActionResult {
  const obstruction = obstructionBehind(reason, evidence.blockedAt, evidence.target);
  if (obstruction) result.obstruction = obstruction;
  return result;
}

/**
 * A refusal's record, stating `effect: "unacted"` when the gate refused before
 * the verb dispatched anything.
 *
 * Core's vocabulary already has the word for it: "the producer states the act
 * demonstrably did not happen". `webAutomationFailureRecord` takes the effect
 * from the code's row, and a row cannot know where its refusal was decided --
 * ACTION_REJECTED is written both before a verb acts and after -- so the call
 * site's statement is added here, on the one path that knows. Core's
 * disposition is unchanged by it, because the code stays not retryable and
 * Core refuses on that first; what reads it is `recovery/fault.ts`.
 */
function refusalRecord(
  code: WebAutomationFailureCode,
  comparison: { expected: string; actual: string },
  evidence: ActionResultEvidence
): FailureRecord {
  const record = webAutomationFailureRecord(code, comparison);
  if (evidence.actEffect !== undefined) return { ...record, effect: evidence.actEffect };
  return evidence.refusedBeforeDispatch ? { ...record, effect: "unacted" } : record;
}

/**
 * A press the page refused for going too fast, and said so
 * (`rate-limit-notice.ts`). RATE_LIMITED is retryable and states the act did not
 * happen, and it carries the wait the notice named as `retryAfterMs`, so Core
 * re-runs the node after that wait instead of refusing to repeat a press or
 * reading the refusal as done. The texts say what was concluded, never what the
 * notice wrote. A page that said it was busy (`notice.busy`) is the same
 * refusal for the same reason -- the press was not carried out and may be made
 * again -- and its texts say busy, not too fast.
 */
export function actionRateLimited(
  action: BrowserActionCommand,
  startedAt: number,
  notice: RateLimitNotice,
  evidence: ActionResultEvidence = {}
): BrowserActionResult {
  const expected = "the page accepts the press";
  const wait = notice.retryAfterMs === undefined
    ? "it named no wait"
    : `it asked for a wait, so the press may be made again after ${notice.retryAfterMs} ms`;
  const why = notice.busy ? "a line that it was busy and could not carry the press out" : "a notice that it was refused for going too fast";
  const actual = `the page answered the press ${notice.afterMs} ms after it with ${why}, and confirmed nothing; ${wait}`;
  const validation = boundValidation({ status: "failed", expected, actual });
  const result = buildResult(action, startedAt, {
    status: "failed",
    validation,
    message: notice.busy ? `Action refused by the page for now: it said it was busy; ${wait}.` : `Action refused by the page for going too fast; ${wait}.`,
    failure: webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.RATE_LIMITED, { expected, actual, retryAfterMs: notice.retryAfterMs })
  }, evidence);
  // The refusal is a `rate_limit` obstruction (CC8), with the wait only when the page stated one.
  result.obstruction = rateLimitObstruction(notice.retryAfterMs);
  return result;
}

/**
 * A press the page refused because it needs something first, and said so in a
 * line beside the control (`rate-limit-notice.ts`, `notice.needs`):
 * crossborder's Add to cart with no colour chosen. REFUSED_BY_PAGE is not
 * retryable -- the same press is answered the same way until the page has what
 * it asked for -- and states the act did not happen. The texts say what was
 * concluded, never what the line wrote: the model reads that on the page.
 */
export function actionRefusedByPage(
  action: BrowserActionCommand,
  startedAt: number,
  notice: RateLimitNotice,
  evidence: ActionResultEvidence = {}
): BrowserActionResult {
  const expected = "the page accepts the press";
  const actual = `the page answered the press ${notice.afterMs} ms after it with a line beside the control saying it needs something first, and did nothing`;
  const validation = boundValidation({ status: "failed", expected, actual });
  return buildResult(action, startedAt, {
    status: "failed",
    validation,
    message: "Action refused by the page: it needs something first, which it says beside the control.",
    failure: webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.REFUSED_BY_PAGE, { expected, actual })
  }, evidence);
}

/**
 * A press the page answered with a robot check a person must answer: one only
 * a person can, or one that said it would clear by itself and had not within
 * the wait (`robot-check/robot-check-watch.ts`). USER_INTERVENTION_REQUIRED
 * hands the page to the person. The press was made -- the check is its answer
 * -- so the record says so, and the step stands once the person has answered.
 * The closed word `captcha` leads `actual`, as the worker's landing records
 * do; the texts say what was concluded, never what the check wrote.
 */
export function actionNeedsPerson(
  action: BrowserActionCommand,
  startedAt: number,
  sighting: RobotCheckSighting,
  evidence: ActionResultEvidence = {}
): BrowserActionResult {
  const expected = "the page answers the press";
  const check = sighting.outcome === "not_cleared"
    ? `a robot check that said it would clear by itself and had not after ${sighting.waitedMs} ms`
    : "a robot check that only a person can answer";
  const actual = `the press was made, and ${sighting.afterMs} ms after it the page put up ${check}`;
  return buildResult(action, startedAt, {
    status: "person_needed" as BrowserActionResult["status"],
    personNeeded: true,
    validation: boundValidation({ status: "failed", expected, actual }),
    message: "The press was made and the page put up a robot check, which only a person can answer.",
    failure: webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.USER_INTERVENTION_REQUIRED, { expected, actual: `captcha: ${actual}` })
  }, evidence);
}

/** A wait or an action that ran out of time. The status is `timed_out`, never flattened to `failed`. */
export function actionTimedOut(
  action: BrowserActionCommand,
  startedAt: number,
  message: string,
  validation: BrowserActionValidation,
  evidence: ActionResultEvidence = {}
): BrowserActionResult {
  const bounded = boundValidation(validation);
  return buildResult(action, startedAt, {
    status: "timed_out",
    validation: bounded,
    message,
    failure: webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.TIMEOUT, bounded.status === "none"
      ? { actual: message }
      : { expected: bounded.expected, actual: bounded.actual })
  }, evidence);
}

/** A verb that is registered but not built yet. */
export function actionNotImplemented(action: BrowserActionCommand, startedAt: number, what: string): BrowserActionResult {
  return buildResult(action, startedAt, {
    status: "failed",
    validation: { status: "none", reason: "not-yet-validated" },
    message: `${what} is not implemented yet.`,
    failure: {
      ...webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.NOT_IMPLEMENTED, {
        expected: `${what} to be implemented`,
        actual: "the verb is registered but has no implementation"
      }),
      effect: "unacted"
    }
  }, {});
}

/** A failed assertion is the Flow's claim about the page; every other failed post-condition is the verb's own. */
function unobservedOutputCode(action: BrowserActionCommand): WebAutomationFailureCode {
  return action.actionType === "web.dom.assert"
    ? WEB_AUTOMATION_FAILURE_CODES.STATE_MISMATCH
    : WEB_AUTOMATION_FAILURE_CODES.OUTPUT_NOT_OBSERVED;
}

/**
 * AUTH_REQUIRED, when the page itself explains the failure better than the verb
 * could: what the action looked for is not in this document, and what is here
 * is a sign-in gate. An expired session is the common cause, and it is the one
 * failure a retry can never clear -- Core's `auth_required` asks a person to
 * sign in instead of retrying, so reporting it as a missing target or a bare
 * thrown error leaves the orchestrator retrying a wall.
 *
 * "Not in this document" has two shapes: the element the action named matches
 * nothing, or a `web.dom.assert` URL claim did not hold. For
 * `web.dom.extract_list` the element named is the list's item selector, so an
 * empty list read off a sign-in gate reports the gate rather than
 * OUTPUT_NOT_OBSERVED (decision D4). The URL claim is W19's --
 * a replayed click's recorded landing is checked as a URL, and an expired
 * session leaves the browser on the gate instead. A URL claim that names no URL
 * is a malformed Flow, not a session, so it is left as it was, as is an action
 * that named neither.
 *
 * Both halves are required, because either alone is ordinary: a sign-in form on
 * a page whose target resolved fine is just a page with a sign-in form, and a
 * missing target or a wrong URL with no gate is exactly that. Nothing here reads
 * a field's value; only whether a password control is on the page. The URL
 * record names the claim, never the address the page is at, which on a real
 * sign-in page carries a return path or a token.
 *
 * This is one of the places a code is decided from the page rather than from
 * the verb, which is why it sits at the single point every result passes
 * through rather than in one producer. The others are the dialog rule in
 * `actionRejected` above and `challengeGateFailure` below, and they are
 * ordered: a refusal met by a dialog is settled before the result is built,
 * and this hook and then the challenge hook run over the record either branch
 * produced. AUTH_REQUIRED winning is deliberate -- a page that has become a
 * sign-in gate needs a person to sign in, which is more specific than "a person
 * must act" -- though a refusal and this hook cannot meet in practice, since a
 * target that resolved well enough to be refused is a target this hook's
 * selector condition (nothing matches it) rules out, and a URL claim is never
 * refused.
 */
function authGateFailure(action: BrowserActionCommand, failure: FailureRecord): FailureRecord | undefined {
  const sought = soughtSelector(action);
  const missing = failure.code === WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND || (sought ? selectorMatchesNothing(sought) : false);
  if ((!missing && !namedUrlClaim(action)) || !signInGatePresent()) return undefined;
  const actual = missing ? failure.actual ?? "nothing matched the target" : "the page is not at the URL the Flow claimed";
  const record = webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.AUTH_REQUIRED, {
    expected: failure.expected ?? (missing ? (sought ? `an element matching ${sought}` : "the action's target") : "the page URL the Flow claimed"),
    actual: `${actual}; the document is a sign-in gate, so the session has probably expired`
  });
  return failure.effect === "unacted" ? { ...record, effect: "unacted" } : record;
}

/** The selector whose matching nothing means "not in this document": a list read's item selector, and every other action's target. */
function soughtSelector(action: BrowserActionCommand): string | undefined {
  return action.actionType === "web.dom.extract_list" || action.actionType === "web-automation.read_list"
    ? action.extractList?.item
    : action.selector;
}

/** A `web.dom.assert` URL claim that names a URL; one that failed says the page is not where the Flow expected it. */
function namedUrlClaim(action: BrowserActionCommand): boolean {
  return action.actionType === "web.dom.assert" && action.assert?.kind === "url" && Boolean(action.assert.expected);
}

/**
 * USER_INTERVENTION_REQUIRED, when what the action looked for is not in this
 * document and the document is a challenge only a person can answer: a robot
 * check, or a prompt for a one-time or second-factor code. It is
 * `authGateFailure`'s rule with a different page on the other side of it, and
 * it exists for the same reason: a store that has decided the session is
 * automated answers every address with its challenge, so a replayed step finds
 * nothing it recorded, and reporting that as a missing target sends Core to ask
 * the model -- which is to say, to have a guess typed into the challenge.
 *
 * "Not in this document" is the same test the sign-in rule uses, widened by the
 * resolver's own verdict: a Flow's target need not be a CSS selector, and when
 * the resolver found nothing, nothing was found whatever the selector's syntax.
 * The page is read only for a robot check or a code prompt, and only in what it
 * declares or states in its headings -- or, on a page small enough to be
 * nothing but an interstitial, in all its words (`challenge-evidence.ts`): a
 * card field on a checkout page, or a captcha mentioned in passing, does not
 * make a missing target the person's. A navigation that lands on a robot check
 * is reported by the worker, which asks this frame the same question
 * (`runtime/landed-challenge.ts`).
 *
 * What the original failure said about the act survives the rewrite: one that
 * stated `effect: "unacted"` (never pressed, its target absent because the page
 * was the check) still does, so Core does not read an unpressed control as
 * possibly pressed; nothing is stated where the original stated nothing.
 */
function challengeGateFailure(action: BrowserActionCommand, failure: FailureRecord): FailureRecord | undefined {
  const sought = soughtSelector(action);
  const missing = failure.code === WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND || (sought ? selectorMatchesNothing(sought) : false);
  if (!missing && !namedUrlClaim(action)) return undefined;
  const body = document.body;
  const challenge = body ? challengeIn(body, "page") : undefined;
  if (!challenge) return undefined;
  const what = challenge === "captcha" ? "a robot check" : "a prompt for a verification code";
  const record = webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.USER_INTERVENTION_REQUIRED, {
    expected: failure.expected ?? (missing ? (sought ? `an element matching ${sought}` : "the action's target") : "the page URL the Flow claimed"),
    actual: `${missing ? failure.actual ?? "nothing matched the target" : "the page is not at the URL the Flow claimed"}; the document is ${what}, which only a person can answer`
  });
  return failure.effect === "unacted" ? { ...record, effect: "unacted" } : record;
}

/** True when nothing in this document matches the selector. An unparseable selector is no answer at all, so it says false. */
function selectorMatchesNothing(selector: string): boolean {
  try {
    return document.querySelector(selector) === null;
  } catch {
    return false;
  }
}

/** A rendered password control inside a form: the one page signature a sign-in gate always has. */
function signInGatePresent(): boolean {
  const control = document.querySelector('form input[type="password"], form input[autocomplete="current-password"]');
  return control instanceof HTMLElement && control.getClientRects().length > 0;
}

type ResultCore = Pick<BrowserActionResult, "status" | "validation" | "message"> & {
  failure?: FailureRecord | undefined;
  personNeeded?: true | undefined;
};

function buildResult(
  action: BrowserActionCommand,
  startedAt: number,
  core: ResultCore,
  evidence: ActionResultEvidence
): BrowserActionResult {
  const result = {
    commandId: action.commandId,
    actionType: action.actionType,
    status: core.status,
    validation: core.validation,
    url: location.href,
    title: document.title,
    startedAt,
    finishedAt: Date.now()
  } as BrowserActionResult & { view?: EnvironmentView; data?: JsonValue; personNeeded?: true };
  if (core.message !== undefined) result.message = core.message;
  if (core.failure !== undefined) {
    result.failure = authGateFailure(action, core.failure) ?? challengeGateFailure(action, core.failure) ?? core.failure;
  }
  if (core.personNeeded === true || result.failure?.code === WEB_AUTOMATION_FAILURE_CODES.USER_INTERVENTION_REQUIRED) {
    result.status = "person_needed" as BrowserActionResult["status"];
    result.personNeeded = true;
  }
  const actionability = webActionabilityProperty(evidence);
  if (actionability) result.actionability = actionability;
  if (evidence.element) result.element = evidence.element;
  if (action.visualTarget) result.visualTarget = action.visualTarget;
  // A failure always carries the page it failed on: the domain builds the
  // sanitized failure-evidence packet from this snapshot, and one captured
  // later would describe a page that has moved on.
  const isEnvironmentAction = action.actionType.startsWith("web-automation.");
  const snapshot = evidence.snapshot ?? (!isEnvironmentAction && (captureSettings.snapshots || core.status !== "succeeded") ? captureSnapshot() : undefined);
  if (snapshot) result.snapshot = snapshot;
  if (evidence.view !== undefined) result.view = evidence.view;
  if (evidence.data !== undefined) result.data = evidence.data;
  if (evidence.checkWait !== undefined) {
    const validCheckWait = webAutomationClearedCheckWaitValue(evidence.checkWait);
    if (validCheckWait !== undefined) result.checkWait = validCheckWait;
  }
  if (evidence.extracted !== undefined) result.extracted = evidence.extracted;
  if (evidence.datasetCaptures !== undefined) result.datasetCaptures = evidence.datasetCaptures;
  if (evidence.recordsCapture !== undefined) result.recordsCapture = evidence.recordsCapture;
  if (evidence.readPreview !== undefined) result.readPreview = evidence.readPreview;
  if (evidence.extraction) result.extraction = evidence.extraction;
  if (evidence.dialog) result.dialog = evidence.dialog;
  if (evidence.structure) result.structure = evidence.structure;
  if (evidence.resolution) result.resolution = evidence.resolution;
  if (evidence.textSighting && core.status !== "succeeded") {
    result.textPresence = evidence.textSighting.textPresence;
    result.visibleNear = [...evidence.textSighting.visibleNear];
  }
  return result;
}
