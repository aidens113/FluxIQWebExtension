// Routes a browser action to the verb that performs it. Action types arrive
// canonical: `domain/src/client/gateway-mapping.ts` is the one place a legacy
// dotted alias is normalized, so only canonical types are matched here.
// Anything else -- `web.browser.navigate`, `web.browser.tab`, and
// `web.browser.download`, which the background worker runs, or a type that
// reached this frame unchecked -- falls through to UNSUPPORTED_TYPE.
// Every verb runs inside one try block timed from one start, and every branch
// is awaited rather than returned, so a rejection from any of them becomes the
// caller's failure result. A returned promise settles after the try block has
// exited and its rejection escapes the catch: `executeContentAction` would
// reject rather than resolve, and `message-handler.ts` would post no reply. The
// command would then end only at Core's runtime deadline -- the node's timeout
// plus Core's answer margin -- as `timed_out`, with no record of which verb
// failed or why. That is a lost failure, not a reported one.
//
// Only the two waits were awaited until 2026-09-11, when three Wave 2 workers
// found the hole independently. It had never fired, which is why it survived
// review: of the branches that were returned, all but three were synchronous
// verbs, whose throw happens during the try block and was always caught, and
// the three asynchronous ones -- assert, extract-list and scroll -- each wrap
// their own body in a catch that routes to `deps.failure`. Those catches are a
// convention nothing enforces, so the guarantee is asserted against this file
// rather than left to them: `tests/execute.test.ts` drives a verb into an
// asynchronous rejection and fails if a branch loses its await.
//
// A caught rejection goes to `deps.failure` -- `action-runtime/results.ts` --
// which classifies it through the domain's closed set. It lands on
// ACTION_FAILED rather than UNKNOWN: the verb ran and threw a reason no code
// names, which is what that member says, and unlike UNKNOWN it is retryable,
// which is right for the detached node or torn-down frame such a rejection
// almost always is.
//
// The fallthrough is the one throw here that is not a verb misbehaving, and it
// reports UNSUPPORTED_TYPE instead. The difference is retryability, and it is
// the whole reason the two are told apart: ACTION_FAILED is retryable, and an
// action type this build has no branch for will answer the same way however
// many times Core sends it, so classifying it as a rejected verb costs a full
// retry cycle before the same refusal. `UnsupportedActionTypeError` therefore
// carries the record rather than leaving it to be inferred from a bare `Error`
// -- the same seam `resolve-target.ts` uses for its own codes, which
// `results.ts` lifts off the thrown value in `reportedFailure`.
//
// One thing here is not routing. This is the only point that sees an action
// begin and end, so it is where the page the action started on is remembered
// and compared with the page it finished on: `page-identity.ts` turns a failed
// result into PAGE_CHANGED when the document was replaced or routed away while
// the verb ran. That code was in the closed set with no producer anywhere,
// which is a vocabulary promising a consumer something it never delivers, and
// the condition it names is exactly the one the rest of the target work does
// not check -- the resolver refuses a candidate the recording contradicts, and
// nothing asks whether the page is still the page.

// One thing more is not routing either, and it wraps everything above. Every
// verb here resolves its target in the first millisecond the command arrives and
// acts on it at once, so a page that had not drawn the element yet failed
// TARGET_NOT_FOUND instantly and the Flow stopped -- unless the *model* had
// authored a wait node, which made the runtime defensive only where a model
// remembered to make it so. `action-runtime/recovery/` closes that for every
// verb at once: a recoverable page fault is waited out and the verb is run
// again, bounded to about five seconds and never past the command's own
// `timeoutMs`, with an account of what was absorbed put on the result's texts.
// A retry calls the verb afresh, so the target is re-resolved and no element
// reference survives between attempts, which is what makes a moved target and a
// stale reference the same fix as a late one. A verb that changes the page is
// retried only on a fault decided before it dispatched anything, so a click
// whose confirmation was lost is never pressed twice; `recovery/fault.ts` draws
// that line and says why each side of it is where it is.

