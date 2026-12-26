import { ACTIVITY_OVERLAY_HOST_ATTRIBUTE, PICKER_HOST_ATTRIBUTE } from "../picker-host";
import { writtenRole } from "./roles";

const NOT_RENDERED_TAGS = new Set(["script", "style", "noscript", "template"]);
const BOXLESS_RENDERED_TAGS = new Set(["area", "option", "optgroup"]);
const ZERO_SIZE_CONTROL_TAGS = new Set(["a", "button", "input", "select", "textarea", "summary"]);
const ZERO_SIZE_CONTROL_ROLES = new Set([
  "button", "link", "checkbox", "radio", "switch", "tab", "menuitem",
  "menuitemcheckbox", "menuitemradio", "option", "combobox", "textbox",
  "searchbox", "slider", "spinbutton", "listbox", "treeitem"
]);
const VISIBILITY_OPTIONS = { checkOpacity: true, checkVisibilityCSS: true, contentVisibilityAuto: true } as const;
const NAV_CONTAINER_TAGS = new Set(["nav", "header", "footer"]);
const NAV_CONTAINER_ROLES = new Set(["navigation", "toolbar", "menu", "menubar", "tablist", "banner", "search"]);
const EXPLICIT_LIST_CONTAINER_ROLES = new Set(["list", "feed", "grid", "listbox", "table", "rowgroup"]);
const EXPLICIT_RECORD_ROLES = new Set(["listitem", "row", "option", "article"]);
const EXCLUDED_GENERIC_ITEM_TAGS = new Set([
  "p", "h1", "h2", "h3", "h4", "h5", "h6", "figure", "blockquote", "pre", "section",
  "nav", "header", "footer", "form", "a", "button", "input", "select", "textarea", "label",
  "table", "thead", "tbody", "tfoot", "ul", "ol", "dl", "script", "style", "noscript", "template"
]);
const DATA_ITEM_STRUCTURE_TAGS = new Set(["article", "h3", "h4", "h5", "h6", "p", "img", "td"]);
const DOC_SECTION_HEADING_TAGS = new Set(["h1", "h2", "h3"]);
const NESTED_LIST_TAGS = new Set(["table", "tbody", "ul", "ol", "dl"]);
const INTERACTIVE_PAGINATION_TAGS = new Set(["a", "button", "nav"]);
const PAGINATION_CUE_PATTERN = /\b(?:next|prev(?:ious)?|more|load\s+more|show\s+more|page\s+\d+|pagination)\b/iu;

/**
 * Walks rendered elements of `root` in composed document order while pruning
 * repetitive item/row subtrees past `itemSpan` inside giant tables and data
 * lists BEFORE calling `getComputedStyle`, `checkVisibility`, or
 * `getBoundingClientRect` on skipped rows.
 * Never skips headers, non-item siblings, or trailing pagination rows.
 */
export function collectBoundedRenderedElements(
  root: Document,
  includeHidden: boolean,
  itemSpan: number,
  rects?: WeakMap<Element, DOMRect>
): { elements: Element[]; hidden?: ReadonlySet<Element> } {
  const elements: Element[] = [];
  const hidden = new Set<Element>();
  const start = root.documentElement;
  if (!start) return includeHidden ? { elements, hidden } : { elements };
  const hasLayout = hasDocumentLayout(root, rects);
  const viewportWidth = hasLayout ? viewportWidthOf(root) : 0;

  const pending: Element[] = [start];
  const insideUnrendered: boolean[] = [false];
  const insideNav: boolean[] = [false];
  const insideFixed: boolean[] = [false];

  for (let element = pending.pop(); element; element = pending.pop()) {
    const inside = insideUnrendered.pop() === true;
    const inNav = insideNav.pop() === true;
    const inFixed = insideFixed.pop() === true;
    if (isPrunedWithItsSubtree(element)) continue;

    let unrendered = inside;
    let isFixed = inFixed;
    let standing: "listed" | "page" | "unseen";
    const tag = element.tagName.toLowerCase();
    let role: string | undefined;
    let roleRead = false;
    if (unrendered) {
      if (isNeverListedHidden(element)) continue;
      standing = isPageElement(element, root) ? "page" : "unseen";
    } else {
      const style = typeof getComputedStyle === "function" ? getComputedStyle(element) : undefined;
      if (style?.position === "fixed") isFixed = true;
      if (style?.display === "none" || element.hasAttribute("inert") || hasZeroOpacity(style)) {
        if (!includeHidden || isNeverListedHidden(element)) continue;
        unrendered = true;
        standing = isPageElement(element, root) ? "page" : "unseen";
      } else {
        role = writtenRole(element);
        roleRead = true;
        standing = standingOfElement(element, tag, role, style, root, hasLayout, isFixed, viewportWidth, rects);
      }
    }

    if (standing === "listed") elements.push(element);
    else if (standing === "unseen" && includeHidden) {
      elements.push(element);
      hidden.add(element);
    }

    if (!roleRead) role = writtenRole(element);
    const childInNav = inNav || NAV_CONTAINER_TAGS.has(tag) || (role !== undefined && NAV_CONTAINER_ROLES.has(role));
    const rawChildren = composedChildrenOf(element);
    const children = selectBoundedChildren(tag, role, rawChildren, includeHidden, unrendered, childInNav, itemSpan);
    for (let index = children.length - 1; index >= 0; index -= 1) {
      pending.push(children[index]!);
      insideUnrendered.push(unrendered);
      insideNav.push(childInNav);
      insideFixed.push(isFixed);
    }
  }
  return includeHidden ? { elements, hidden } : { elements };
}

