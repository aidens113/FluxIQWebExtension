// The web automation action vocabulary: what can be asked for, and what comes
// back. This is the one definition of the action command and the action result;
// the extension re-exports the result through `shared/protocol.ts` rather than
// keeping a copy, so the wire shape cannot drift between the domain, the
// background worker, and the content script.

import type { ElementFingerprint, AutomationStudioDatasetCaptureRef, AutomationStudioDatasetCaptureReceipt } from "fluxiq/automation";
import type { WebAutomationReadPreview } from "./extraction";
import type { AutomationStudioTargetActionabilityRecord } from "fluxiq/automation/actionability";
import type { JsonObject, JsonValue } from "fluxiq/core";
// The result's `failure` is Core's record with `code` narrowed to the closed
// set the browser path may produce. The two modules name each other -- the code
// set reads this module's text bound -- but only that direction is a value
// import; this one is type-only and erased, so nothing is loaded at runtime and
// no cycle exists in the bundle.
import type { WebAutomationFailureRecord } from "../runtime/failure";
import type { WebAutomationExtractionSummary, WebAutomationExtractListRequest, WebAutomationExtractRead } from "./extraction";
// The structure-detection pair is declared beside the picker's proposal, which
// it carries. Type-only, as the imports above are, so no cycle exists.
import type { WebAutomationStructureDetection, WebAutomationStructureDetectionRequest } from "../extraction";
import type { WebAutomationClearedCheckWait } from "./cleared-check-wait";
import type { WebAutomationClearedLayer } from "./cleared-layers";
import type { WebAutomationObstruction } from "./obstruction";
import type { WebAutomationNextPageAnswer, WebAutomationNextPageRequest } from "./next-page";
import type { WebAutomationTextPresence } from "./text-sighting";
import type { WebAutomationRequiredChoice } from "./requires-chosen";
import type { WebToggleSignature } from "./toggle-signature";

export type WebAutomationActionType =
  | "web.browser.navigate"
  | "web.dom.click"
  | "web.dom.hover"
  | "web.dom.type"
  | "web.dom.clear"
  | "web.dom.select"
  | "web.dom.scroll"
  | "web.dom.keypress"
  | "web.dom.wait_for_selector"
  | "web.dom.wait_for_text"
  | "web.dom.extract"
  | "web.dom.extract_hierarchy"
  | "web.dom.capture_snapshot"
  | "web.dom.check"
  | "web.dom.assert"
  | "web.dom.extract_list"
  | "web.dom.next_page"
  | "web.dom.upload"
  | "web.dom.dialog"
  | "web.browser.tab"
  | "web.browser.download";

export type WebAutomationPoint = { x: number; y: number };

/**
 * Where the recorded element sat on the page, so two otherwise identical
 * controls can be told apart (Phase 1.3).
 *
 * The extension declares the same shape as `DomElementContext`
 * (`shared/protocol.ts`) and this is deliberately a second declaration rather
 * than an import: `domain/src` may not import `apps/extension/src`, so the two
 * ends of the wire are joined by the tests that push a recorded descriptor
 * through `elementFingerprint`, not by a shared file. Every field is optional
 * — a producer emits only what the element actually has, and an element inside
 * no form, list or table yields no context at all.
 */
