// The click verb: refuse a target that cannot be clicked, then click it the way
// a person does.
//
// Two things separate this from the `HTMLElement.click()` it replaces. The
// actionability gate means a disabled, hidden, or covered target is refused as
// ACTION_REJECTED with a code, rather than reported as a success that changed
// nothing -- the single most common way a browser automation lies about what it
// did. And the gesture is a pointer and mouse sequence at the hit-tested point,
// pointerover through click, with the focus move a real press performs, rather
// than a bare `click` event: a page that opens its menu on `pointerdown`, or
// that tracks `mousedown` to decide what the click means, never sees a bare
// click at all.
//
// The post-condition is the hit test -- the point that was clicked and what it
// landed on -- unless the page answers the press with a notice that it was
// refused for going too fast. Then the press did land and nothing happened, so
// it fails as `web.action.rate_limited` with the wait the notice named, and
// Core runs the node again after that wait (`action-runtime/rate-limit-notice.ts`).
// Until 2026-09-30 such a press passed on its hit test, and a Flow confirming
// four friend requests on social-network-feed read the refused fourth as done.
// Or unless the page answers with a line in the control's region saying it
// needs something first -- "Please select a Color." -- when the press did
// nothing and fails as `web.action.refused_by_page`, not retryable and never
// pressed again: the same press is answered the same way until the page has
// what it asked for. Until 2026-10-02 crossborder's Add to cart was pressed
// twice and reported done with nothing in the cart (`run-muqk4u32-0b36e58f`).
// Or unless the page answers the press with a robot check drawn in place
// (`action-runtime/robot-check/`): one only a person can answer, or one that
// says it clears by itself and has not within the wait, fails
// USER_INTERVENTION_REQUIRED with the press recorded as made; one that clears
// by itself is waited out, untouched, and the press passes. Nothing is waited
// for unless such a check appears.
// And a press the page ignored outright is made once more. bigbox-retail's
// first add-to-cart press after every load only wakes the page and does
// nothing, and a Flow that reloaded and pressed once did so thirty times
// (`run-munvz5x0-84fa6177`). So the first press is watched, for up to 800 ms,
// for any sign at all that the page answered it -- a request, a change inside
// the control or its section, a navigation, focus moving elsewhere
// (`action-runtime/ignored-press/`) -- and only when none came is the control,
// if it can still be pressed, pressed again at the same point, once, and the
// result says so. Any sign, above all a request, means it is never pressed
// again: a second press on one that did something is a second order.
// A command with no fresh binding and known page work pending keeps this original
// answer watch open until binding/work completion or the command's deadline
// (`action-runtime/press-readiness/`), so hydration cannot waste both presses.
// A request counts from the moment the page begins it, not when its response ends: until
// 2026-10-12 a Confirm whose page awaited a slow server before changing the
// card read as ignored and confirmed one friend request twice in playback
// (`run-mv5jnc5m-a47c3e59`, t465). The press
// made once more is watched the same way, and on a command control -- a
// button, a submit, button or image input, anything that says it is a button,
// and not the one already current or selected -- one the page ignored too is
// not a success: it fails as `output_not_observed`, saying neither press was
// answered. The everything store's buy box only comes alive 1.2 s after its
// page loads, so a press soon after the load is ignored twice, and until
// 2026-10-01 it was reported done with nothing in the cart (lane A, `t174-w34`).
// A press on anything else that changes nothing is what it always was: a text
// box pressed to focus it, a line of text, the tab already selected are pressed
// for no change, and are not failed for it.
// A press the page ignored whose control a layer then covered during the wait
// is not answered by that layer. Until 2026-10-12 it was: bigbox's support card
// opens on a timer three seconds after a product page loads, and an Add to cart
// pressed just before it only woke the page, the card covered the button, and
// the press was reported done with nothing in the cart, in a trial and in
// playback (`run-mv5tusj4-b7ee0630`, t476). Such a press now fails as covered,
// naming the layer, which the in-page recovery closes through its own way out
// before it runs the click again (`action-runtime/recovery/`); that run's press
// is the press made once more, counted against the command
// (`action-runtime/ignored-press/command-presses.ts`), so it is never followed
// by a third, and one the page ignores too fails as above. Only a press with no
// sign at all is read so: one that began a request, or changed its control or
// section, moved focus or navigated, is never pressed again, covered or not.
// A control now disabled or gone, rather than covered, still reads as
// answered, and so does a second cover after the press made once more: a layer
// a press opens itself, with no other sign, is then left open.
// And a press whose only answer was a change in its section that came and went
// is no answer. social-network-feed's Post spins for 450 ms on its first
// press, turns back into Post and posts nothing; only the second press posts.
// The spinner is a sign, so the watch above never pressed again, and trials and
// playback passed the press with nothing posted (`run-mv6v2jh4-69244ffb`). So a
// first press answered only by a change in its section is looked at once more
// (`action-runtime/ignored-press/settled-look.ts`): when, within
// `NO_EFFECT_SETTLE_MS`, the page settled exactly as it was before the press --
// no request, navigation or focus move at any point, nothing outside the
// section, the section's markup and fields the same -- and the command control
// can still be pressed, the press certainly did nothing.
// Such a press is a press the page ignored, and is made once more inside the
// same command (t896), as one with no sign at all is. Until t896 it failed as
// `web.action.no_effect`, `certainNoEffect`, for Core to make once more: every
// replay of a Flow through local-classifieds' radius Apply, which swallows the
// first press after its select changes, then carried a Core retry, and a replay
// that retried a step could not stand on its record (`run-mwazisjn-ab645012`).
// The press made once more is the same one extra press the command allows
// (`ignored-press/press-again.ts`), noted against the command
// (`command-presses.ts`), and is looked at the same way. Answered, it passes.
// Settled exactly as before again, it certainly did nothing either, and fails
// as `web.action.no_effect`, `certainNoEffect` (with nothing but the page's
// notice, as `web.action.page_reported_failure`, the same): Core makes the act
// again under its first attempt and three retries, even a lasting act (t528).
// Each Core attempt is a fresh command, and within one the click presses once
// more only after a certain-nothing verdict, so every press after the first is
// made only when every press before it certainly did nothing. With no sign at
// all it fails as not observed (`output_not_observed`), which is not certain:
// the watch that saw nothing does not look outside the control's section.
// And a press the page answered with nothing but its own notice did not
// happen. Rerun round 4's job trial pressed a save control that showed a busy
// state, reverted, and put a notice in a `role="status"` region; nothing was
// saved, yet the notice was a change outside the section, so the press passed
// and was counted as a landed act (`run-mvgw1854-5d10955b`, t743). The same
// settled look now leaves the page's own notice regions out
// (`action-runtime/ignored-press/live-region.ts`) and answers `"announced"`
// when, apart from a region now holding new words, everything settled exactly
// as before the press: no request, navigation or focus move at any point,
// nothing outside the section but notice regions, the section's markup and
// fields the same. That is as certain as a page settled exactly as it was, so
// such a first press is made once more in the same command too (t898), on any
// control, a command control or not, since the page's notice says it expected
// the press to do something. Until t898 it failed at once as
// `web.action.page_reported_failure` for Core to make again: company-website's
// Show more people swallows the first press after every load with only a
// "loading" notice, and every replay of a Flow through it carried a Core retry.
// The press made once more is the same one extra press, at the same point or
// aimed again, looked at the same way. Answered, it passes. Answered again with
// nothing but a notice, or settled exactly as before, it fails as
// `web.action.page_reported_failure`, unacted and `certainNoEffect`, as the
// first press did before t898: Core makes it again under its first attempt plus
// three retries. With no sign at all it fails as not observed, as above. The
// notice's words are never read: a success is told apart by what comes with it
// -- a request, a lasting change in the control or the page -- which is an
// answer as before.
// A link is held to more than that, because a link states where it
// goes: the click must visibly do what following it would. A navigation that
// begins does, and so does the page's own script taking the click over and
// answering it in place -- moving the address through the history API, or
// changing the content a reader sees, as a filter, a pager or a tab strip does
// (`action-runtime/in-place-effect.ts` says what counts and why). A link whose
// handler swallows the click and does neither is reported as
// `output_not_observed` instead of as a success.
//
// Until 2026-09-17 only the navigation counted, so every script-handled link
// failed: all four company-directory Flows built live that week failed at their
// first click, on a sector link the page had in fact answered by loading the
// filtered rows in place.
//
// The events carry the element's own window as their `view`, so a click inside
// a child frame is dispatched in that frame rather than in the top one. The
// gesture itself is `action-runtime/click-gesture.ts`, shared with the defence
// that presses a blocking dialog's own way out (`action-runtime/interference/`),
// which needs the same press and cannot import a verb.
//
// A press made in place says what it changed about its own control (t787).
// Core learns a Flow step's control is a toggle from the press, and gives the
// step `ensureState` so a run over an item already in the asked state presses
// nothing. Until t787 only a press the build made while exploring said so,
// from the page views around it (`domain/.../press-effect/toggle-signature.ts`),
// and a looped step on a control first pressed by a trial was saved as a plain
// press: its second run flipped every item back (`run-mvskptb1-c9cef4fe`). So
// the control is read just before the press and again once it succeeded, in
// the same shape the `ensureState` match reads (`./toggle-reading.ts`), and the
// domain's own derive says what flipped (`webToggleSignatureOf`). The result
// carries it as `toggle` only when the control is still in the document and the
// page still at the same address; a link's press is not read.
//
// At a humanness above 0 the press is aimed as a person aims it, near the
// target's centre rather than on it (`action-runtime/humanness/aim-press.ts`),
// but only where the gate accepted the centre, only at a point inside the
// target's visible box that the gate's own hit test lands on the same control
// as the centre, and otherwise at the gate's own point. A press made once more
// is aimed again the same way at the target as it then stands, else made at
// the first press's gate point, as at humanness 0. At 0, or with no level, no
// point is drawn and every press is at the gate's point, as always. The robot
// check's wait and every watch window are the same at every level.
//
// On a command Core marked safe (`humannessMisclick`, W2 H4), above humanness
// 0, the press may be preceded by one misclick on an inert point beside the
// target (`action-runtime/humanness/misclick/before.ts`); the press is then the
// one it would have been, or the target is measured again when the misclick
// changed it. Unmarked, or at 0, nothing is awaited and nothing is read.

