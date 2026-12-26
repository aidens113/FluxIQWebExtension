// Zero-LLM, zero-mutation deterministic detector for canonical compound widgets:
// range_slider, autocomplete, and date_picker. Designed for <2ms scans.

import { isSensitiveFieldSignature } from "@fluxiq-web-extension/domain/client";
import { composedParent } from "../shadow-dom";
import type {
  AutocompleteWidget,
  CompoundWidgetRootOrElements,
  DatePickerInputType,
  DatePickerWidget,
  DetectedCompoundWidget,
  RangeSliderWidget
} from "./types";

const MAX_SCANNED_ELEMENTS = 1_500;
const MAX_OPTION_SCAN = 200;
const MAX_ANCESTOR_DEPTH = 3;
const MAX_CONTAINER_DESCENDANTS = 64;
const MAX_CELL_SCAN = 96;
const MAX_LABEL_LENGTH = 120;
const MAX_DATE_CURRENT_LENGTH = 64;

const CANDIDATE_SELECTOR = 'input, button, [role="slider"], [role="combobox"], [role="listbox"], [role="grid"], [aria-autocomplete], [aria-haspopup], [aria-valuemin]';

const AUTOCOMPLETE_MODES = new Set(["list", "both", "inline"]);
const DATE_INPUT_TYPES = new Set<DatePickerInputType>(["date", "datetime-local", "month"]);
const NON_AUTOCOMPLETE_INPUT_TYPES = new Set([
  "hidden", "password", "checkbox", "radio", "range", "file", "submit", "button",
  "reset", "image", "date", "datetime-local", "month", "time", "week", "color"
]);
const NUMERIC_PAIR_INPUT_TYPES = new Set(["number", "text", "tel"]);
const BOUNDARY_TAGS = new Set(["html", "body", "main"]);
const MIN_CUE_RE = /\b(?:min(?:imum)?|from|low(?:er)?)\b/iu;
const MAX_CUE_RE = /\b(?:max(?:imum)?|to|high(?:er)?|up\s*to)\b/iu;
const RANGE_CONTAINER_CUE_RE = /\b(?:price|range|slider|budget|min|max)\b/iu;
const CALENDAR_CUE_RE = /\b(?:calendar|date\s*picker|choose\s+(?:a\s+)?date|select\s+(?:a\s+)?date|pick\s+(?:a\s+)?date|check[- ]?in|check[- ]?out|departure|return\s+date)\b/iu;
const DATE_TRIGGER_CUE_RE = /\b(?:date|calendar|check[- ]?in|check[- ]?out|departure|arrival|pick\s+a\s+day)\b/iu;
const MONTH_YEAR_NAV_RE = /\b(?:prev(?:ious)?|next|last|forward|back)\s+(?:month|year)\b/iu;
const MONTH_YEAR_HEADING_RE = /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b[^a-zA-Z0-9]{0,12}\b(?:19|20)\d{2}\b/iu;
const WEEKDAY_HEADER_RE = /^(?:sun?(?:day)?|mon?(?:day)?|tue?(?:sday)?|wed?(?:nesday)?|thu?(?:rsday)?|fri?(?:day)?|sat?(?:urday)?|su|mo|tu|we|th|fr|sa)$/iu;
const DAY_NUMBER_RE = /^(?:[1-9]|[12]\d|3[01])$/u;
const INLINE_HIDDEN_STYLE_RE = /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*(?:hidden|collapse))\b/iu;
const DEFAULT_SLIDER_MIN = 0;
const DEFAULT_SLIDER_MAX = 100;
const MIN_CALENDAR_WEEKDAYS = 5;
const MIN_CALENDAR_DAY_CELLS = 7;

type LookupScope = {
  readonly doc: Document | null;
  readonly shadow: ShadowRoot | null;
};

/**
 * Detects canonical compound widgets (`range_slider`, `autocomplete`, `date_picker`)
 * without mutating the DOM, calling LLMs, or extracting sensitive field values.
 */