export type WebAutomationElementContext = {
  formId?: string | undefined;
  formName?: string | undefined;
  formAction?: string | undefined;
  fieldsetLegend?: string | undefined;
  /** The nearest landmark role, for example `main`, `navigation`, `search`. */
  landmark?: string | undefined;
  /** That landmark's accessible name, where the page gave it one: what separates two `region`s a role cannot. */
  landmarkName?: string | undefined;
  /**
   * The name of the dialog the element sat in -- its accessible name, else its
   * first heading's words -- where it sat in one (t469). The extension derives
   * it in `content/identity/dialog.ts` and refuses a replay's candidate in a
   * dialog of another name, or in none: two dialogs' close buttons agree on
   * every signal a fingerprint holds, so a step saved on a chat panel's "Close
   * chat" pressed the notifications prompt's close button. Like `record`, a
   * gate the page applies, not a weight Core scores.
   */
  dialog?: string | undefined;
  /** The nearest preceding heading's text. */
  heading?: string | undefined;
  listPosition?: { index: number; total: number } | undefined;
  tablePosition?: { row: number; column: number; columnHeader?: string | undefined } | undefined;
  /**
   * The record -- a table row, a list item, a card -- the recorded element
   * belonged to, where the page repeats one. The extension derives it in
   * `content/identity/record.ts` and checks a replay's answer against it: a
   * position and a fingerprint together still cannot say *which* of 240
   * identical row actions was recorded, which is how a replay acted on another
   * record and reported success.
   *
   * Core's matcher does not score it, as it does not score the positions beside
   * it. It is a gate the page applies, not a weight: a candidate in another
   * record is not the recorded control at any score.
   */
  record?: {
    /** The attribute the key was read from, so the page asks the candidate's record for the same one. */
    keyAttribute?: string | undefined;
    /** That attribute's value: `usr_9f31`, `PO-4472`. */
    key?: string | undefined;
    /** The record's own bounded text, for a record the author keyed by nothing. */
    text?: string | undefined;
    /**
     * The row a For Each pass is on, as the values its extraction read from it:
     * each whitespace-collapsed, non-empty, distinct, at most 8 of them and each
     * at most 200 characters. Written at run time by
     * `output-nodes/native-runtime.ts` from the node's `item` input, never by the
     * recorder. When present it takes precedence over `key` and `text`, which
     * name the row the Flow was *built* on: the page accepts a candidate only in
     * a record that holds every one of these values. Written for every recorded
     * element on a pass, so a record holding values and nothing else -- no
     * `key`, no `text`, beside no `listPosition` -- says the build never placed
     * the control in a row, and the page decides whether it is one
     * (`content/action-runtime/pass-row.ts`).
     */
    values?: string[] | undefined;
  } | undefined;
  /**
   * The open shadow roots the element sat inside, outermost first, each named
   * by its host's selector within the tree the host sits in. The recorded
   * selector is written within the innermost of them, so it names nothing in
   * the page on its own; the extension walks this chain and looks for the
   * element only in the roots it reaches (`content/selector/shadow/`), and a
   * chain that reaches none is a target not found, never a lookup in the light
   * document. Like `record`, it is a gate the page applies, not a weight Core
   * scores.
   */
  shadowHosts?: string[] | undefined;
};

/**
 * Who the recorded element was, in the vocabulary Core's element matcher scores
 * against runtime candidates (`fingerprinting/element-fingerprint.ts`).
 *
 * This is Core's `ElementFingerprint`, widened by the web-specific signals the
 * domain already puts on the wire — it is not a third element-descriptor shape.
 * `output-nodes/targets.ts` `elementFingerprint` is the one producer, and its
 * output is exactly this: Core's signals plus `text`, `value`, `name`, `href`,
 * `inputType`, `implicitRole`, `drawing` and `context`. Core's matcher ignores the extras;
 * the page does not, so declaring only Core's half would hide fields the
 * content script already reads (`content/element-finder.ts` matches on `name`,
 * and `resolve-target.ts` falls back to `implicitRole` for the candidate
 * family).
 */
export type WebAutomationElementFingerprint = ElementFingerprint & {
  /** The element's own text, as the recorder trimmed it. Core weighs `visibleText`, not this. */
  text?: string | undefined;
  /** A non-sensitive control's value. A sensitive control never yields one. */
  value?: string | undefined;
  /** The authored `name` attribute, which `content/element-finder.ts` looks elements up by. */
  name?: string | undefined;
  href?: string | undefined;
  inputType?: string | undefined;
  /** A checkbox's or radio's recorded state. A sensitive control never yields one: its state is its contents. */
  checked?: boolean | undefined;
  /** The role the markup implies when no `role` attribute was authored. */
  implicitRole?: string | undefined;
  /**
   * What a control with no words draws: a versioned digest of its own shapes
   * and image sources, never of their paint, so a filled and an unfilled icon
   * carry the same one (`apps/extension/src/content/identity/drawing.ts`). The
   * identity signal of an icon control with no text, name or id
   * (`element-fingerprint/signals.ts`). Core's matcher has no picture signal;
   * the page compares it (`content/identity/score.ts`) and looks controls up by
   * it (`content/element-finder.ts`). Never shown to the model.
   */
  drawing?: string | undefined;
  /**
   * Where the element sat on the page. Core's matcher has no positional or
   * form signal and ignores this, but it crosses the wire on the recorded
   * descriptor and is the only thing that separates two controls a page
   * describes identically, so dropping it here is what made it unreachable to
   * every consumer downstream of the Flow node.
   */
  context?: WebAutomationElementContext | undefined;
  /**
   * The step reads this element's words: they are its value, not a veto. An
   * earlier step of the same Flow may have changed them, so the page finds the
   * element by everything else and lets the words only break a tie
   * (`runtime/llm-evidence/plan-resolution/read-identity.ts`,
   * `apps/extension/src/content/identity/read-words.ts`). Absent on every
   * other target.
   */
  readsWords?: boolean | undefined;
};

