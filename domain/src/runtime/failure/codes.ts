// The closed set of web-automation failure codes.
//
// Core owns the category names (`AutomationStudioAdaptiveFailureClass`) and the
// record shape; a producer owns the `code`. This module is the one place a
// web-automation code is named, and each code is bound here to the category,
// retryable flag and stage it always carries. That binding is the point: Core's
// parser drops a record whole rather than repairing it, so a record assembled
// by hand can contradict a consistency rule and vanish, losing the failure
// instead of reporting it. A record built from a code here cannot.
//
// The set is closed. The resolver, the content script's action results, the
// domain adapter and the test runner's allowlist all derive from it, so a code
// that is not named here has no way onto the wire from the browser path. Adding
// one is a deliberate edit to this file, not a string written at a call site.

import type { AutomationStudioAdaptiveFailureClass, AutomationStudioFailureRecord, AutomationStudioFailureStage } from "fluxiq/automation";
import { WEB_AUTOMATION_VALIDATION_TEXT_MAX_LENGTH } from "../../actions/types";

/**
 * Every failure the browser path may report, keyed by the plan's vocabulary
 * name and valued by the code that travels on the wire. Read a code from here
 * rather than repeating its string: the key is what the plan, the scenario
 * manifests and the briefs call it, and the value is what Core stores.
 */