// Two things more ride on that wrapping (t656). A click that succeeded tells
// `interference/run-opened.ts` which layers it opened, so no later clearing
// presses the way out of the Flow's own menu, drawer or picker; the layers over
// the page are read before the press and again after it, and the control is the
// one the verb resolved. And a result whose code says the target was found but
// not shown says so on its resolution measurement too (`shown: false`, from the
// code's definition in the domain), so a reader does not take a control hidden
// inside a closed container for one the page does not have.

import {
  WEB_AUTOMATION_FAILURE_CODES,
  WEB_AUTOMATION_FAILURE_CODE_DEFINITIONS,
  isWebAutomationFailureCode,
  webAutomationFailureRecord,
  type WebAutomationClearedLayer,
  type WebAutomationFailureCarrier,
  type WebAutomationFailureRecord
} from "@fluxiq-web-extension/domain/client";
import type { EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import type { BrowserActionCommand, BrowserActionResult } from "../types";
import type { ContentActionDependencies } from "./types";
import { TargetResolutionError } from "../action-runtime";
import { clearableLayerOverPage, layerKind, pressWaysOut, runOpenedLayers, type ClearingTarget } from "../action-runtime/interference";
import { markAgentOpenedLayer } from "../environment-view";
import { composedContains, composedParent, shadowHostsOf } from "../shadow-dom";
import { faultMayHideBehindLayer, recordRecovery, runWithRecovery } from "../action-runtime/recovery";
import { requiredChoiceUnmet } from "../action-runtime/required-choices";
import { snapshotCaptureOptionsFor } from "../../shared/snapshot-capture-options";
import { loadingEvidence } from "../evidence";
import { ensureNoticeObserver, recordActionUrlStart, recordActionUrlTransition } from "../page-changes";
import { actionRefOf, contentVerbName } from "./action-parameters";
import { observePageIdentity, reportPageChange } from "./page-identity";
import { watchActionNavigation } from "../action-runtime/navigation-watch";
import { actedClock } from "../action-runtime/acted-at";
import { settleAddressMove } from "../action-runtime/page-work";
import { watchActionTransition } from "./transition-settle";
import { captureSnapshotAction } from "./capture-snapshot";
import { waitForSelectorAction } from "./wait-for-selector";
import { waitForTextAction } from "./wait-for-text";
import { extractAction } from "./extract";
import { extractHierarchyAction } from "./extract";
import { clickAction } from "./click";
import { hoverAction } from "./hover";
import { typeAction } from "./type";
import { clearAction } from "./clear";
import { selectAction } from "./select";
import { scrollAction } from "./scroll";
import { keypressAction } from "./keypress";
import { checkAction } from "./check";
import { assertAction } from "./assert";
import { extractListAction } from "./extract";
import { nextPageAction } from "./next-page";
import { uploadAction } from "./upload";
import { dialogAction } from "./dialog";

/**
 * An action type no branch above routes: the client cannot run it at all,
 * which is UNSUPPORTED_TYPE and not a failed action.
 *
 * It carries the record rather than a message alone because the code is the
 * part that matters and nothing downstream can rediscover it: a plain `Error`
 * classifies as ACTION_FAILED, which is retryable, and no retry can make this
 * build implement a verb it does not have. `results.ts` reads `failure` off a
 * thrown value structurally and trusts it only when the code is one the closed
 * set names, so the record is built by `webAutomationFailureRecord` from that
 * set -- the wire string is never written here.
 */
class UnsupportedActionTypeError extends Error implements WebAutomationFailureCarrier {
  readonly failure: WebAutomationFailureRecord;

  constructor(actionType: string) {
    super(`Unsupported action type: ${actionType}`);
    this.name = "UnsupportedActionTypeError";
    this.failure = {
      ...webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.UNSUPPORTED_TYPE, {
        expected: "an action type this content script implements",
        actual: `${actionType} has no verb in this build`
      }),
      effect: "unacted"
    };
  }
}