export type WebAutomationActionVisualTarget = {
  namespace: "web";
  statePath: string;
  selector?: string | undefined;
  frameId?: string | undefined;
  layerId?: string | undefined;
  documentLayerId?: string | undefined;
  bounds?: { x: number; y: number; width: number; height: number } | undefined;
  documentBounds?: { x: number; y: number; width: number; height: number } | undefined;
  anchor?: { type: "bounds"; bounds: { x: number; y: number; width: number; height: number } } | undefined;
  confidence?: number | undefined;
  metadata?: JsonObject | undefined;
};

/** How `web.dom.select` names the option to choose. A request that matches no option changes nothing. */
export type WebAutomationOptionSelector =
  | { by: "value"; value: string }
  | { by: "label"; label: string }
  | { by: "index"; index: number };

/**
 * How `web.dom.scroll` moves: `by` a delta, `toElement` to bring the resolved
 * target into view, or `untilStable` repeatedly until the document stops
 * growing or `maxScrolls` scrolls have happened. `maxScrolls` is required so an
 * infinite feed can never scroll forever.
 */
export type WebAutomationScrollRequest =
  | { mode: "by"; x?: number | undefined; y?: number | undefined }
  | { mode: "toElement" }
  | { mode: "untilStable"; maxScrolls: number; y?: number | undefined };

/** What a wait waits for. `present` is existence in the DOM, the only condition before Phase 1.2. */
export type WebAutomationWaitCondition = "present" | "visible" | "enabled" | "absent" | "url" | "stable";

export type WebAutomationWaitRequest = {
  condition: WebAutomationWaitCondition;
  /** The URL the `url` condition waits to land on. */
  url?: string | undefined;
  /** How long the page must stop changing for, under the `stable` condition. */
  stableForMs?: number | undefined;
};

export type WebAutomationKeyModifiers = {
  alt?: boolean | undefined;
  ctrl?: boolean | undefined;
  meta?: boolean | undefined;
  shift?: boolean | undefined;
};

// `web.dom.extract_list`'s request (C1) and result summary (C2) live in
// `./extraction`, and are re-exported here so every existing importer of this
// module keeps working. That directory imports this module type-only.
export type {
  WebAutomationExtractField,
  WebAutomationExtractFieldHandling,
  WebAutomationExtractFieldKind,
  WebAutomationExtractFieldSpec,
  WebAutomationExtractionSummary,
  WebAutomationExtractItemCondition,
  WebAutomationExtractListPagination,
  WebAutomationExtractListRequest,
  WebAutomationExtractRead,
  WebAutomationExtractReadMode,
  WebAutomationRecordedExtraction,
  WebAutomationRecordedListExtraction,
  WebAutomationRecordedValueExtraction
} from "./extraction";
// The page collects at most this many values per condition on the rows it kept (`content/extraction/item-filter.ts`).
export { WEB_AUTOMATION_EXTRACT_CONDITION_KEPT_VALUES_MOST, WEB_AUTOMATION_EXTRACT_MAX_ITEMS, WEB_AUTOMATION_EXTRACT_MAX_PAGES } from "./extraction";
// What a `lines` field puts between its container's lines, which the page reads them with.
export { WEB_AUTOMATION_EXTRACT_LINE_SEPARATOR } from "./extraction";

// The readers that decide what an extraction *is*, and whether one of its
// conditions holds of a value, re-exported for the same reason the types above
// are: `domain/client` reaches this module and does not reach
// `actions/extraction/` itself, so without these an extension-side caller has
// to approximate a rule the domain already owns. It did. The background worker
// shipped a flat 60,000 ms extraction timeout because
// `webAutomationExtractListTimeoutMs` could not be imported, which truncated
// any read past six pages, and restated the field-key pattern as a literal in a
// test. A rule worth owning once is worth exporting once, and "under $50" is
// exactly such a rule: the page deciding a row differently from the resolver
// that accepted the condition is a wrong answer nothing would report.
export {
  isWebAutomationExtractFieldKey,
  webAutomationExtractListRequestValue,
  webAutomationExtractListTimeoutMs,
  webAutomationRecordedExtraction
} from "./extraction";

