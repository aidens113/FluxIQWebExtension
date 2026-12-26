// The type verb: enter text into the resolved field, and prove the field kept
// it.
//
// Typing goes through the keyboard capability, so each character is a real
// key and input sequence (decision D5) rather than one value assignment: a
// combobox or autocomplete that filters per keystroke sees the keystrokes.
// Native number/calendar/time controls instead commit one browser-validated
// whole value: their native setter discards incomplete prefixes. Page key and
// beforeinput refusal still prevents that commit; all events remain synthetic.
// The post-condition is a value read-back -- the field is asked what it holds
// afterwards rather than assumed to hold what was sent -- so a read-only
// field, a page that rewrites the value in its own `input` handler, and a
// target that was never typeable all report `failed` with Core's
// `output_not_observed` instead of a silent success.
//
// A field a person could not have typed into at all -- disabled, hidden, or
// covered -- is refused by the same actionability gate `web.dom.click` uses,
// before a single key is dispatched. That refusal is ACTION_REJECTED carrying
// the capability's own code, which says why the field was unreachable; the
// read-back failure it replaces could only say that the text was not there.
//
// The read-back is the reason this verb has to redact. Both halves of the
// validation are built from the text, so typing into a password field returned
// the secret to the gateway twice in one result until Wave 3. The text is now
// quoted only when the control is not sensitive, by the one shared rule; when
// it is, the validation still says whether the field kept what was sent, and
// gives the length instead of the content.
//
// Each validation also *declares* that redaction, with `redacted: withheld`.
// The domain cannot tell an already-redacted string from a leaked one, so
// without the declaration it withholds every comparison on a sensitive control
// and replaces both strings with a marker -- losing "the field holds the text
// that was sent, a withheld value of 12 characters", which is the whole reason
// the phrasing above was written. The declaration is what buys it back, and it
// is a statement about these two strings only: it says this verb built them
// through `describeFieldValue`, never that the control is safe.
//
// Typing sends the characters and no other key, so a field that belongs to a
// form leaves that form unsent, and the result says so (`unsentForm`). Live
// runs 36 and 37 (t193, bigbox) typed a shorter product name into the results
// page's search field, were told only "Text entered.", and then searched the
// unchanged page for results eleven and twelve times. A command with `submit`
// then presses Enter in the field, which sends its form the way a person's
// Enter does (`../action-runtime/keyboard/implicit-submission.ts`): a search
// typed and sent is one step. Typing that held and a send that did not is a
// failed step, because sending was what was asked.
//
// A target that holds no typed text at all -- a `<span>`, a heading, a
// checkbox -- is not a field the text failed to stick in: typing into it fails
// the same way every time. So it fails with TARGET_NOT_ACTIONABLE, which is
// not retryable and which a repair may answer, rather than the read-back's
// OUTPUT_NOT_OBSERVED, which is retryable. Round 12 build 1
// (`run-mv62icw0-2be384b4`, t486) typed into a quantity `<span>` and the
// runtime retried it three times, telling the model it might yet pass.
//
// At a humanness above 0 the characters are typed with a person's cadence
// (`../action-runtime/humanness/`): a gap before each character after the
// first, drawn from the command's own generator and fitted within its time, so
// the same events reach the same final value, only spread out. At 0, or with
// no level, typing is the synchronous path it always was.

import { WEB_AUTOMATION_FAILURE_CODES, webAutomationBaseTimeoutMs } from "@fluxiq-web-extension/domain/client";
import { commandHumanness, recordHumanness, fitWithinCommand, typingGaps } from "../action-runtime/humanness";
import { markRequestStarts } from "../action-runtime/ignored-press";
import { REQUEST_ANSWERED_EVENT } from "../../shared/request-start-event";
import { PAGE_WORK_BUSY_EVENT, PAGE_WORK_WATCHED_EVENT } from "../../shared/scheduled-work-event";
import { isWithinSensitiveControl } from "../sensitive-text";
import type { BrowserActionCommand, BrowserActionResult } from "../types";
import { parameterBoolean, parameterString } from "./action-parameters";
import type { ContentActionDependencies } from "./types";
import { describeFieldValue } from "./value-redaction";

export async function typeAction(action: BrowserActionCommand, deps: ContentActionDependencies, startedAt: number): Promise<BrowserActionResult> {
  // Above humanness 0 the result says so; no press is aimed here, so `aimed` is false (`recordHumanness`).
  return recordHumanness(await typeActionResult(action, deps, startedAt), commandHumanness(action), false);
}

/**
 * Types `text` with a person's gaps, told as the command's one humanness pause when
 * they total enough to notice (t1099): the gaps are part of typing, never one wait each.
 */