/** True when `tr` is a pure table header row containing `<th>` cells and no `<td>` cells. */
export function isTableHeaderRow(tr: Element): boolean {
  const cells = tr.children;
  if (!cells || cells.length === 0) return false;
  let hasTh = false;
  for (let i = 0; i < cells.length; i += 1) {
    const cellTag = cells[i]!.tagName.toLowerCase();
    if (cellTag === "td") return false;
    if (cellTag === "th") hasTh = true;
  }
  return hasTh;
}

/**
 * True when bounded `children` contain at least 4 non-header `<tr>` rows with
 * at least two distinct structural shapes, avoiding full-DOM live stride scans
 * on uniform single-row-per-record tables.
 */
export function hasMixedRowShapes(
  children: readonly Element[],
  shapeOf: (row: Element) => string
): boolean {
  let rowTotal = 0;
  let firstShape: string | undefined;
  let hasDistinct = false;
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i]!;
    if (child.tagName.toLowerCase() !== "tr" || isTableHeaderRow(child)) continue;
    rowTotal += 1;
    const shape = shapeOf(child);
    if (firstShape === undefined) firstShape = shape;
    else if (shape !== firstShape) hasDistinct = true;
    if (hasDistinct && rowTotal >= 4) return true;
  }
  return false;
}

function isPrunedWithItsSubtree(element: Element): boolean {
  if (NOT_RENDERED_TAGS.has(element.tagName.toLowerCase())) return true;
  return element.hasAttribute(PICKER_HOST_ATTRIBUTE) || element.hasAttribute(ACTIVITY_OVERLAY_HOST_ATTRIBUTE);
}

function isNeverListedHidden(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (tag === "head") return true;
  return tag === "input" && element.getAttribute("type")?.trim().toLowerCase() === "hidden";
}

function isPageElement(element: Element, root: Document): boolean {
  return element === root.documentElement || element === root.body;
}

function hasZeroOpacity(style: CSSStyleDeclaration | undefined): boolean {
  const raw = style?.opacity;
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  return trimmed !== "" && Number(trimmed) === 0;
}

function readCachedRect(element: Element, rects: WeakMap<Element, DOMRect> | undefined): DOMRect | undefined {
  if (typeof element.getBoundingClientRect !== "function") return undefined;
  const cached = rects?.get(element);
  if (cached !== undefined) return cached;
  const rect = element.getBoundingClientRect();
  rects?.set(element, rect);
  return rect;
}

function hasDocumentLayout(root: Document, rects: WeakMap<Element, DOMRect> | undefined): boolean {
  for (const el of [root.documentElement, root.body]) {
    if (!el) continue;
    const rect = readCachedRect(el, rects);
    if (rect && rect.width > 0 && rect.height > 0) return true;
  }
  return false;
}

function viewportWidthOf(root: Document): number {
  const view = root.defaultView;
  if (typeof view?.innerWidth === "number" && view.innerWidth > 0) return view.innerWidth;
  if (typeof window !== "undefined" && typeof window.innerWidth === "number" && window.innerWidth > 0) {
    return window.innerWidth;
  }
  const clientWidth = root.documentElement?.clientWidth ?? 0;
  return clientWidth > 0 ? clientWidth : 0;
}