export function detectCompoundWidgets(rootOrElements: CompoundWidgetRootOrElements): DetectedCompoundWidget[] {
  const candidates = collectCandidates(rootOrElements);
  if (candidates.length === 0) return [];

  const scope = resolveLookupScope(rootOrElements, candidates[0]!);
  const results: DetectedCompoundWidget[] = [];
  const seenSliders = new Set<Element>();
  const seenAutocomplete = new Set<Element>();
  const claimedListboxes = new Set<Element>();
  const seenDateElements = new Set<Element>();
  const claimedCalendars = new Set<Element>();
  const sliderCandidates: Element[] = [];
  const listboxCandidates: Element[] = [];
  const calendarCandidates: Element[] = [];

  for (let i = 0; i < candidates.length; i += 1) {
    const el = candidates[i]!;
    const tag = el.tagName.toLowerCase();
    const role = writtenRole(el);
    if (role === "listbox") {
      listboxCandidates.push(el);
      continue;
    }
    if (role === "grid") {
      if (!isSkippedSensitiveElement(el) && isCalendarGrid(el)) calendarCandidates.push(el);
      continue;
    }

    if (isRangeSliderCandidate(el, tag, role)) {
      if (!isSkippedSensitiveElement(el)) sliderCandidates.push(el);
      continue;
    }

    if (isAutocompleteTrigger(el, tag, role)) {
      if (!seenAutocomplete.has(el) && !isSkippedSensitiveElement(el)) {
        seenAutocomplete.add(el);
        const widget = buildAutocompleteWidget(el, tag, scope, claimedListboxes);
        results.push(widget);
      }
      continue;
    }

    if (tag === "input") {
      const iType = inputType(el);
      if (DATE_INPUT_TYPES.has(iType as DatePickerInputType) && !isSkippedSensitiveElement(el)) {
        seenDateElements.add(el);
        results.push(buildDateInputWidget(el, iType as DatePickerInputType, scope, claimedCalendars));
      }
    }
  }

  // Pair standalone inputs with an active nearby or referenced listbox when not already captured.
  for (let i = 0; i < listboxCandidates.length; i += 1) {
    const lb = listboxCandidates[i]!;
    if (claimedListboxes.has(lb)) continue;
    const pairedInput = findPairedAutocompleteInput(lb, seenAutocomplete);
    if (!pairedInput || isSkippedSensitiveElement(pairedInput)) continue;
    seenAutocomplete.add(pairedInput);
    claimedListboxes.add(lb);
    results.push(buildPairedAutocompleteWidget(pairedInput, lb));
  }

  // Build range sliders with dual-thumb and paired min/max numeric input resolution.
  const sliderSet = new Set(sliderCandidates);
  for (let i = 0; i < sliderCandidates.length; i += 1) {
    const el = sliderCandidates[i]!;
    if (seenSliders.has(el)) continue;
    seenSliders.add(el);
    results.push(buildRangeSliderWidget(el, sliderSet));
  }

  // Detect paired date trigger buttons/comboboxes referencing or wrapping calendar dialogs/grids.
  for (let i = 0; i < candidates.length; i += 1) {
    const el = candidates[i]!;
    if (seenDateElements.has(el) || seenAutocomplete.has(el)) continue;
    const widget = tryBuildDateTriggerWidget(el, scope, claimedCalendars);
    if (widget) {
      seenDateElements.add(el);
      results.push(widget);
    }
  }

  // Emit standalone inline/dialog calendar grids not already claimed by a date input or trigger.
  for (let i = 0; i < calendarCandidates.length; i += 1) {
    const grid = calendarCandidates[i]!;
    if (claimedCalendars.has(grid) || seenDateElements.has(grid)) continue;
    claimedCalendars.add(grid);
    results.push(buildCalendarGridWidget(grid));
  }

  return results;
}

function collectCandidates(rootOrElements: CompoundWidgetRootOrElements): Element[] {
  if (Array.isArray(rootOrElements)) {
    const dedup = new Set<Element>();
    const out: Element[] = [];
    for (let i = 0; i < rootOrElements.length && out.length < MAX_SCANNED_ELEMENTS; i += 1) {
      const el = rootOrElements[i]!;
      if (!dedup.has(el)) {
        dedup.add(el);
        out.push(el);
      }
    }
    return out;
  }

  const root = rootOrElements as Document | Element | ShadowRoot;
  const out: Element[] = [];
  const seen = new Set<Element>();
  if (isElementLike(root)) {
    seen.add(root);
    out.push(root);
  }
  if (typeof root.querySelectorAll === "function") {
    const found = root.querySelectorAll(CANDIDATE_SELECTOR);
    for (let i = 0; i < found.length && out.length < MAX_SCANNED_ELEMENTS; i += 1) {
      const el = found[i]!;
      if (!seen.has(el)) {
        seen.add(el);
        out.push(el);
      }
    }
  }
  return out;
}