import { WEB_AUTOMATION_CHECK_WAIT_MS, WEB_AUTOMATION_FAILURE_CODES, webAutomationBaseTimeoutMs, webToggleSignatureOf, webToggleSignatureShown, type WebToggleReading } from "@fluxiq-web-extension/domain/client";
import { dispatchClickGesture, extraPressesMade, noteExtraPress, pressAgain } from "../action-runtime";
import { layerKind, overlaysAt } from "../action-runtime/interference";
import { deepElementFromPoint } from "../selector";
import { composedContains, composedParent } from "../shadow-dom";
import type {
  ActionabilityReport,
  ActionResultEvidence,
  ClickPoint,
  IgnoredPressAnswer,
  IgnoredPressWatch,
  InPlaceEffect,
  InPlaceEffectWatch,
  PressAnswered,
  RateLimitNotice,
  RateLimitWatch,
  RobotCheckSighting,
  RobotCheckWatch
} from "../action-runtime";
import type { BrowserActionCommand, BrowserActionResult, BrowserActionValidation } from "../types";
import { portableActionability } from "../action-runtime/actionability/index";
import { pageWorkBudgetRemainingMs } from "../action-runtime/recovery";
import { aimPress, commandHumanness, misclickBefore, recordHumanness } from "../action-runtime/humanness";
import { toggleReadingOf } from "./toggle-reading";
import type { ContentActionDependencies } from "./types";
import { reportedWait } from "../../shared/action-progress";

