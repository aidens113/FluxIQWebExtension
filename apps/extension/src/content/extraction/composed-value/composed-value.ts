// A value the page draws in pieces.
//
// **Until 2026-10-01 such a value was never a column.** The cross-border
// marketplace draws a card's price as
// `<div><span></span><span>16</span><span>,49</span><span> €</span></div>`, so
// that the whole number, the decimals and the currency can be styled apart.
// Detection offered a text source only for an element with words and no
// children, so the proposal held "16", ",49" and "€" as three columns and no
// column held "16,49 €". The one column labelled `(currency amount)` was the
// struck-through original price beside it, and every row of a read built from
// the detection carried the original price
// (`t194-w26-spain-hubs-fixture.md`, G1).
//
// The element holding the pieces states the value whole. It is offered when
// its pieces together have a shape (`value-shape.ts`) that none of them has on
// its own -- a shape, never a reading of the words -- so the original-price row
// beside it, `<div><span>29,99 €</span><span>-45%</span></div>`, is not offered:
// its whole is no amount, and one of its pieces already is one. Its pieces are
// then not offered on their own, since each is a fragment of that one value
// rather than a value of the record, and a column reading "16" labelled
// `(number)` is a trap for a model looking for the price.

import { hasReadableElementGap, textOutsideSensitiveControls } from "../../sensitive-text";
import { isExtractionHidden } from "../hidden-element";
import { valueShape } from "../value-shape";

const TEXT_NODE = 3;
const TWO_LETTERS = /\p{L}{2}/u;
const INLINE_CHAR_HOST_EXCLUDED_TAGS: ReadonlySet<string> = new Set([
  "a", "button", "input", "select", "option", "textarea", "label",
  "ul", "ol", "table", "thead", "tbody", "tfoot", "tr",
  "script", "style", "noscript", "template"
]);
const INLINE_CHAR_CHILD_TAGS: ReadonlySet<string> = new Set([
  "span", "b", "i", "em", "strong", "mark", "small", "u", "s", "sub", "sup"
]);
const INTERACTIVE_ROLES: ReadonlySet<string> = new Set([
  "button", "link", "checkbox", "radio", "switch", "menuitem", "tab", "option", "textbox", "combobox"
]);

/**
 * Whether the element states one value its children draw in pieces: it has at
 * least two children, none of which has children of its own, and its words
 * together have a shape that no child's words have alone. The words are read
 * through the one sensitive-text reader, only to decide this, and never kept.
 */
export function composesValue(element: Element): boolean {
  const pieces = Array.from(element.children);
  if (pieces.length < 2 || pieces.some((piece) => piece.children.length > 0)) return false;
  const shape = valueShape([textOutsideSensitiveControls(element)]);
  if (shape === undefined) return false;
  return pieces.every((piece) => valueShape([textOutsideSensitiveControls(piece)]) !== shape);
}

/**
 * Whether the element is one piece of a value its parent states whole
 * (`composesValue`), inside the item. A piece of a value the item itself
 * states is still offered, since the item is never a column of its own.
 */
export function isComposedPiece(item: Element, element: Element): boolean {
  const parent = element.parentElement;
  return parent !== null && parent !== item && item.contains(parent) && composesValue(parent);
}

/**
 * Whether `element` is an inline wrapper spelling one word across visible
 * single-character inline phrasing leaves (e.g. obfuscated `Sponsored` badges
 * interleaved with CSS-hidden decoy spans), so the container is offered once
 * as a single text column rather than exploding into per-letter columns.
 */
export function isSingleCharInlineRun(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (INLINE_CHAR_HOST_EXCLUDED_TAGS.has(tag)) return false;
  const hostRole = element.getAttribute("role")?.trim().toLowerCase();
  if (hostRole !== undefined && INTERACTIVE_ROLES.has(hostRole)) return false;
  if (isExtractionHidden(element)) return false;
  for (const childNode of element.childNodes) {
    if (childNode.nodeType === TEXT_NODE && (childNode.textContent ?? "").trim() !== "") return false;
  }
  const view = element.ownerDocument?.defaultView ?? undefined;
  const visibleChildren = Array.from(element.children).filter((child) => !isExtractionHidden(child, element));
  if (visibleChildren.length < 2) return false;
  let singleCharCount = 0;
  let joined = "";
  for (const child of visibleChildren) {
    if (!INLINE_CHAR_CHILD_TAGS.has(child.tagName.toLowerCase())) return false;
    const role = child.getAttribute("role")?.trim().toLowerCase();
    if (role !== undefined && INTERACTIVE_ROLES.has(role)) return false;
    if (child.children.length > 0 || hasReadableElementGap(child, view)) return false;
    const piece = textOutsideSensitiveControls(child).replace(/\s+/gu, " ").trim();
    if (piece.length > 1) return false;
    if (piece.length === 1) singleCharCount += 1;
    joined += piece;
  }
  return singleCharCount >= 2 && TWO_LETTERS.test(joined);
}

/** Whether `element` sits inside a descendant container already collapsed as a single-char inline run. */
export function isSingleCharInlinePiece(item: Element, element: Element): boolean {
  for (let current = element.parentElement; current && current !== item && item.contains(current); current = current.parentElement) {
    if (isSingleCharInlineRun(current)) return true;
  }
  return false;
}