function isElementLike(node: Document | Element | ShadowRoot): node is Element {
  return typeof (node as Element).tagName === "string" && typeof (node as Element).getAttribute === "function";
}

function isElementArray(value: CompoundWidgetRootOrElements): value is readonly Element[] {
  return Array.isArray(value);
}

function resolveLookupScope(rootOrElements: CompoundWidgetRootOrElements, sample: Element): LookupScope {
  const singleRoot = isElementArray(rootOrElements) ? null : rootOrElements;
  const doc = sample.ownerDocument ?? (singleRoot && !isElementLike(singleRoot) && "documentElement" in singleRoot ? singleRoot : null);
  let shadow: ShadowRoot | null = null;
  if (singleRoot && !isElementLike(singleRoot) && "host" in singleRoot) {
    shadow = singleRoot;
  } else if (typeof sample.getRootNode === "function") {
    const rootNode = sample.getRootNode();
    if (rootNode && typeof (rootNode as ShadowRoot).getElementById === "function" && "host" in rootNode) {
      shadow = rootNode as ShadowRoot;
    }
  }
  return { doc, shadow };
}

function getById(id: string, scope: LookupScope): Element | null {
  if (!id) return null;
  if (scope.shadow && typeof scope.shadow.getElementById === "function") {
    const hit = scope.shadow.getElementById(id);
    if (hit) return hit;
  }
  if (scope.doc && typeof scope.doc.getElementById === "function") {
    return scope.doc.getElementById(id);
  }
  return null;
}

function writtenRole(element: Element): string | undefined {
  const raw = element.getAttribute("role")?.trim().toLowerCase();
  if (!raw) return undefined;
  const first = raw.split(/\s+/u)[0];
  return first || undefined;
}

function inputType(element: Element): string {
  const attr = element.getAttribute("type")?.trim().toLowerCase();
  if (attr) return attr;
  if (typeof HTMLInputElement !== "undefined" && element instanceof HTMLInputElement && element.type) {
    return element.type.toLowerCase();
  }
  return "text";
}

function isSkippedSensitiveElement(el: Element): boolean {
  const tag = el.tagName.toLowerCase();
  if (tag === "input" && inputType(el) === "password") return true;
  for (let current: Element | null = el; current; current = composedParent(current)) {
    const curTag = current.tagName.toLowerCase();
    const isInput = curTag === "input";
    const labels: Array<string | undefined> | undefined = isInput
      ? [
          current.getAttribute("aria-label") ?? undefined,
          current.getAttribute("placeholder") ?? undefined
        ]
      : undefined;
    if (isInput && labels) {
      const domLabels = (current as Element & { labels?: Iterable<Element> | null }).labels;
      if (domLabels) {
        for (const label of domLabels) labels.push(label.textContent ?? undefined);
      }
    }
    if (
      isSensitiveFieldSignature({
        inputType: isInput ? inputType(current) : undefined,
        autocomplete: current.getAttribute("autocomplete") ?? undefined,
        dataSensitive: current.getAttribute("data-sensitive") ?? undefined,
        names: isInput ? [current.getAttribute("name") ?? undefined, current.getAttribute("id") ?? undefined] : undefined,
        labels
      })
    ) {
      return true;
    }
  }
  return false;
}

function isRangeSliderCandidate(el: Element, tag: string, role: string | undefined): boolean {
  if (tag === "input" && inputType(el) === "range") return true;
  if (role === "slider") return true;
  return el.hasAttribute("aria-valuemin") && el.hasAttribute("aria-valuemax") && role !== "progressbar" && role !== "scrollbar" && role !== "meter";
}