async function typeWithGaps(element: Element, text: string, gaps: number[], deps: ContentActionDependencies): Promise<void> {
  const end = deps.progress?.humanness(gaps.reduce((sum, gap) => sum + gap, 0));
  try {
    await deps.keyboard.typeText(element, text, gaps);
  } finally {
    end?.();
  }
}

async function typeActionResult(action: BrowserActionCommand, deps: ContentActionDependencies, startedAt: number): Promise<BrowserActionResult> {
  const { element, resolution } = deps.resolveTarget(action);
  const text = action.text ?? parameterString(action, "text") ?? action.value ?? "";
  const submit = action.submit === true || parameterBoolean(action, "submit") === true;
  const withheld = isWithinSensitiveControl(element);
  const evidence = () => ({ element: deps.describeElement(element), snapshot: deps.captureSnapshot(), resolution });

  const report = deps.checkActionability(element);
  if (!report.actionable) {
    return deps.rejected(action, startedAt, report.code, "a target that can be typed into", report.detail, { ...evidence(), blockedAt: report.point, target: element, refusedBeforeDispatch: true });
  }

  if (!holdsText(element)) {
    return deps.success(action, startedAt, "The target holds no typed text.", {
      status: "failed",
      expected: `a text field or editable element holding ${describeFieldValue(text, withheld)}`,
      actual: `the target is a <${element.tagName.toLowerCase()}>, which holds no typed text`,
      redacted: withheld
    }, { ...evidence(), refusedBeforeDispatch: true }, WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_ACTIONABLE);
  }

  const beforeTypingExpanded = isSearchControlExpanded(element);
  const human = commandHumanness(action);
  await enterText(element, text, human, action, startedAt, deps);
  // Observe queued page handlers / controlled framework updates before proving the edit or sending its form.
  await waitForInputSettle();

  // Lazy-hydrated inputs (e.g., SSR search fields replaced by a framework component on focus/input)
  // can detach the original node while replacing it with a connected live field.
  let target = liveTypedTarget(element, action, deps);
  if (target !== element && enteredText(target) !== text && deps.checkActionability(target).actionable) {
    await enterText(target, text, human, action, startedAt, deps);
    await waitForInputSettle();
    target = liveTypedTarget(target, action, deps);
  }
  const targetEvidence = () => ({ element: deps.describeElement(target), snapshot: deps.captureSnapshot(), resolution });

  const actual = enteredText(target);
  // Event handlers may replace the field while the detached original still holds text.
  // That object's value cannot prove the current page accepted the requested edit.
  const connected = target.isConnected;
  const held = connected && actual === text;
  const typed = { expected: `the field holds ${describeFieldValue(text, withheld)}`, actual: connected ? heldText(actual, text, withheld) : "the original field was detached during typing", redacted: withheld };
  if (held && submit) {
    const sendReport = deps.checkActionability(target);
    if (!sendReport.actionable) {
      return deps.rejected(action, startedAt, sendReport.code, "an edited field reachable for Enter", sendReport.detail, { ...targetEvidence(), blockedAt: sendReport.point, target, actEffect: "ambiguous" });
    }
    const reaction = beginFormlessEnterWatch(target, beforeTypingExpanded);
    let sent: ReturnType<ContentActionDependencies["keyboard"]["pressKey"]>;
    let submitted: boolean;
    try {
      sent = deps.keyboard.pressKey(target, "Enter");
      if (sent.noFormSubmission === true) {
        submitted = await reaction.waitForReaction(formlessEnterWindowMs(action));
      } else {
        submitted = sent.held;
      }
    } finally {
      reaction.stop();
    }
    const detail = sent.noFormSubmission === true && !submitted
      ? `${sent.detail}, and neither the URL, network activity, autocomplete popover, nor page content changed after Enter`
      : sent.detail;
    return deps.success(action, startedAt, submitted ? "Text entered, then Enter pressed in the field." : "Text entered, but Enter did not send the field's form.", {
      status: submitted ? "passed" : "failed",
      expected: `${typed.expected}, then ${sent.expected}`,
      actual: `${typed.actual}; ${detail}`,
      redacted: withheld
    }, targetEvidence());
  }
  const unsent = held ? unsentForm(target) : undefined;
  return deps.success(action, startedAt, held ? `Text entered.${unsent ? ` ${unsent}` : ""}` : "The field did not keep the text.", { status: held ? "passed" : "failed", ...typed }, targetEvidence());
}

async function enterText(
  element: Element,
  text: string,
  human: ReturnType<typeof commandHumanness>,
  action: BrowserActionCommand,
  startedAt: number,
  deps: ContentActionDependencies
): Promise<void> {
  if (human) await typeWithGaps(element, text, fitWithinCommand(typingGaps(text, human), action, startedAt), deps);
  else deps.keyboard.typeText(element, text);
}