export const WEB_AUTOMATION_FAILURE_CODES = Object.freeze({
  /**
   * The action was refused on purpose: a value this extension does not read, a
   * page it may not touch, a key it will not fake, a request it cannot carry out.
   */
  ACTION_REJECTED: "web.action.rejected",
  /**
   * The target was found, and the page as it stood would not let it be used:
   * covered by another element, or disabled. That is the page's state, not a
   * decision anyone made, so it is Core's `unexpected_state` and a repair may
   * change the Flow to reach the state it needs. Until t193 (2026-10-02) it was
   * ACTION_REJECTED, and lane A's run 40 failed playback on "Set as my store"
   * inside a closed chooser, read by Core as a policy refusal that only a person
   * could answer: the repair was refused at its gate. A target that is not
   * shown at all left this code for TARGET_NOT_SHOWN the same day.
   */
  TARGET_NOT_ACTIONABLE: "web.target.not_actionable",
  /**
   * The target is in the document and not shown: `display:none` on it or an
   * ancestor, no box, not rendered, inert, or nowhere inside the viewport --
   * the actionability gate's `hidden` reason (`content/action-runtime/
   * actionability.ts`), decided before any verb dispatched.
   *
   * Core's `target_not_found`, because for the Flow a control nobody can see is
   * a step that is not available, and the user's runtime rule (2026-10-02) is
   * that a step that is not available is found by state: Core routes by page
   * state, or takes a sometimes-present step's skip, only for that category
   * (`R/executor/state-routing/could-not-run.ts`). Under TARGET_NOT_ACTIONABLE
   * a chat card's close button, hidden until the card opens or after the site
   * remembered its dismissal, went to the recovery ladder instead (live run
   * `run-murwdp4f-35f976d2`, t193-1002m cause R1-C2). Retryable for the same
   * reason TARGET_NOT_FOUND is: it may be shown once the page settles, and
   * nothing was dispatched, so another attempt repeats no act.
   *
   * What it is *not*: a draft replay's `remembered`. Only TARGET_NOT_FOUND
   * reads as a control the site stopped serving (`runtime/llm-evidence/
   * node-run/replay.ts`); a hidden one fails the build's test, so lane A's
   * "Set as my store" inside a closed flyout keeps failing it. The model is
   * told `target_not_actionable` for it, as before
   * (`runtime/llm-evidence/action-failure/refusal.ts`).
   *
   * Present but not shown, and said so (t656): its definition carries
   * `shown: false`, and the result's resolution measurement carries the same,
   * so a reader of the measurement does not take it for a control not found.
   */
  TARGET_NOT_SHOWN: "web.target.not_shown",
  /** No element matched the action's target with enough confidence. */
  TARGET_NOT_FOUND: "web.target.not_found",
  /** Several elements matched the action's target and none could be preferred. */
  TARGET_AMBIGUOUS: "web.target.ambiguous",
  /** The action ran and its post-condition did not hold (decision D4). */
  OUTPUT_NOT_OBSERVED: "web.validation.output_not_observed",
  /**
   * A select was asked for an option it does not offer, and still did not
   * offer it after the verb's own bounded wait for options a page fills in
   * late (`apps/extension/src/content/actions/select.ts`). Nothing was
   * changed. Its own code rather than OUTPUT_NOT_OBSERVED because the answer
   * to Core's one question differs: asking the same select for the same value
   * again is answered the same way, so it is not retryable. Lane B round 8
   * (`run-mv5jnc62-01c3609a`, t464) sent `"2"` with its quote marks to a
   * quantity select offering 1 to 12; the failure was marked retryable, the
   * runtime retried it three times and the build spent a whole trial testing
   * the same revision again. The record names the value sent and the options
   * closest to it, so the Flow's step can be corrected.
   */
  OPTION_NOT_OFFERED: "web.validation.option_not_offered",
  /**
   * Extracted text was cut off behind a collapsed inline disclosure control
   * ("See more" / "Read more") that could not be expanded automatically or
   * stays collapsed unless the read changes its fields or filters
   * (`apps/extension/src/content/extraction/text-disclosure/`). Repeating the
   * exact same read unchanged will hit the same unexpanded control, so it is
   * not retryable.
   */
  TEXT_INCOMPLETE: "web.validation.text_incomplete",
  /** An authored `web.dom.assert` condition did not hold. */
  STATE_MISMATCH: "web.validation.state_mismatch",
  /**
   * A saved act requires options chosen before it runs (`requiresChosen`,
   * t1030) and one of them does not stand chosen on the page by its typed
   * state, or is not on it: the act was refused before anything was pressed
   * (`apps/extension/src/content/action-runtime/required-choices/`). Core's
   * `target_not_found`, so a Flow run routes by page state as for any step that
   * cannot run, and a repair may add the step that chooses it; never pressed
   * with whatever option the page arrived with. Not retryable: asking the same
   * act again changes no option, a step before it has to. Core says it in its
   * own words by the code's last segment
   * (`AS/runtime/flow-authoring/bootstrap/instructed-acts/chosen-precondition.ts`).
   */
  OPTION_NOT_CHOSEN: "web.precondition.option_not_chosen",
  /** The browser landed somewhere other than the requested URL, or never left where it was. */
  NAVIGATION_UNEXPECTED: "web.navigation.unexpected",
  /**
   * The document was replaced, or routed away, while the action was running.
   * Produced by `apps/extension/src/content/actions/page-identity.ts`, which
   * remembers the page an action started on and supersedes the verb's own code
   * when it finished somewhere else.
   */
  PAGE_CHANGED: "web.page.changed",
  /** A wait, or an action, ran out of time. */
  TIMEOUT: "web.action.timeout",
  /** The host wants a sign-in before the action can continue. */
  AUTH_REQUIRED: "web.auth.required",
  /**
   * A person must act before the run can continue -- Core's category, and it
   * means only what a person alone can answer. Three producers, and they are
   * not the same shape of "act": `content/action-runtime/results.ts` reports it
   * when a dialog over the page asks for what only a person can give -- a robot
   * check, a credential or second-factor code, a payment confirmation -- or
   * when the page itself is such a challenge and the target is not on it;
   * `client/gateway-mapping.ts` when a command still needs a value the run never
   * supplied; and `runtime/adapter.ts` when no single paired client could be
   * selected, which only the operator can fix. A dialog that asks for none of
   * that is BLOCKED_BY_DIALOG, never this: until 2026-09-21 every rendered modal
   * was reported here, so a promotion with its own "Not now" stopped replay and
   * repair alike, and Core refused to ask the model how to get past it.
   */
  USER_INTERVENTION_REQUIRED: "web.intervention.required",
  /**
   * A dialog is open over the page, the target is behind it, and nothing on the
   * dialog asks for what only a person can give: a promotion, a survey, a
   * notifications prompt, a spin-to-win wheel. Produced by
   * `content/action-runtime/results.ts`, which draws the line in
   * `blocking-dialog.ts`. The page is in a state the step did not expect, and
   * answering or closing the dialog is a move recovery can make, so its Core
   * category is `unexpected_state` -- not a person's job, and not a policy
   * refusal. The model is told `web.action.rejected.blocked_by_dialog`.
   */
  BLOCKED_BY_DIALOG: "web.action.blocked_by_dialog",
  /**
   * The page refused a press for going too fast, and said so: a notice the press
   * itself opened -- "You're going too fast ... try again in 12 seconds" -- with
   * nothing confirmed. Produced by `content/actions/click.ts` from what
   * `content/action-runtime/rate-limit-notice.ts` saw.
   *
   * It states the act did not happen (`effect: "unacted"`), as REFUSED_BY_PAGE
   * does, and that is what it is for. A press is a mutating act, and Core refuses to repeat
   * one whose failure may already have landed; the page's own notice is the
   * evidence that nothing landed, so the node's own re-run -- after the wait the
   * page named, which rides on the record as `retryAfterMs` -- does the act. The
   * notice's "Try again" is never pressed on the page's initiative.
   *
   * Until 2026-09-30 the press reported success on its hit test, so a Flow
   * confirming four friend requests on social-network-feed read three of four
   * as accepted and one as done.
   */
  RATE_LIMITED: "web.action.rate_limited",
  /**
   * The page refused a press because it needs something first, and said so in
   * the pressed control's own region: crossborder's Add to cart, pressed with
   * no colour chosen, writes "Please select a Color." and adds nothing. Produced
   * by `content/actions/click.ts` from what
   * `content/action-runtime/rate-limit-notice.ts` saw, matched against a closed
   * phrase list (`content/action-runtime/interference/vocabulary.ts`); the
   * record carries none of the page's words.
   *
   * Not retryable: the same press on the same page is answered the same way,
   * so neither the click's own second press, the content-side recovery loop
   * nor Core's retry rung makes it again. It is the page's state rather than a
   * policy, so its Core category is `unexpected_state`, as
   * TARGET_NOT_ACTIONABLE's is: the move is to give the page what it asked for
   * -- choose the colour -- and press again, which the model or a repair does.
   * Like RATE_LIMITED it states the act did not happen (`effect: "unacted"`),
   * because the page said it did nothing.
   *
   * Until 2026-10-02 the press passed on its hit test, was pressed once more as
   * "ignored", and reported success with nothing in the cart, in exploration,
   * the dry run and playback alike (`run-muqk4u32-0b36e58f`, t174 F40).
   */
  REFUSED_BY_PAGE: "web.action.refused_by_page",
  /**
   * A press that certainly did nothing: once the page settled, nothing on it
   * had changed -- no request, no navigation, no focus move, no change anywhere
   * outside the control's section, and the section itself back exactly as it
   * was before the press, a spinner that came and went included -- and the
   * command control is still there, shown and enabled. Produced by
   * `content/actions/click.ts` from what
   * `content/action-runtime/ignored-press/settled-look.ts` saw (t517): since
   * t896 only once the click has pressed once more itself, after a first press
   * the look found certainly did nothing, and that press made once more
   * settled exactly as before too.
   *
   * social-network-feed's Post takes its first press only as a wake-up: the
   * button spins for 450 ms, turns back into Post, and nothing is posted; the
   * second press posts. A person presses again, so this row states the act did
   * not happen (`effect: "unacted"`) and is retryable, and it carries
   * `certainNoEffect`, which Core reads to make even a lasting press again under
   * its first attempt plus three retries (t528, `defensive/assess.ts`); within
   * one attempt the click presses once more only after a certain-nothing
   * verdict, so Post's second press is the click's own (t896). Until t517 trials and playback
   * read the spinner as the page's answer, passed the press, and posted
   * nothing (`run-mv6v2jh4-69244ffb`).
   */
  NO_EFFECT: "web.action.no_effect",
  /**
   * The page reported the press failed: once it settled, the press had brought
   * nothing but an announcement in one of the page's own live regions (an
   * element marked `role="alert"`, `role="status"` or `aria-live`) -- no
   * request, no navigation, no focus move, no change elsewhere, and the
   * control and its section, outside their live regions, back exactly as they
   * were before the press. Produced by `content/actions/click.ts` from what
   * `content/action-runtime/ignored-press/settled-look.ts` saw (t743); the
   * record carries none of the page's words, and nothing here reads them.
   *
   * A success the page carried out leaves a trace beyond its notice: a request
   * that reached the server, or a lasting change in the control or the page.
   * A press whose only answer is a notice did no act the page shows, whatever
   * the notice says, so it states the act did not happen (`effect:
   * "unacted"`), is retryable and carries `certainNoEffect`: Core makes it
   * again under the ordinary first attempt plus three retries, and a step
   * whose every attempt ends here fails with this code. Rerun round 4's job
   * trial saved nothing on its first save, the page said so in a status
   * notice, and the step was counted as a landed act
   * (`run-mvgw1854-5d10955b`).
   */
  PAGE_REPORTED_FAILURE: "web.action.page_reported_failure",
  /**
   * The browser refused the action because this extension may not touch that
   * page: a host the manifest does not request, a `chrome://` or gallery URL, or
   * an enterprise policy that forbids scripting it.
   *
   * It has its own code because the closed set had none, and the cost of that was
   * measured: `test-runs/run-muht9lpw-a39aa056` reported *"Cannot access contents
   * of url \"about:blank\". Extension manifest must request permission to access
   * this host."* as `web.action.failed`, which is **retryable**, so Core's ladder
   * spent three attempts at 250 ms and 1000 ms on a fault only a manifest edit can
   * clear, then fell to diagnosis and ended the run
   * (`docs/working/language-driven-flow-loop-plan/reports/t163-defensive-runtime-audit.md`,
   * section 2). The retry machinery was working exactly as designed and being fed
   * a wrong answer.
   *
   * Absorbing the transient and refusing the deterministic is one rule, not two:
   * a code that says "no retry can help" is as much a part of a defensive runtime
   * as a code that says "wait and try again".
   */
  BROWSER_PERMISSION_DENIED: "web.browser.permission_denied",
  /**
   * The channel to the page failed in a way another attempt can clear: the
   * content script had not been injected in the frame yet, the message port
   * closed before the reply, or the frame was replaced while the command was in
   * flight.
   *
   * Distinct from ACTION_FAILED, which it used to be reported as, because
   * ACTION_FAILED means "the verb ran and failed for a reason no code names" and
   * this means the verb was never reached. Both are retryable, so the difference
   * buys no retry -- it buys a diagnosis that says where to look, which is the
   * difference between a repair that changes the Flow and one that waits.
   */
  TRANSPORT_TRANSIENT: "web.transport.transient",
  /** The client does not implement the requested action type at all. */
  UNSUPPORTED_TYPE: "web.action.unsupported_type",
  /** The verb is registered but not built yet, so a Flow that reaches one fails honestly. */
  NOT_IMPLEMENTED: "web.action.not_implemented",
  /**
   * A field the action requires arrived in a shape that cannot be read, so the
   * command was refused before dispatch. `client/gateway-mapping.ts` decides it
   * from what `client/gateway-action-parameters.ts` refused. The Flow's node is
   * authored wrong and only an edit fixes it: a structural fault in the Flow,
   * not a capability the client lacks.
   */
  INVALID_PARAMETER: "web.action.invalid_parameter",
  /** The action ran and failed for a reason no other code names. */
  ACTION_FAILED: "web.action.failed",
  /** Nothing said why the action failed. */
  UNKNOWN: "web.action.unknown"
} as const);