function buildRangeSliderWidget(el: Element, allSliders: ReadonlySet<Element>): RangeSliderWidget {
  const minAttr = el.getAttribute("min") ?? el.getAttribute("aria-valuemin");
  const maxAttr = el.getAttribute("max") ?? el.getAttribute("aria-valuemax");
  const rawMin = parseFiniteNumber(minAttr);
  const rawMax = parseFiniteNumber(maxAttr);
  const min = rawMin ?? DEFAULT_SLIDER_MIN;
  const max = rawMax ?? (min < DEFAULT_SLIDER_MAX ? DEFAULT_SLIDER_MAX : min + DEFAULT_SLIDER_MAX);
  const rawStep = parseFiniteNumber(el.getAttribute("step"));
  const step = rawStep !== undefined && rawStep > 0 ? rawStep : undefined;
  const current = resolveSliderCurrent(el, min, max);
  const container = findTightContainer(el, (anc) => {
    const desc = countDescendantsBounded(anc, MAX_CONTAINER_DESCENDANTS);
    if (desc > MAX_CONTAINER_DESCENDANTS) return false;
    const sliders = collectMatchingDescendants(anc, (child) => allSliders.has(child), 4);
    const hasPairedInput = collectMatchingDescendants(anc, isNumericRangeInputCandidate, 4).length > 0;
    return sliders.length >= 2 || hasPairedInput;
  });

  let partnerSlider: Element | undefined;
  let minControl: Element | undefined;
  let maxControl: Element | undefined;
  let dualThumb = false;
  if (container) {
    const sliders = collectMatchingDescendants(container, (child) => allSliders.has(child), 4);
    if (sliders.length >= 2) {
      dualThumb = true;
      partnerSlider = sliders.find((s) => s !== el);
    }
    const numericInputs = collectMatchingDescendants(container, isNumericRangeInputCandidate, 4)
      .filter((inp) => !allSliders.has(inp) && !isSkippedSensitiveElement(inp));
    if (numericInputs.length >= 2) {
      const assigned = assignMinMaxInputs(numericInputs);
      minControl = assigned.minControl;
      maxControl = assigned.maxControl;
    } else if (numericInputs.length === 1) {
      const sole = numericInputs[0]!;
      const hint = elementCueText(sole);
      if (MAX_CUE_RE.test(hint) && !MIN_CUE_RE.test(hint)) maxControl = sole;
      else minControl = sole;
    }
  }

  const pairedControlId = resolvePairedControlId(el, partnerSlider, minControl, maxControl);
  return {
    element: el,
    widgetKind: "range_slider",
    min,
    max,
    current,
    ...widgetMeta(el),
    ...(step !== undefined ? { step } : {}),
    ...(pairedControlId !== undefined ? { pairedControlId } : {}),
    ...(minControl !== undefined ? { minControl } : {}),
    ...(maxControl !== undefined ? { maxControl } : {}),
    ...(dualThumb ? { dualThumb: true } : {})
  };
}

function resolveSliderCurrent(el: Element, min: number, max: number): number {
  const ariaNow = parseFiniteNumber(el.getAttribute("aria-valuenow"));
  if (ariaNow !== undefined) return ariaNow;
  const domVal = (el as Element & { value?: unknown }).value;
  if (typeof domVal === "string" || typeof domVal === "number") {
    const parsedDom = parseFiniteNumber(String(domVal));
    if (parsedDom !== undefined) return parsedDom;
  }
  const attrVal = parseFiniteNumber(el.getAttribute("value"));
  if (attrVal !== undefined) return attrVal;
  if (el.tagName.toLowerCase() === "input" && inputType(el) === "range") {
    return max >= min ? min + (max - min) / 2 : min;
  }
  return min;
}

function isNumericRangeInputCandidate(el: Element): boolean {
  if (el.tagName.toLowerCase() !== "input") return false;
  const iType = inputType(el);
  if (!NUMERIC_PAIR_INPUT_TYPES.has(iType)) return false;
  if (isSkippedSensitiveElement(el)) return false;
  if (iType === "number") return true;
  const hint = elementCueText(el);
  if (MIN_CUE_RE.test(hint) || MAX_CUE_RE.test(hint)) return true;
  const parent = composedParent(el);
  return parent !== null && RANGE_CONTAINER_CUE_RE.test(elementCueText(parent));
}

function assignMinMaxInputs(inputs: readonly Element[]): { minControl?: Element; maxControl?: Element } {
  let minControl: Element | undefined;
  let maxControl: Element | undefined;
  for (let i = 0; i < inputs.length; i += 1) {
    const inp = inputs[i]!;
    const hint = elementCueText(inp);
    if (!minControl && MIN_CUE_RE.test(hint) && !MAX_CUE_RE.test(hint)) minControl = inp;
    else if (!maxControl && MAX_CUE_RE.test(hint) && !MIN_CUE_RE.test(hint)) maxControl = inp;
  }
  if (!minControl) minControl = inputs.find((inp) => inp !== maxControl);
  if (!maxControl) maxControl = inputs.find((inp) => inp !== minControl);
  return {
    ...(minControl !== undefined ? { minControl } : {}),
    ...(maxControl !== undefined ? { maxControl } : {})
  };
}

