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
//   title reads "New listing KestrelÃ¢â‚¬Â¦" and never "New listingKestrelÃ¢â‚¬Â¦"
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
import type { ExtractFieldReader } from "./spec";
import { flagValue, shownValue } from "../item-mark";
import { recordControlType } from "../record-control";
import { tightestStatedValue } from "../value-statement";
import { trackingFreeLinkIdentity } from "../link-identity";
import { assertTextDisclosed } from "../text-disclosure";
import { definitionAssociations } from "../definition-field";
import { normalizeExtractField } from "./spec";
import { fieldElement } from "../field-element";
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
      return linkTarget(element, reader.identity);
    case "value":
      if (source?.stateBlocked(element)) throw new Error("source.policy_unenforceable");
      return reader.shown === undefined ? controlValue(element) : shownValue(element, reader.shown);
  }
}

function readColumn(item: Element, name: string, header: string, completeness: "visible" | "complete", source?: WebHierarchySourceWatch): string | undefined {
  const row = item as HTMLTableRowElement;
  const table = row.tagName === "TR" ? row.closest("table") : null;
  if (!table) throw new Error("A column field needs extract_list items that are table rows.");
  const headerRow = table.tHead?.rows[0]
    ?? Array.from(table.rows).find((candidate) => Array.from(candidate.cells).some((cell) => cell.tagName === "TH"));
  const index = headerRow
    ? Array.from(headerRow.cells).findIndex((cell) => normalizeText(cell.textContent ?? "") === header)
    : -1;
  if (index < 0) return undefined;
  const cell = row.cells[index];
  if (!cell) return undefined;
  if (source?.excluded(cell) || isWithinSensitiveControl(cell)) throw sensitiveFieldRefusal(name);
  if (completeness === "complete") assertTextDisclosed(cell, name, source !== undefined);
  return readText(cell, source);
}

function readText(element: Element, source?: WebHierarchySourceWatch): string {
  const ordinary = () => tightestStatedValue(element)
    ?? normalizeText(hostsOpenShadowRoot(element) ? drawnText(element) : textOutsideSensitiveControls(element, "readable"));
  return source ? normalizeText(readCaptureSourceText(element, source, ordinary)) : ordinary();
}

/**
 * A container's lines, each read on its own and joined in document order. The
 * children are the ones the page draws (`drawnChildren`), so a container that
 * hosts a shadow root reads the lines drawn there.
 */
function readLines(element: Element, source?: WebHierarchySourceWatch): string {
  const lines: string[] = [];
  for (const child of drawnChildren(element)) {
    if (source?.excluded(child)) continue;
    let line = "";
    if (child.nodeType === Node.TEXT_NODE) line = normalizeText(child.nodeValue ?? "");
    else if (child.nodeType === Node.ELEMENT_NODE) {
      const inner = child as Element;
      if (UNDRAWN_TAGS.has(inner.tagName.toUpperCase()) || isWithinSensitiveControl(inner)) continue;
      line = readText(inner, source);
    }
    if (line !== "") lines.push(line);
  }
  return lines.join(WEB_AUTOMATION_EXTRACT_LINE_SEPARATOR);
}

/** Elements whose text is never drawn, which a shadow root routinely carries -- a component's own stylesheet above all. */
const UNDRAWN_TAGS: ReadonlySet<string> = new Set(["STYLE", "SCRIPT", "TEMPLATE", "NOSCRIPT"]);

/** Whether the element, or anything inside it, hosts an open shadow root. A closed root is unreachable and reads as its host's light text. */
function hostsOpenShadowRoot(element: Element): boolean {
  if (element.shadowRoot) return true;
  for (const descendant of element.querySelectorAll("*")) {
    if (descendant.shadowRoot) return true;
  }
  return false;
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
    if (UNDRAWN_TAGS.has(child.tagName.toUpperCase()) || isSensitiveFormControl(child)) continue;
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
