import { textOutsideSensitiveControls } from "../sensitive-text";
import { writtenRole } from "./roles";

const NAV_ROLES = new Set(["navigation", "toolbar", "menu", "menubar", "tablist"]);
const NAV_TAGS = new Set(["nav", "header", "footer"]);
const CONTROL_TAGS = new Set(["button", "input", "select", "option", "textarea", "label"]);
const CONTROL_ROLES = new Set(["button", "combobox", "checkbox", "radio", "switch", "textbox", "slider", "spinbutton"]);
const STRUCTURE_TAGS = new Set(["article", "h1", "h2", "h3", "h4", "h5", "h6", "p", "img", "td"]);
const RECORD_CONTAINER_TAGS = new Set(["li", "tr", "article"]);
const EXPLICIT_RECORD_ROLES = new Set(["listitem", "row", "article"]);
const TABLE_SECTIONS = new Set(["thead", "tbody", "tfoot"]);
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

export type ListAnalysis = {
  readonly lists: ReadonlySet<Element>;
  readonly records: ReadonlySet<Element>;
  readonly tableColumns: ReadonlyMap<Element, string>;
};

/** Detects repeating data lists/records and table column headers for one DOM capture. */
export function analyzeLists(root: Element | null, childrenOf: (el: Element) => readonly Element[]): ListAnalysis {
  const lists = new Set<Element>();
  const records = new Set<Element>();
  const tableColumns = new Map<Element, string>();
  if (!root) return { lists, records, tableColumns };

  const visit = (parent: Element, inNav: boolean): void => {
    const tag = parent.tagName.toLowerCase();
    const role = writtenRole(parent);
    const blocked = inNav || NAV_TAGS.has(tag) || (role !== undefined && NAV_ROLES.has(role));
    const children = childrenOf(parent);

    if (tag === "table") collectTableColumns(parent, childrenOf, tableColumns);

    if (!blocked && children.length >= 3) {
      detectSiblingRuns(parent, children, childrenOf, lists, records);
    }

    for (const child of children) visit(child, blocked);
  };

  visit(root, false);
  return { lists, records, tableColumns };
}

/** True when `element` should emit a record container node (F2) wrapping multiple parts. */
export function isRecordNode(
  element: Element,
  emittedChildrenCount: number,
  detectedRecords: ReadonlySet<Element>,
  hidden: boolean
): boolean {
  if (hidden) return false;
  if (detectedRecords.has(element)) return emittedChildrenCount > 0;
  if (emittedChildrenCount < 2) return false;
  const tag = element.tagName.toLowerCase();
  if (RECORD_CONTAINER_TAGS.has(tag)) return true;
  const role = writtenRole(element);
  return role !== undefined && EXPLICIT_RECORD_ROLES.has(role);
}

function detectSiblingRuns(
  parent: Element,
  children: readonly Element[],
  childrenOf: (el: Element) => readonly Element[],
  lists: Set<Element>,
  records: Set<Element>
): void {
  const signatures = children.map((node) => shapeSignature(node, childrenOf, 0));
  const classSigs = children.map((node) => classSignature(node));
  const recordFlags = children.map((node) => isDataRecord(node, childrenOf));
  let start = 0;

  while (start < children.length) {
    let best: { start: number; width: number; count: number } | undefined;
    for (let width = 1; width <= 4; width += 1) {
      if (start + width > children.length) continue;
      if (!recordFlags.slice(start, start + width).some(Boolean)) continue;
      let count = 1;
      while (start + (count + 1) * width <= children.length) {
        let matches = true;
        for (let offset = 0; offset < width; offset += 1) {
          const left = start + offset;
          const right = start + count * width + offset;
          const sameShape = signatures[left] === signatures[right];
          const sameClass = classSigs[left] !== undefined && classSigs[left] === classSigs[right];
          if (!sameShape && !sameClass) {
            matches = false;
            break;
          }
        }
        if (!matches) break;
        count += 1;
      }
      const threshold = width === 1 && isStructuredRun(children, start, count, childrenOf) ? 3 : 6;
      if (count >= threshold && (!best || count * width > best.count * best.width)) {
        best = { start, width, count };
      }
    }

    if (!best) {
      start += 1;
      continue;
    }

    lists.add(parent);
    const runEnd = best.start + best.width * best.count;
    for (let index = best.start; index < runEnd; index += 1) {
      const member = children[index];
      if (member) records.add(member);
    }
    start = runEnd;
  }
}