function resolvePairedControlId(
  el: Element,
  partnerSlider: Element | undefined,
  minControl: Element | undefined,
  maxControl: Element | undefined
): string | undefined {
  const partnerId = partnerSlider ? trimmedAttr(partnerSlider, "id") : undefined;
  if (partnerId !== undefined) return partnerId;
  const cue = elementCueText(el);
  const preferredInput = MAX_CUE_RE.test(cue) && !MIN_CUE_RE.test(cue)
    ? (maxControl ?? minControl)
    : (minControl ?? maxControl);
  return preferredInput ? trimmedAttr(preferredInput, "id") : undefined;
}

function isAutocompleteTrigger(el: Element, tag: string, role: string | undefined): boolean {
  if (role === "combobox") return true;
  const autoMode = el.getAttribute("aria-autocomplete")?.trim().toLowerCase();
  if (autoMode !== undefined && AUTOCOMPLETE_MODES.has(autoMode)) return true;
  if (el.getAttribute("aria-haspopup")?.trim().toLowerCase() === "listbox") return true;
  if (tag === "input" && trimmedAttr(el, "list") !== undefined) return true;
  return false;
}

function buildAutocompleteWidget(
  el: Element,
  tag: string,
  scope: LookupScope,
  claimedListboxes: Set<Element>
): AutocompleteWidget {
  const listAttr = tag === "input" ? trimmedAttr(el, "list") : undefined;
  let listboxEl = listAttr ? getById(listAttr, scope) ?? undefined : undefined;
  let listboxId = listboxEl ? trimmedAttr(listboxEl, "id") : undefined;

  if (!listboxEl) {
    const refTarget = resolveReferencedElement(el, ["aria-controls", "aria-owns"], scope, (t) => {
      const r = writtenRole(t);
      return r === "listbox" || t.tagName.toLowerCase() === "datalist";
    });
    if (refTarget) {
      listboxEl = refTarget;
      listboxId = trimmedAttr(refTarget, "id");
    }
  }

  if (!listboxEl) {
    const nearby = findNearbyMatch(el, (c) => writtenRole(c) === "listbox" && !claimedListboxes.has(c));
    if (nearby) {
      listboxEl = nearby;
      listboxId = trimmedAttr(nearby, "id");
    }
  }

  if (listboxEl) claimedListboxes.add(listboxEl);
  const ariaExpanded = el.getAttribute("aria-expanded")?.trim().toLowerCase();
  const isDatalist = listboxEl?.tagName.toLowerCase() === "datalist";
  const expanded = ariaExpanded === "true"
    ? true
    : ariaExpanded === "false"
      ? false
      : listboxEl !== undefined && !isDatalist && isElementVisible(listboxEl);
  const activeOptionId = trimmedAttr(el, "aria-activedescendant");
  return {
    element: el,
    widgetKind: "autocomplete",
    expanded,
    hasListbox: listboxEl !== undefined,
    optionCount: listboxEl ? countListboxOptions(listboxEl) : 0,
    ...widgetMeta(el),
    ...(listboxId !== undefined ? { listboxId } : {}),
    ...(listboxEl !== undefined ? { listboxElement: listboxEl } : {}),
    ...(activeOptionId !== undefined ? { activeOptionId } : {})
  };
}

function buildPairedAutocompleteWidget(inputEl: Element, listboxEl: Element): AutocompleteWidget {
  const listboxId = trimmedAttr(listboxEl, "id");
  const ariaExpanded = inputEl.getAttribute("aria-expanded")?.trim().toLowerCase();
  return {
    element: inputEl,
    widgetKind: "autocomplete",
    expanded: ariaExpanded === "false" ? false : isElementVisible(listboxEl),
    hasListbox: true,
    optionCount: countListboxOptions(listboxEl),
    ...widgetMeta(inputEl),
    ...(listboxId !== undefined ? { listboxId } : {}),
    listboxElement: listboxEl
  };
}

function findNearbyMatch(el: Element, predicate: (candidate: Element) => boolean): Element | undefined {
  const container = findTightContainer(el, (anc) => {
    if (countDescendantsBounded(anc, MAX_CONTAINER_DESCENDANTS) > MAX_CONTAINER_DESCENDANTS) return false;
    return collectMatchingDescendants(anc, predicate, 1).length > 0;
  });
  return container ? collectMatchingDescendants(container, predicate, 1)[0] : undefined;
}