// Whether a condition holds of a value, and the number a value states, are
// Core's (`fluxiq/automation/nodes`): the page, the resolver and Core's
// dataset processing run the one reader. These names stay for the callers that
// reach them through `domain/client`; they are the Core functions themselves,
// not copies. A blank or whitespace-only value is absent under Core's rule.
export {
  automationStudioRecordConditionHolds as webAutomationExtractConditionHolds,
  readAutomationStudioRecordNumber as webAutomationExtractConditionNumber
} from "fluxiq/components/automation";

// `web.dom.next_page`'s request and answer (contract C1) live in `./next-page`
// and are re-exported here for the reason the extraction's are: `domain/client`
// reaches this module, not that directory.
export type {
  WebAutomationNextPageAnswer,
  WebAutomationNextPageBy,
  WebAutomationNextPageEnd,
  WebAutomationNextPageFault,
  WebAutomationNextPageRequest,
  WebAutomationNextPageWay
} from "./next-page";
export { webAutomationNextPageAnswerValue, webAutomationNextPageRequestValue } from "./next-page";

/** What `web.dom.assert` claims about the page. `expected` carries the text or URL for `text` and `url`. */
export type WebAutomationAssertKind = "exists" | "absent" | "text" | "url" | "visible" | "enabled";

export type WebAutomationAssertRequest = {
  kind: WebAutomationAssertKind;
  expected?: string | undefined;
  timeoutMs?: number | undefined;
};

/** One file for `web.dom.upload`, carried inline because the page, not the worker, owns the file input. */
export type WebAutomationUploadFile = { name: string; mimeType: string; contentBase64: string };

export type WebAutomationUploadRequest = { files: WebAutomationUploadFile[] };

/** How the next native dialog is answered. `promptText` is the reply to a `prompt`, and only with `accept`. */
export type WebAutomationDialogRequest = {
  response: "accept" | "dismiss";
  promptText?: string | undefined;
};

/** The native dialog kinds the page-world override answers. */
export type WebAutomationDialogKind = "alert" | "confirm" | "prompt" | "beforeunload";

/**
 * A native dialog the page-world override handled, carried on the result of
 * the action that follows it so a Flow can see what was actually answered.
 * `message` is the page's own text. It rides on `dialog` and never on
 * `extracted`, which is reserved for values an extraction read.
 */
export type WebAutomationObservedDialog = {
  kind: WebAutomationDialogKind;
  message: string;
  response: "accept" | "dismiss";
  promptText?: string | undefined;
  /** When the override handled it, in epoch milliseconds. */
  at: number;
};

/**
 * `web.browser.tab`. A switch names the tab by id, by the URL substring its
 * address must contain, or by `urlPath`, the exact pathname a recorded switch
 * carries: tab ids do not survive to a replay, origins differ run to run, and a
 * query may carry tokens, so a recording names a tab by its path alone.
 */
export type WebAutomationTabRequest =
  | { operation: "open"; url?: string | undefined; active?: boolean | undefined }
  | { operation: "switch"; tabId?: number | undefined; urlPattern?: string | undefined; urlPath?: string | undefined }
  | { operation: "close"; tabId?: number | undefined };

/** `web.browser.download`: wait for a download, optionally the one with this file name, to complete. */
export type WebAutomationDownloadRequest = {
  filename?: string | undefined;
  timeoutMs?: number | undefined;
};