function isFixedOffViewport(
  element: Element,
  viewportWidth: number,
  rects: WeakMap<Element, DOMRect> | undefined
): boolean {
  if (viewportWidth <= 0) return false;
  const rect = readCachedRect(element, rects);
  if (!rect) return false;
  return rect.right <= 0 || rect.left >= viewportWidth || rect.bottom <= 0;
}

function isBoxZeroSized(
  element: Element,
  tag: string,
  role: string | undefined,
  rects: WeakMap<Element, DOMRect> | undefined
): boolean {
  const rect = readCachedRect(element, rects);
  if (!rect) return false;
  if (rect.width === 0 && rect.height === 0) return true;
  if (ZERO_SIZE_CONTROL_TAGS.has(tag) || (role !== undefined && ZERO_SIZE_CONTROL_ROLES.has(role))) {
    return rect.width <= 0 || rect.height <= 0;
  }
  return false;
}

function standingOfElement(
  element: Element,
  tag: string,
  role: string | undefined,
  style: CSSStyleDeclaration | undefined,
  root: Document,
  hasLayout: boolean,
  isFixed: boolean,
  viewportWidth: number,
  rects: WeakMap<Element, DOMRect> | undefined
): "listed" | "page" | "unseen" {
  if (isPageElement(element, root)) return "page";
  if (style && (style.visibility === "hidden" || style.visibility === "collapse")) return "unseen";
  if (style?.display === "contents" || BOXLESS_RENDERED_TAGS.has(tag)) return "listed";
  if (typeof element.checkVisibility === "function" && !element.checkVisibility(VISIBILITY_OPTIONS)) return "unseen";
  if (hasLayout && isBoxZeroSized(element, tag, role, rects)) return "unseen";
  if (hasLayout && isFixed && isFixedOffViewport(element, viewportWidth, rects)) return "unseen";
  return "listed";
}

function composedChildrenOf(element: Element): ArrayLike<Element> {
  const shadow = element.shadowRoot;
  if (!shadow) return element.children;
  const placed: Element[] = [];
  for (let i = 0; i < shadow.children.length; i += 1) placed.push(shadow.children[i]!);
  for (let i = 0; i < element.children.length; i += 1) {
    const child = element.children[i]!;
    if (child.assignedSlot !== null) placed.push(child);
  }
  return placed;
}

function selectBoundedChildren(
  parentTag: string,
  parentRole: string | undefined,
  children: ArrayLike<Element>,
  includeHidden: boolean,
  insideUnrendered: boolean,
  inNav: boolean,
  itemSpan: number
): ArrayLike<Element> {
  if (
    inNav
    || children.length <= itemSpan
    || parentTag === "select"
    || parentTag === "optgroup"
  ) {
    return children;
  }
  if (parentTag === "tbody" || parentTag === "table") {
    return pruneTableChildren(children, includeHidden, insideUnrendered, itemSpan);
  }
  if (parentTag === "dl") {
    return pruneDefinitionListChildren(children, includeHidden, insideUnrendered, itemSpan);
  }
  if (parentTag === "ul" || parentTag === "ol" || (parentRole !== undefined && EXPLICIT_LIST_CONTAINER_ROLES.has(parentRole))) {
    return pruneExplicitListChildren(parentTag, children, includeHidden, insideUnrendered, itemSpan);
  }
  return pruneGenericRepeatingChildren(children, includeHidden, insideUnrendered, itemSpan);
}

function isElementRenderedQuick(element: Element, insideUnrendered: boolean): boolean {
  if (insideUnrendered || isPrunedWithItsSubtree(element) || element.hasAttribute("inert")) return false;
  if (typeof getComputedStyle === "function") {
    const style = getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse" || hasZeroOpacity(style)) {
      return false;
    }
    if (style.display === "contents") return true;
  }
  return typeof element.checkVisibility !== "function" || element.checkVisibility(VISIBILITY_OPTIONS);
}