function findPairedAutocompleteInput(listboxEl: Element, seen: ReadonlySet<Element>): Element | undefined {
  if (!isElementVisible(listboxEl)) return undefined;
  return findNearbyMatch(listboxEl, (c) => isPlainTextInput(c) && !seen.has(c));
}

function isPlainTextInput(el: Element): boolean {
  if (el.tagName.toLowerCase() !== "input") return false;
  return !NON_AUTOCOMPLETE_INPUT_TYPES.has(inputType(el));
}

function countListboxOptions(listboxEl: Element): number {
  const isDatalist = listboxEl.tagName.toLowerCase() === "datalist";
  const matches = isDatalist
    ? (c: Element) => c.tagName.toLowerCase() === "option"
    : (c: Element) => writtenRole(c) === "option" || c.tagName.toLowerCase() === "option";
  return collectMatchingDescendants(listboxEl, matches, MAX_OPTION_SCAN).length;
}

function buildDateInputWidget(
  el: Element,
  iType: DatePickerInputType,
  scope: LookupScope,
  claimedCalendars: Set<Element>
): DatePickerWidget {
  const min = trimmedAttr(el, "min");
  const max = trimmedAttr(el, "max");
  const current = readDateInputValue(el);
  const calendarEl = findAssociatedCalendar(el, scope, claimedCalendars);
  if (calendarEl) claimedCalendars.add(calendarEl);
  const ariaExpanded = el.getAttribute("aria-expanded")?.trim().toLowerCase();
  const open = ariaExpanded === "true" || (calendarEl !== undefined && isElementVisible(calendarEl));
  const hasMonthYearNav = calendarEl ? detectMonthYearNav(calendarEl) : undefined;
  return {
    element: el,
    widgetKind: "date_picker",
    inputType: iType,
    open,
    ...widgetMeta(el),
    ...(min !== undefined ? { min } : {}),
    ...(max !== undefined ? { max } : {}),
    ...(current !== undefined ? { current } : {}),
    ...(calendarEl !== undefined ? { calendarElement: calendarEl } : {}),
    ...(hasMonthYearNav !== undefined ? { hasMonthYearNav } : {})
  };
}

function tryBuildDateTriggerWidget(
  el: Element,
  scope: LookupScope,
  claimedCalendars: Set<Element>
): DatePickerWidget | undefined {
  const tag = el.tagName.toLowerCase();
  const role = writtenRole(el);
  if (tag !== "button" && tag !== "input" && role !== "button" && role !== "combobox") return undefined;
  const hasPopup = el.getAttribute("aria-haspopup")?.trim().toLowerCase();
  const cue = elementCueText(el);
  const refCalendar = resolveReferencedElement(el, ["aria-controls", "aria-owns"], scope, isCalendarContainerOrGrid);
  if (!refCalendar && !DATE_TRIGGER_CUE_RE.test(cue)) return undefined;
  if (!refCalendar && hasPopup !== "dialog" && hasPopup !== "grid" && !el.hasAttribute("aria-expanded")) return undefined;
  if (isSkippedSensitiveElement(el)) return undefined;

  const calendarEl = refCalendar ?? findNearbyMatch(el, (c) => !claimedCalendars.has(c) && isCalendarContainerOrGrid(c));
  if (!calendarEl) return undefined;
  const grid = writtenRole(calendarEl) === "grid" ? calendarEl : calendarEl.querySelector?.('[role="grid"]') ?? undefined;
  claimedCalendars.add(calendarEl);
  if (grid) claimedCalendars.add(grid);

  const ariaExpanded = el.getAttribute("aria-expanded")?.trim().toLowerCase();
  const open = ariaExpanded === "true" ? true : ariaExpanded === "false" ? false : isElementVisible(calendarEl);
  const current = readSelectedCalendarDate(grid ?? calendarEl);
  return {
    element: el,
    widgetKind: "date_picker",
    open,
    calendarElement: grid ?? calendarEl,
    hasMonthYearNav: detectMonthYearNav(calendarEl) || (grid ? detectMonthYearNav(grid) : false),
    ...widgetMeta(el),
    ...(current !== undefined ? { current } : {})
  };
}