/**
 * Runs one action and reports what happened, against the page it started on.
 *
 * The page identity is read here rather than inside a verb because this is the
 * only point that sees an action begin *and* end. Every verb resolves a target
 * and then acts, and several wait in between; if the document is replaced or
 * routed away during that, the verb's own answer names a cause that belongs to
 * a page nobody asked about. `page-identity.ts` says when that happened and
 * which codes PAGE_CHANGED supersedes -- it had no producer at all until this
 * one, which made the member of the closed set a promise nothing kept.
 */
export async function executeContentAction(action: BrowserActionCommand, deps: ContentActionDependencies, onFirstAct?: () => void): Promise<BrowserActionResult> {
  // A page that moved its address in place since the last action is let finish
  // its redraw first (task speed S10, `action-runtime/page-work/`): the wait the
  // worker made before, now made here, before the action's own clock starts.
  const verb = contentVerbName(action.actionType);
  if (verb !== "wait_for_text" && verb !== "wait_for_selector") {
    await addressSettled();
  }
  const startedAt = Date.now();
  const urlBefore = typeof location !== "undefined" ? location.href : undefined;
  if (typeof document !== "undefined") ensureNoticeObserver(document);
  recordActionUrlStart(urlBefore);
  // What the document says of its own navigation while the action runs, for the
  // worker's landing check (task speed S10, `action-runtime/navigation-watch.ts`).
  const navigation = watchActionNavigation();
  const transition = tracksNavigationTransition(action) ? watchActionTransition() : undefined;
  // When the action first acts on the page, for the step's decision-to-press (task speed S10, `action-runtime/acted-at/`),
  // and the worker's act mark sent just before it (t968, `action-runtime/act-mark/`).
  actedClock.begin(onFirstAct);
  let resolved: Element | undefined;
  const watched = resolvedNoted(deps, (element) => { resolved = element; });
  // What the defence pressed between attempts, for the result's own record of it.
  const cleared: WebAutomationClearedLayer[] = [];
  let ran: Awaited<ReturnType<typeof runWithRecovery>>;
  let transitionState: { settled: boolean; leaving: boolean } = { settled: true, leaving: false };
  let lastOpenedPress: { pressed: Element; before: ReturnType<typeof runOpenedLayers.snapshot>; beforeDialogs: Set<Element>; beforeUrl: string | undefined } | undefined;
  try {
    ran = await runWithRecovery(
      action,
      startedAt,
      async () => {
        const startedOn = observePageIdentity();
        // An option the saved act requires chosen that does not stand refuses the act before anything is touched (t1030).
        const unmet = requiredChoiceUnmet(action, (command) => deps.resolveTarget(command));
        if (unmet) return deps.failure(action, unmet, startedAt);
        if (!pressesControl(action)) return reportPageChange(await routeContentAction(action, watched, startedAt), startedOn);
        const before = runOpenedLayers.snapshot();
        const beforeDialogs = snapshotOpenAgentLayers();
        const beforeUrl = typeof location !== "undefined" ? location.href : undefined;
        let pressed: Element | undefined;
        const outcome = reportPageChange(await routeContentAction(action, resolvedNoted(watched, (element) => { pressed = element; }), startedAt), startedOn);
        if (outcome.status === "succeeded") {
          runOpenedLayers.note(pressed, before);
          recordNewlyOpenedAgentLayers(pressed, beforeDialogs);
          if (pressed) lastOpenedPress = { pressed, before, beforeDialogs, beforeUrl };
        }
        return outcome;
      },
      undefined,
      undefined,
      // Every intervention, and the probe that decides whether a missing target
      // is worth one, is told what the step says of its target, so the layer the
      // step works in is never cleared (`interference/clearing-target.ts`). A
      // target the page has not drawn (`target_absent`) was not resolved by the
      // attempt that just failed, so it is not resolved again here -- the layer
      // probe is asked for that fault alone -- and it is spared by its selector
      // and its recorded names instead. The wall that hides it holds neither, so
      // that wall is still cleared (`presence.ts`); the prompt a "Not now" step
      // is aimed at is not. For that fault only a wall is pressed at all, and no
      // clearing presses a layer an earlier press of the run opened (t656,
      // `interference/clearable-layers.ts`).
      (fault) => {
        const missing = faultMayHideBehindLayer(fault);
        const pressed = pressWaysOut(clearingTarget(action, deps, !missing), missing ? "walls" : "any");
        cleared.push(...pressed);
        return pressed.length;
      },
      () => clearableLayerOverPage(clearingTarget(action, deps, false)),
      undefined,
      undefined,
      // A back-off long enough to notice is told to the worker, and on to Core, as a retry (t1099).
      deps.progress
    );
    if (transition !== undefined && ran.result.status === "succeeded") {
      transitionState = await transition.settle(action, startedAt);
      const currentUrl = typeof location !== "undefined" ? location.href : undefined;
      if (lastOpenedPress && !transitionState.leaving && currentUrl === lastOpenedPress.beforeUrl && lastOpenedPress.pressed.isConnected !== false) {
        runOpenedLayers.note(lastOpenedPress.pressed, lastOpenedPress.before);
        recordNewlyOpenedAgentLayers(lastOpenedPress.pressed, lastOpenedPress.beforeDialogs);
      }
    }
  } finally {
    navigation.stop();
    transition?.stop();
    recordActionUrlTransition(urlBefore, typeof location !== "undefined" ? location.href : undefined);
  }
  const answered = measuredShown(recordRecovery(ran.result, ran.account, cleared));
  // A key sent with no target of its own goes to the focused control, whose form says where it submits.
  const seen = navigation.seen(resolved ?? focusedElement());
  if (seen) answered.navigation = seen;
  const actedAt = actedClock.read();
  if (actedAt !== undefined) answered.actedAt = actedAt;
  const transitioning = seen?.began === true
    || seen?.opened === true
    || transitionState.leaving
    || !transitionState.settled
    || initiatedLinkNavigation(answered);
  return attachViewIfWanted(action, answered, deps, transitioning);
}

