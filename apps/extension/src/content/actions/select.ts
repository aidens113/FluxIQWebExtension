// The select verb: choose one option in the resolved `<select>`, by value,
// label, or index, and prove the select ended up holding it.
//
// The option has to exist before anything changes. A request naming an option
// the select does not have leaves the page exactly as it was and reports a
// failed validation, which `success()` turns into a `failed` result carrying
// Core's `output_not_observed`. Before Wave 2 the same request assigned the
// unmatched value, which blanked the select, and still reported success: that
// is the "unreliable" row the action audit recorded for this verb.
//
// Selection goes through `selectedIndex` rather than `value`, so a request by
// label or index is never translated into a value two options could share, and
// the value is read back from the element afterwards rather than assumed --
// the validation compares what the select holds with what was asked for, so a
// page that reverts the choice in its own `change` handler reports `failed`
// instead of a silent no-op.
//
// Two gates run before any of that. The select itself goes through the
// actionability capability, as `web.dom.click`'s target does, so a disabled,
// hidden, or covered select is ACTION_REJECTED with the capability's code
// rather than reported as a selection nobody could observe. The chosen option
// is then checked for `:disabled` here rather than through that capability,
// because an option in a closed select has no box and no point to hit-test:
// the capability would refuse it as `hidden`, which is not why it cannot be
// chosen. `:disabled` rather than the `disabled` property, so an option inside
// a disabled `<optgroup>` is caught too. The code reported is the same
// `disabled` the capability would report, so a caller reads one vocabulary.
//
// A select marked sensitive is the case that makes this verb redact. Its value
// space is the option list, so a failed match that named the option the request
// asked for, the value the select still held, and every option it offers would
// publish the secret three ways in one string -- and narrow it to a twenty-item
// list even where no single string held it. Whether the select ended up holding
// the chosen option is still reported; nothing about the option is quoted. The
// sensitivity test is the one shared rule, asked of the select and of every
// element it sits in (`isWithinSensitiveControl`).
//
// Every validation this verb builds declares that redaction with
// `redacted: withheld`, because the domain cannot tell an already-redacted
// string from a leaked one and withholds the whole comparison without the
// declaration. This verb has the most to lose from that: "no option matched;
// the select still holds a withheld value of 4 characters and offers 12
// withheld options" says why the selection failed while naming nothing, and
// the marker that would replace it says only that something was withheld.
//
// The declaration is on the four `success()` validations. The `:disabled`
// rejection below carries none, and cannot: `actionRejected` builds its own
// validation from two strings and takes no such parameter. That is a live gap
// rather than a decision made here -- see reports/v-redaction-producer.md.
//
// An option the select does not offer is its own failure, OPTION_NOT_OFFERED,
// which is not retryable (t464): asking the same select for the same value
// again is answered the same way. Lane B round 8 (`run-mv5jnc62-01c3609a`)
// sent a quantity select `"2"` with its quote marks; the failure was marked
// retryable, so it was tried four times in each of four trials and the build
// spent a trial testing the same revision again. Two things keep that honest.
// A page that fills a select in late (a second select whose options load once
// the first is chosen) is waited for here, up to `OPTION_WAIT_MS`, before the
// option is called missing, so what a retry would have bought is bought once,
// inside the verb. And the failure names the value sent -- in JSON quotes, so
// its own quote marks show -- and the options closest to it, saying when the
// closest differs only by quote marks, spaces or letter case
// (`./closest-options.ts`), from the select's own options and only for a
// select that is not sensitive.
//
// A request by value that names no option's value is matched against the
// options' visible words, when exactly one option carries them (t509,
// `findOption`): the words are what the page view shows of a select.

import { WEB_AUTOMATION_FAILURE_CODES } from "@fluxiq-web-extension/domain/client";
import { isWithinSensitiveControl } from "../sensitive-text";
import type { BrowserActionCommand, BrowserActionResult, WebAutomationOptionSelector } from "../types";
import { parameterString } from "./action-parameters";
import type { ContentActionDependencies } from "./types";
import { closestOfferedOptions } from "./closest-options";
import { describeFieldValue } from "./value-redaction";