function buildCalendarGridWidget(grid: Element): DatePickerWidget {
  const container = findCalendarWrapper(grid) ?? grid;
  const current = readSelectedCalendarDate(grid);
  const id = trimmedAttr(grid, "id");
  const label = readCompactLabel(container) ?? readCompactLabel(grid);
  return {
    element: grid,
    widgetKind: "date_picker",
    open: isElementVisible(grid),
    calendarElement: grid,
    hasMonthYearNav: detectMonthYearNav(container),
    ...(id !== undefined ? { id } : {}),
    ...(label !== undefined ? { label } : {}),
    ...(current !== undefined ? { current } : {})
  };
}

function isCalendarContainerOrGrid(el: Element): boolean {
  if (writtenRole(el) === "grid") return isCalendarGrid(el);
  if (detectMonthYearNav(el)) return true;
  const innerGrid = el.querySelector?.('[role="grid"]');
  return innerGrid !== null && innerGrid !== undefined && isCalendarGrid(innerGrid);
}

function isCalendarGrid(grid: Element): boolean {
  const wrapper = findCalendarWrapper(grid);
  const selfCue = elementCueText(grid);
  const wrapperCue = wrapper ? elementCueText(wrapper) : "";
  if (CALENDAR_CUE_RE.test(selfCue) || CALENDAR_CUE_RE.test(wrapperCue)) return true;
  if (detectMonthYearNav(wrapper ?? grid)) return true;

  let weekdayHeaders = 0;
  let dayCells = 0;
  const cells = collectMatchingDescendants(
    grid,
    (c) => {
      const r = writtenRole(c);
      const t = c.tagName.toLowerCase();
      return r === "columnheader" || t === "th" || r === "gridcell" || t === "td";
    },
    MAX_CELL_SCAN
  );
  for (let i = 0; i < cells.length; i += 1) {
    const c = cells[i]!;
    const r = writtenRole(c);
    const t = c.tagName.toLowerCase();
    const txt = (c.textContent ?? "").replace(/\s+/gu, " ").trim();
    if ((r === "columnheader" || t === "th") && WEEKDAY_HEADER_RE.test(txt)) weekdayHeaders += 1;
    else if ((r === "gridcell" || t === "td") && DAY_NUMBER_RE.test(txt)) dayCells += 1;
    if (weekdayHeaders >= MIN_CALENDAR_WEEKDAYS && dayCells >= MIN_CALENDAR_DAY_CELLS) return true;
  }
  return false;
}

function findCalendarWrapper(grid: Element): Element | undefined {
  return findTightContainer(grid, (anc) => {
    const role = writtenRole(anc);
    const tag = anc.tagName.toLowerCase();
    return role === "dialog" || tag === "dialog" || CALENDAR_CUE_RE.test(elementCueText(anc)) || detectMonthYearNav(anc);
  });
}

function findAssociatedCalendar(el: Element, scope: LookupScope, claimed: ReadonlySet<Element>): Element | undefined {
  return resolveReferencedElement(el, ["aria-controls", "aria-owns"], scope, isCalendarContainerOrGrid)
    ?? findNearbyMatch(el, (c) => !claimed.has(c) && isCalendarContainerOrGrid(c));
}

function detectMonthYearNav(container: Element): boolean {
  let hasNavButton = false;
  let hasMonthYearHeading = false;
  let visited = 0;
  const stack: Element[] = [container];
  while (stack.length > 0 && visited < MAX_CONTAINER_DESCENDANTS) {
    const cur = stack.pop()!;
    visited += 1;
    const tag = cur.tagName.toLowerCase();
    const role = writtenRole(cur);
    if (tag === "button" || role === "button") {
      if (MONTH_YEAR_NAV_RE.test(`${cur.getAttribute("aria-label") ?? ""} ${cur.textContent ?? ""}`)) {
        hasNavButton = true;
      }
    } else if (/^h[1-6]$/u.test(tag) || cur.getAttribute("aria-live") !== null || role === "heading") {
      if (MONTH_YEAR_HEADING_RE.test(cur.textContent ?? "")) hasMonthYearHeading = true;
    }
    if (hasNavButton) return true;
    for (let i = cur.children.length - 1; i >= 0; i -= 1) stack.push(cur.children[i]!);
  }
  return hasMonthYearHeading;
}

function readDateInputValue(el: Element): string | undefined {
  if (isSkippedSensitiveElement(el)) return undefined;
  const domVal = (el as Element & { value?: unknown }).value;
  const raw = typeof domVal === "string" && domVal.length > 0 ? domVal : el.getAttribute("value");
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_DATE_CURRENT_LENGTH) return undefined;
  return trimmed;
}