/**
 * When a lazy-hydrated widget replaces a field during focus/typing, resolves its connected
 * replacement so verification and Enter submission act on the live field instead of a detached node.
 */
function liveTypedTarget(element: Element, action: BrowserActionCommand, deps: ContentActionDependencies): Element {
  if (element.isConnected !== false) return element;
  try {
    const again = deps.resolveTarget(action).element;
    if (again !== element && again.isConnected !== false && holdsText(again)) return again;
  } catch {
    /* best-effort: detached original may fail re-resolution before falling back to activeElement */
  }
  const active = typeof document !== "undefined" ? document.activeElement : null;
  if (active && active !== element && active.isConnected !== false && sameHydratedField(element, active)) {
    return active;
  }
  return element;
}

function sameHydratedField(original: Element, candidate: Element): boolean {
  if (!(original instanceof HTMLInputElement) || !(candidate instanceof HTMLInputElement)) return false;
  if (!holdsText(candidate)) return false;
  const origName = original.getAttribute("name")?.trim();
  const candName = candidate.getAttribute("name")?.trim();
  if (origName && candName && origName === candName) return true;
  const origLabel = (original.getAttribute("aria-label") || original.getAttribute("placeholder") || "").trim();
  const candLabel = (candidate.getAttribute("aria-label") || candidate.getAttribute("placeholder") || "").trim();
  return Boolean(origLabel && candLabel && origLabel === candLabel);
}

/**
 * What the field ended up holding. A withheld value cannot be quoted, so the
 * string says whether it is the text that was sent -- which is the whole point
 * of the read-back -- and carries its length, never its content.
 */
function heldText(actual: string, sent: string, withheld: boolean): string {
  if (!withheld) return `the field holds "${actual}"`;
  if (actual === sent) return `the field holds the text that was sent, ${describeFieldValue(actual, true)}`;
  return `the field holds ${describeFieldValue(actual, true)}, which is not the text that was sent`;
}

/** Typing needs somewhere for the characters to go: a text-valued control, or an editable host. */
function holdsText(element: Element): boolean {
  if (element instanceof HTMLTextAreaElement) return true;
  if (element instanceof HTMLInputElement) return !["checkbox", "radio", "file"].includes(element.type);
  return element instanceof HTMLElement && element.isContentEditable;
}

/** What the target holds now: a control's value, or an editable host's text. */
function enteredText(element: Element): string {
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) return element.value;
  return element.textContent ?? "";
}

/** The longest control name quoted back. */
const MAX_CONTROL_NAME = 40;

/**
 * What a field's unsent form means, when the field has one: no Enter was
 * pressed and no button, so the page has seen the text but not been asked to
 * act on it. Names the form's own submit control when it has one.
 */
function unsentForm(element: Element): string | undefined {
  const form = element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement ? element.form : null;
  if (!form) return undefined;
  const submit = form.querySelector('button[type="submit"], input[type="submit"], button:not([type])');
  const name = submit ? controlName(submit) : "";
  const press = name ? `press its "${name}" button (or Enter in the field)` : "press Enter in the field";
  return `Typing pressed no other key, so the field's form was not sent: if the page has not answered the text, ${press} to send it, or type with submit set to true.`;
}

/** A control's own name: its label, else its words, else an input's value. */
function controlName(control: Element): string {
  const named = control.getAttribute("aria-label") || control.textContent || (control instanceof HTMLInputElement ? control.value : "");
  return named.replace(/\s+/gu, " ").trim().slice(0, MAX_CONTROL_NAME);
}

/** Default async settle window for formless SPA instant-search Enter presses. */
const FORMLESS_ENTER_SETTLE_MS = 800;
const FORMLESS_ENTER_POLL_MS = 40;
const POPOVER_SELECTOR = '[role="listbox"], [role="dialog"], [role="alertdialog"]';

function formlessEnterWindowMs(action: BrowserActionCommand): number {
  const timeoutMs = webAutomationBaseTimeoutMs(action);
  if (timeoutMs === undefined) return FORMLESS_ENTER_SETTLE_MS;
  return Math.max(0, Math.min(Math.floor(timeoutMs), FORMLESS_ENTER_SETTLE_MS));
}

function isSearchControlExpanded(element: Element): boolean {
  return element.getAttribute?.("aria-expanded") === "true";
}