/** How many options a failed validation lists, so a select with thousands cannot build a huge string. */
const OPTIONS_LISTED_ON_FAILURE = 20;
/** How many of the closest options a failed match names before the full list. */
const CLOSEST_LISTED_ON_FAILURE = 5;
/** How long a select is watched for an option it does not offer yet, for a page that fills its options in late (header). */
const OPTION_WAIT_MS = 2_000;
/** How often the watched select is read again within that wait. */
const OPTION_POLL_MS = 100;

export async function selectAction(action: BrowserActionCommand, deps: ContentActionDependencies, startedAt: number): Promise<BrowserActionResult> {
  const { element, resolution } = deps.resolveTarget(action);
  const withheld = isWithinSensitiveControl(element);
  const evidence = () => ({ element: deps.describeElement(element), snapshot: deps.captureSnapshot(), resolution });
  const request = requestedOption(action);

  const report = deps.checkActionability(element);
  if (!report.actionable) {
    return deps.rejected(action, startedAt, report.code, "a target that can be selected in", report.detail, { ...evidence(), blockedAt: report.point, target: element, refusedBeforeDispatch: true });
  }

  if (!request) {
    return deps.success(action, startedAt, "No option was named.", {
      status: "failed",
      expected: "an option named by value, label, or index",
      // The domain refuses such a command before dispatch (t1081); this phrase is the one its refusal reads (`actions/select-option-issue.ts`).
      actual: "no option: the command named none",
      redacted: withheld
    }, { ...evidence(), refusedBeforeDispatch: true }, WEB_AUTOMATION_FAILURE_CODES.INVALID_PARAMETER);
  }
  if (!(element instanceof HTMLSelectElement)) {
    if (isAriaComboboxOrListbox(element)) {
      return await selectAriaOption(action, element, request, withheld, deps, startedAt, evidence);
    }
    return deps.success(action, startedAt, "The target is not a select element.", {
      status: "failed",
      expected: `a select or combobox element to choose ${describeRequest(request, withheld)} in`,
      actual: `the target is a <${element.tagName.toLowerCase()}>`,
      redacted: withheld
    }, { ...evidence(), refusedBeforeDispatch: true }, WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_ACTIONABLE);
  }

  const option = findOption(element, request) ?? await optionFilledInLate(element, request);
  if (!option) {
    return deps.success(action, startedAt, `No option matched ${describeRequest(request, withheld)}.`, {
      status: "failed",
      expected: `an option matching ${describeRequest(request, withheld)} is selected`,
      actual: `no option matched${sentAndClosest(element, request, withheld)}; the select still holds ${describeFieldValue(element.value, withheld)} and offers ${listOptions(element, withheld)}`,
      redacted: withheld
    }, { ...evidence(), refusedBeforeDispatch: true }, WEB_AUTOMATION_FAILURE_CODES.OPTION_NOT_OFFERED);
  }

  if (option.matches(":disabled")) {
    return deps.rejected(
      action,
      startedAt,
      "disabled",
      `a selectable option matching ${describeRequest(request, withheld)}`,
      `${describeOption(option, withheld)} is disabled`,
      { ...evidence(), refusedBeforeDispatch: true }
    );
  }

  element.focus();
  element.selectedIndex = option.index;
  deps.dispatchInputEvents(element);

  const selected = element.value;
  const held = selected === option.value;
  return deps.success(action, startedAt, held ? "Option selected." : "The select did not keep the chosen option.", {
    status: held ? "passed" : "failed",
    expected: `selected value ${describeFieldValue(option.value, withheld)} (${describeRequest(request, withheld)})`,
    actual: selectedValueText(selected, option.value, withheld),
    redacted: withheld
  }, evidence());
}

/**
 * The option asked for, once the select has been read again every
 * `OPTION_POLL_MS` for up to `OPTION_WAIT_MS`; nothing if it never appeared or
 * the select left the page. An index request waits too: a list filled in late
 * is short until it is filled.
 */
async function optionFilledInLate(element: HTMLSelectElement, request: WebAutomationOptionSelector): Promise<HTMLOptionElement | undefined> {
  const deadline = Date.now() + OPTION_WAIT_MS;
  while (Date.now() < deadline && element.isConnected) {
    await new Promise((resolve) => setTimeout(resolve, OPTION_POLL_MS));
    const found = findOption(element, request);
    if (found) return found;
  }
  return undefined;
}

/**
 * The value sent and the options closest to it, after "no option matched"
 * (header). The value is written as JSON, so quote marks it carries show as
 * themselves. Nothing for a sensitive select, whose options and request are
 * its secret, nor for an index, which names a position the list states.
 */