export type WebAutomationActionCommand = {
  commandId: string;
  actionType: WebAutomationActionType;
  tabId?: number | undefined;
  frameId?: number | undefined;
  /** The run's humanness level, 0-100; absent means 0. The content script's click, type and scroll read it; a later step sets it. */
  humanness?: number | undefined;
  /**
   * Core's mark that this command's step is known not to be lasting (it declared
   * no consequence and nothing marks it as acting), sent only above humanness 0:
   * the click verb may precede its press with one misclick on an inert point
   * beside the target. Absent, the verb never misclicks.
   */
  humannessMisclick?: true | undefined;
  /**
   * The pathname of the child-frame document the action was recorded in,
   * lifted from the node parameter `browserFrameUrlPath`. Chrome renumbers a
   * frame when it navigates, so a recorded `frameId` can name no frame on
   * replay; the path finds the same document again and the id is only a
   * tie-break. Absent for the top frame, whose id never changes.
   */
  frameUrlPath?: string | undefined;
  selector?: string | undefined;
  text?: string | undefined;
  value?: string | undefined;
  key?: string | undefined;
  url?: string | undefined;
  timeoutMs?: number | undefined;
  /**
   * How much of `timeoutMs` is the allowance for waiting out a robot check that
   * clears by itself (`check-wait.ts`). Only that wait may use it; every other
   * wait stays within `timeoutMs - checkWaitMs`, the timeout the command had
   * before the allowance was added.
   */
  checkWaitMs?: number | undefined;
  coordinates?: WebAutomationPoint | undefined;
  visualTarget?: WebAutomationActionVisualTarget | undefined;
  /**
   * Who the target was when it was recorded, so the page can recognize it again
   * after its selector, id or class have drifted.
   *
   * The same value also travels inside `options` — it is one of the raw
   * parameters — and the resolver reads it from there today. This field is the
   * declared half of that contract: `options` is an untyped bag that nothing
   * checks, so a rename on either side would break resolution silently. It is
   * also the *better* half after Core has adapted the target, because
   * `output-nodes/targets.ts` builds the dispatched `target.element` from the
   * candidate Core matched, while `parameters.element` is still the one that
   * was recorded.
   */
  element?: WebAutomationElementFingerprint | undefined;
  /** `web.browser.navigate`: open a new tab instead of reusing the automation tab. */
  newTab?: boolean | undefined;
  /** `web.dom.select`, when the option is named by label or index rather than by `value`. */
  option?: WebAutomationOptionSelector | undefined;
  /** `web.dom.scroll`. Without it a scroll is the legacy absolute `options.x`/`options.y` move. */
  scroll?: WebAutomationScrollRequest | undefined;
  /** The two waits. Without it a wait is the legacy `present` condition. */
  wait?: WebAutomationWaitRequest | undefined;
  /** `web.dom.keypress`. */
  modifiers?: WebAutomationKeyModifiers | undefined;
  /** `web.dom.check`: the state to leave the checkbox, radio or chosen-state option in. */
  checked?: boolean | undefined;
  /**
   * `web.dom.click`: the toggle signature an earlier press of this control
   * produced (t775). A target that already shows it is not pressed, and the
   * result says `skipped: "already_in_state"`.
   */
  ensureState?: WebToggleSignature | undefined;
  /**
   * `web.dom.click`, `web.dom.type` and `web.dom.keypress` in a saved Flow: the
   * options the act requires chosen before it runs (t1030, `./requires-chosen/`).
   * Each is found again and read by the page's typed state first; one that does
   * not stand chosen refuses the act unrun with OPTION_NOT_CHOSEN.
   */
  requiresChosen?: WebAutomationRequiredChoice[] | undefined;
  /**
   * `web.dom.type`: after the text, send the field's form as Enter does. Typing
   * alone sends nothing, and live runs 36-38 (t193) typed search queries that
   * were never sent; a search is one step with this, not two.
   */
  submit?: boolean | undefined;
  /** `web.dom.extract`: which value of the target to read. Without it a read is the legacy `options.mode`. */
  extract?: WebAutomationExtractRead | undefined;
  /** `web.dom.extract_list`. */
  extractList?: WebAutomationExtractListRequest | undefined;
  /** `web.dom.next_page`: the list to move on and the way to its next page. One step moves one page. */
  nextPage?: WebAutomationNextPageRequest | undefined;
  /**
   * `web.dom.capture_snapshot`: also detect a repeating structure, answered on
   * the result's `structure`. Only the domain's authoring runtime sends it,
   * straight through the gateway; a Flow's snapshot node sends no parameters.
   */
  detectStructure?: WebAutomationStructureDetectionRequest | undefined;
  /** `web.dom.assert`. */
  assert?: WebAutomationAssertRequest | undefined;
  /** `web.dom.upload`. */
  upload?: WebAutomationUploadRequest | undefined;
  /** `web.dom.dialog`: arms the answer to the next native dialog. */
  dialog?: WebAutomationDialogRequest | undefined;
  /** `web.browser.tab`. */
  tab?: WebAutomationTabRequest | undefined;
  /** `web.browser.download`. */
  download?: WebAutomationDownloadRequest | undefined;
  options?: JsonObject | undefined;
};

/**
 * The result status, exactly Core's `ClientGatewayActionResult` union
 * (`packages/contracts/src/client-gateway.ts`), so nothing is flattened on the
 * way to the gateway. There is no `rejected` member: a refused action type is
 * answered before anything is dispatched and never produces an action result.
 */
export type WebAutomationActionStatus = "succeeded" | "failed" | "timed_out" | "cancelled" | "unknown";

