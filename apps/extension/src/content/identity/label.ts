// The label a person reads beside a control: the `<label>` the page associated
// with it, or, when the page associated none, the nearest label-shaped text
// before it. Core's fingerprint scores `label` as a text signal of its own,
// separate from the accessible name, so a control keeps a second identity
// signal when its name changes (Phase 1.3).
//
// Only label text is read. A control's own value is never part of a label --
// the collector skips nested controls -- so no value can reach the wire through
// this path and the sensitivity rule in shared/sensitive-field.ts stays the one
// place that decides which values must never leave the page.
//
// Nor are a sensitive control's contents (decision D2 of the data-extraction
// plan): the words in an element the rule marks are that control's value in
// another form. A label's text is the descriptor's `label` and, through
// `accessible-name.ts`, the accessible name and every page-evidence name, so
// the collector skips a subtree rooted at a sensitive control as it skips a
// nested control, a label that sits inside one gives nothing
// (`isWithinSensitiveControl`), and the text beside an unlabelled control is
// read through `textOutsideSensitiveControls` (both `../sensitive-text.ts`).
//
// The label is whole (t200). It was cut to 200 characters, and the text beside
// an unlabelled control to 80, so the model read the head of a sentence as the
// control's label. The bounds that remain -- four associated labels, four
// preceding siblings, forty text parts eight levels deep -- bound the search
// for a label, not the label found.

import { isActionableElement, isSensitiveFormControl } from "../element-traits";
import { activeSelectorMemo } from "../selector";
import { isWithinSensitiveControl, textOutsideSensitiveControls } from "../sensitive-text";
import { normalizedText } from "./normalized-text";
import { scopedMemo } from "./scoped-memo";

const MAX_ASSOCIATED_LABELS = 4;
const MAX_NEARBY_SIBLINGS = 4;
/** How many wrappers above an unlabelled control are looked before, each holding no other control. */
const MAX_LABEL_WRAPPERS = 2;
const NEARBY_LABEL_TAGS = new Set(["label", "span", "div", "p", "dt", "strong", "b", "legend", "th"]);
const NESTED_CONTROL_SELECTOR = "input,select,textarea,button";

/** The text of every `<label>` the page associates with `element`, in document order. */
export function associatedLabel(element: Element): string | undefined {
  const texts = associatedLabelElements(element).map((label) => labelElementText(label, element));
  return normalizedText(texts.filter(Boolean).join(" "));
}

/**
 * The label signal for the descriptor: the associated `<label>` when there is
 * one, otherwise the nearest label-shaped text before an unlabelled control.
 */
export function labelText(element: Element): string | undefined {
  return associatedLabel(element) ?? nearbyLabel(element);
}

/**
 * `HTMLElement.labels` already answers both association forms -- `for="id"` and
 * an ancestor `<label>` -- for every labelable control, so it is preferred; the
 * fallback covers anything else the page labelled by hand.
 */
const labelsByForInRoot = scopedMemo<Document | ShadowRoot, Map<string, Element[]>>();

function associatedLabelElements(element: Element): Element[] {
  const native = (element as Element & { labels?: NodeListOf<HTMLLabelElement> | null }).labels;
  if (native) return [...native].slice(0, MAX_ASSOCIATED_LABELS);
  const labels: Element[] = [];
  if (element.id) {
    const root = labelLookupRoot(element);
    if (root) {
      const matched = activeSelectorMemo()
        ? (indexedLabelsByFor(root).get(element.id) ?? [])
        : root.querySelectorAll(`label[for="${cssString(element.id)}"]`);
      for (const label of matched) labels.push(label);
    }
  }
  const ancestor = element.closest("label");
  if (ancestor && !labels.includes(ancestor)) labels.push(ancestor);
  return labels.slice(0, MAX_ASSOCIATED_LABELS);
}

function labelLookupRoot(element: Element): Document | ShadowRoot | undefined {
  if (typeof element.getRootNode === "function") {
    const root = element.getRootNode();
    if (root && typeof (root as ParentNode).querySelectorAll === "function" && "host" in root) {
      return root as ShadowRoot;
    }
  }
  return typeof document !== "undefined" && typeof document.querySelectorAll === "function" ? document : undefined;
}

