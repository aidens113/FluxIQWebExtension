// Reads one normalized field (`field-spec.ts`) from one item: the value its
// record carries, `null` for an optional field the page cannot read (decision
// D16), or `undefined` for a required one, which the list reader reports
// missing.
//
// What each kind reads, from the element its selector finds inside the item,
// or from the item itself when it names none:
// - `text` with `lines`: the element is a container of lines, and each of its
//   children is read as `text` reads it, in document order -- a text node of
//   its own as one line too -- and the lines with words are joined by the
//   domain's `WEB_AUTOMATION_EXTRACT_LINE_SEPARATOR`. A plain read of the
//   container runs its lines together, since each line's words end where the
//   next one's begin, and a condition on one of the positional lines tests
//   whichever line sits at that place on that card (`infer-fields.ts`). A child
//   that is a sensitive control, or a stylesheet or script, is no line;
// - `text`: the page's own tightest statement of the value the element shows
//   (`value-statement.ts`) and otherwise the element's whitespace-collapsed
//   text, with the contents of every sensitive control inside it left out. The
//   text comes from `textOutsideSensitiveControls` (`content/sensitive-text.ts`),
//   the one text reader snapshots, accessible names and the extract verb share,
//   read `"readable"`: its pieces are joined the way the page shows them, with
//   a space between two the page draws apart -- blocks, and an inline label
//   spaced off the words beside it -- so a styled "New listing" label before a
//   title reads "New listing Kestrel…" and never "New listingKestrel…"
//   (`run-mwyt3s48-b943f344`, t1077). Where the page already spaced its pieces
//   the value is what it was. It is collapsed exactly as the extract verb's
//   `readableText` collapses it. That
//   function is not imported: `action-runtime/` wires this directory in, and
//   reaching past its barrel into `extract.ts` would be a crossing the
//   structure audit counts. The tightest statement is what the page declares --
//   microdata's `content`, `aria-valuenow`, an `aria-label` restating its own
//   text, or the copy of a paired rendering the page marked `aria-hidden` --
//   never anything read out of the words, so an element that declares nothing
//   tighter reads exactly as it always did. Where the element is, or holds, the
//   host of an open shadow root, the text is instead what the page draws there
//   (`drawnText`, below), because `textContent` never enters a shadow root;
// - `attribute`: that attribute, unreadable when the element does not carry it;
//   a `flag` mark's attribute reads as its own name where it is written `""` or
//   `"true"` and is unreadable where it is written `"false"` (`item-mark/`);
// - `link`: the `href` resolved against the element's base URL, unreadable when
//   there is none or it resolves to anything but http or https, so a
//   `javascript:` or `mailto:` target is never returned as a link;
// - `value`: a form control's live value, unreadable on anything else and on a
//   control whose value is never the record's (`record-control.ts`): a
//   checkbox or radio button with no `value` attribute, whose value is the
//   constant `"on"`, a button-like input, whose value is its caption, and a
//   file input. Detection never offers those, so a read never returns one;
// - `column`: the cell under the header in the item's table row, matched by
//   position among the row's cells, which is what survives a column reorder;
//   colspan is not modelled. A header no cell matches is unreadable, so the
//   field is never read from the wrong column;
// - `value` with `shown`: instead of the live value, what the page view prints
//   of the element after its words, read from the same source the view is
//   printed from (`item-mark/shown-value.ts`): a select's chosen label or its
//   option labels, a checkbox's `checked` or `unchecked`, `disabled` (by
//   attribute, `aria-disabled` or a refusing cursor), `marked` (drawn apart
//   from the like options beside it). A state that is off reads nothing.
//
// Every kind refuses a sensitive control first, and an element inside one too,
// such as an option of a sensitive select (decision D2): the whole read is
// refused with an ACTION_REJECTED record that names the author's field and
// quotes no value, rather than returned without that field. `value` is the read
// that most needs it, since a sensitive control's live value is the secret
// itself. A `column` field on items that are not table rows cannot be
// performed, so it throws.