const PASSIVE_LOADING = /^(?:loading|interactive|pending-navigation)$/iu;

/** Attaches a freshly captured `EnvironmentView` on view-returning actions (and failures) when `deps.captureView` is provided. */
function attachViewIfWanted(
  action: BrowserActionCommand,
  result: BrowserActionResult,
  deps: ContentActionDependencies,
  transitioning: boolean
): BrowserActionResult {
  if (!action.actionType.startsWith("web-automation.")) return result;
  const existing = (result as { view?: EnvironmentView | undefined }).view;
  if (existing !== undefined || typeof deps.captureView !== "function") return result;
  if (result.status === "succeeded" && isDataReturnVerb(contentVerbName(action.actionType))) return result;
  const options = contentVerbName(action.actionType) === "capture_snapshot"
    ? snapshotCaptureOptionsFor(action)
    : transitioning
      ? { settled: false }
      : undefined;
  const view = deps.captureView(options);
  return { ...result, view: options === undefined ? promoteQuietPaintedView(view) : view } as BrowserActionResult;
}

function promoteQuietPaintedView(view: EnvironmentView): EnvironmentView {
  if (view.settled !== false || view.nodes.length === 0) return view;
  const loading = view.context?.loading?.trim();
  if (loading !== undefined && loading !== "" && !PASSIVE_LOADING.test(loading)) return view;
  if (hasEmptyMainShell(view)) return view;
  if (typeof document !== "undefined") {
    const liveLoading = loadingEvidence();
    if (liveLoading.busyRegions.length > 0 || liveLoading.indicators.length > 0) return view;
  }
  if (!view.context || !("loading" in view.context)) return { ...view, settled: true };
  const { loading: _loading, ...restContext } = view.context;
  return {
    ...view,
    settled: true,
    ...(Object.keys(restContext).length > 0 ? { context: restContext } : {})
  };
}