function indexedLabelsByFor(root: Document | ShadowRoot): Map<string, Element[]> {
  return labelsByForInRoot(root, () => {
    const byFor = new Map<string, Element[]>();
    for (const label of root.querySelectorAll("label[for]")) {
      const forId = label.getAttribute("for");
      if (!forId) continue;
      let bucket = byFor.get(forId);
      if (!bucket) {
        bucket = [];
        byFor.set(forId, bucket);
      }
      bucket.push(label);
    }
    return byFor;
  });
}

/**
 * A label's own words: its text nodes, with any nested control's content and
 * any sensitive control's contents left out -- and none for a label that sits
 * inside a sensitive control.
 */
function labelElementText(label: Element, control: Element): string {
  if (isWithinSensitiveControl(label)) return "";
  const parts: string[] = [];
  collectLabelText(label, control, parts, 0);
  return parts.join(" ").replace(/\s+/gu, " ").trim();
}

function collectLabelText(node: Node, control: Element, parts: string[], depth: number): void {
  if (parts.length > 40 || depth > 8) return;
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent;
    if (text?.trim()) parts.push(text);
    return;
  }
  if (!(node instanceof Element)) return;
  if (node === control || node.matches(NESTED_CONTROL_SELECTOR) || isSensitiveFormControl(node)) return;
  for (const child of node.childNodes) collectLabelText(child, control, parts, depth + 1);
}

/**
 * An unlabelled control takes the nearest label-shaped element before it: a
 * short piece of text that holds no control of its own. Restricting this to
 * labelable controls keeps it from inventing labels for ordinary containers.
 *
 * When nothing before it qualifies, the text before its wrapper is asked, and
 * before that wrapper's wrapper, as long as the wrapper holds no other field:
 * the crossborder item page puts its quantity box in a row with a "−" and a
 * "+" beside it, and the row under the word "Quantity" (t229).
 */
function nearbyLabel(element: Element): string | undefined {
  if (!isLabelableControl(element)) return undefined;
  let current = element;
  for (let level = 0; level <= MAX_LABEL_WRAPPERS; level += 1) {
    const found = labelBeforeSiblings(current);
    if (found) return found;
    const wrapper = current.parentElement;
    if (!wrapper || !holdsOneField(wrapper)) return undefined;
    current = wrapper;
  }
  return undefined;
}

/** The wrapper holds exactly one labelable control, so text before it can only be that control's label. */
function holdsOneField(wrapper: Element): boolean {
  let fields = 0;
  for (const inside of wrapper.querySelectorAll("*")) {
    if (isLabelableControl(inside)) fields += 1;
    if (fields > 1) return false;
  }
  return fields === 1;
}

function labelBeforeSiblings(element: Element): string | undefined {
  let sibling = element.previousElementSibling;
  let scanned = 0;
  while (sibling && scanned < MAX_NEARBY_SIBLINGS) {
    scanned += 1;
    const text = nearbyLabelText(sibling);
    if (text) return text;
    sibling = sibling.previousElementSibling;
  }
  return undefined;
}

/**
 * A label-shaped element's words, or nothing when it is not a label: one that
 * holds a control, one that is a control itself, or a glyph with no letter or
 * digit in it -- the "−" a quantity stepper draws beside its box is the button
 * that lowers it, not the box's name (t229).
 */
function nearbyLabelText(candidate: Element): string | undefined {
  if (!NEARBY_LABEL_TAGS.has(candidate.tagName.toLowerCase())) return undefined;
  if (candidate.querySelector(NESTED_CONTROL_SELECTOR) || (candidate.tagName.toLowerCase() !== "label" && isActionableElement(candidate))) return undefined;
  const text = normalizedText(textOutsideSensitiveControls(candidate));
  return text !== undefined && /[\p{L}\p{N}]/u.test(text) ? text : undefined;
}

function isLabelableControl(element: Element): boolean {
  if (element instanceof HTMLInputElement) return element.type.toLowerCase() !== "hidden";
  if (element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) return true;
  return element instanceof HTMLElement && element.isContentEditable;
}

function cssString(value: string): string {
  return value.replace(/\\/gu, "\\\\").replace(/"/gu, '\\"');
}