/** Why an action carries no post-condition: it only observed the page, or its verb has not been given one yet. */
export type WebAutomationValidationSkipReason = "evidence-only" | "not-yet-validated";

/**
 * The post-condition an action checked after it ran (decision D4). Every result
 * carries one, so an action cannot complete as a silent no-op: `passed` and
 * `failed` both say what was expected and what was observed, and `none` has to
 * name a reason. A `failed` validation makes the whole result `failed` with the
 * `output_not_observed` category.
 *
 * `redacted` is the producer's declaration that it built these two strings
 * without quoting the control's value -- a verb naming a length rather than a
 * secret. It is the one thing the domain cannot work out for itself: it can ask
 * `isSensitiveElementDescriptor` whether the target holds a secret, but not
 * whether a string it is handed has already been withheld, so without the flag
 * both exits (`client/gateway-mapping.ts` and `runtime/adapter.ts`) must
 * withhold every comparison on a sensitive control and the producer's useful
 * phrasing is lost with the leak it never contained.
 *
 * The flag covers every comparison the result carries -- this validation's two
 * strings, and the failure record's `expected` and `actual`, which the producer
 * builds from the same two. It is read through `isProducerRedactedComparison`,
 * which **fails safe when absent**: an unmarked validation is treated as
 * unredacted and withheld, so an older client or a verb nobody taught the flag
 * cannot leak by omission. Setting it while still quoting a value is therefore
 * the one way to defeat the guard, which is why it is a declaration by the code
 * that built the strings and never an inference from them.
 */
export type WebAutomationActionValidation =
  | { status: "passed"; expected: string; actual: string; redacted?: boolean | undefined }
  | { status: "failed"; expected: string; actual: string; redacted?: boolean | undefined }
  | { status: "none"; reason: WebAutomationValidationSkipReason };

/** How the element an action ran on was found, and how sure the resolver was (Phase 1.3). */
export type WebAutomationTargetStrategy =
  | "selector"
  | "coordinates"
  | "visual-target"
  | "fingerprint"
  | "active-element"
  | "scored-candidate";

/**
 * The measurement itself, on every result that resolved a target -- a success
 * as much as a failure. That is D1's wording and, until 2026-09-12, only half
 * true: the content script measured a successful resolution and then discarded
 * it, because the function the verbs called was typed to return a bare
 * `Element`. So a Flow could read why a target was refused but not whether an
 * accepted one was matched outright or recovered by a margin, which is the
 * difference D13 made visible by letting scored resolutions succeed at all.
 *
 * The scores are absent where nothing measured them: an exact strategy that
 * looked the element up reports its `strategy` and `candidateCount` and no
 * more, because a confidence is Core's measurement of the candidate that won
 * and never a constant.
 *
 * Every field here is a closed enum or a number, deliberately. Nothing is
 * derived from the page, which is what lets `client/gateway-mapping.ts` carry
 * the whole shape on the wire with no redaction guard, and what makes adding a
 * string here a decision rather than a detail: a candidate's label or an
 * element's text would put page content on a success path that nothing
 * redacts. Such text belongs on the failure record, where it is bounded and
 * filtered, and a test in `client/tests/gateway-mapping.test.ts` pins that this
 * shape has not grown any.
 */
export type WebAutomationTargetResolution = {
  strategy: WebAutomationTargetStrategy;
  /** How many candidates were considered. Exact strategies that matched at once report 1. */
  candidateCount: number;
  bestScore?: number | undefined;
  runnerUpScore?: number | undefined;
  confidence?: number | undefined;
  /**
   * `false` when the target was resolved -- it is in the document, measured as
   * above -- and is not shown: the code is TARGET_NOT_SHOWN, whose definition
   * says so (`runtime/failure/codes.ts`, t656). That code shares Core's
   * `target_not_found` category with a target that matched nothing, so without
   * this a reader of the measurement cannot tell "found, hidden inside a closed
   * container" from "not found": bigbox-retail's "Set as my store" inside a
   * closed store picker read as a near miss, and the model was told to test
   * the same revision again (`run-mvac0ddx-f52ba929`). Absent everywhere else,
   * never `true`: a shown target is the ordinary case and says nothing.
   */
  shown?: false | undefined;
  /**
   * `"other-record"` when the target did not resolve because the only control
   * that matched it belongs to another row of the page (a repeat pass's row,
   * say, whose own control the step does not name): the identity veto refused
   * it (`content/identity/veto.ts`). The measurement beside it describes what
   * else was weighed, so without this a reader takes a well-scored candidate
   * for the saved control still on the page, which it is not. One closed word,
   * never page text; absent everywhere else.
   */
  refusedBecause?: "other-record" | undefined;
  /**
   * What a repeat pass's answer says of its row, on a target that carried one
   * (`content/action-runtime/pass-row/aim.ts`): `own`, the row placed it; or
   * `page-level-link`, a link nothing shows to be the row's went as a page-level
   * control, so from here nothing says the pass stands on its row. One of two
   * closed words, never page text; absent everywhere else.
   */
  passRow?: "own" | "page-level-link" | undefined;
};