/** One of the closed set's codes, as it appears in a failure record. */
export type WebAutomationFailureCode = (typeof WEB_AUTOMATION_FAILURE_CODES)[keyof typeof WEB_AUTOMATION_FAILURE_CODES];

/**
 * Core's failure record with `code` narrowed to the closed set: the record the
 * browser path produces, as opposed to the record Core accepts.
 *
 * Core declares `code` as a bare `string` on purpose -- it owns the categories
 * and the producer owns the vocabulary of codes -- so the set has to be
 * re-established on this side or it is not enforced anywhere. Without this
 * type, `webAutomationFailureRecord` checked its argument against the set and
 * then returned a record whose `code` was `string` again, throwing the check
 * away one line after making it, and a record written by hand at a call site
 * compiled with any string at all. That is how out-of-set codes kept reaching
 * the wire while every gate passed.
 *
 * It stays assignable to `AutomationStudioFailureRecord`, so nothing that only
 * needs Core's shape has to know this type exists.
 */
export type WebAutomationFailureRecord = Omit<AutomationStudioFailureRecord, "code"> & { code: WebAutomationFailureCode };

/**
 * What a code always means: its Core category, whether retrying it unchanged
 * can work, where it was decided, and -- on the rows whose producer can prove
 * it -- that the act did not happen.
 */