function hasEmptyMainShell(view: EnvironmentView): boolean {
  let foundMain = false;
  let mainHasContent = false;
  const hasContent = (node: EnvironmentView["nodes"][number]): boolean => {
    if (node.hidden === true) return false;
    const text = typeof node.attributes.text === "string" ? node.attributes.text.trim() : "";
    if (text.length > 0 || (node.actions?.length ?? 0) > 0) return true;
    return (node.children ?? []).some(hasContent);
  };
  const visit = (nodes: EnvironmentView["nodes"]): void => {
    for (const node of nodes) {
      if (node.hidden === true) continue;
      if (node.attributes.kind === "main" || node.attributes.role === "main") {
        foundMain = true;
        if ((node.children ?? []).some(hasContent)) {
          mainHasContent = true;
          return;
        }
      } else if (node.children) {
        visit(node.children);
        if (mainHasContent) return;
      }
    }
  };
  visit(view.nodes);
  return foundMain && !mainHasContent;
}

function tracksNavigationTransition(action: BrowserActionCommand): boolean {
  const verb = contentVerbName(action.actionType);
  return verb === "click" || verb === "type" || verb === "keypress"
    || verb === "select" || verb === "check" || verb === "scroll" || verb === "next_page";
}

function initiatedLinkNavigation(result: BrowserActionResult): boolean {
  return result.status === "succeeded"
    && contentVerbName(result.actionType) === "click"
    && result.validation?.status === "passed"
    && result.validation.actual.includes("was initiated");
}

function isDataReturnVerb(verb: string): boolean {
  return verb === "read" || verb === "read_list" || verb === "extract" || verb === "extract_list" || verb === "extract_hierarchy";
}

/** `settleAddressMove`, which never fails an action: a page it cannot ask is acted on as it stands, as the worker's wait did on its deadline. */
async function addressSettled(): Promise<void> {
  try {
    await settleAddressMove();
  } catch {
    /* best-effort: the wait only delays an action; a document it cannot observe is acted on as it stands */
  }
}

/** The focused element, where there is a document to ask. */
function focusedElement(): Element | undefined {
  return typeof document === "undefined" ? undefined : document.activeElement ?? undefined;
}

const LAYER_OPENING_VERBS = new Set(["click", "hover", "keypress", "check", "select", "type", "dialog", "next_page"]);
const AGENT_LAYER_SELECTOR = 'dialog[open], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [aria-modal="true"]';
const NON_AGENT_LAYER_KINDS = new Set(["consent", "rate_limit", "robot_check"]);

/** Any act capable of opening a dialog, menu, drawer, or picker tracks its opened layers (`interference/run-opened.ts`). */
function pressesControl(action: BrowserActionCommand): boolean {
  return LAYER_OPENING_VERBS.has(contentVerbName(action.actionType));
}

function snapshotOpenAgentLayers(control?: Element): Set<Element> {
  const result = new Set<Element>();
  const roots: Array<Pick<Document, "querySelectorAll">> = [];
  if (typeof document !== "undefined" && typeof document.querySelectorAll === "function") roots.push(document);
  const rootNode = control && typeof control.getRootNode === "function" ? control.getRootNode() as Partial<Pick<Document, "querySelectorAll">> : undefined;
  if (rootNode && typeof rootNode.querySelectorAll === "function" && !roots.includes(rootNode as Pick<Document, "querySelectorAll">)) {
    roots.push(rootNode as Pick<Document, "querySelectorAll">);
  }
  for (const root of roots) {
    try {
      for (const el of root.querySelectorAll(AGENT_LAYER_SELECTOR)) {
        if (el.isConnected === false || el.hasAttribute?.("hidden")) continue;
        if (typeof getComputedStyle === "function") {
          const style = getComputedStyle(el);
          if (style.display === "none" || style.visibility === "hidden") continue;
        }
        if (typeof el.getClientRects === "function" && el.getClientRects().length === 0) continue;
        result.add(el);
      }
    } catch {
      /* best-effort: unreadable root node cannot contribute agent layer snapshots */
    }
  }
  return result;
}

