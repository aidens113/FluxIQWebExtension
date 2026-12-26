import { buildTableGrid } from "../extraction";
import { writtenRole } from "./roles";

const CONTROL_TAGS = new Set(["button", "input", "select", "option", "textarea", "label"]);
const CONTROL_ROLES = new Set(["button", "combobox", "checkbox", "radio", "switch", "textbox", "slider", "spinbutton"]);
const RECORD_CONTAINER_TAGS = new Set(["li", "tr", "article"]);
const EXPLICIT_RECORD_ROLES = new Set(["listitem", "row", "article"]);
const EXPLICIT_LIST_CONTAINER_TAGS = new Set(["ul", "ol", "dl", "table", "tbody"]);
const EXPLICIT_LIST_CONTAINER_ROLES = new Set(["list", "feed", "grid", "listbox"]);
const PROSE_LIST_ROLES = new Set(["list", "feed"]);

export const HEADING_TAGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);
const INACTIVE_TAGS = new Set(["script", "style", "noscript", "template"]);
export const BODY_CONTENT_TAGS = new Set([
  "p", "img", "picture", "video", "audio", "table", "tbody",
  "ul", "ol", "dl", "dd", "dt", "td", "th", "blockquote",
  "pre", "figure", "time", "article", "form", "input", "select", "textarea"
]);
const PUNCTUATION_ONLY_PATTERN = /^[\[\](){}|·•/\\#¶§—–:,.\s-]+$/u;
const SECTION_LINK_TEXT_PATTERN = /^(?:edit(?:\s+(?:source|section))?|view\s+source|permalink|anchor|¶|#|§)$/iu;
const SECTION_ACTION_ATTR_PATTERN = /\b(?:edit\s+section|edit\s+source|permalink|direct\s+link|link\s+to\s+this\s+section|anchor\s+link)\b/iu;
const SECTION_EDIT_HREF_PATTERN = /[?&](?:ve)?action=edit\b/iu;
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

export function isExplicitListContainer(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (EXPLICIT_LIST_CONTAINER_TAGS.has(tag)) return true;
  const role = writtenRole(element);
  return role !== undefined && EXPLICIT_LIST_CONTAINER_ROLES.has(role);
}

export function isExplicitProseListContainer(parent: Element | null): boolean {
  if (!parent) return false;
  const role = writtenRole(parent);
  return role !== undefined && PROSE_LIST_ROLES.has(role);
}

export function isExplicitRecord(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (RECORD_CONTAINER_TAGS.has(tag)) return true;
  const role = writtenRole(element);
  return role !== undefined && EXPLICIT_RECORD_ROLES.has(role);
}

export function isControlElement(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (CONTROL_TAGS.has(tag)) return true;
  const role = writtenRole(element);
  return role !== undefined && CONTROL_ROLES.has(role);
}

export function isStructuredRun(
  children: readonly Element[],
  start: number,
  count: number,
  childrenOf: (el: Element) => readonly Element[]
): boolean {
  const sample = children[start];
  if (!sample) return false;
  if (isExplicitRecord(sample)) return count >= 3;
  return count >= 6 || childrenOf(sample).length >= 2;
}

export function collectTableColumns(
  table: Element,
  childrenOf: (el: Element) => readonly Element[],
  columns: Map<Element, string>
): void {
  const grid = buildTableGrid(table, childrenOf);
  if (grid.columns.length === 0) return;
  for (const [cell, placement] of grid.placements) {
    if (placement.isHeader) continue;
    const header = grid.columnHeaders[placement.colIndex];
    if (header) columns.set(cell, header);
  }
}

/**
 * True when `element` is a heading-only section-header block (such as a bare `<h2>` or a
 * wiki `div.mw-heading` holding a heading plus optional edit/permalink links) with no body
 * content, media, or data fields. Explicit list/table/article records are never excluded.
 */
export function isHeadingOnlyItem(element: Element): boolean {
  if (isExplicitRecord(element)) return false;

  let hasHeading = false;
  const walk = (node: Element, inHeading: boolean, inSectionAction: boolean): boolean => {
    const nodeTag = node.tagName.toLowerCase();
    if (INACTIVE_TAGS.has(nodeTag)) return true;
    if (BODY_CONTENT_TAGS.has(nodeTag)) return false;

    const nowInHeading = inHeading || isHeadingElement(node);
    if (nowInHeading) hasHeading = true;
    const nowInAction = inSectionAction || (!nowInHeading && isSectionActionLink(node));

    for (const child of node.childNodes) {
      if (child.nodeType === TEXT_NODE) {
        if (nowInHeading || nowInAction) continue;
        const text = (child.textContent ?? "").trim();
        if (text.length === 0 || PUNCTUATION_ONLY_PATTERN.test(text)) continue;
        return false;
      }
      if (child.nodeType === ELEMENT_NODE && !walk(child as Element, nowInHeading, nowInAction)) {
        return false;
      }
    }
    return true;
  };

  return walk(element, false, false) && hasHeading;
}

function isHeadingElement(element: Element): boolean {
  if (HEADING_TAGS.has(element.tagName.toLowerCase())) return true;
  return writtenRole(element) === "heading";
}

function isSectionActionLink(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (tag !== "a" && tag !== "button") return false;
  const aria = element.getAttribute("aria-label") ?? "";
  const title = element.getAttribute("title") ?? "";
  if (SECTION_ACTION_ATTR_PATTERN.test(aria) || SECTION_ACTION_ATTR_PATTERN.test(title)) return true;
  if (tag === "a") {
    const href = (element.getAttribute("href") ?? "").trim();
    if (href.startsWith("#") || SECTION_EDIT_HREF_PATTERN.test(href)) return true;
    const text = (element.textContent ?? "").replace(/\s+/gu, " ").trim();
    if (SECTION_LINK_TEXT_PATTERN.test(text)) return true;
  }
  return false;
}