/** Where a press made once more is aimed above humanness 0, given the target as it then stands and the gate's answer for it (header). */
type AimAgain = (target: Element, now: Extract<ActionabilityReport, { actionable: true }>) => ClickPoint;

/** A link the click follows: the anchor itself, and the address it names. */
type NavigatingLink = { anchor: Element; href: string };

// The rate-limit, robot-check, and ignored-press window caps; shortened by `timeoutMs`, never lengthened.
const IN_PLACE_WINDOW_MS = 5_000;
const RATE_LIMIT_WINDOW_MS = 500;
const ROBOT_CHECK_WAIT_MS = WEB_AUTOMATION_CHECK_WAIT_MS;
const ROBOT_CHECK_REPLY_MARGIN_MS = 1_000;
const IGNORED_PRESS_WINDOW_MS = 800;
const DOCUMENT_LOAD_HYDRATION_MS = 3_000;
const NO_EFFECT_SETTLE_MS = 1_500;

/** What a press made twice says, in the result's `actual`. A closed phrase: nothing the page wrote is in it. */
const PRESSED_ONCE_MORE = "the page ignored the first press, so it was pressed once more";

/** What a press the page ignored twice says. A closed phrase, as above. */
const IGNORED_TWICE = "the page ignored the first press, so it was pressed once more, and it ignored that press too";

/** What a press made once more after a first press that certainly did nothing says (t896). A closed phrase, as above. */
const PRESSED_AFTER_SETTLED = "the first press changed the page only for a moment and left it exactly as before, so it was pressed once more";

/** What that press says when it too left the page exactly as before. A closed phrase, as above. */
const SETTLED_TWICE = `${PRESSED_AFTER_SETTLED}, and that press too changed the page only for a moment and left it exactly as before: no request, no navigation, no focus move, nothing outside the control's section`;

/** What that press says when the page answered it with nothing but its own notice. A closed phrase, as above. */
const NOTICE_AFTER_SETTLED = `${PRESSED_AFTER_SETTLED}, and the page answered that press with nothing but a notice in one of its own status or alert regions`;

/** What a press made once more says when the page showed no sign of it at all, after what the first press said. A closed phrase, as above. */
const IGNORED_THAT_PRESS = "and it ignored that press: no request, no change inside the control or its section, no navigation and no focus move";

/** What a press made once more after a first press the page answered with nothing but its own notice says (t898). A closed phrase, as above. */
const PRESSED_AFTER_NOTICE = "the page answered the first press with nothing but a notice in one of its own status or alert regions and left everything else exactly as before, so it was pressed once more";

/** What that press says when the page answered it with nothing but a notice too. A closed phrase, as above. */
const NOTICE_TWICE = `${PRESSED_AFTER_NOTICE}, and the page answered that press too with nothing but a notice in one of its own status or alert regions; the control can still be pressed`;

/** What that press says when it left the page exactly as before, its notice regions aside. A closed phrase, as above. */
const NOTICE_THEN_SETTLED = `${PRESSED_AFTER_NOTICE}, and that press too left the page exactly as before, its notice regions aside: no request, no navigation, no focus move, nothing outside the control's section; the control can still be pressed`;

/** What a cover refused after a press the page ignored says, after the layer the gate named. A closed phrase, as above. */
const COVERED_AFTER_IGNORED = "the page ignored the press, and this layer covered the control during the wait, so the press is made once more once the layer is closed";

/** What the press made once more after that layer was closed says. A closed phrase, as above. */
const PRESSED_AFTER_COVER = "the page ignored the first press and a layer then covered the control, so the layer was closed and it was pressed once more";

/** What that press says when the page ignored it too. A closed phrase, as above. */
const IGNORED_AFTER_COVER = `${PRESSED_AFTER_COVER}, and it ignored that press too`;

/** What one press on a control that is not a link was seen to bring. */
type PressOutcome = {
  /** Whether the click's default action was allowed to run. */
  accepted: boolean;
  /** A notice that the page refused the press for going too fast. */
  refused: RateLimitNotice | undefined;
  /** A robot check the press put up. */
  sighting: RobotCheckSighting | undefined;
  /** What the page did at all: on a first press, whether to press once more; on that second press, whether either was answered. */
  answer: IgnoredPressAnswer | undefined;
  /** A press answered only by a change in its section, after which the page settled exactly as it was (t517), on a command control. */
  settledUnchanged: boolean;
  /** The same on any control: read only of a press made once more after a first press answered by nothing but a notice (t898). */
  settledAsBefore: boolean;
  /** A first press after which the page settled exactly as it was but for a notice in one of its own notice regions (t743). */
  noticeOnly: boolean;
};