import { WEB_AUTOMATION_EXTRACT_LINE_SEPARATOR, WEB_AUTOMATION_FAILURE_CODES, webAutomationFailureRecord } from "@fluxiq-web-extension/domain/client";
import { isSensitiveFormControl } from "../../element-traits";
import { isWithinSensitiveControl, textOutsideSensitiveControls } from "../../sensitive-text";
import { styleMemo } from "../../style-memo";
import type { ExtractFieldReader } from "./spec";
import { hasHiddenDescendant, isOwnVisibilityHidden, isPairedAriaHidden, isSubtreeCssHidden } from "../hidden-element";
import { flagValue, shownValue } from "../item-mark";
import { recordControlType } from "../record-control";
import { hasPairedValue, tightestStatedValue, pairedRedundantChild } from "../value-statement";
import { trackingFreeLinkIdentity } from "../link-identity";
import { assertTextDisclosed } from "../text-disclosure";
import { definitionAssociations } from "../definition-field";
import { definitionTermAnchor, definitionTermFragmentUrl } from "./term-anchor";
import { normalizeExtractField } from "./spec";
import { fieldElement } from "../field-element";
import { cachedTableGrid } from "../table-grid";
import type { WebHierarchySourceWatch } from "../hierarchy";
import { readCaptureSourceText } from "./source-text";

type ElementFieldReader = Exclude<ExtractFieldReader, { kind: "column" }>;

export function readField(item: Element, name: string, reader: ExtractFieldReader, completeness: "visible" | "complete" = "visible", source?: WebHierarchySourceWatch): string | null | undefined {
  source?.check();
  const value = reader.kind === "column" ? readColumn(item, name, reader.header, completeness, source) : readElement(item, name, reader, completeness, source);
  if (value !== undefined) return value;
  return reader.required ? undefined : null;
}

function readElement(item: Element, name: string, reader: ElementFieldReader, completeness: "visible" | "complete", source?: WebHierarchySourceWatch): string | undefined {
  let element: Element | undefined | null;
  if (reader.kind === "text" && reader.definition !== undefined) {
    // Content commands also reach this reader directly. Validate active metadata
    // before selecting anything, so a malformed anchor can never read the item.
    const normalized = normalizeExtractField(name, reader);
    if (normalized?.kind !== "text" || normalized.definition === undefined) return undefined;
    const association = definitionAssociations(item, normalized.selector).find((pair) => pair.term === normalized.definition!.term);
    element = normalized.definition.part === "term" ? association?.name : association?.value;
  // `:scope` names the item itself, which `querySelector` never returns (t903); `:scope` with a
  // condition, the item while it holds; a group, the item's group (`./field-element/`, t885).
  } else element = fieldElement(item, reader.selector, reader.group);
  if (!element) return undefined;
  if (source?.excluded(element) || isWithinSensitiveControl(element)) throw sensitiveFieldRefusal(name);
  switch (reader.kind) {
    case "text":
      if (completeness === "complete") assertTextDisclosed(element, name, source !== undefined);
      return reader.lines === true ? readLines(element, source) : readText(element, source);
    case "attribute":
      if (source?.attributeBlocked(element, reader.attribute)) throw new Error("source.policy_unenforceable");
      return reader.mark === "flag" ? flagValue(element, reader.attribute) : element.getAttribute(reader.attribute) ?? undefined;
    case "link":
      if (source?.attributeBlocked(element, "href")) throw new Error("source.policy_unenforceable");
      return readLinkValue(element, name, reader.identity, source);
    case "value":
      if (source?.stateBlocked(element)) throw new Error("source.policy_unenforceable");
      return reader.shown === undefined ? controlValue(element) : shownValue(element, reader.shown);
  }
}

function readColumn(item: Element, name: string, header: string, completeness: "visible" | "complete", source?: WebHierarchySourceWatch): string | undefined {
  const row = item as HTMLTableRowElement;
  const table = row.tagName === "TR" ? row.closest("table") : null;
  if (!table) throw new Error("A column field needs extract_list items that are table rows.");
  const grid = cachedTableGrid(table);
  const cell = grid.cellForHeader(row, header);
  if (!cell) return undefined;
  if (source?.excluded(cell) || isWithinSensitiveControl(cell)) throw sensitiveFieldRefusal(name);
  if (completeness === "complete") assertTextDisclosed(cell, name, source !== undefined);
  return readText(cell, source);
}

