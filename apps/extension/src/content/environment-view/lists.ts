import { detectPagination, paginationControls } from "../extraction";
import { textOutsideSensitiveControls } from "../sensitive-text";
import { writtenRole } from "./roles";

const NAV_ROLES = new Set(["navigation", "toolbar", "menu", "menubar", "tablist", "banner", "search"]);
const NAV_TAGS = new Set(["nav", "header", "footer"]);
const CONTROL_TAGS = new Set(["button", "input", "select", "option", "textarea", "label"]);
const CONTROL_LIST_HOST_TAGS = new Set(["a", ...CONTROL_TAGS]);
const CONTROL_ROLES = new Set(["button", "combobox", "checkbox", "radio", "switch", "textbox", "slider", "spinbutton"]);
const STRUCTURE_TAGS = new Set(["article", "h1", "h2", "h3", "h4", "h5", "h6", "p", "img", "td"]);
const RECORD_CONTAINER_TAGS = new Set(["li", "tr", "article"]);
const EXPLICIT_RECORD_ROLES = new Set(["listitem", "row", "article"]);
const FACET_ROLES = new Set(["checkbox", "radio", "switch", "search", "searchbox", "combobox", "slider", "spinbutton"]);
const TABLE_SECTIONS = new Set(["thead", "tbody", "tfoot"]);
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

export type ListAnalysis = {
  readonly lists: ReadonlySet<Element>;
  readonly records: ReadonlySet<Element>;
  readonly tableColumns: ReadonlyMap<Element, string>;
  readonly paginatedLists: ReadonlySet<Element>;
  readonly nextPageControls: ReadonlySet<Element>;
};

/** Detects repeating data lists/records and table column headers for one DOM capture. */
export function analyzeLists(root: Element | null, childrenOf: (el: Element) => readonly Element[]): ListAnalysis {
  const lists = new Set<Element>();
  const records = new Set<Element>();
  const tableColumns = new Map<Element, string>();
  const paginatedLists = new Set<Element>();
  const nextPageControls = new Set<Element>();
  const listRuns = new Map<Element, readonly Element[]>();
  if (!root) return { lists, records, tableColumns, paginatedLists, nextPageControls };

  const visit = (parent: Element, inNav: boolean): void => {
    const tag = parent.tagName.toLowerCase();
    const role = writtenRole(parent);
    const blocked = inNav || NAV_TAGS.has(tag) || (role !== undefined && NAV_ROLES.has(role));
    const isControlHost = CONTROL_LIST_HOST_TAGS.has(tag) || (role !== undefined && CONTROL_ROLES.has(role));
    const children = childrenOf(parent);

    if (tag === "table") collectTableColumns(parent, childrenOf, tableColumns);

    if (!blocked && !isControlHost && children.length >= 3) {
      detectSiblingRuns(parent, children, childrenOf, lists, records, listRuns);
    }

    for (const child of children) visit(child, blocked);
  };

  visit(root, false);
  for (const [container, members] of listRuns) {
    const controls = paginationControls(members, container);
    if (controls.length > 0) {
      paginatedLists.add(container);
      for (const control of controls) nextPageControls.add(control);
    } else if (hasPaginationAround(members, container)) {
      paginatedLists.add(container);
    }
  }
  return { lists, records, tableColumns, paginatedLists, nextPageControls };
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
  records: Set<Element>,
  listRuns: Map<Element, readonly Element[]>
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
      let chromeAnchor = false;
      for (let offset = 0; offset < width; offset += 1) {
        if (isChromeOrControlSlot(children[start + offset]!, childrenOf)) {
          chromeAnchor = true;
          break;
        }
      }
      if (chromeAnchor) continue;
      let count = 1;
      let shapeMatchesAll = true;
      while (start + (count + 1) * width <= children.length) {
        let matches = true;
        for (let offset = 0; offset < width; offset += 1) {
          const left = start + offset;
          const right = start + count * width + offset;
          if (isChromeOrControlSlot(children[left]!, childrenOf) || isChromeOrControlSlot(children[right]!, childrenOf)) {
            matches = false;
            break;
          }
          const sameShape = signatures[left] === signatures[right];
          const sameClass = classSigs[left] !== undefined && classSigs[left] === classSigs[right];
          if (!sameShape && !sameClass) {
            matches = false;
            break;
          }
          if (!sameShape) shapeMatchesAll = false;
        }
        if (!matches) break;
        count += 1;
      }
      if (!shapeMatchesAll) {
        let recordMembers = 0;
        for (let index = start; index < start + count * width; index += 1) {
          if (recordFlags[index]) recordMembers += 1;
        }
        if (recordMembers * 2 < count * width) continue;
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
    const runMembers: Element[] = [];
    const runEnd = best.start + best.width * best.count;
    for (let index = best.start; index < runEnd; index += 1) {
      const member = children[index];
      if (member) {
        records.add(member);
        runMembers.push(member);
      }
    }
    if (!listRuns.has(parent) || runMembers.length > (listRuns.get(parent)?.length ?? 0)) {
      listRuns.set(parent, runMembers);
    }
    start = runEnd;
  }

  // Group structured data-record siblings separated by ad/promo slots (e.g. YouTube
  // videos #1-#4 separated by ytd-ad-slot-renderer before contiguous videos #5-#20).
  appendNonContiguousRuns(parent, children, signatures, recordFlags, childrenOf, lists, records, listRuns);
}