function recordNewlyOpenedAgentLayers(control: Element | undefined, before: ReadonlySet<Element>): void {
  if (!control) return;
  try {
    const fresh: Element[] = [];
    for (const layer of snapshotOpenAgentLayers(control)) {
      if (before.has(layer)) continue;
      let kind: string | undefined;
      try { kind = layerKind(layer); } catch { /* best-effort: skip layerKind when DOM globals are unavailable */ }
      if (kind && NON_AGENT_LAYER_KINDS.has(kind)) continue;
      fresh.push(layer);
    }
    if (fresh.length === 0) return;
    const tied = fresh.filter((layer) => layerTiedToControl(layer, control));
    for (const layer of tied) markAgentOpenedLayer(layer);
    const expanded = nearestExpandedAgentLayer(fresh.filter((layer) => !tied.includes(layer)), control);
    if (expanded) markAgentOpenedLayer(expanded);
  } catch {
    /* best-effort: never break action dispatch for layer provenance tracking */
  }
}

function layerTiedToControl(layer: Element, control: Element): boolean {
  if (composedContains(layer, control)) return true;
  const host = shadowHostsOf(control)[0];
  if (host !== undefined && composedContains(host, layer)) return true;
  const ids = `${control.getAttribute?.("aria-controls") ?? ""} ${control.getAttribute?.("aria-owns") ?? ""}`.split(/\s+/u).filter(Boolean);
  return ids.some((id) => {
    const root = typeof control.getRootNode === "function" ? control.getRootNode() as Partial<Pick<Document, "getElementById">> : undefined;
    const named = (typeof root?.getElementById === "function" ? root.getElementById(id) : null)
      ?? (typeof document !== "undefined" && typeof document.getElementById === "function" ? document.getElementById(id) : null);
    return named !== null && (composedContains(layer, named) || composedContains(named, layer));
  });
}

function nearestExpandedAgentLayer(candidates: readonly Element[], control: Element): Element | undefined {
  if (control.getAttribute?.("aria-expanded") !== "true" || candidates.length === 0) return undefined;
  const containers: Element[] = [];
  for (let current = composedParent(control); current; current = composedParent(current)) {
    const name = current.localName;
    if (name === "body" || name === "html") break;
    containers.push(current);
  }
  let best: Element | undefined;
  let bestDepth = Number.POSITIVE_INFINITY;
  let tied = false;
  for (const candidate of candidates) {
    const depth = containers.findIndex((container) => composedContains(container, candidate));
    if (depth < 0) continue;
    if (depth < bestDepth) {
      best = candidate;
      bestDepth = depth;
      tied = false;
    } else if (depth === bestDepth) {
      tied = true;
    }
  }
  return tied ? undefined : best;
}

/**
 * The dependencies, with each element the verb resolves handed to `noted`: the
 * last one is the control it pressed. Every other capability is the caller's
 * own, looked up through the prototype, so nothing else changes.
 */
function resolvedNoted(deps: ContentActionDependencies, noted: (element: Element) => void): ContentActionDependencies {
  const resolveTarget: ContentActionDependencies["resolveTarget"] = (command) => {
    const resolved = deps.resolveTarget(command);
    noted(resolved.element);
    return resolved;
  };
  return Object.create(deps, { resolveTarget: { value: resolveTarget } }) as ContentActionDependencies;
}