function sentAndClosest(element: HTMLSelectElement, request: WebAutomationOptionSelector, withheld: boolean): string {
  if (withheld || request.by === "index") return "";
  const sent = request.by === "value" ? request.value : request.label;
  const options = [...element.options].map((option) => ({ value: option.value, label: normalizeLabel(optionLabel(option)) }));
  const { closest, sameButQuoting } = closestOfferedOptions(sent, options, CLOSEST_LISTED_ON_FAILURE);
  const named = `the ${request.by} sent was ${JSON.stringify(sent)} (${sent.length} character${sent.length === 1 ? "" : "s"})`;
  if (!closest.length) return `: ${named}`;
  const listed = closest.map((option) => `"${option.value}" (${option.label})`).join(", ");
  const same = sameButQuoting ? `; "${sameButQuoting.value}" differs from it only by quote marks, spaces or letter case, so send exactly ${JSON.stringify(request.by === "value" ? sameButQuoting.value : sameButQuoting.label)}` : "";
  return `: ${named}; the closest options offered are ${listed}${same}`;
}

/**
 * What the select ended up holding. A withheld value cannot be quoted, so the
 * mismatch that makes the read-back worth doing is stated in words instead; a
 * match needs no words, because `expected` names the same withheld value.
 */
function selectedValueText(selected: string, chosen: string, withheld: boolean): string {
  if (withheld && selected !== chosen) {
    return `selected ${describeFieldValue(selected, true)}, which is not the option that was chosen`;
  }
  return `selected value ${describeFieldValue(selected, withheld)}`;
}

/** The option a rejection names. A sensitive select's option is its value, so it is named by position, not content. */
function describeOption(option: HTMLOptionElement, withheld: boolean): string {
  if (withheld) return `the matched option at index ${option.index}`;
  return `the option "${option.value}" (${normalizeLabel(optionLabel(option))})`;
}

/** The option the command names: the explicit selector, or the legacy `value` field a recorded change still sends. */
function requestedOption(action: BrowserActionCommand): WebAutomationOptionSelector | undefined {
  if (action.option) return action.option;
  const param = parameterString(action, "option");
  if (param !== undefined) return { by: "label", label: param };
  if (action.value !== undefined) return { by: "value", value: action.value };
  return undefined;
}

/**
 * The one option matching the request, or nothing: an index outside the list
 * matches no option. A value that is no option's value is matched against the
 * options' visible words, spacing and letter case aside, when exactly one
 * option carries them (t509): the page view shows a select's options by their
 * words alone, so a model sends those, and a distance select's "10 miles"
 * (value "10") failed three times in `run-mv6qrcdu-a31b44b8`. Two options with
 * the same words match neither, so the choice is never a guess.
 */
function findOption(element: HTMLSelectElement, request: WebAutomationOptionSelector): HTMLOptionElement | undefined {
  const options = [...element.options];
  if (request.by === "value") {
    return options.find((option) => option.value === request.value)
      ?? onlyOptionReading(options, request.value)
      ?? uniqueSemanticOption(options, request.value, optionLabel)
      ?? uniqueSemanticOption(options, request.value, (option) => tokenizeMachineValue(option.value));
  }
  if (request.by === "label") {
    const wanted = normalizeLabel(request.label);
    return options.find((option) => normalizeLabel(optionLabel(option)) === wanted)
      ?? onlyOptionReading(options, request.label)
      ?? uniqueSemanticOption(options, request.label, optionLabel)
      ?? uniqueSemanticOption(options, request.label, (option) => tokenizeMachineValue(option.value));
  }
  return Number.isInteger(request.index) ? options[request.index] : undefined;
}