/**
 * The one action result. `TElement` and `TSnapshot` are the shapes of the
 * element descriptor and the page snapshot: the domain sees them as JSON, and
 * the extension binds its own richer `DomElementDescriptor` and `DomSnapshot`
 * without redeclaring any other field.
 *
 * `failure` is Core's structured failure record with one field narrowed: the
 * category vocabulary is Core's, imported rather than restated, while `code` is
 * the closed set in `runtime/failure`. Core types `code` as a bare `string`
 * because it does not own the codes; this is where the producer's own
 * vocabulary is pinned, so a record with an invented code cannot be put on a
 * result at all -- by the content script, the worker, the domain, or a test.
 */
export type WebAutomationActionResult<TElement = JsonObject, TSnapshot = JsonObject> = {
  commandId: string;
  actionType: WebAutomationActionType;
  status: WebAutomationActionStatus;
  validation: WebAutomationActionValidation;
  /** An actual target measurement; gateway carriage stays inside its existing payload. */
  actionability?: AutomationStudioTargetActionabilityRecord | undefined;
  message?: string | undefined;
  url?: string | undefined;
  title?: string | undefined;
  element?: TElement | undefined;
  visualTarget?: WebAutomationActionVisualTarget | undefined;
  snapshot?: TSnapshot | undefined;
  /** What a read took off the page: one value, or `web.dom.extract_list`'s records. Never dialog evidence. */
  extracted?: JsonValue | undefined;
  /** Complete logical rows are streamed privately; these fields carry references and small receipts only. */
  recordsCapture?: AutomationStudioDatasetCaptureRef | undefined;
  datasetCaptures?: AutomationStudioDatasetCaptureReceipt[] | undefined;
  /** Explicitly bounded presentation, never a source for computation or replay. */
  readPreview?: WebAutomationReadPreview | undefined;
  /** `web.dom.extract_list`'s account of its own read (C2): counts, a flag, and declared field keys only. */
  extraction?: WebAutomationExtractionSummary | undefined;
  /** `web.dom.click` with `ensureState`: the target already showed that state, so nothing was pressed. */
  skipped?: "already_in_state" | undefined;
  /**
   * Set only on a click, type or scroll run above humanness 0: the level it ran at, whether the press
   * point came from the humanness aim, and the point of the one misclick made before the press. Absent at 0.
   */
  humanness?: { level: number; aimed: boolean; misclick?: { x: number; y: number } | undefined } | undefined;
  /**
   * `web.dom.click` made in place: what the press changed about its own
   * control, read from the control just before and just after it
   * (`./toggle-signature/`), when it flipped one and the page stayed where it
   * was (t787). Core learns from it that a Flow's step on that control is safe
   * to run again only with `ensureState`. Lifted to the top of the dispatch
   * payload with what Core is told of it (`../io/gateway-output-dispatcher.ts`).
   */
  toggle?: WebToggleSignature | undefined;
  /** The same control's observed state before the successful press; never an inferred inverse. */
  toggleBefore?: WebToggleSignature | undefined;
  /** `web.dom.next_page`'s answer: the list moved, has no next page, or the move failed. */
  nextPage?: WebAutomationNextPageAnswer | undefined;
  /**
   * The output a succeeded action asks Core to route down instead of
   * `success`: `ended`, set exactly when `nextPage.outcome` is `ended`, which is
   * how a loop over the pages of a list leaves it. Lifted to the top of the
   * dispatch payload Core receives (`io/gateway-output-dispatcher.ts`).
   */
  route?: "ended" | undefined;
  /** The native dialog handled before this action, when there was one. */
  dialog?: WebAutomationObservedDialog | undefined;
  /** `web.dom.capture_snapshot` asked with `detectStructure`: the structure the page detected, or why none. Selectors, labels and counts only (D3). */
  structure?: WebAutomationStructureDetection | undefined;
  resolution?: WebAutomationTargetResolution | undefined;
  /**
   * A click or a navigation landed on a robot check that cleared by itself,
   * untouched, after `waitedMs` (`./cleared-check-wait.ts`). Only that outcome:
   * a check that needed a person fails the action instead.
   */
  checkWait?: WebAutomationClearedCheckWait | undefined;
  /**
   * The layers the extension's interference clearing closed while the action
   * ran, each as two closed words: its kind and the dismissal pressed
   * (`./cleared-layers.ts`). Absent when nothing was pressed.
   */
  clearedLayers?: WebAutomationClearedLayer[] | undefined;
  /**
   * What stands in the way now: on a result whose target was covered, or that
   * failed because a layer stood over the page, and on a rate-limit refusal
   * (`./obstruction.ts`, CC7 and CC8). Absent when nothing did.
   */
  obstruction?: WebAutomationObstruction | undefined;
  /**
   * A failed wait for text, or a failed text assertion: whether the document
   * holds the text without showing it (`hidden`) or not at all (`absent`).
   * Never on a success, nor when the page shows the text elsewhere
   * (`./text-sighting.ts`).
   */
  textPresence?: WebAutomationTextPresence | undefined;
  /** Beside `textPresence`: at most 3 snippets of shown text, at most 80 characters each, most like the awaited text. */
  visibleNear?: string[] | undefined;
  failure?: WebAutomationFailureRecord | undefined;
  startedAt: number;
  finishedAt: number;
};