function readSelectedCalendarDate(root: Element): string | undefined {
  const cells = collectMatchingDescendants(
    root,
    (c) => c.getAttribute("aria-selected")?.toLowerCase() === "true" || c.getAttribute("aria-current")?.toLowerCase() === "date",
    4
  );
  const selected = cells[0];
  if (!selected) return undefined;
  const raw = trimmedAttr(selected, "aria-label") ?? trimmedAttr(selected, "data-date") ?? (selected.textContent ?? "").replace(/\s+/gu, " ").trim();
  if (!raw || raw.length > MAX_DATE_CURRENT_LENGTH) return undefined;
  return raw;
}

function resolveReferencedElement(
  el: Element,
  attrNames: readonly string[],
  scope: LookupScope,
  predicate: (target: Element) => boolean
): Element | undefined {
  for (let i = 0; i < attrNames.length; i += 1) {
    const raw = el.getAttribute(attrNames[i]!);
    if (!raw) continue;
    const ids = raw.trim().split(/\s+/u);
    for (let j = 0; j < ids.length; j += 1) {
      const target = getById(ids[j]!, scope);
      if (target && predicate(target)) return target;
    }
  }
  return undefined;
}

function findTightContainer(el: Element, match: (anc: Element) => boolean): Element | undefined {
  let cur = composedParent(el);
  for (let depth = 0; cur && depth < MAX_ANCESTOR_DEPTH; depth += 1, cur = composedParent(cur)) {
    const tag = cur.tagName.toLowerCase();
    if (BOUNDARY_TAGS.has(tag)) break;
    if (match(cur)) return cur;
  }
  return undefined;
}

function collectMatchingDescendants(root: Element, predicate: (el: Element) => boolean, limit: number): Element[] {
  const matches: Element[] = [];
  let visited = 0;
  const stack: Element[] = [];
  for (let i = root.children.length - 1; i >= 0; i -= 1) stack.push(root.children[i]!);
  while (stack.length > 0 && visited < MAX_SCANNED_ELEMENTS && matches.length < limit) {
    const cur = stack.pop()!;
    visited += 1;
    if (predicate(cur)) matches.push(cur);
    for (let i = cur.children.length - 1; i >= 0; i -= 1) stack.push(cur.children[i]!);
  }
  return matches;
}

function countDescendantsBounded(root: Element, limit: number): number {
  let count = 0;
  const stack: Element[] = [];
  for (let i = root.children.length - 1; i >= 0; i -= 1) stack.push(root.children[i]!);
  while (stack.length > 0 && count <= limit) {
    const cur = stack.pop()!;
    count += 1;
    for (let i = cur.children.length - 1; i >= 0; i -= 1) stack.push(cur.children[i]!);
  }
  return count;
}

function isElementVisible(el: Element): boolean {
  if (el.hasAttribute("hidden")) return false;
  if (el.getAttribute("aria-hidden")?.trim().toLowerCase() === "true") return false;
  const inlineStyle = el.getAttribute("style");
  if (inlineStyle && INLINE_HIDDEN_STYLE_RE.test(inlineStyle)) return false;
  if (typeof getComputedStyle === "function") {
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse") return false;
  }
  return true;
}

function parseFiniteNumber(raw: string | null | undefined): number | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : undefined;
}

function trimmedAttr(el: Element, name: string): string | undefined {
  const raw = el.getAttribute(name);
  if (!raw) return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function elementCueText(el: Element): string {
  return [
    el.getAttribute("aria-label") ?? "",
    el.getAttribute("name") ?? "",
    el.getAttribute("id") ?? "",
    el.getAttribute("placeholder") ?? ""
  ].join(" ");
}

function widgetMeta(el: Element): { readonly id?: string; readonly label?: string } {
  const id = trimmedAttr(el, "id");
  const label = readCompactLabel(el);
  return {
    ...(id !== undefined ? { id } : {}),
    ...(label !== undefined ? { label } : {})
  };
}

function readCompactLabel(el: Element): string | undefined {
  const aria = trimmedAttr(el, "aria-label");
  if (aria) return aria.length > MAX_LABEL_LENGTH ? aria.slice(0, MAX_LABEL_LENGTH) : aria;
  const placeholder = trimmedAttr(el, "placeholder");
  if (placeholder) return placeholder.length > MAX_LABEL_LENGTH ? placeholder.slice(0, MAX_LABEL_LENGTH) : placeholder;
  return undefined;
}