export async function clickAction(action: BrowserActionCommand, deps: ContentActionDependencies, startedAt: number): Promise<BrowserActionResult> {
  const { element, resolution } = deps.resolveTarget(action);
  // Above humanness 0 every result says so (`recordHumanness`); at 0 it is returned as it was.
  const human = commandHumanness(action);
  let aimedPoint = false;
  let misclickAt: { x: number; y: number } | undefined;
  const mark = <R extends object>(result: R): R => recordHumanness(result, human, aimedPoint, misclickAt);
  let measured: ActionabilityReport | undefined;
  const measure = (): ActionabilityReport => (measured = deps.checkActionability(liveTarget(element, action, deps)));
  const evidence = (): ActionResultEvidence => ({
    ...(measured ? { actionability: portableActionability(measured) } : {}),
    element: deps.describeElement(element),
    snapshot: deps.captureSnapshot(),
    resolution
  });

  // A target that already shows the state this press is meant to bring is not pressed: a toggle step is safe to run again (t775).
  if (action.ensureState && webToggleSignatureShown(action.ensureState, toggleReadingOf(element, deps.describeElement(element)))) {
    return mark(alreadyInState(action, deps, startedAt, evidence()));
  }

  const rawGate = measure();
  const gate = rawGate.actionable ? rawGate : (reAimCoveredTarget(element, rawGate) ?? rawGate);
  if (gate !== rawGate) measured = gate;
  if (!gate.actionable) {
    return mark(deps.rejected(action, startedAt, gate.code, "a target that can be clicked", gate.detail, { ...evidence(), blockedAt: gate.point, target: element, refusedBeforeDispatch: true }));
  }
  // Above humanness 0, aimed near the centre where the gate accepts it (header); at 0, the gate's point.
  const aimedReport = human ? aimPress(element, gate, human) : undefined;
  const aimed = aimedReport ?? gate;
  aimedPoint = aimedReport !== undefined;
  // On a marked command, perhaps one misclick beside the target first; measured again if it changed anything (header).
  const misclick = human && action.humannessMisclick === true ? await misclickBefore(element, action, startedAt, (point) => (misclickAt = point)) : "none";
  const report = misclick === "moved" ? measure() : aimed;
  if (misclick === "moved") aimedPoint = false;
  if (!report.actionable) {
    return mark(deps.rejected(action, startedAt, report.code, "a target that can be clicked", report.detail, { ...evidence(), blockedAt: report.point, target: element, refusedBeforeDispatch: true }));
  }
  const aimAgain: AimAgain | undefined = human ? (target, now) => aimPress(target, now, human)?.point ?? gate.point : undefined;

  const link = navigatingLink(element);
  if (!link) {
    // What the press changes about its own control, read around it (header, t787).
    const before = toggleReadingOf(element, deps.describeElement(element));
    const address = element.ownerDocument.location.href;
    return mark(withToggle(await pressInPlace(element, report, action, deps, startedAt, evidence, measure, aimAgain), { element, before, address, deps }));
  }

  const document = element.ownerDocument;
  const before = document.location.href;
  // Started at the press rather than before the hover, so that what hovering
  // the link does on its own is not taken for what the click did.
  let watch: InPlaceEffectWatch | undefined;
  try {
    const accepted = dispatchClickGesture(element, report.point, () => {
      watch = deps.watchInPlaceEffect(link.anchor);
    });
    const after = document.location.href;
    const validation = await linkValidation(link.href, before, after, accepted, watch, inPlaceWindowMs(action));
    return mark(deps.success(action, startedAt, "Element clicked.", validation, evidence()));
  } finally {
    watch?.stop();
  }
}

/**
 * `result` with what the press changed about its own control (header, t787):
 * only on a press that succeeded, on a control still in the document, on a
 * page still at the address it was pressed at.
 */
function withToggle(result: BrowserActionResult, around: { element: Element; before: WebToggleReading; address: string; deps: ContentActionDependencies }): BrowserActionResult {
  const { element, before, address, deps } = around;
  if (result.status !== "succeeded" || result.failure !== undefined || element.isConnected === false || element.ownerDocument.location.href !== address) return result;
  const after = toggleReadingOf(element, deps.describeElement(element));
  const toggle = webToggleSignatureOf(before, after);
  const toggleBefore = webToggleSignatureOf(after, before);
  return toggle === undefined ? result : { ...result, toggle, ...(toggleBefore ? { toggleBefore } : {}) };
}