function isStructuredRun(
  children: readonly Element[],
  start: number,
  count: number,
  childrenOf: (el: Element) => readonly Element[]
): boolean {
  const sample = children[start];
  if (!sample) return false;
  const tag = sample.tagName.toLowerCase();
  const role = writtenRole(sample);
  if (RECORD_CONTAINER_TAGS.has(tag) || (role !== undefined && EXPLICIT_RECORD_ROLES.has(role))) {
    return count >= 3;
  }
  return count >= 6 || childrenOf(sample).length >= 2;
}

function shapeSignature(element: Element, childrenOf: (el: Element) => readonly Element[], depth: number): string {
  const tag = element.tagName.toLowerCase();
  if (depth >= 2) return tag;
  const parts: string[] = [];
  for (const node of element.childNodes) {
    if (node.nodeType === TEXT_NODE && (node.textContent ?? "").trim().length > 0) {
      parts.push("#");
    } else if (node.nodeType === ELEMENT_NODE) {
      parts.push(shapeSignature(node as Element, childrenOf, depth + 1));
    }
  }
  const deduped = parts.filter((part, index) => part !== parts[index - 1]);
  return `${tag}(${deduped.join(",")})`;
}

function classSignature(element: Element): string | undefined {
  const raw = element.getAttribute("class")?.trim();
  if (!raw) return undefined;
  const sorted = raw.split(/\s+/u).filter(Boolean).sort();
  return sorted.length > 0 ? `${element.tagName.toLowerCase()}.${sorted.join(".")}` : undefined;
}

function isDataRecord(element: Element, childrenOf: (el: Element) => readonly Element[]): boolean {
  const tag = element.tagName.toLowerCase();
  const role = writtenRole(element);
  if (CONTROL_TAGS.has(tag) || (role !== undefined && CONTROL_ROLES.has(role))) return false;
  let textLeaves = 0;
  let textChars = 0;
  let structures = 0;
  let hasInput = false;
  let outsideControlChars = 0;

  const walk = (el: Element, insideControl: boolean): void => {
    for (const child of el.childNodes) {
      if (child.nodeType === TEXT_NODE) {
        const len = (child.textContent ?? "").trim().length;
        if (len > 0) {
          textLeaves += 1;
          textChars += len;
          if (!insideControl) outsideControlChars += len;
        }
        continue;
      }
      if (child.nodeType !== ELEMENT_NODE) continue;
      const childEl = child as Element;
      const childTag = childEl.tagName.toLowerCase();
      const childRole = writtenRole(childEl);
      if (childTag === "input" || childTag === "select" || childTag === "textarea") hasInput = true;
      if (STRUCTURE_TAGS.has(childTag)) structures += 1;
      const control = insideControl || CONTROL_TAGS.has(childTag) || (childRole !== undefined && CONTROL_ROLES.has(childRole));
      walk(childEl, control);
    }
  };

  walk(element, false);
  if (hasInput && structures === 0) return false;
  return outsideControlChars > 0 && textLeaves >= 2 && textChars >= 12 && (structures > 0 || (tag !== "a" && tag !== "span"));
}

function collectTableColumns(
  table: Element,
  childrenOf: (el: Element) => readonly Element[],
  columns: Map<Element, string>
): void {
  const rows = collectTableRows(table, childrenOf);
  const [first, ...rest] = rows;
  if (!first) return;
  const headers = childrenOf(first);
  if (headers.length === 0 || headers.some((cell) => cell.tagName.toLowerCase() !== "th")) return;
  for (const row of rest) {
    const cells = childrenOf(row);
    cells.forEach((cell, index) => {
      if (cell.tagName.toLowerCase() !== "td") return;
      const headerCell = headers[index];
      const headerText = headerCell ? textOutsideSensitiveControls(headerCell).replace(/\s+/gu, " ").trim() : "";
      if (headerText) columns.set(cell, headerText);
    });
  }
}

function collectTableRows(table: Element, childrenOf: (el: Element) => readonly Element[]): Element[] {
  const rows: Element[] = [];
  for (const child of childrenOf(table)) {
    const tag = child.tagName.toLowerCase();
    if (tag === "tr") rows.push(child);
    else if (TABLE_SECTIONS.has(tag)) rows.push(...collectTableRows(child, childrenOf));
  }
  return rows;
}