export type WebAutomationFailureCodeDefinition = {
  readonly category: AutomationStudioAdaptiveFailureClass;
  readonly retryable: boolean;
  readonly stage: AutomationStudioFailureStage;
  readonly effect?: NonNullable<AutomationStudioFailureRecord["effect"]>;
  /** Only beside `effect: "unacted"` on a retryable row: the producer saw the act certainly change nothing. */
  readonly certainNoEffect?: true;
  /**
   * Only on TARGET_NOT_SHOWN (t656): the target was found in the document and is
   * not shown. The category cannot say it -- it is Core's `target_not_found`,
   * so the run routes by page state -- and the record's shape is Core's, so the
   * producer says it on the resolution measurement instead, as `shown: false`
   * (`WebAutomationTargetResolution`, `actions/types.ts`). A reader then tells a
   * control a step before must show from one the page does not have.
   */
  readonly shown?: false;
};

/**
 * The longest wait a record may carry: Core's
 * `AUTOMATION_STUDIO_FAILURE_RECORD_LIMITS.retryAfterMsMax`, restated as a
 * number for the reason `WEB_AUTOMATION_VALIDATION_TEXT_MAX_LENGTH` is -- the
 * content script must not import Core's runtime, and Core's parser drops a
 * record whose wait exceeds it. `tests/codes.test.ts` asserts the two agree.
 */