/**
 * The result, its resolution measurement saying `shown: false` when its code's
 * definition says the target was found and not shown (TARGET_NOT_SHOWN). Written
 * in place, for the reason `recovery/record.ts` gives; a result with no
 * measurement is left as it is.
 */
function measuredShown(result: BrowserActionResult): BrowserActionResult {
  const code = result.failure?.code;
  if (result.status === "succeeded" || !result.resolution || !isWebAutomationFailureCode(code)) return result;
  if (WEB_AUTOMATION_FAILURE_CODE_DEFINITIONS[code].shown === false) result.resolution = { ...result.resolution, shown: false };
  return result;
}

/**
 * What the step says of its target, for the defence to spare the layer that
 * holds it: the element it resolves to now (when `resolve` asks for it), its
 * selector, and the names its recorded fingerprint carries (accessible name,
 * label, text). Read afresh at each intervention, as each attempt resolves its
 * target afresh.
 */
function clearingTarget(action: BrowserActionCommand, deps: ContentActionDependencies, resolve: boolean): ClearingTarget {
  const fingerprints = [action.element, action.options?.element].filter(isRecord);
  const selector = action.selector ?? fingerprints.map((print) => print.selector).find(isText);
  const names = fingerprints.flatMap((print) => [print.accessibleName, print.label, print.visibleText, print.text, print.ariaLabel]).filter(isText);
  return { element: resolve ? ownTarget(action, deps) : undefined, selector, names };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * The action's own target as the page holds it now, which the defence between
 * attempts must not clear the layer of (`interference/overlays.ts`): the form
 * drawer a field is typed in, the consent wall whose "Accept all" is pressed.
 * Resolved afresh, as each attempt resolves it, so no element reference is
 * carried between attempts. An action that names no target (no selector and no
 * recorded element), or a target that no longer resolves, spares nothing.
 */
function ownTarget(action: BrowserActionCommand, deps: ContentActionDependencies): Element | undefined {
  if (!actionRefOf(action) && !action.selector && !action.element && !action.options?.element) return undefined;
  try {
    return deps.resolveTarget(action).element;
  } catch (error) {
    // Not found or ambiguous: there is no one element to spare, which is an
    // answer. Anything else is a fault in the resolution itself, and is thrown.
    if (error instanceof TargetResolutionError) return undefined;
    throw error;
  }
}

type VerbRunner = (action: BrowserActionCommand, deps: ContentActionDependencies, startedAt: number) => Promise<BrowserActionResult> | BrowserActionResult;

const VERB_BY_NAME: Readonly<Record<string, VerbRunner>> = {
  capture_snapshot: captureSnapshotAction,
  wait_for_selector: waitForSelectorAction,
  wait_for_text: waitForTextAction,
  extract: extractAction,
  read: extractAction,
  extract_hierarchy: extractHierarchyAction,
  click: clickAction,
  hover: hoverAction,
  type: typeAction,
  clear: clearAction,
  select: selectAction,
  scroll: scrollAction,
  keypress: keypressAction,
  check: checkAction,
  assert: assertAction,
  extract_list: extractListAction,
  read_list: extractListAction,
  next_page: nextPageAction,
  upload: uploadAction,
  dialog: dialogAction
};

/**
 * The routing itself, and the guarantee that every branch is awaited inside the
 * try block. Split from `executeContentAction` only so the page-identity read
 * brackets it; the `catch` below is still the one thing between a verb's
 * rejection and a hung command.
 */
async function routeContentAction(action: BrowserActionCommand, deps: ContentActionDependencies, startedAt: number): Promise<BrowserActionResult> {
  try {
    const runner = VERB_BY_NAME[contentVerbName(action.actionType)];
    if (!runner) throw new UnsupportedActionTypeError(action.actionType);
    return await runner(action, deps, startedAt);
  } catch (error) {
    return deps.failure(action, error, startedAt);
  }
}