/** A press on a control that is not a link, with every answer the page can give it (header). */
async function pressInPlace(
  element: Element,
  report: Extract<ActionabilityReport, { actionable: true }>,
  action: BrowserActionCommand,
  deps: ContentActionDependencies,
  startedAt: number,
  evidence: () => ActionResultEvidence,
  measure: () => ActionabilityReport,
  aimAgain?: AimAgain
): Promise<BrowserActionResult> {
  // An earlier attempt of this command was a press the page ignored and a
  // layer then covered: this press, made after the layer was closed, is the
  // press made once more (`action-runtime/ignored-press/command-presses.ts`).
  const extra = extraPressesMade(action);
  const again = extra > 0 ? PRESSED_AFTER_COVER : undefined;
  const first = await press(element, report.point, action, deps, startedAt, extra === 0);
  // Before the ignored-press rule: a page that wrote its refusal outside the
  // control's section is a press the watch saw no sign of, and is never pressed again.
  if (first.refused) return refusal(action, deps, startedAt, first.refused, evidence());
  if (first.sighting && first.sighting.outcome !== "cleared") return deps.needsPerson(action, startedAt, first.sighting, evidence());
  if (first.answer?.readinessTimedOut) {
    return deps.timedOut(action, startedAt, "The unanswered press outlasted the command while page work remained pending.", {
      status: "failed", expected: "the page answers the press", actual: "the first press was unanswered and no fresh binding was observed while page work remained pending; no further press was made"
    }, evidence());
  }
  // A change that came and went, and a page settled exactly as it was (t896), or so but for the page's own notice
  // (t743, t898): certainly nothing, so a press the page ignored, made once more below like one with no sign at all.
  // Only a command's first press is looked at, so this is never the press made once more after a layer was closed.
  const settled = first.settledUnchanged || first.noticeOnly;
  // A robot check that came and went was an answer; so is any sign the watch saw, unless the settled look found it came to nothing.
  if (!settled && (first.sighting || !first.answer || first.answer.seen.length > 0)) {
    const checkEvidence = first.sighting ? { ...evidence(), checkWait: { waitedMs: first.sighting.waitedMs } } : evidence();
    return deps.success(action, startedAt, "Element clicked.", hitTestValidation(report.detail, first.accepted, first.sighting, again), checkEvidence);
  }
  if (!pressAgain(settled ? [] : first.answer?.seen ?? [], extra)) {
    // The press made once more, after the layer was closed, was ignored too.
    // A control now covered, disabled or gone reads as answered, as below.
    if (expectsAnswer(element) && measure().actionable) {
      return deps.success(action, startedAt, "Element clicked.", ignoredTwiceValidation(report.detail, first.accepted, IGNORED_AFTER_COVER), evidence());
    }
    const checkEvidence = first.sighting ? { ...evidence(), checkWait: { waitedMs: first.sighting.waitedMs } } : evidence();
    return deps.success(action, startedAt, "Element clicked.", hitTestValidation(report.detail, first.accepted, first.sighting, again), checkEvidence);
  }
  // The page did nothing at all. The control is pressed once more at the same
  // point, but only while it can still be pressed. One now disabled or gone
  // was answered after all, by whatever removed it. One now covered was not:
  // the press was made and something covered it during the wait, so refuse
  // with ambiguous effect rather than auto-dismissing layers or pretending unacted.
  const now = measure();
  if (!now.actionable) {
    if (now.code === "covered") {
      noteExtraPress(action);
      return deps.rejected(action, startedAt, now.code, "the page answers the press", `${now.detail}; ${COVERED_AFTER_IGNORED}`, { ...evidence(), blockedAt: now.point, target: element, actEffect: "ambiguous" });
    }
    const checkEvidence = first.sighting ? { ...evidence(), checkWait: { waitedMs: first.sighting.waitedMs } } : evidence();
    return deps.success(action, startedAt, "Element clicked.", hitTestValidation(report.detail, first.accepted, first.sighting), checkEvidence);
  }
  // The command's one extra press, counted before it is made, so no later attempt of this command makes another.
  noteExtraPress(action);
  // After a first press that came to nothing, this one is looked at the same way: a second change that came and
  // went is no more an answer than the first was.
  const target = liveTarget(element, action, deps);
  // Told as a retry for a press the page ignored, once its watch has run long enough to notice (t1099).
  const second = await reportedWait(deps.progress, "retrying", "ignored_press", () => press(target, aimAgain ? aimAgain(target, now) : report.point, action, deps, startedAt, settled));
  if (second.refused) return refusal(action, deps, startedAt, second.refused, evidence());
  if (second.sighting && second.sighting.outcome !== "cleared") return deps.needsPerson(action, startedAt, second.sighting, evidence());
  const secondCheckEvidence = second.sighting ? { ...evidence(), checkWait: { waitedMs: second.sighting.waitedMs } } : evidence();
  if (settled) return afterSettled(second, first.noticeOnly, element, report, action, deps, startedAt, () => secondCheckEvidence, measure);
  if (!second.sighting && second.answer && second.answer.seen.length === 0 && expectsAnswer(element)) {
    return deps.success(action, startedAt, "Element clicked.", ignoredTwiceValidation(report.detail, second.accepted), secondCheckEvidence);
  }
  return deps.success(action, startedAt, "Element clicked.", hitTestValidation(report.detail, second.accepted, second.sighting, PRESSED_ONCE_MORE), secondCheckEvidence);
}

/**
 * The press made once more after a first press that certainly did nothing (header, t896). Answered, it passes.
 * Settled exactly as before again, it fails as `web.action.no_effect`; answered with nothing but the page's
 * notice, as `web.action.page_reported_failure`: both certain, so Core makes the act again under its first
 * attempt and three retries (t528), each attempt a fresh command that presses at most twice, every press after a
 * certain-nothing verdict. With no sign at all it fails as not observed, which is not certain: the watch that saw
 * nothing does not look outside the control's section. A control now covered, disabled or gone reads as
 * answered, as after any press made once more.
 *
 * After a first press the page answered with nothing but its own notice (`noticeFirst`, t898), a second press
 * answered with nothing but a notice again, or that left the page exactly as before on any control, fails as
 * `web.action.page_reported_failure`, the failure that first press itself was until t898.
 */