export const WEB_AUTOMATION_RETRY_AFTER_MAX_MS = 3_600_000;

/**
 * The code table. Each row is fixed, which is what lets a producer name a code
 * and nothing else.
 *
 * The stage vocabulary, applied consistently: `target_resolution` while
 * deciding which element to act on; `dispatch` before anything ran, for a verb
 * the client will not run at all; `execution` while the action ran;
 * `confirmation` while confirming the action itself landed; `verification`
 * while checking a post-condition or an authored assertion.
 *
 * `retryable` answers only Core's question -- whether retrying the same action
 * unchanged can succeed without a person or a Flow edit. Core forbids six
 * categories from ever being retryable, so those rows have no choice; the rest
 * are judged: a target may appear, or become uniquely resolvable, once the page
 * settles or its original source is refreshed. A tie is still refused on each
 * attempt; retryability never authorizes choosing one candidate from it.
 */
export const WEB_AUTOMATION_FAILURE_CODE_DEFINITIONS: Readonly<Record<WebAutomationFailureCode, WebAutomationFailureCodeDefinition>> = Object.freeze({
  "web.action.rejected": { category: "blocked_by_capability_or_policy", retryable: false, stage: "execution" },
  "web.target.not_actionable": { category: "unexpected_state", retryable: false, stage: "execution" },
  // A target the page has and does not show is a step that is not available:
  // Core finds the current step by state for it, as for one not found at all.
  // The hidden gate and the resolver both refuse before any verb dispatches.
  "web.target.not_shown": { category: "target_not_found", retryable: true, stage: "target_resolution", effect: "unacted", shown: false },
  "web.target.not_found": { category: "target_not_found", retryable: true, stage: "target_resolution", effect: "unacted" },
  // The resolver refused before dispatch. Waiting or refreshing the source may
  // make the target unique; no gesture has happened to repeat.
  "web.target.ambiguous": { category: "target_ambiguous", retryable: true, stage: "target_resolution", effect: "unacted" },
  "web.validation.output_not_observed": { category: "output_not_observed", retryable: true, stage: "verification" },
  // The verb ran, the option asked for is not one the control offers, and
  // asking again offers the same list (the code's own comment above).
  "web.validation.option_not_offered": { category: "output_not_observed", retryable: false, stage: "verification" },
  "web.validation.text_incomplete": { category: "output_not_observed", retryable: false, stage: "verification" },
  "web.validation.state_mismatch": { category: "unexpected_state", retryable: false, stage: "verification" },
  // An option the saved act requires is not chosen, decided before the act (the code's own comment above).
  "web.precondition.option_not_chosen": { category: "target_not_found", retryable: false, stage: "target_resolution", effect: "unacted" },
  "web.navigation.unexpected": { category: "navigation_unexpected", retryable: false, stage: "confirmation" },
  "web.page.changed": { category: "page_changed", retryable: true, stage: "execution" },
  "web.action.timeout": { category: "timeout", retryable: true, stage: "execution" },
  "web.auth.required": { category: "auth_required", retryable: false, stage: "confirmation" },
  "web.intervention.required": { category: "user_intervention_required", retryable: false, stage: "execution" },
  "web.action.blocked_by_dialog": { category: "unexpected_state", retryable: false, stage: "execution" },
  // The page's own notice says the press confirmed nothing, so the act did not
  // happen and making it again after the named wait is not a second act.
  "web.action.rate_limited": { category: "action_failed", retryable: true, stage: "execution", effect: "unacted" },
  // The page said it needs something first and did nothing: its state, which
  // answers the same press the same way until something else on it changes.
  "web.action.refused_by_page": { category: "unexpected_state", retryable: false, stage: "execution", effect: "unacted" },
  // The press certainly did nothing, so making it once more is not a second act (the code's own comment above).
  "web.action.no_effect": { category: "action_failed", retryable: true, stage: "execution", effect: "unacted", certainNoEffect: true },
  // The press brought only the page's own announcement and no act, so making it again is not a second act (the code's own comment above).
  "web.action.page_reported_failure": { category: "action_failed", retryable: true, stage: "execution", effect: "unacted", certainNoEffect: true },
  // A page this extension may not touch answers the same way however many times
  // it is asked, so the row says so: `dispatch`, because the browser refused
  // before the verb was reached, and not retryable.
  "web.browser.permission_denied": { category: "blocked_by_capability_or_policy", retryable: false, stage: "dispatch" },
  // The verb was never reached and the next attempt may reach it.
  "web.transport.transient": { category: "action_failed", retryable: true, stage: "execution" },
  "web.action.unsupported_type": { category: "blocked_by_capability_or_policy", retryable: false, stage: "dispatch" },
  "web.action.not_implemented": { category: "blocked_by_capability_or_policy", retryable: false, stage: "dispatch" },
  "web.action.invalid_parameter": { category: "graph_validation_or_unknown_node", retryable: false, stage: "dispatch" },
  "web.action.failed": { category: "action_failed", retryable: true, stage: "execution" },
  "web.action.unknown": { category: "ambiguous_or_unknown", retryable: false, stage: "execution" }
});