function appendNonContiguousRuns(
  parent: Element,
  children: readonly Element[],
  signatures: readonly string[],
  recordFlags: readonly boolean[],
  childrenOf: (el: Element) => readonly Element[],
  lists: Set<Element>,
  records: Set<Element>,
  listRuns: Map<Element, readonly Element[]>
): void {
  const clusters: Array<{ anchorIdx: number; members: Element[] }> = [];
  for (let idx = 0; idx < children.length; idx += 1) {
    const node = children[idx]!;
    if (!recordFlags[idx] || isChromeOrControlSlot(node, childrenOf)) continue;
    const match = clusters.find((cluster) =>
      signatures[cluster.anchorIdx] === signatures[idx] || compatibleElementClass(children[cluster.anchorIdx]!, node)
    );
    if (match) match.members.push(node);
    else clusters.push({ anchorIdx: idx, members: [node] });
  }
  for (const cluster of clusters) {
    if (cluster.members.length < 3) continue;
    const sample = cluster.members[0]!;
    const tag = sample.tagName.toLowerCase();
    const role = writtenRole(sample);
    const explicit = RECORD_CONTAINER_TAGS.has(tag) || (role !== undefined && EXPLICIT_RECORD_ROLES.has(role));
    if (!explicit && cluster.members.length < 6 && childrenOf(sample).length < 2) continue;
    lists.add(parent);
    for (const member of cluster.members) records.add(member);
    if (!listRuns.has(parent) || cluster.members.length > (listRuns.get(parent)?.length ?? 0)) {
      listRuns.set(parent, cluster.members);
    }
  }
}

function compatibleElementClass(anchor: Element, candidate: Element): boolean {
  if (anchor.tagName !== candidate.tagName) return false;
  if (writtenRole(anchor) !== writtenRole(candidate)) return false;
  const left = [...anchor.classList];
  const right = [...candidate.classList];
  if (left.length === 0 || right.length === 0) return false;
  const leftSet = new Set(left);
  const rightSet = new Set(right);
  if (left.every((name) => rightSet.has(name)) || right.every((name) => leftSet.has(name))) return true;
  if (!left.some((name) => rightSet.has(name))) return false;
  return hasContentLinkOrMedia(anchor) && hasContentLinkOrMedia(candidate);
}

function isChromeOrControlSlot(element: Element, childrenOf: (el: Element) => readonly Element[]): boolean {
  const tag = element.tagName.toLowerCase();
  const role = writtenRole(element);
  if (CONTROL_TAGS.has(tag) || tag === "form" || (role !== undefined && (CONTROL_ROLES.has(role) || NAV_ROLES.has(role)))) {
    return true;
  }
  if (hasFacetFilterControls(element, childrenOf) && !hasContentLinkOrMedia(element)) {
    return true;
  }
  const children = childrenOf(element);
  return children.some((child) => {
    const childTag = child.tagName.toLowerCase();
    const childRole = writtenRole(child);
    return childTag === "input" || childTag === "form" || childRole === "search" || childRole === "searchbox";
  }) && !isDataRecord(element, childrenOf);
}

function hasFacetFilterControls(element: Element, childrenOf: (el: Element) => readonly Element[]): boolean {
  const pending: Element[] = [...childrenOf(element)];
  while (pending.length > 0) {
    const node = pending.pop()!;
    const tag = node.tagName.toLowerCase();
    const role = writtenRole(node);
    if (tag === "form" || tag === "input" || tag === "select" || tag === "textarea") return true;
    if (role !== undefined && FACET_ROLES.has(role)) return true;
    if (node.hasAttribute("aria-expanded")) return true;
    pending.push(...childrenOf(node));
  }
  return false;
}

function hasContentLinkOrMedia(element: Element): boolean {
  const pending: Element[] = Array.from(element.children);
  while (pending.length > 0) {
    const node = pending.pop()!;
    const tag = node.tagName.toLowerCase();
    const role = writtenRole(node);
    if (tag === "img") return true;
    if (tag === "a" && node.hasAttribute("href") && (role === undefined || !FACET_ROLES.has(role))) return true;
    pending.push(...Array.from(node.children));
  }
  return false;
}

function hasPaginationAround(run: readonly Element[], container: Element): boolean {
  if (run.length === 0) return false;
  if (typeof (container as { querySelectorAll?: unknown }).querySelectorAll !== "function") return false;
  return detectPagination(run, container) !== undefined;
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

function isExplicitRecord(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (RECORD_CONTAINER_TAGS.has(tag)) return true;
  const role = writtenRole(element);
  return role !== undefined && EXPLICIT_RECORD_ROLES.has(role);
}

function hasExplicitRecordAncestor(element: Element): boolean {
  for (let current = element.parentElement; current; current = current.parentElement) {
    if (isExplicitRecord(current)) return true;
  }
  return false;
}

function isDataRecord(element: Element, childrenOf: (el: Element) => readonly Element[]): boolean {
  const tag = element.tagName.toLowerCase();
  const role = writtenRole(element);
  if (CONTROL_TAGS.has(tag) || (role !== undefined && CONTROL_ROLES.has(role))) return false;
  let textLeaves = 0;
  let textChars = 0;
  let structures = 0;
  let hasInput = false;
  let hasContentLink = false;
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
      if (!control && childTag === "a" && childEl.hasAttribute("href")) hasContentLink = true;
      walk(childEl, control);
    }
  };

  walk(element, false);
  if (hasInput && structures === 0) return false;
  // Plain inline metadata rows (e.g. `div.css-cardLine` / `p.css-cardLine` holding only `<span>` text
  // inside a `<li>` product card) are card properties, never nested list records.
  if (hasExplicitRecordAncestor(element) && !isExplicitRecord(element) && structures === 0 && !hasContentLink) {
    return false;
  }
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