function pruneTableChildren(
  children: ArrayLike<Element>,
  includeHidden: boolean,
  insideUnrendered: boolean,
  itemSpan: number
): ArrayLike<Element> {
  let trTotal = 0;
  for (let i = 0; i < children.length; i += 1) {
    if (children[i]!.tagName.toLowerCase() === "tr") trTotal += 1;
  }
  if (trTotal <= itemSpan) return children;

  const selected: Element[] = [];
  const sampleRows: Element[] = [];
  let visibleRows = 0;
  let hiddenRows = 0;
  let rowQuota = itemSpan;
  let uniformCellTotal: number | undefined;
  let lastSkippedPrev: Element | undefined;
  let lastSkipped: Element | undefined;

  for (let i = 0; i < children.length; i += 1) {
    const child = children[i]!;
    if (child.tagName.toLowerCase() !== "tr") {
      selected.push(child);
      continue;
    }
    if (visibleRows < rowQuota) {
      if (isTableHeaderRow(child)) {
        selected.push(child);
        continue;
      }
      if (isElementRenderedQuick(child, insideUnrendered)) {
        selected.push(child);
        visibleRows += 1;
        if (sampleRows.length < 4) {
          sampleRows.push(child);
          if (sampleRows.length === 4) {
            const stride = detectSampleRowStride(sampleRows);
            rowQuota = itemSpan * stride;
            const firstCells = sampleRows[0]!.children.length;
            uniformCellTotal = stride === 1 && firstCells > 0 ? firstCells : undefined;
          }
        }
      } else if (includeHidden && hiddenRows < itemSpan) {
        selected.push(child);
        hiddenRows += 1;
      }
      continue;
    }
    lastSkippedPrev = lastSkipped;
    lastSkipped = child;
  }

  appendTrailingFooterCandidate(selected, lastSkippedPrev, uniformCellTotal);
  appendTrailingFooterCandidate(selected, lastSkipped, uniformCellTotal);
  return selected;
}

function detectSampleRowStride(rows: readonly Element[]): number {
  const firstCells = rows[0]!.children.length;
  const firstClass = rows[0]!.getAttribute("class")?.trim() ?? "";
  if (firstCells > 0 && rows[1]!.children.length === firstCells) return 1;
  for (let offset = 2; offset < rows.length; offset += 1) {
    const candidate = rows[offset]!;
    if (candidate.children.length === firstCells && (firstClass === "" || (candidate.getAttribute("class")?.trim() ?? "") === firstClass)) {
      return offset;
    }
  }
  return rows.length;
}

function pruneDefinitionListChildren(
  children: ArrayLike<Element>,
  includeHidden: boolean,
  insideUnrendered: boolean,
  itemSpan: number
): ArrayLike<Element> {
  let dtTotal = 0;
  for (let i = 0; i < children.length; i += 1) {
    if (children[i]!.tagName.toLowerCase() === "dt") dtTotal += 1;
  }
  if (dtTotal <= itemSpan) return children;

  const selected: Element[] = [];
  let visibleDt = 0;
  let hiddenDt = 0;
  let attachDd = false;
  let lastSkippedPrev: Element | undefined;
  let lastSkipped: Element | undefined;

  for (let i = 0; i < children.length; i += 1) {
    const child = children[i]!;
    const tag = child.tagName.toLowerCase();
    if (tag === "dt") {
      if (visibleDt < itemSpan) {
        if (isElementRenderedQuick(child, insideUnrendered)) {
          selected.push(child);
          visibleDt += 1;
          attachDd = true;
        } else if (includeHidden && hiddenDt < itemSpan) {
          selected.push(child);
          hiddenDt += 1;
          attachDd = true;
        } else {
          attachDd = false;
        }
      } else {
        attachDd = false;
        lastSkippedPrev = lastSkipped;
        lastSkipped = child;
      }
      continue;
    }
    if (tag === "dd") {
      if (attachDd) {
        selected.push(child);
      } else {
        lastSkippedPrev = lastSkipped;
        lastSkipped = child;
      }
      continue;
    }
    selected.push(child);
  }

  appendTrailingFooterCandidate(selected, lastSkippedPrev, undefined);
  appendTrailingFooterCandidate(selected, lastSkipped, undefined);
  return selected;
}

function pruneExplicitListChildren(
  parentTag: string,
  children: ArrayLike<Element>,
  includeHidden: boolean,
  insideUnrendered: boolean,
  itemSpan: number
): ArrayLike<Element> {
  const itemTag = parentTag === "ul" || parentTag === "ol"
    ? "li"
    : dominantTagAboveThreshold(children, EXCLUDED_GENERIC_ITEM_TAGS, itemSpan);
  if (!itemTag) return children;
  const matcher = (el: Element): boolean => el.tagName.toLowerCase() === itemTag;
  return pruneMatchedItems(children, matcher, false, includeHidden, insideUnrendered, itemSpan);
}