/** The short descriptions a record may carry, and the digest of the evidence packet captured with it. */
export type WebAutomationFailureComparison = {
  /** What was expected, in words. Never raw page content, credentials, or recorded data. */
  expected?: string | undefined;
  /** What was observed instead, under the same rule as `expected`. */
  actual?: string | undefined;
  /** Lowercase SHA-256 hex digest of the failure-evidence packet. */
  evidenceDigest?: string | undefined;
  /** The wait the page asked for before the same act is made again, in milliseconds. Kept only on a retryable code. */
  retryAfterMs?: number | undefined;
};

/** True when a string is one of the closed set's codes. */
export function isWebAutomationFailureCode(value: unknown): value is WebAutomationFailureCode {
  return typeof value === "string" && Object.hasOwn(WEB_AUTOMATION_FAILURE_CODE_DEFINITIONS, value);
}

/**
 * The Core failure record for a code. The category, retryable flag and stage
 * come from the table, so the caller decides only which failure happened and
 * what it can say about it.
 *
 * Text is collapsed to one line and bounded to Core's own record limit, and a
 * description that collapses to nothing is dropped rather than passed on: the
 * parser rejects an empty string, and an unbounded one would take the whole
 * record with it. A digest that is not a lowercase SHA-256 hex string is
 * dropped for the same reason -- losing one optional field beats losing the
 * failure. So is a wait on a code that is not retryable, which Core's parser
 * calls a contradiction; a readable wait is rounded to whole milliseconds and
 * held to Core's bound instead. The effect is the row's, never the caller's.
 */