function afterSettled(
  second: PressOutcome,
  noticeFirst: boolean,
  element: Element,
  report: Extract<ActionabilityReport, { actionable: true }>,
  action: BrowserActionCommand,
  deps: ContentActionDependencies,
  startedAt: number,
  evidence: () => ActionResultEvidence,
  measure: () => ActionabilityReport
): BrowserActionResult {
  const firstSaid = noticeFirst ? PRESSED_AFTER_NOTICE : PRESSED_AFTER_SETTLED;
  // Certainly nothing again: Core makes the act again under its first attempt and three retries (t528).
  const certain = noticeFirst
    ? second.noticeOnly ? { said: NOTICE_TWICE, code: WEB_AUTOMATION_FAILURE_CODES.PAGE_REPORTED_FAILURE }
      : second.settledAsBefore ? { said: NOTICE_THEN_SETTLED, code: WEB_AUTOMATION_FAILURE_CODES.PAGE_REPORTED_FAILURE }
      : undefined
    : second.settledUnchanged ? { said: SETTLED_TWICE, code: WEB_AUTOMATION_FAILURE_CODES.NO_EFFECT }
    : second.noticeOnly ? { said: NOTICE_AFTER_SETTLED, code: WEB_AUTOMATION_FAILURE_CODES.PAGE_REPORTED_FAILURE }
    : undefined;
  // No sign at all is not certain: the watch that saw nothing does not look outside the control's section.
  const unanswered = certain?.said ?? (!second.sighting && second.answer && second.answer.seen.length === 0 ? `${firstSaid}, ${IGNORED_THAT_PRESS}` : undefined);
  if (unanswered && measure().actionable) {
    return deps.success(action, startedAt, "Element clicked.", unansweredValidation(report.detail, second.accepted, unanswered), evidence(), certain?.code);
  }
  return deps.success(action, startedAt, "Element clicked.", hitTestValidation(report.detail, second.accepted, second.sighting, firstSaid), evidence());
}

/**
 * The control a press is judged and pressed by: the pressed one while it is in
 * the page; else the one the command names now, found again by its recorded
 * identity, as when a widget swaps its button for an identical copy and ignores
 * the first press after a change (t878, run-mw4foote-9cbea70e); else the pressed
 * one, gone. Measuring the detached control read "hidden", and a press that did
 * nothing passed as answered by whatever removed it.
 */
function liveTarget(element: Element, action: BrowserActionCommand, deps: ContentActionDependencies): Element {
  if (element.isConnected !== false) return element;
  try {
    const again = deps.resolveTarget(action).element;
    return again.isConnected === false ? element : again;
  } catch {
    return element;
  }
}

/**
 * A press the page refused in words: as needing something first, which the
 * same press cannot change (REFUSED_BY_PAGE, not retryable), or as too fast or
 * busy, which a press after a wait may (RATE_LIMITED).
 */
function refusal(action: BrowserActionCommand, deps: ContentActionDependencies, startedAt: number, notice: RateLimitNotice, evidence: ActionResultEvidence): BrowserActionResult {
  return notice.needs ? deps.refusedByPage(action, startedAt, notice, evidence) : deps.rateLimited(action, startedAt, notice, evidence);
}

/**
 * The link this click navigates through, if any. `closest` rather than the
 * element itself because a click nearly always lands on the text or icon inside
 * the anchor; a `javascript:` href names no destination, so it is not held to
 * one.
 */
function navigatingLink(element: Element): NavigatingLink | undefined {
  const anchor = element.closest("a[href]") as (Element & { href?: string; protocol?: string }) | null;
  if (!anchor || typeof anchor.href !== "string" || !anchor.href) return undefined;
  if (anchor.protocol === "javascript:") return undefined;
  return { anchor, href: anchor.href };
}

/**
 * Presses a control that is not a link once, with the watches started between
 * the hover and the press so that nothing already on the page is taken for its
 * answer. They read the same window and end on their own signals, so an
 * ordinary press waits no longer than its answer takes; only a robot check the
 * press puts up is followed past it. Both presses are watched for any answer;
 * the second is never followed by a third. `lookAgain` is set on a command's
 * first press, and on the press made once more after a first press that came
 * to nothing (t896): one answered by nothing but a change in its section is
 * then given `NO_EFFECT_SETTLE_MS` to settle back -- read as certainly nothing
 * only on a command control, and as nothing but the page's notice on any (t743).
 */
async function press(
  element: Element,
  point: ClickPoint,
  action: BrowserActionCommand,
  deps: ContentActionDependencies,
  startedAt: number,
  lookAgain: boolean
): Promise<PressOutcome> {
  // Assigned inside the gesture's callback, which control flow cannot see.
  let notice = undefined as RateLimitWatch | undefined;
  let check = undefined as RobotCheckWatch | undefined;
  let ignored = undefined as IgnoredPressWatch | undefined;
  // Whether the server has answered every request the press began, which closes
  // the notice and check windows as their end does (task speed S10).
  let served = undefined as PressAnswered | undefined;
  const readiness = lookAgain && expectsAnswer(element) ? deps.watchPressReadiness?.(element) : undefined;
  const docHydrating = lookAgain && expectsAnswer(element) && scriptDrivenButton(element) && isDocumentLoading(element);
  const loadDeadline = docHydrating ? Date.now() + DOCUMENT_LOAD_HYDRATION_MS : 0;
  const pressReadiness = readiness || docHydrating
    ? {
        pending: () => (readiness?.pending() ?? false)
          || (docHydrating && element.isConnected !== false && isDocumentLoading(element) && Date.now() < loadDeadline),
        remainingMs: () => pageWorkBudgetRemainingMs(action, startedAt, Date.now())
      }
    : undefined;
  try {
    const accepted = dispatchClickGesture(element, point, () => {
      notice = deps.watchRateLimitNotice(element);
      check = deps.watchRobotCheck(element);
      ignored = deps.watchIgnoredPress(element);
      served = deps.watchPressAnswered?.(element);
    });
    const windowMs = rateLimitWindowMs(action);
    const [refused, sighting, answer] = await Promise.all([
      notice ? notice.settle(windowMs, served) : undefined,
      check ? check.settle(windowMs, robotCheckWaitMs(action, startedAt), served) : undefined,
      ignored ? ignored.settle(windowWithin(action, IGNORED_PRESS_WINDOW_MS), pressReadiness) : undefined
    ]);
    const changedOnly = answer !== undefined && answer.seen.length === 1 && answer.seen[0] === "change";
    // Looked at on any control, since a notice may answer one that is not a
    // command control (t743); an unchanged page fails only a command control.
    const looked = lookAgain && changedOnly && !refused && !sighting && ignored !== undefined
      ? await ignored.settleUnchanged(windowWithin(action, NO_EFFECT_SETTLE_MS), served)
      : false;
    return { accepted, refused, sighting, answer, settledUnchanged: looked === true && expectsAnswer(element), settledAsBefore: looked === true, noticeOnly: looked === "announced" };
  } finally {
    notice?.stop();
    check?.stop();
    ignored?.stop();
    served?.stop();
    readiness?.stop?.();
  }
}