/** Splits machine-formatted option values on `_`, `-`, `.`, `/`, `:`, and camelCase boundaries for semantic fallback matching. */
function tokenizeMachineValue(raw: string): string {
  return raw
    .replace(/([a-z0-9])([A-Z])/gu, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/gu, "$1 $2")
    .replace(/[_\-./:]+/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

/** The one option whose visible words are `words`, spacing and letter case aside; nothing when none or several are. */
function onlyOptionReading(options: readonly HTMLOptionElement[], words: string): HTMLOptionElement | undefined {
  const wanted = normalizeLabel(words).toLowerCase();
  if (!wanted) return undefined;
  const reading = options.filter((option) => normalizeLabel(optionLabel(option)).toLowerCase() === wanted);
  return reading.length === 1 ? reading[0] : undefined;
}

type SortDirection = "asc" | "desc" | "newest" | "oldest";

type SemanticProfile = {
  tokens: ReadonlySet<string>;
  directions: ReadonlySet<SortDirection>;
};

const WRAPPED_QUOTES = /^(["'`])[\s\S]*\1$/u;
const HAS_LETTER = /\p{L}/u;
const SEPARATOR_PUNCTUATION = /[:,\-\u2013\u2014/()[\]]+/gu;
const FILLER_STOPWORDS = new Set(["by", "the", "of", "most", "sort", "order", "first"]);

const OPPOSITE_DIRECTION: Record<SortDirection, SortDirection> = {
  asc: "desc",
  desc: "asc",
  newest: "oldest",
  oldest: "newest"
};

const DIRECTION_PHRASES: ReadonlyArray<readonly [RegExp, SortDirection]> = [
  [/\b(?:lowest\s+(?:to\s+)?highest|low\s+(?:to\s+)?high|a\s+(?:to\s+)?z)\b/gu, "asc"],
  [/\b(?:highest\s+(?:to\s+)?lowest|high\s+(?:to\s+)?low|z\s+(?:to\s+)?a)\b/gu, "desc"],
  [/\bnew(?:est)?\s+(?:to\s+)?old(?:est)?\b/gu, "newest"],
  [/\bold(?:est)?\s+(?:to\s+)?new(?:est)?\b/gu, "oldest"],
  [/\b(?:ascending|asc|lowest|low)\b/gu, "asc"],
  [/\b(?:descending|desc|highest|high)\b/gu, "desc"],
  [/\b(?:newest|new|recent|recently|latest)\b/gu, "newest"],
  [/\b(?:oldest|old|earliest)\b/gu, "oldest"]
];

const CANONICAL_STEMS = new Map<string, string>([
  ["popular", "popular"],
  ["popularity", "popular"],
  ["relevance", "relevance"],
  ["relevant", "relevance"],
  ["rating", "rating"],
  ["ratings", "rating"],
  ["rated", "rating"],
  ["featured", "featured"],
  ["recommended", "featured"],
  ["alphabetical", "alphabetical"],
  ["alphabetically", "alphabetical"],
  ["alphabetic", "alphabetical"]
]);

const STEM_SUFFIXES: ReadonlyArray<readonly [string, string]> = [
  ["ically", "ic"],
  ["ance", "ant"],
  ["ence", "ent"],
  ["ity", ""],
  ["ies", "y"],
  ["ied", "y"],
  ["ing", ""],
  ["est", ""],
  ["ly", ""],
  ["ed", ""],
  ["es", ""],
  ["s", ""]
];

const FOUR_PLUS_LETTERS = /^[a-z]{4,}$/u;
const FIVE_PLUS_LETTERS = /^[a-z]{5,}$/u;

/**
 * Deterministic semantic/stem fallback when exact value and label matches fail.
 * Refuses quoted literals (`"2"`) and pure numeric/symbol requests, enforces
 * sort-direction polarity (never matching opposite directions), and returns
 * `undefined` unless a strict unique option wins.
 */
function uniqueSemanticOption<T>(
  options: readonly T[],
  rawWanted: string,
  readLabel: (option: T) => string
): T | undefined {
  const trimmed = rawWanted.trim();
  if (!trimmed || WRAPPED_QUOTES.test(trimmed) || !HAS_LETTER.test(trimmed)) return undefined;
  const wanted = semanticProfile(trimmed);
  if (wanted.tokens.size === 0 && wanted.directions.size === 0) return undefined;
  if (hasDirectionConflict(wanted.directions, wanted.directions)) return undefined;

  const exactMatches: T[] = [];
  const coveredMatches: T[] = [];
  for (const option of options) {
    const label = normalizeLabel(readLabel(option));
    if (!label) continue;
    const candidate = semanticProfile(label);
    if (!coversProfile(wanted, candidate)) continue;
    if (candidate.tokens.size === wanted.tokens.size && candidate.directions.size === wanted.directions.size) {
      exactMatches.push(option);
    } else {
      coveredMatches.push(option);
    }
  }
  if (exactMatches.length === 1) return exactMatches[0];
  if (exactMatches.length > 1) return undefined;
  return coveredMatches.length === 1 ? coveredMatches[0] : undefined;
}

function semanticProfile(raw: string): SemanticProfile {
  let working = normalizeLabel(raw).toLowerCase().replace(SEPARATOR_PUNCTUATION, " ");
  const directions = new Set<SortDirection>();
  for (const [pattern, direction] of DIRECTION_PHRASES) {
    pattern.lastIndex = 0;
    if (pattern.test(working)) {
      directions.add(direction);
      pattern.lastIndex = 0;
      working = working.replace(pattern, " ");
    }
  }
  const tokens = new Set<string>();
  for (const part of working.split(/\s+/u)) {
    if (!part || FILLER_STOPWORDS.has(part)) continue;
    tokens.add(stemToken(part));
  }
  return { tokens, directions };
}

function stemToken(token: string): string {
  const canonical = CANONICAL_STEMS.get(token);
  if (canonical) return canonical;
  if (!/^[a-z]+$/u.test(token)) return token;
  let current = token;
  for (const [suffix, replacement] of STEM_SUFFIXES) {
    if (suffix === "s" && current.endsWith("ss")) continue;
    if (!current.endsWith(suffix)) continue;
    const base = current.slice(0, current.length - suffix.length) + replacement;
    if (FOUR_PLUS_LETTERS.test(base)) {
      current = base;
      break;
    }
    if (suffix === "ed") {
      const minusD = current.slice(0, current.length - 1);
      if (FOUR_PLUS_LETTERS.test(minusD)) {
        current = minusD;
        break;
      }
    }
  }
  if (current.endsWith("e") && FIVE_PLUS_LETTERS.test(current)) {
    current = current.slice(0, current.length - 1);
  }
  return CANONICAL_STEMS.get(current) ?? current;
}

function hasDirectionConflict(a: ReadonlySet<SortDirection>, b: ReadonlySet<SortDirection>): boolean {
  for (const dir of a) {
    if (b.has(OPPOSITE_DIRECTION[dir])) return true;
  }
  return false;
}

function coversProfile(wanted: SemanticProfile, candidate: SemanticProfile): boolean {
  if (hasDirectionConflict(wanted.directions, candidate.directions)) return false;
  for (const dir of wanted.directions) {
    if (!candidate.directions.has(dir)) return false;
  }
  for (const token of wanted.tokens) {
    if (!candidate.tokens.has(token)) return false;
  }
  return true;
}

/**
 * How the request reads in a message or a validation, with the value or label
 * it named -- or, for a sensitive select, without it: what a request asks a
 * sensitive select to hold is as much a secret as what it holds. An index names
 * a position rather than content, so it travels either way.
 */
function describeRequest(request: WebAutomationOptionSelector, withheld: boolean): string {
  if (request.by === "value") return `value ${describeFieldValue(request.value, withheld)}`;
  if (request.by === "label") return `label ${describeFieldValue(request.label, withheld)}`;
  return `index ${request.index}`;
}

/**
 * What the select does offer, so a failed match says why rather than only that
 * it failed. A sensitive select's options are its value space, so listing them
 * narrows the secret to twenty candidates: only how many there are travels.
 */
function listOptions(element: HTMLSelectElement, withheld: boolean): string {
  const options = [...element.options];
  if (!options.length) return "no options";
  if (withheld) return `${options.length} withheld option${options.length === 1 ? "" : "s"}`;
  const listed = options
    .slice(0, OPTIONS_LISTED_ON_FAILURE)
    .map((option) => `"${option.value}" (${normalizeLabel(optionLabel(option))})`)
    .join(", ");
  return options.length > OPTIONS_LISTED_ON_FAILURE ? `${listed}, and ${options.length - OPTIONS_LISTED_ON_FAILURE} more` : listed;
}

/** An option's label attribute, or the text the user reads when it has none. */
function optionLabel(option: HTMLOptionElement): string {
  return option.label || option.textContent || "";
}

/** Labels are matched on their visible form: page markup wraps and indents option text freely. */
function normalizeLabel(label: string): string {
  return label.replace(/\s+/gu, " ").trim();
}

function isAriaComboboxOrListbox(element: Element): boolean {
  const role = element.getAttribute("role")?.trim().toLowerCase().split(/\s+/u)[0];
  if (role === "combobox" || role === "listbox") return true;
  return element.getAttribute("aria-haspopup")?.trim().toLowerCase() === "listbox";
}

function dispatchPointerClick(element: Element): void {
  if (typeof (element as HTMLElement).focus === "function") (element as HTMLElement).focus();
  if (typeof (element as HTMLElement).click === "function") {
    (element as HTMLElement).click();
    return;
  }
  if (typeof MouseEvent === "function" && typeof element.dispatchEvent === "function") {
    element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
    element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true }));
    element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  }
}

function findAssociatedListbox(element: Element): Element | undefined {
  const role = element.getAttribute("role")?.trim().toLowerCase().split(/\s+/u)[0];
  if (role === "listbox") return element;
  const doc = element.ownerDocument;
  if (!doc) return undefined;
  const ids = `${element.getAttribute("aria-controls") ?? ""} ${element.getAttribute("aria-owns") ?? ""}`
    .trim()
    .split(/\s+/u)
    .filter(Boolean);
  for (const id of ids) {
    const controlled = typeof doc.getElementById === "function" ? doc.getElementById(id) : null;
    if (!controlled) continue;
    const controlledRole = controlled.getAttribute("role")?.trim().toLowerCase().split(/\s+/u)[0];
    if (controlledRole === "listbox") return controlled;
    if (typeof controlled.querySelector === "function") {
      const nested = controlled.querySelector('[role="listbox"]');
      if (nested) return nested;
    }
  }
  return undefined;
}

function visibleListboxes(doc: Document): Element[] {
  if (typeof doc.querySelectorAll !== "function") return [];
  return Array.from(doc.querySelectorAll('[role="listbox"]')).filter((el) => {
    if (el.hasAttribute("hidden") || el.getAttribute("aria-hidden") === "true") return false;
    if (typeof getComputedStyle === "function") {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") return false;
    }
    return true;
  });
}

function ariaOptionLabel(option: Element): string {
  return normalizeLabel(option.getAttribute("aria-label") ?? option.textContent ?? "");
}

function ariaOptionValue(option: Element): string {
  return option.getAttribute("data-value") ?? option.getAttribute("value") ?? ariaOptionLabel(option);
}

function findAriaOption(options: readonly Element[], request: WebAutomationOptionSelector): Element | undefined {
  if (request.by === "index") {
    return Number.isInteger(request.index) ? options[request.index] : undefined;
  }
  if (request.by === "label") {
    const wanted = normalizeLabel(request.label);
    return options.find((opt) => ariaOptionLabel(opt) === wanted)
      ?? onlyAriaOptionReading(options, request.label)
      ?? uniqueSemanticOption(options, request.label, ariaOptionLabel)
      ?? uniqueSemanticOption(options, request.label, (opt) => tokenizeMachineValue(opt.getAttribute("data-value") ?? opt.getAttribute("value") ?? ""));
  }
  const byValue = options.find((opt) => {
    const val = opt.getAttribute("data-value") ?? opt.getAttribute("value");
    return val !== null && val === request.value;
  });
  return byValue
    ?? onlyAriaOptionReading(options, request.value)
    ?? uniqueSemanticOption(options, request.value, ariaOptionLabel)
    ?? uniqueSemanticOption(options, request.value, (opt) => tokenizeMachineValue(opt.getAttribute("data-value") ?? opt.getAttribute("value") ?? ""));
}

function onlyAriaOptionReading(options: readonly Element[], words: string): Element | undefined {
  const wanted = normalizeLabel(words).toLowerCase();
  if (!wanted) return undefined;
  const matches = options.filter((opt) => ariaOptionLabel(opt).toLowerCase() === wanted);
  return matches.length === 1 ? matches[0] : undefined;
}

function collectAriaOptions(listbox: Element): Element[] {
  if (typeof listbox.querySelectorAll !== "function") return [];
  return Array.from(listbox.querySelectorAll('[role="option"]'));
}

async function selectAriaOption(
  action: BrowserActionCommand,
  element: Element,
  request: WebAutomationOptionSelector,
  withheld: boolean,
  deps: ContentActionDependencies,
  startedAt: number,
  evidence: () => Record<string, unknown>
): Promise<BrowserActionResult> {
  const doc = element.ownerDocument ?? document;
  const priorVisible = new Set(visibleListboxes(doc));
  let openedPopup = false;
  let listbox = findAssociatedListbox(element);
  let options = listbox ? collectAriaOptions(listbox) : [];

  if (options.length === 0 && element.getAttribute("role")?.trim().toLowerCase().split(/\s+/u)[0] !== "listbox") {
    openedPopup = true;
    dispatchPointerClick(element);
    const deadline = Date.now() + OPTION_WAIT_MS;
    while (options.length === 0 && Date.now() < deadline && element.isConnected) {
      listbox = findAssociatedListbox(element)
        ?? visibleListboxes(doc).find((candidate) => !priorVisible.has(candidate))
        ?? visibleListboxes(doc)[0];
      options = listbox ? collectAriaOptions(listbox) : [];
      if (options.length > 0) break;
      await new Promise((resolve) => setTimeout(resolve, OPTION_POLL_MS));
    }
  }

  let matched = findAriaOption(options, request);
  if (!matched && options.length === 0) {
    const deadline = Date.now() + OPTION_WAIT_MS;
    while (!matched && Date.now() < deadline && element.isConnected) {
      await new Promise((resolve) => setTimeout(resolve, OPTION_POLL_MS));
      listbox = findAssociatedListbox(element) ?? visibleListboxes(doc).find((candidate) => !priorVisible.has(candidate));
      options = listbox ? collectAriaOptions(listbox) : [];
      matched = findAriaOption(options, request);
    }
  }

  if (!matched) {
    if (openedPopup && typeof KeyboardEvent === "function" && typeof element.dispatchEvent === "function") {
      element.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    }
    const offered = withheld
      ? `${options.length} withheld option${options.length === 1 ? "" : "s"}`
      : options.length === 0
        ? "no options"
        : options.slice(0, OPTIONS_LISTED_ON_FAILURE).map((opt) => `"${ariaOptionValue(opt)}" (${ariaOptionLabel(opt)})`).join(", ");
    return deps.success(action, startedAt, `No option matched ${describeRequest(request, withheld)}.`, {
      status: "failed",
      expected: `an option matching ${describeRequest(request, withheld)} is selected`,
      actual: `no option matched; the combobox offers ${offered}`,
      redacted: withheld
    }, { ...evidence(), refusedBeforeDispatch: true }, WEB_AUTOMATION_FAILURE_CODES.OPTION_NOT_OFFERED);
  }

  if (matched.getAttribute("aria-disabled")?.trim().toLowerCase() === "true" || matched.hasAttribute("disabled")) {
    const optIndex = options.indexOf(matched);
    const label = withheld ? `the matched option at index ${optIndex}` : `the option "${ariaOptionValue(matched)}" (${ariaOptionLabel(matched)})`;
    return deps.rejected(action, startedAt, "disabled", `a selectable option matching ${describeRequest(request, withheld)}`, `${label} is disabled`, { ...evidence(), refusedBeforeDispatch: true });
  }

  const chosenLabel = ariaOptionLabel(matched);
  const chosenValue = ariaOptionValue(matched);
  if (typeof matched.scrollIntoView === "function") matched.scrollIntoView({ block: "nearest" });
  dispatchPointerClick(matched);
  await new Promise((resolve) => setTimeout(resolve, 50));

  const triggerText = normalizeLabel(
    (element as Element & { value?: unknown }).value !== undefined && typeof (element as Element & { value?: unknown }).value === "string"
      ? String((element as Element & { value?: unknown }).value)
      : (element.textContent ?? "")
  );
  const held = matched.getAttribute("aria-selected") === "true"
    || !matched.isConnected
    || (chosenLabel.length > 0 && triggerText.toLowerCase().includes(chosenLabel.toLowerCase()))
    || (chosenValue.length > 0 && triggerText === chosenValue);

  return deps.success(action, startedAt, held ? "Option selected." : "The combobox did not keep the chosen option.", {
    status: held ? "passed" : "failed",
    expected: `selected option ${describeFieldValue(chosenLabel || chosenValue, withheld)} (${describeRequest(request, withheld)})`,
    actual: withheld
      ? (held ? `selected ${describeFieldValue(chosenLabel || chosenValue, true)}` : "the combobox did not reflect the chosen withheld option")
      : `combobox shows "${triggerText || chosenLabel}"`,
    redacted: withheld
  }, evidence());
}