function pruneGenericRepeatingChildren(
  children: ArrayLike<Element>,
  includeHidden: boolean,
  insideUnrendered: boolean,
  itemSpan: number
): ArrayLike<Element> {
  let explicitRecords = 0;
  for (let i = 0; i < children.length; i += 1) {
    const el = children[i]!;
    const tag = el.tagName.toLowerCase();
    const role = writtenRole(el);
    if (tag === "article" || (role !== undefined && EXPLICIT_RECORD_ROLES.has(role))) {
      explicitRecords += 1;
    }
  }
  if (explicitRecords > itemSpan) {
    const matcher = (el: Element): boolean => {
      const tag = el.tagName.toLowerCase();
      const role = writtenRole(el);
      return tag === "article" || (role !== undefined && EXPLICIT_RECORD_ROLES.has(role));
    };
    return pruneMatchedItems(children, matcher, true, includeHidden, insideUnrendered, itemSpan);
  }

  const dominantTag = dominantTagAboveThreshold(children, EXCLUDED_GENERIC_ITEM_TAGS, itemSpan);
  if (!dominantTag) return children;
  const isCustomTag = dominantTag.includes("-");
  const classFreq = new Map<string, number>();
  for (let i = 0; i < children.length; i += 1) {
    const el = children[i]!;
    if (el.tagName.toLowerCase() !== dominantTag) continue;
    const cls = el.getAttribute("class")?.trim() ?? "";
    classFreq.set(cls, (classFreq.get(cls) ?? 0) + 1);
  }
  const rankedClasses = [...classFreq.entries()].sort((a, b) => b[1] - a[1]);
  const primary = rankedClasses[0];
  const secondary = rankedClasses[1];
  if (!primary) return children;

  let allowedClasses: ReadonlySet<string> | undefined;
  if (!isCustomTag) {
    const topTwoTotal = primary[1] + (secondary && secondary[0] !== "" ? secondary[1] : 0);
    if (primary[0] !== "" && primary[1] > itemSpan) {
      allowedClasses = secondary && secondary[0] !== "" && secondary[1] * 2 >= primary[1]
        ? new Set([primary[0], secondary[0]])
        : new Set([primary[0]]);
    } else if (primary[0] !== "" && secondary && secondary[0] !== "" && topTwoTotal > itemSpan) {
      allowedClasses = new Set([primary[0], secondary[0]]);
    } else {
      return children;
    }
  }

  const matcher = (el: Element): boolean => {
    if (el.tagName.toLowerCase() !== dominantTag) return false;
    if (!allowedClasses) return true;
    return allowedClasses.has(el.getAttribute("class")?.trim() ?? "");
  };
  return pruneMatchedItems(children, matcher, true, includeHidden, insideUnrendered, itemSpan);
}

function dominantTagAboveThreshold(
  children: ArrayLike<Element>,
  excludedTags: ReadonlySet<string>,
  itemSpan: number
): string | undefined {
  const counts = new Map<string, number>();
  let bestTag: string | undefined;
  let bestTotal = 0;
  for (let i = 0; i < children.length; i += 1) {
    const tag = children[i]!.tagName.toLowerCase();
    if (excludedTags.has(tag)) continue;
    const next = (counts.get(tag) ?? 0) + 1;
    counts.set(tag, next);
    if (next > bestTotal) {
      bestTotal = next;
      bestTag = tag;
    }
  }
  return bestTotal > itemSpan ? bestTag : undefined;
}