function rawReadText(element: Element, source?: WebHierarchySourceWatch): string {
  const ordinary = () => tightestStatedValue(element) ?? readPlainText(element);
  return source ? readCaptureSourceText(element, source, ordinary) : ordinary();
}

function readPlainText(element: Element): string {
  if (hasAriaHiddenDescendant(element) || hasHiddenDescendant(element)) return readableWithoutPairedDuplicates(element);
  return hostsOpenShadowRoot(element) ? drawnText(element) : textOutsideSensitiveControls(element, "readable");
}

function readText(element: Element, source?: WebHierarchySourceWatch): string {
  return normalizeText(rawReadText(element, source));
}

/**
 * A container's lines, each read on its own and joined in document order.
 * Inline phrasing elements flow together as part of the surrounding line so
 * highlighted terms (`<em>`, `<strong>`, inline `<span>`) are not split across
 * `" · "` separators; explicit `<br>` breaks and non-inline children start their
 * own lines. The children are the ones the page draws (`drawnChildren`), so a
 * container that hosts a shadow root reads the lines drawn there.
 */
function readLines(element: Element, source?: WebHierarchySourceWatch): string {
  const view = element.ownerDocument?.defaultView ?? undefined;
  const lines: string[] = [];
  let inline = "";
  let spaceBeforeNext = false;
  const appendInline = (chunk: string, before: boolean, after: boolean): void => {
    if (!chunk) {
      if (after && inline !== "") spaceBeforeNext = true;
      return;
    }
    if ((before || spaceBeforeNext) && inline !== "" && !/\s$/u.test(inline) && !/^\s/u.test(chunk)) {
      inline += " ";
    }
    inline += chunk;
    spaceBeforeNext = after;
  };
  const flushInline = (): void => {
    const normalized = normalizeText(inline);
    inline = "";
    spaceBeforeNext = false;
    if (normalized !== "") lines.push(normalized);
  };
  for (const child of drawnChildren(element)) {
    if (source?.excluded(child)) continue;
    if (child.nodeType === Node.TEXT_NODE) {
      appendInline(child.nodeValue ?? "", false, false);
      continue;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue;
    const inner = child as Element;
    const tag = inner.tagName.toUpperCase();
    if (
      UNDRAWN_TAGS.has(tag) ||
      isWithinSensitiveControl(inner) ||
      isSubtreeCssHidden(inner, view) ||
      (inner.getAttribute("aria-hidden") === "true" && !isPairedAriaHidden(inner))
    ) {
      continue;
    }
    if (isInlinePhrasing(inner, view)) {
      const apart = inlineSpacing(inner, view);
      appendInline(rawReadText(inner, source), apart.before, apart.after);
      continue;
    }
    flushInline();
    if (tag !== "BR") {
      const recurseBlocks = element.tagName.toUpperCase() === "DL"
        && (tag === "DD" || tag === "DIV")
        && hasNestedDefinitionStructure(inner);
      const line = recurseBlocks ? readLines(inner, source) : readText(inner, source);
      if (line !== "") lines.push(line);
    }
  }
  flushInline();
  return lines.join(WEB_AUTOMATION_EXTRACT_LINE_SEPARATOR);
}

/** Elements whose text is never drawn, which a shadow root routinely carries -- a component's own stylesheet above all. */
const UNDRAWN_TAGS: ReadonlySet<string> = new Set(["STYLE", "SCRIPT", "TEMPLATE", "NOSCRIPT"]);

function hasNestedDefinitionStructure(element: Element): boolean {
  for (const child of Array.from(element.children)) {
    const tag = child.tagName.toUpperCase();
    if (tag === "DL" || tag === "DT" || tag === "DD" || tag === "P" || tag === "UL" || tag === "OL" || tag === "DIV") {
      return true;
    }
  }
  return false;
}

/** Inline phrasing elements that belong to the surrounding text flow unless laid out as their own box or holding line breaks/blocks. */
const INLINE_PHRASING_TAGS: ReadonlySet<string> = new Set([
  "A", "ABBR", "B", "BDI", "BDO", "CITE", "CODE", "DATA", "DEL", "DFN",
  "EM", "I", "INS", "KBD", "LABEL", "MARK", "Q", "RP", "RT", "RUBY",
  "S", "SAMP", "SMALL", "SPAN", "STRONG", "SUB", "SUP", "TIME", "U", "VAR", "WBR"
]);

const NO_APART = { before: false, after: false } as const;
const BOTH_APART = { before: true, after: true } as const;
const WORD_GAP_RATIO = 0.25;
const BASE_FONT_PIXELS = 16;

function isInlinePhrasing(element: Element, view: Window | undefined): boolean {
  const tag = element.tagName.toUpperCase();
  if (tag === "BR") return false;
  const style = styleMemo.computedStyle(element, view);
  const display = style?.display;
  if (typeof display === "string" && display !== "" && display !== "contents" && display !== "none") {
    if (!display.startsWith("inline")) return false;
  } else if (!INLINE_PHRASING_TAGS.has(tag)) {
    return false;
  }
  for (const child of drawnChildren(element)) {
    if (child.nodeType === Node.ELEMENT_NODE && !isInlinePhrasing(child as Element, view)) return false;
  }
  return true;
}

function elementBreakEdges(element: Element, view: Window | undefined): { before: boolean; after: boolean } {
  if (element.tagName.toUpperCase() === "BR") return BOTH_APART;
  const style = styleMemo.computedStyle(element, view);
  if (!style) return NO_APART;
  const display = style.display;
  if (typeof display !== "string" || display === "" || display === "contents" || display === "none") return NO_APART;
  return display.startsWith("inline") ? inlineSpacing(element, view, style) : BOTH_APART;
}

function inlineSpacing(element: Element, view: Window | undefined, resolved?: CSSStyleDeclaration): { before: boolean; after: boolean } {
  const style = resolved ?? styleMemo.computedStyle(element, view);
  if (!style || typeof style.display !== "string" || !style.display.startsWith("inline")) return NO_APART;
  const font = pixels(style.fontSize) || BASE_FONT_PIXELS;
  const gap = (side: "Left" | "Right"): boolean =>
    pixels(style[`margin${side}`]) + pixels(style[`border${side}Width`]) + pixels(style[`padding${side}`]) >= WORD_GAP_RATIO * font;
  const left = gap("Left");
  const right = gap("Right");
  return style.direction === "rtl" ? { before: right, after: left } : { before: left, after: right };
}

function pixels(value: string | undefined): number {
  const parsed = Number.parseFloat(value ?? "");
  return Number.isFinite(parsed) ? parsed : 0;
}

function hasAriaHiddenDescendant(element: Element): boolean {
  return styleMemo.hasAriaHiddenDescendant(element, () => {
    const visited = new Set<Node>();
    const pending: Element[] = [element];
    for (let current = pending.pop(); current; current = pending.pop()) {
      if (visited.has(current)) continue;
      visited.add(current);
      for (const child of Array.from(current.children)) {
        if (child.getAttribute("aria-hidden") === "true") return true;
        pending.push(child);
      }
      if (current.shadowRoot) {
        for (const child of Array.from(current.shadowRoot.children)) {
          if (child.getAttribute("aria-hidden") === "true") return true;
          pending.push(child);
        }
      }
    }
    return false;
  });
}

/** Readable text in document order while skipping any decorative partner of a paired value statement. */
function readableWithoutPairedDuplicates(root: Element): string {
  if (isWithinSensitiveControl(root)) return "";
  const view = root.ownerDocument?.defaultView ?? undefined;
  const visited = new Set<Node>();
  let text = "";
  let breakBefore = false;
  const add = (piece: string): void => {
    if (!piece) return;
    if (breakBefore && text !== "" && !/\s$/u.test(text) && !/^\s/u.test(piece)) text += " ";
    breakBefore = false;
    text += piece;
  };
  const walk = (node: Element, isRoot: boolean, inheritedVisHidden: boolean): void => {
    if (visited.has(node)) return;
    visited.add(node);
    if (!isRoot && (UNDRAWN_TAGS.has(node.tagName.toUpperCase()) || isSensitiveFormControl(node) || isSubtreeCssHidden(node, view))) return;
    const nodeStyle = styleMemo.computedStyle(node, view);
    const visHidden = nodeStyle?.visibility === "visible"
      ? false
      : (nodeStyle?.visibility === "hidden" || nodeStyle?.visibility === "collapse" ? true : inheritedVisHidden);
    const apart = isRoot ? NO_APART : elementBreakEdges(node, view);
    if (apart.before) breakBefore = true;
    const paired = hasPairedValue(node);
    const redundant = paired ? pairedRedundantChild(node) : undefined;
    const hasChildNodes = Boolean(node.shadowRoot) || (node as { childNodes?: unknown }).childNodes !== undefined;
    if (hasChildNodes) {
      for (const child of drawnChildren(node)) {
        if (child === redundant) continue;
        if (child.nodeType === Node.TEXT_NODE) {
          if (!visHidden) add(child.nodeValue ?? "");
          continue;
        }
        if (child.nodeType !== Node.ELEMENT_NODE) continue;
        const childEl = child as Element;
        if (isSubtreeCssHidden(childEl, view)) continue;
        if (childEl.getAttribute("aria-hidden") === "true" && !isPairedAriaHidden(childEl)) continue;
        walk(childEl, false, visHidden);
      }
    } else if (redundant !== undefined || node.children.length > 0) {
      for (const child of Array.from(node.children)) {
        if (child === redundant || isSubtreeCssHidden(child, view)) continue;
        if (child.getAttribute("aria-hidden") === "true" && !isPairedAriaHidden(child)) continue;
        walk(child, false, visHidden);
      }
    } else if (!visHidden) {
      add(textOutsideSensitiveControls(node, "readable"));
    }
    if (apart.after) breakBefore = true;
  };
  walk(root, true, isOwnVisibilityHidden(root, view));
  return text;
}

/** Whether the element, or anything inside it, hosts an open shadow root. A closed root is unreachable and reads as its host's light text. */
function hostsOpenShadowRoot(element: Element): boolean {
  return styleMemo.hostsOpenShadowRoot(element, () => {
    if (element.shadowRoot) return true;
    for (const descendant of element.querySelectorAll("*")) {
      if (descendant.shadowRoot) return true;
    }
    return false;
  });
}

/**
 * The element's text as the page draws it, in document order: a host of an
 * open shadow root reads what its root holds rather than its light children,
 * and a `<slot>` reads the light nodes assigned to it, or its fallback when
 * none are. It is `textOutsideSensitiveControls` across shadow boundaries --
 * every subtree rooted at a sensitive control is left out by the same shared
 * rule (decision D2) -- and it also leaves out a stylesheet or script, whose
 * text is not drawn.
 *
 * **Until 2026-09-30 the text in a shadow root was never read.** The
 * professional network's sent invitations draw each request's age with a
 * `gl-time-ago` element whose words ("Sent 1 month ago") exist only in its open
 * shadow root, so a text field on the age read `""` and one on the whole row
 * read the row without it, and "withdraw every request a month or more old"
 * had no value to filter on (`t195-w9-row-age-in-shadow.md`).
 */
function drawnText(element: Element): string {
  const view = element.ownerDocument?.defaultView ?? undefined;
  let text = "";
  const visited = new Set<Node>();
  const pending: Node[] = [...drawnChildren(element)].reverse();
  for (let node = pending.pop(); node; node = pending.pop()) {
    if (visited.has(node)) continue;
    visited.add(node);
    if (node.nodeType === Node.TEXT_NODE) {
      text += node.nodeValue ?? "";
      continue;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    const child = node as Element;
    if (
      UNDRAWN_TAGS.has(child.tagName.toUpperCase()) ||
      isSensitiveFormControl(child) ||
      isSubtreeCssHidden(child, view) ||
      (child.getAttribute("aria-hidden") === "true" && !isPairedAriaHidden(child))
    ) {
      continue;
    }
    const inner = drawnChildren(child);
    for (let index = inner.length - 1; index >= 0; index -= 1) {
      const next = inner[index];
      if (next) pending.push(next);
    }
  }
  return text;
}

/** What is drawn inside an element: its open shadow root's nodes, a slot's assigned nodes, or else its own children. */
function drawnChildren(element: Element): readonly Node[] {
  if (element.shadowRoot) return [...element.shadowRoot.childNodes];
  if (element.tagName.toUpperCase() === "SLOT" && typeof (element as HTMLSlotElement).assignedNodes === "function") {
    const assigned = (element as HTMLSlotElement).assignedNodes();
    if (assigned.length > 0) return assigned;
  }
  return [...element.childNodes];
}

/**
 * Reads a `link` field value: resolves `href` directly, and for `<dt>` definition terms
 * without an `href` on `:scope`, resolves an inner `<a href>` or fragment anchor URL
 * (`id`/`name` on `<dt>`, a child anchor, or an immediately preceding anchor sibling).
 */
function readLinkValue(
  element: Element,
  name: string,
  identity: "tracking-free" | undefined,
  source?: WebHierarchySourceWatch
): string | undefined {
  const direct = linkTarget(element, identity);
  if (direct !== undefined || element.tagName.toUpperCase() !== "DT") return direct;

  const innerLink = element.querySelector("a[href]");
  if (innerLink !== null) {
    if (source?.excluded(innerLink) || isWithinSensitiveControl(innerLink)) throw sensitiveFieldRefusal(name);
    if (source?.attributeBlocked(innerLink, "href")) throw new Error("source.policy_unenforceable");
    const innerUrl = linkTarget(innerLink, identity);
    if (innerUrl !== undefined) return innerUrl;
  }

  const anchor = definitionTermAnchor(element);
  if (anchor === undefined) return undefined;
  if (anchor.element !== element && (source?.excluded(anchor.element) || isWithinSensitiveControl(anchor.element))) {
    throw sensitiveFieldRefusal(name);
  }
  if (source?.attributeBlocked(anchor.element, anchor.attribute)) throw new Error("source.policy_unenforceable");
  const anchorUrl = definitionTermFragmentUrl(element, anchor.fragmentId);
  if (anchorUrl === undefined) return undefined;
  return identity === "tracking-free" ? trackingFreeLinkIdentity(new URL(anchorUrl)) : anchorUrl;
}

/** The `href` as an absolute http(s) URL, or `undefined` when there is none or it is not one. */
function linkTarget(element: Element, identity?: "tracking-free"): string | undefined {
  const href = element.getAttribute("href");
  if (href === null) return undefined;
  const base = element.baseURI;
  let url: URL;
  try {
    url = new URL(href, base);
  } catch (error) {
    if (error instanceof TypeError) return undefined;
    throw error;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
  return identity === "tracking-free" ? trackingFreeLinkIdentity(url) : url.href;
}

function controlValue(element: Element): string | undefined {
  const control = ["input", "textarea", "select"].includes(element.localName ?? element.tagName.toLowerCase());
  return control && recordControlType(element) !== undefined ? (element as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value : undefined;
}

/**
 * The refusal for a field that resolved to a sensitive control. It names the
 * field, which the author declared, and never the value; `actionFailure` lifts
 * the record, so the whole action is refused as ACTION_REJECTED.
 */
function sensitiveFieldRefusal(name: string): Error {
  const failure = webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.ACTION_REJECTED, {
    expected: `field ${name} reads no sensitive control`,
    actual: `sensitive_value: field ${name} resolved to a sensitive control, so its value is never read`
  });
  return Object.assign(
    new Error(`The extract_list field ${JSON.stringify(name)} resolved to a sensitive control, so its value is never read.`),
    { failure }
  );
}

function normalizeText(text: string): string {
  return text.replace(/\s+/gu, " ").trim();
}