/**
 * A link's post-condition, in the order its evidence arrives.
 *
 * A same-document navigation has already happened by the time the gesture
 * returns, so the changed location is the observation. A cross-document one
 * the page allowed has only been started, which is as much as this frame can
 * see before it is torn down -- so the claim made is that it began, not that it
 * arrived, and it is answered at once, before the document goes.
 *
 * A click the page cancelled is the page's own script handling the link, and
 * it is judged by what that script then did: moved the address, or changed the
 * content. Only a cancelled click after which neither happened within the
 * window fails -- the dead link, the handler that swallows the click, the press
 * that restyled the link and nothing else.
 */
async function linkValidation(
  href: string,
  before: string,
  after: string,
  accepted: boolean,
  watch: InPlaceEffectWatch | undefined,
  windowMs: number
): Promise<BrowserActionValidation> {
  const expected = `navigation to ${href} begins, or the page answers the click in place`;
  if (after !== before) return { status: "passed", expected, actual: `the page navigated to ${after}` };
  if (accepted) return { status: "passed", expected, actual: `navigation to ${href} was initiated` };
  const effect = watch ? await watch.settle(windowMs) : undefined;
  if (effect) return { status: "passed", expected, actual: inPlaceActual(effect) };
  return {
    status: "failed",
    expected,
    actual: `the page prevented the navigation, and in ${windowMs} ms neither its address nor its content changed`
  };
}

/** What the page did in place. It names no page content; the address is the evidence a link already reports. */
function inPlaceActual(effect: InPlaceEffect): string {
  if (effect.kind === "address") {
    return `the page prevented the navigation and moved its address to ${effect.url} in place, ${effect.afterMs} ms after the press`;
  }
  return `the page prevented the navigation and changed its content in place, ${effect.afterMs} ms after the press`;
}

/** The in-place window, shortened by the command's own timeout when it names a shorter one. */
function inPlaceWindowMs(action: BrowserActionCommand): number {
  return windowWithin(action, IN_PLACE_WINDOW_MS);
}

/** The rate-limit window, shortened the same way. */
function rateLimitWindowMs(action: BrowserActionCommand): number {
  return windowWithin(action, RATE_LIMIT_WINDOW_MS);
}

function windowWithin(action: BrowserActionCommand, windowMs: number): number {
  // The timeout before any check allowance: that room is the check wait's alone.
  const timeoutMs = webAutomationBaseTimeoutMs(action);
  if (timeoutMs === undefined) return windowMs;
  return Math.min(Math.floor(timeoutMs), windowMs);
}

/**
 * Everything else is held to the hit test: the click reached the target at a
 * point that belongs to it. A page cancelling the default action is recorded
 * but is not a failure -- handling a click in script and preventing the default
 * is ordinary, and what the click then did is the next action's business.
 */
function hitTestValidation(detail: string, accepted: boolean, cleared?: RobotCheckSighting, pressedOnceMore?: string): BrowserActionValidation {
  const again = pressedOnceMore ? `; ${pressedOnceMore}` : "";
  const prevented = accepted ? "" : "; the page prevented the click's default action";
  const waited = cleared
    ? `; ${cleared.afterMs} ms after the press the page put up a robot check that cleared by itself ${cleared.waitedMs} ms later, untouched`
    : "";
  return {
    status: "passed",
    expected: "the click lands on the target or something inside it",
    actual: `${detail}${again}${prevented}${waited}`
  };
}

/** The controls a press is made to have answered: a button, a submit, button or image input, or anything that says it is a button. */
const COMMAND_CONTROL = 'button, input[type="submit"], input[type="button"], input[type="image"], [role="button"]';

/**
 * Whether the page was expected to answer a press on `element` at all: a
 * command control (`COMMAND_CONTROL`, the element or the one it sits in) that
 * is not already the current or the selected one. A text box, a line of text or
 * a selected tab is pressed for no change, and its silence is no failure.
 */
function expectsAnswer(element: Element): boolean {
  const control = element.closest?.(COMMAND_CONTROL);
  if (!control) return false;
  const current = control.getAttribute?.("aria-current");
  if (current !== null && current !== undefined && current !== "false") return false;
  return control.getAttribute?.("aria-selected") !== "true";
}

function isDocumentLoading(element: Element): boolean {
  const readyState = element.ownerDocument?.readyState;
  return readyState === "loading" || readyState === "interactive";
}