function visiblePopovers(): Set<Element> {
  const found = new Set<Element>();
  if (typeof document === "undefined" || typeof document.querySelectorAll !== "function") return found;
  try {
    for (const el of document.querySelectorAll(POPOVER_SELECTOR)) {
      if (el.isConnected === false || el.hasAttribute?.("hidden") || el.getAttribute?.("aria-hidden") === "true") continue;
      if (typeof getComputedStyle === "function") {
        const style = getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") continue;
      }
      found.add(el);
    }
  } catch {
    /* best-effort: unavailable popover query treats no popover as visible */
  }
  return found;
}

function beginFormlessEnterWatch(target: Element, beforeTypingExpanded: boolean) {
  const view = typeof window !== "undefined" ? window : undefined;
  const beforeHref = typeof location !== "undefined" ? location.href : undefined;
  const beforePopovers = visiblePopovers();
  const pageWorkWatched = typeof view?.dispatchEvent === "function" && typeof Event === "function"
    ? !view.dispatchEvent(new Event(PAGE_WORK_WATCHED_EVENT, { cancelable: true }))
    : false;
  const pageWorkWasBusy = pageWorkWatched && isPageWorkBusy(view!);
  const requestMark = markRequestStarts(target);

  let reacted = false;
  let notify: (() => void) | undefined;
  const trigger = (): void => {
    if (reacted) return;
    reacted = true;
    notify?.();
  };

  const observer = typeof document !== "undefined" && typeof MutationObserver === "function" && document.body
    ? new MutationObserver((records) => {
      if (records.some((record) => record.type === "childList" || record.type === "characterData" || record.type === "attributes")) {
        trigger();
      }
    })
    : undefined;
  observer?.observe?.(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["aria-expanded", "open", "hidden", "aria-hidden"]
  });

  const nav = (view as (Window & { navigation?: EventTarget }) | undefined)?.navigation;
  const onSignal = (): void => { trigger(); };
  view?.addEventListener?.("hashchange", onSignal);
  view?.addEventListener?.("popstate", onSignal);
  view?.addEventListener?.(REQUEST_ANSWERED_EVENT, onSignal);
  nav?.addEventListener?.("navigate", onSignal);

  const checkNow = (): boolean => {
    if (reacted) return true;
    if (beforeHref !== undefined && typeof location !== "undefined" && location.href !== beforeHref) return true;
    if (requestMark?.begunSince()) return true;
    if (pageWorkWatched && !pageWorkWasBusy && view && isPageWorkBusy(view)) return true;
    if (!beforeTypingExpanded && isSearchControlExpanded(target)) return true;
    for (const pop of visiblePopovers()) {
      if (!beforePopovers.has(pop)) return true;
    }
    return false;
  };

  const waitForReaction = async (windowMs: number): Promise<boolean> => {
    if (checkNow()) return true;
    if (windowMs <= 0) return false;
    return await new Promise<boolean>((resolve) => {
      let done = false;
      const deadline = Date.now() + windowMs;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const finish = (value: boolean): void => {
        if (done) return;
        done = true;
        if (timer !== undefined) clearTimeout(timer);
        notify = undefined;
        resolve(value);
      };
      notify = () => finish(true);
      const poll = (): void => {
        if (done) return;
        if (checkNow()) {
          finish(true);
          return;
        }
        const remaining = deadline - Date.now();
        if (remaining <= 0) {
          finish(false);
          return;
        }
        timer = setTimeout(poll, Math.min(FORMLESS_ENTER_POLL_MS, remaining));
      };
      timer = setTimeout(poll, Math.min(FORMLESS_ENTER_POLL_MS, windowMs));
    });
  };

  const stop = (): void => {
    observer?.disconnect?.();
    view?.removeEventListener?.("hashchange", onSignal);
    view?.removeEventListener?.("popstate", onSignal);
    view?.removeEventListener?.(REQUEST_ANSWERED_EVENT, onSignal);
    nav?.removeEventListener?.("navigate", onSignal);
  };

  return { waitForReaction, stop };
}

function isPageWorkBusy(view: Window): boolean {
  try {
    return !view.dispatchEvent(new Event(PAGE_WORK_BUSY_EVENT, { cancelable: true }));
  } catch {
    return false;
  }
}

/** Waits for queued microtasks/animation frames so controlled framework inputs settle before read-back. */
async function waitForInputSettle(): Promise<void> {
  const view = typeof window !== "undefined" ? window : undefined;
  if (typeof view?.requestAnimationFrame !== "function") {
    await new Promise<void>((resolve) => setTimeout(resolve, 16));
    return;
  }
  await new Promise<void>((resolve) => {
    let done = false;
    let remaining = 2;
    const timer = setTimeout(finish, 50);
    function finish(): void {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve();
    }
    const step = (): void => {
      if (done) return;
      remaining -= 1;
      if (remaining <= 0) finish();
      else view.requestAnimationFrame(step);
    };
    view.requestAnimationFrame(step);
  });
}