/**
 * The bound on a validation's `expected` and `actual`. It is Core's
 * `AUTOMATION_STUDIO_FAILURE_RECORD_LIMITS.textMaxLength`, restated as a
 * number because the content script must not import Core's runtime: a failed
 * validation becomes a failure record's `expected` and `actual`, and Core's
 * parser drops a record that exceeds the bound whole rather than truncating it.
 * `domain/src/tests/action-result.test.ts` asserts the two agree.
 */
export const WEB_AUTOMATION_VALIDATION_TEXT_MAX_LENGTH = 1_024;

/** Bounds on `web.dom.upload`, so a file cannot make an action command unbounded on the wire. */
export const WEB_AUTOMATION_UPLOAD_MAX_FILE_BYTES = 1_048_576;
export const WEB_AUTOMATION_UPLOAD_MAX_TOTAL_BYTES = 4_194_304;

export const WEB_AUTOMATION_ACTION_TYPES: WebAutomationActionType[] = [
  "web.browser.navigate",
  "web.dom.click",
  "web.dom.hover",
  "web.dom.type",
  "web.dom.clear",
  "web.dom.select",
  "web.dom.scroll",
  "web.dom.keypress",
  "web.dom.wait_for_selector",
  "web.dom.wait_for_text",
  "web.dom.extract",
  "web.dom.extract_hierarchy",
  "web.dom.capture_snapshot",
  "web.dom.check",
  "web.dom.assert",
  "web.dom.extract_list",
  "web.dom.next_page",
  "web.dom.upload",
  "web.dom.dialog",
  "web.browser.tab",
  "web.browser.download"
];

/**
 * Each canonical output id mapped to the legacy dotted browser action alias it
 * replaced. The seven actions added in Week 1 were never on the wire under a
 * dotted name, so their alias is the name a pre-`web.` client would have used
 * and exists only to keep this map total.
 */
export const WEB_AUTOMATION_ACTION_TO_LEGACY_BROWSER = {
  "web.browser.navigate": "browser.navigate",
  "web.dom.click": "dom.click",
  "web.dom.hover": "dom.hover",
  "web.dom.type": "dom.type",
  "web.dom.clear": "dom.clear",
  "web.dom.select": "dom.select",
  "web.dom.scroll": "dom.scroll",
  "web.dom.keypress": "dom.keypress",
  "web.dom.wait_for_selector": "dom.wait_for_selector",
  "web.dom.wait_for_text": "dom.wait_for_text",
  "web.dom.extract": "dom.extract",
  "web.dom.extract_hierarchy": "dom.extract_hierarchy",
  "web.dom.capture_snapshot": "dom.capture_snapshot",
  "web.dom.check": "dom.check",
  "web.dom.assert": "dom.assert",
  "web.dom.extract_list": "dom.extract_list",
  "web.dom.next_page": "dom.next_page",
  "web.dom.upload": "dom.upload",
  "web.dom.dialog": "dom.dialog",
  "web.browser.tab": "browser.tab",
  "web.browser.download": "browser.download"
} as const satisfies Record<WebAutomationActionType, string>;