function scriptDrivenButton(element: Element): boolean {
  const control = element.closest?.(COMMAND_CONTROL);
  if (!control) return false;
  const tag = String(control.tagName ?? "").toLowerCase();
  const type = String((control as { type?: unknown }).type ?? "").toLowerCase();
  if (tag === "button" || tag === "input") return type === "button" || (control as { form?: unknown }).form == null;
  return true;
}

/**
 * A press made once more after a first press that certainly did nothing, which
 * the page did not answer either (`afterSettled`, t896). Failed, with the code
 * `afterSettled` names when the press certainly did nothing again, and with
 * none, which the result builder reports as `output_not_observed`, when the
 * page showed no sign of it at all.
 */
function unansweredValidation(detail: string, accepted: boolean, unanswered: string): BrowserActionValidation {
  const prevented = accepted ? "" : "; the page prevented the click's default action";
  return { status: "failed", expected: "the page answers the press", actual: `${detail}; ${unanswered}${prevented}` };
}

/**
 * A press the page ignored, and ignored again when it was made once more: the
 * click landed both times and nothing whatever answered it, so the act is not
 * observed. Only on a command control (`expectsAnswer`). Failed, which the result builder reports as `output_not_observed`
 * (retryable), not as a success the next step would build on.
 */
function ignoredTwiceValidation(detail: string, accepted: boolean, ignored = IGNORED_TWICE): BrowserActionValidation {
  const prevented = accepted ? "" : "; the page prevented the click's default action";
  return {
    status: "failed",
    expected: "the page answers the press",
    actual: `${detail}; ${ignored}: no request, no change inside the control or its section, no navigation and no focus move${prevented}`
  };
}

/**
 * How long a robot check a press puts up may be followed while it says it is
 * clearing by itself: ROBOT_CHECK_WAIT_MS, held within what is left of the
 * command's own timeout less a margin for the reply, so the wait never
 * outlives the command.
 */
function robotCheckWaitMs(action: BrowserActionCommand, startedAt: number): number {
  const timeoutMs = action.timeoutMs;
  if (typeof timeoutMs !== "number" || !Number.isFinite(timeoutMs) || timeoutMs <= 0) return ROBOT_CHECK_WAIT_MS;
  return Math.max(0, Math.min(ROBOT_CHECK_WAIT_MS, timeoutMs - (Date.now() - startedAt) - ROBOT_CHECK_REPLY_MARGIN_MS));
}

/** The target already showed the requested state: success without a press, saying so in `skipped`. */
/** On a non-modal partial overlap, probes 4 inner sub-quadrant points (25%/75%) before failing covered. */
function reAimCoveredTarget(element: Element, gate: ActionabilityReport): Extract<ActionabilityReport, { actionable: true }> | undefined {
  if (gate.actionable || gate.code !== "covered" || element.isConnected === false || typeof element.getBoundingClientRect !== "function") return undefined;
  const doc = element.ownerDocument;
  const view = doc?.defaultView;
  if (!doc || !view || typeof doc.elementFromPoint !== "function") return undefined;
  const r = element.getBoundingClientRect();
  const [l, t, ri, b] = [Math.max(r.left, 0), Math.max(r.top, 0), Math.min(r.right, view.innerWidth), Math.min(r.bottom, view.innerHeight)];
  if (ri <= l || b <= t) return undefined;
  const centre = gate.point ?? { x: (l + ri) / 2, y: (t + b) / 2 };
  const hit = deepElementFromPoint(centre.x, centre.y, doc);
  if (!hit || composedContains(element, hit) || isModalOrOverlayCover(hit, element, centre)) return undefined;
  for (const [fx, fy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]] as const) {
    const point = { x: l + (ri - l) * fx, y: t + (b - t) * fy };
    const subHit = deepElementFromPoint(point.x, point.y, doc);
    if (subHit && composedContains(element, subHit)) {
      return { actionable: true, point, detail: `the point ${Math.round(point.x)},${Math.round(point.y)} landed on ${subHit === element ? "the target" : "a descendant inside the target"} (re-aimed past partial overlap at ${Math.round(centre.x)},${Math.round(centre.y)})` };
    }
  }
  return undefined;
}
function isModalOrOverlayCover(hit: Element, target: Element, point: ClickPoint): boolean {
  try { if (overlaysAt(point, target).length > 0) return true; } catch { /* best-effort: fall back to modal ancestor checks when overlay lookup throws */ }
  for (let node: Element | null = hit; node && node.tagName.toLowerCase() !== "body" && node.tagName.toLowerCase() !== "html"; node = composedParent(node)) {
    const role = node.getAttribute?.("role")?.trim().toLowerCase();
    let kind: string | undefined;
    try { kind = layerKind(node); } catch { /* best-effort: skip layerKind when DOM globals are unavailable */ }
    if ((node.tagName.toLowerCase() === "dialog" && node.hasAttribute?.("open")) || role === "dialog" || role === "alertdialog" || node.getAttribute?.("aria-modal") === "true" || kind === "consent" || kind === "rate_limit" || kind === "robot_check") return true;
  }
  return false;
}
function alreadyInState(action: BrowserActionCommand, deps: ContentActionDependencies, startedAt: number, evidence: ActionResultEvidence): BrowserActionResult {
  const shown = "the control already shows the requested state";
  const result = deps.success(action, startedAt, "Control already in the requested state; nothing pressed.", { status: "passed", expected: shown, actual: shown }, evidence);
  return { ...result, skipped: "already_in_state" };
}