export function webAutomationFailureRecord(code: WebAutomationFailureCode, comparison: WebAutomationFailureComparison = {}): WebAutomationFailureRecord {
  const definition = WEB_AUTOMATION_FAILURE_CODE_DEFINITIONS[code];
  const expected = boundedText(comparison.expected);
  const actual = boundedText(comparison.actual);
  const evidenceDigest = comparison.evidenceDigest !== undefined && EVIDENCE_DIGEST_PATTERN.test(comparison.evidenceDigest) ? comparison.evidenceDigest : undefined;
  const retryAfterMs = definition.retryable ? boundedWait(comparison.retryAfterMs) : undefined;
  return {
    category: definition.category,
    code,
    retryable: definition.retryable,
    stage: definition.stage,
    ...(expected === undefined ? {} : { expected }),
    ...(actual === undefined ? {} : { actual }),
    ...(evidenceDigest === undefined ? {} : { evidenceDigest }),
    ...(definition.effect === undefined ? {} : { effect: definition.effect }),
    ...(definition.certainNoEffect === true ? { certainNoEffect: true as const } : {}),
    ...(retryAfterMs === undefined ? {} : { retryAfterMs })
  };
}

const EVIDENCE_DIGEST_PATTERN = /^[a-f0-9]{64}$/u;

function boundedWait(value: number | undefined): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return undefined;
  return Math.min(Math.round(value), WEB_AUTOMATION_RETRY_AFTER_MAX_MS);
}

function boundedText(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  const collapsed = value.replace(/\s+/gu, " ").trim();
  if (collapsed.length === 0) return undefined;
  if (collapsed.length <= WEB_AUTOMATION_VALIDATION_TEXT_MAX_LENGTH) return collapsed;
  return `${collapsed.slice(0, WEB_AUTOMATION_VALIDATION_TEXT_MAX_LENGTH - 1)}…`;
}