function pruneMatchedItems(
  children: ArrayLike<Element>,
  matchesItem: (el: Element) => boolean,
  rejectSectionContainers: boolean,
  includeHidden: boolean,
  insideUnrendered: boolean,
  itemSpan: number
): ArrayLike<Element> {
  let matchedTotal = 0;
  const samples: Element[] = [];
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i]!;
    if (!matchesItem(child)) continue;
    matchedTotal += 1;
    if (samples.length < 5 && isElementRenderedQuick(child, insideUnrendered)) {
      samples.push(child);
    }
  }
  if (matchedTotal <= itemSpan || !looksLikeDataItemSample(samples, rejectSectionContainers)) {
    return children;
  }

  const firstChildTotal = samples[0]?.children.length;
  const uniformChildTotal = firstChildTotal !== undefined && samples.every((item) => item.children.length === firstChildTotal)
    ? firstChildTotal
    : undefined;
  const selected: Element[] = [];
  let visibleItems = 0;
  let hiddenItems = 0;
  let lastSkippedPrev: Element | undefined;
  let lastSkipped: Element | undefined;

  for (let i = 0; i < children.length; i += 1) {
    const child = children[i]!;
    if (!matchesItem(child)) {
      selected.push(child);
      continue;
    }
    if (visibleItems < itemSpan) {
      if (isElementRenderedQuick(child, insideUnrendered)) {
        selected.push(child);
        visibleItems += 1;
      } else if (includeHidden && hiddenItems < itemSpan) {
        selected.push(child);
        hiddenItems += 1;
      }
      continue;
    }
    lastSkippedPrev = lastSkipped;
    lastSkipped = child;
  }

  appendTrailingFooterCandidate(selected, lastSkippedPrev, uniformChildTotal);
  appendTrailingFooterCandidate(selected, lastSkipped, uniformChildTotal);
  return selected;
}

function looksLikeDataItemSample(samples: readonly Element[], rejectSectionContainers: boolean): boolean {
  if (samples.length === 0) return false;
  let dataRecords = 0;
  for (const sample of samples) {
    if (isQuickDataRecord(sample, rejectSectionContainers)) dataRecords += 1;
  }
  return dataRecords > 0 && dataRecords * 2 >= samples.length;
}

function isQuickDataRecord(element: Element, rejectSectionContainers: boolean): boolean {
  let textLeaves = 0;
  let textChars = 0;
  let hasStructure = false;
  let hasInput = false;
  const stack: Node[] = [element];

  for (let node = stack.pop(); node; node = stack.pop()) {
    if (node.nodeType === 3) {
      const len = (node.nodeValue ?? "").trim().length;
      if (len > 0) {
        textLeaves += 1;
        textChars += len;
      }
      continue;
    }
    if (node.nodeType !== 1) continue;
    const el = node as Element;
    const tag = el.tagName.toLowerCase();
    if (NOT_RENDERED_TAGS.has(tag)) continue;
    if (el !== element) {
      if (rejectSectionContainers && (DOC_SECTION_HEADING_TAGS.has(tag) || NESTED_LIST_TAGS.has(tag))) {
        return false;
      }
      if (DATA_ITEM_STRUCTURE_TAGS.has(tag)) hasStructure = true;
      if (tag === "input" || tag === "select" || tag === "textarea") hasInput = true;
    }
    const nodes = el.childNodes;
    if (nodes) {
      for (let i = nodes.length - 1; i >= 0; i -= 1) stack.push(nodes[i]!);
    }
  }
  if (hasInput && !hasStructure) return false;
  return textLeaves >= 2 && textChars >= 12;
}

function appendTrailingFooterCandidate(
  selected: Element[],
  candidate: Element | undefined,
  uniformChildTotal: number | undefined
): void {
  if (!candidate) return;
  if (uniformChildTotal !== undefined && candidate.children.length !== uniformChildTotal) {
    selected.push(candidate);
    return;
  }
  if (hasPaginationCue(candidate)) selected.push(candidate);
}

function hasPaginationCue(element: Element): boolean {
  const stack: Element[] = [element];
  for (let current = stack.pop(); current; current = stack.pop()) {
    const tag = current.tagName.toLowerCase();
    const role = writtenRole(current);
    const isInteractive = INTERACTIVE_PAGINATION_TAGS.has(tag)
      || role === "button"
      || role === "link"
      || role === "navigation";
    if (isInteractive) {
      const rel = current.getAttribute("rel")?.trim().toLowerCase();
      if (rel === "next" || rel === "prev") return true;
      const aria = current.getAttribute("aria-label") ?? "";
      const title = current.getAttribute("title") ?? "";
      const text = current.textContent ?? "";
      if (PAGINATION_CUE_PATTERN.test(aria) || PAGINATION_CUE_PATTERN.test(title) || PAGINATION_CUE_PATTERN.test(text)) {
        return true;
      }
    }
    const children = current.children;
    if (children) {
      for (let i = children.length - 1; i >= 0; i -= 1) stack.push(children[i]!);
    }
  }
  return false;
}
