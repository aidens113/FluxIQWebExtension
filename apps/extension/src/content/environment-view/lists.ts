import { analyzeListPaginationWithDepth, companionRowAt, createPaginationScanCache, detectDefinitionList, detectTableRowStride } from "../extraction";
import { ACTIVITY_OVERLAY_HOST_ATTRIBUTE, PICKER_HOST_ATTRIBUTE } from "../picker-host";
import { composedContains } from "../shadow-dom";
import { hasMixedRowShapes } from "./bounded-walk";
import {
  BODY_CONTENT_TAGS,
  collectTableColumns,
  HEADING_TAGS,
  isControlElement,
  isExplicitListContainer,
  isExplicitProseListContainer,
  isExplicitRecord,
  isHeadingOnlyItem,
  isStructuredRun
} from "./list-records";
import { writtenRole } from "./roles";
import { detectSmallList, type SmallListDeps, type SmallPagerScanCache } from "./small-list";

const NAV_ROLES = new Set(["navigation", "toolbar", "menu", "menubar", "tablist", "listbox", "radiogroup", "banner", "search"]);
const NAV_TAGS = new Set(["nav", "header", "footer"]);
const CONTROL_TAGS = new Set(["button", "input", "select", "option", "textarea", "label"]);
const CONTROL_LIST_HOST_TAGS = new Set(["a", ...CONTROL_TAGS]);
const CONTROL_ROLES = new Set(["button", "combobox", "checkbox", "radio", "switch", "textbox", "slider", "spinbutton"]);
const STRUCTURE_TAGS = new Set(["article", "h1", "h2", "h3", "h4", "h5", "h6", "p", "img", "td"]);
const RECORD_CONTAINER_TAGS = new Set(["li", "tr", "article"]);
const EXPLICIT_RECORD_ROLES = new Set(["listitem", "row", "article"]);
const FACET_ROLES = new Set(["checkbox", "radio", "switch", "search", "searchbox", "combobox", "slider", "spinbutton"]);
const EXPLICIT_LIST_CONTAINER_TAGS = new Set(["ul", "ol", "dl", "table", "tbody"]);
const DOCUMENT_CONTAINER_TAGS = new Set(["section", "main", "article"]);
const EDITORIAL_PROSE_ITEM_TAGS = new Set(["p", "figure", "blockquote", "pre"]);
const STRUCTURED_DATA_LIST_TAGS = new Set(["table", "tbody", "dl"]);
const SECTION_HEADING_TAGS = new Set(["h1", "h2", "h3"]);
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

export type ListAnalysis = {
  readonly lists: ReadonlySet<Element>;
  readonly records: ReadonlySet<Element>;
  readonly tableColumns: ReadonlyMap<Element, string>;
  readonly paginatedLists: ReadonlySet<Element>;
  readonly nextPageControls: ReadonlySet<Element>;
  readonly rowGroups: ReadonlyMap<Element, readonly Element[]>;
  readonly groupedCompanions: ReadonlySet<Element>;
};

type SubtreeRecordStats = {
  readonly textLeaves: number;
  readonly textChars: number;
  readonly outsideControlChars: number;
  readonly structures: number;
  readonly hasInput: boolean;
  readonly hasContentLink: boolean;
  readonly hasSectionHeading: boolean;
  readonly hasNestedListTag: boolean;
  readonly hasNestedTableOrDl: boolean;
  readonly hasAnyHeading: boolean;
  readonly hasBodyContent: boolean;
};

type ListAnalysisCache = {
  readonly childrenOf: (el: Element) => readonly Element[];
  readonly facet: WeakMap<Element, boolean>;
  readonly media: WeakMap<Element, boolean>;
  readonly chrome: WeakMap<Element, boolean>;
  readonly recordStats: WeakMap<Element, SubtreeRecordStats>;
  readonly dataRecord: WeakMap<Element, boolean>;
  readonly explicitRecordAncestor: WeakMap<Element, boolean>;
  readonly shape0: WeakMap<Element, string>;
  readonly shape1: WeakMap<Element, string>;
  readonly sigClasses: WeakMap<Element, readonly string[]>;
  readonly sigClassSet: WeakMap<Element, ReadonlySet<string>>;
  readonly classSig: WeakMap<Element, string | undefined>;
  readonly customTagSet: WeakMap<Element, ReadonlySet<string>>;
  readonly headingOnly: WeakMap<Element, boolean>;
};

function createAnalysisCache(childrenOf: (el: Element) => readonly Element[]): ListAnalysisCache {
  return {
    childrenOf,
    facet: new WeakMap(),
    media: new WeakMap(),
    chrome: new WeakMap(),
    recordStats: new WeakMap(),
    dataRecord: new WeakMap(),
    explicitRecordAncestor: new WeakMap(),
    shape0: new WeakMap(),
    shape1: new WeakMap(),
    sigClasses: new WeakMap(),
    sigClassSet: new WeakMap(),
    classSig: new WeakMap(),
    customTagSet: new WeakMap(),
    headingOnly: new WeakMap()
  };
}

const INACTIVE_TEXT_TAGS = new Set(["script", "style", "noscript", "template"]);
const FRAMEWORK_WRAPPER_CLASSES = new Set(["style-scope", "ng-star-inserted", "ng-scope", "ng-binding", "ember-view"]);

/** Detects repeating data lists/records, paired multi-row table strides, and table column headers for one DOM capture. */
export function analyzeLists(root: Element | null, childrenOf: (el: Element) => readonly Element[]): ListAnalysis {
  const lists = new Set<Element>();
  const records = new Set<Element>();
  const tableColumns = new Map<Element, string>();
  const paginatedLists = new Set<Element>();
  const nextPageControls = new Set<Element>();
  const rowGroups = new Map<Element, readonly Element[]>();
  const groupedCompanions = new Set<Element>();
  const listRuns = new Map<Element, readonly Element[]>();
  if (!root) return { lists, records, tableColumns, paginatedLists, nextPageControls, rowGroups, groupedCompanions };

  const cache = createAnalysisCache(childrenOf);
  const paginationCache = createPaginationScanCache();
  const smallPagerCache: SmallPagerScanCache = { branch: new WeakMap(), hidden: new WeakMap() };
  const smallListDeps: SmallListDeps = {
    childrenOf,
    isExplicitListContainer,
    isExplicitRecord,
    hasExplicitRecordAncestor: (el) => hasExplicitRecordAncestor(el, cache),
    isChromeOrControlSlot: (el) => isChromeOrControlSlot(el, cache),
    isDataRecord: (el) => !isProseOrDocumentSectionItem(el, el.parentElement, cache) && isDataRecord(el, cache),
    hasContentLinkOrMedia: (el) => hasContentLinkOrMedia(el, cache),
    shapeSignature: (el) => shapeSignature(el, cache, 0),
    classSignature: (el) => classSignature(el, cache),
    structureCount: (el) => subtreeRecordStats(el, cache).structures,
    hasContentLink: (el) => subtreeRecordStats(el, cache).hasContentLink
  };
  const listSubtrees = new Set<Element>();
  const visit = (parent: Element, inNav: boolean, inFluxiq: boolean): boolean => {
    if (inFluxiq || isFluxiqHost(parent)) return false;
    const tag = parent.tagName.toLowerCase();
    const role = writtenRole(parent);
    const blocked = inNav || NAV_TAGS.has(tag) || (role !== undefined && NAV_ROLES.has(role));
    const isControlHost = CONTROL_LIST_HOST_TAGS.has(tag) || (role !== undefined && CONTROL_ROLES.has(role));
    const children = childrenOf(parent);

    if (tag === "table") collectTableColumns(parent, childrenOf, tableColumns);

    let foundHere = false;
    if (!blocked && !isControlHost && (tag === "tbody" || tag === "table") && hasMixedRowShapes(children, (row) => shapeSignature(row, cache, 0))) {
      const stride = detectTableRowStride(parent, undefined, (row) => shapeSignature(row, cache, 0));
      if (stride) {
        lists.add(parent);
        const primarySet = new Set(stride.primary);
        for (const primaryRow of stride.primary) {
          records.add(primaryRow);
          const companions: Element[] = [];
          for (const offset of stride.companionOffsets) {
            const companion = companionRowAt(primaryRow, offset, primarySet);
            if (!companion) continue;
            companions.push(companion);
            groupedCompanions.add(companion);
          }
          if (companions.length > 0) rowGroups.set(primaryRow, companions);
        }
        listRuns.set(parent, stride.primary);
        foundHere = true;
      }
    }
    if (!blocked && !isControlHost && !foundHere && tag === "dl") {
      const dl = detectDefinitionList(parent);
      if (dl) {
        lists.add(parent);
        for (const entry of dl.entries) {
          records.add(entry.term);
          if (entry.descriptions.length > 0) {
            rowGroups.set(entry.term, entry.descriptions);
            for (const dd of entry.descriptions) groupedCompanions.add(dd);
          }
        }
        listRuns.set(parent, dl.terms);
        foundHere = true;
      }
    }
    if (!blocked && !isControlHost && !foundHere && children.length >= 3) {
      foundHere = detectSiblingRuns(parent, children, cache, lists, records, listRuns);
    }

    let childHasList = false;
    for (const child of children) {
      if (visit(child, blocked, false)) childHasList = true;
    }

    if (!blocked && !isControlHost && !foundHere && !childHasList && children.length >= 1) {
      foundHere = detectSmallList(parent, children, smallListDeps, paginationCache, smallPagerCache, listSubtrees, lists, records, listRuns);
    }

    const subtreeHasList = foundHere || childHasList;
    if (subtreeHasList) listSubtrees.add(parent);
    return subtreeHasList;
  };

  visit(root, false, isInsideFluxiqHost(root));
  suppressWrapperLists(lists, records, listRuns, cache);
  suppressNestedCardLists(lists, records, listRuns);
  assignPaginationOwners(listRuns, paginationCache, paginatedLists, nextPageControls);
  return { lists, records, tableColumns, paginatedLists, nextPageControls, rowGroups, groupedCompanions };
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
  cache: ListAnalysisCache,
  lists: Set<Element>,
  records: Set<Element>,
  listRuns: Map<Element, readonly Element[]>
): boolean {
  const signatures = children.map((node) => shapeSignature(node, cache, 0));
  const classSigs = children.map((node) => classSignature(node, cache));
  const skipFlags = children.map((node) => isProseOrDocumentSectionItem(node, parent, cache));
  const recordFlags = children.map((node, idx) => !skipFlags[idx] && isDataRecord(node, cache));
  const chromeFlags = children.map((node) => isChromeOrControlSlot(node, cache));
  let start = 0;
  let found = false;

  while (start < children.length) {
    let best: { start: number; width: number; count: number } | undefined;
    for (let width = 1; width <= 4; width += 1) {
      if (start + width > children.length) continue;
      let hasRecord = false;
      let chromeAnchor = false;
      for (let offset = 0; offset < width; offset += 1) {
        if (recordFlags[start + offset]) hasRecord = true;
        if (chromeFlags[start + offset]) {
          chromeAnchor = true;
          break;
        }
      }
      if (!hasRecord || chromeAnchor) continue;
      let count = 1;
      let shapeMatchesAll = true;
      while (start + (count + 1) * width <= children.length) {
        let matches = true;
        for (let offset = 0; offset < width; offset += 1) {
          const left = start + offset;
          const right = start + count * width + offset;
          if (chromeFlags[left] || chromeFlags[right] || skipFlags[left] || skipFlags[right]) {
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
      const threshold = width === 1 && isStructuredRun(children, start, count, cache.childrenOf) ? 3 : 6;
      if (count >= threshold && (!best || count * width > best.count * best.width)) {
        best = { start, width, count };
      }
    }

    if (!best) {
      start += 1;
      continue;
    }

    lists.add(parent);
    found = true;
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
  if (appendNonContiguousRuns(parent, children, signatures, recordFlags, chromeFlags, cache, lists, records, listRuns)) {
    found = true;
  }
  return found;
}

function appendNonContiguousRuns(
  parent: Element,
  children: readonly Element[],
  signatures: readonly string[],
  recordFlags: readonly boolean[],
  chromeFlags: readonly boolean[],
  cache: ListAnalysisCache,
  lists: Set<Element>,
  records: Set<Element>,
  listRuns: Map<Element, readonly Element[]>
): boolean {
  let found = false;
  const insideCard = hasDetectedRecordAncestor(parent, records) && !isExplicitListContainer(parent);
  type Cluster = { anchorIdx: number; members: Element[] };
  const clusters: Cluster[] = [];
  const bySignature = new Map<string, Cluster>();
  const byTagRole = new Map<string, Cluster[]>();

  for (let idx = 0; idx < children.length; idx += 1) {
    if (!recordFlags[idx] || chromeFlags[idx]) continue;
    const node = children[idx]!;
    const sig = signatures[idx]!;
    const classes = significantClasses(node, cache);
    const tagRole = classes.length > 0 ? `${node.tagName}\0${writtenRole(node) ?? ""}` : undefined;

    let match = bySignature.get(sig);
    if (!match && tagRole !== undefined && !insideCard) {
      const bucket = byTagRole.get(tagRole);
      if (bucket) {
        match = bucket.find((cluster) => compatibleSignificantClass(children[cluster.anchorIdx]!, node, cache));
      }
    }

    if (match) {
      match.members.push(node);
    } else {
      const created: Cluster = { anchorIdx: idx, members: [node] };
      clusters.push(created);
      if (!bySignature.has(sig)) bySignature.set(sig, created);
      if (tagRole !== undefined) {
        const bucket = byTagRole.get(tagRole);
        if (bucket) bucket.push(created);
        else byTagRole.set(tagRole, [created]);
      }
    }
  }
  for (const cluster of clusters) {
    if (cluster.members.length < 3) continue;
    const sample = cluster.members[0]!;
    const tag = sample.tagName.toLowerCase();
    const role = writtenRole(sample);
    const explicit = RECORD_CONTAINER_TAGS.has(tag) || (role !== undefined && EXPLICIT_RECORD_ROLES.has(role));
    if (!explicit && cluster.members.length < 6 && cache.childrenOf(sample).length < 2) continue;
    lists.add(parent);
    found = true;
    for (const member of cluster.members) records.add(member);
    if (!listRuns.has(parent) || cluster.members.length > (listRuns.get(parent)?.length ?? 0)) {
      listRuns.set(parent, cluster.members);
    }
  }
  return found;
}

function significantClasses(element: Element, cache: ListAnalysisCache): readonly string[] {
  const cached = cache.sigClasses.get(element);
  if (cached !== undefined) return cached;
  const hostTags = ancestorCustomTagSet(element, cache);
  const filtered: string[] = [];
  for (const name of element.classList) {
    if (!name || FRAMEWORK_WRAPPER_CLASSES.has(name)) continue;
    if (name.includes("-") && hostTags.has(name.toLowerCase())) continue;
    filtered.push(name);
  }
  cache.sigClasses.set(element, filtered);
  return filtered;
}

function ancestorCustomTagSet(element: Element, cache: ListAnalysisCache): ReadonlySet<string> {
  const cached = cache.customTagSet.get(element);
  if (cached !== undefined) return cached;
  const parent = element.parentElement;
  const parentTags = parent ? ancestorCustomTagSet(parent, cache) : undefined;
  const tag = element.tagName.toLowerCase();
  let result: ReadonlySet<string>;
  if (tag.includes("-")) {
    const next = parentTags ? new Set(parentTags) : new Set<string>();
    next.add(tag);
    result = next;
  } else {
    result = parentTags ?? EMPTY_TAG_SET;
  }
  cache.customTagSet.set(element, result);
  return result;
}

const EMPTY_TAG_SET: ReadonlySet<string> = new Set();

function isHeadingOnlyCached(element: Element, cache: ListAnalysisCache): boolean {
  const cached = cache.headingOnly.get(element);
  if (cached !== undefined) return cached;
  if (isExplicitRecord(element)) {
    cache.headingOnly.set(element, false);
    return false;
  }
  const stats = subtreeRecordStats(element, cache);
  const result = stats.hasAnyHeading && !stats.hasBodyContent && isHeadingOnlyItem(element);
  cache.headingOnly.set(element, result);
  return result;
}

function isProseOrDocumentSectionItem(element: Element, parent: Element | null, cache: ListAnalysisCache): boolean {
  const tag = element.tagName.toLowerCase();
  if (tag === "p") return !isExplicitProseListContainer(parent) && !isExplicitRecord(element);
  if (tag !== "section" && !EDITORIAL_PROSE_ITEM_TAGS.has(tag)) return isHeadingOnlyCached(element, cache);
  if (isExplicitProseListContainer(parent) || isExplicitRecord(element)) return false;
  if (EDITORIAL_PROSE_ITEM_TAGS.has(tag)) return parent !== null && DOCUMENT_CONTAINER_TAGS.has(parent.tagName.toLowerCase()) && !isExplicitListContainer(parent);
  const stats = subtreeRecordStats(element, cache);
  return stats.hasSectionHeading || stats.hasNestedListTag;
}

function hasDetectedRecordAncestor(element: Element, records: ReadonlySet<Element>): boolean {
  for (let current = element.parentElement; current; current = current.parentElement) {
    if (records.has(current)) return true;
  }
  return false;
}

const DOCUMENT_FRAGMENT_NODE = 11;

function isFluxiqHost(element: Node): boolean {
  const candidate = element as Element;
  return typeof candidate.hasAttribute === "function"
    && (candidate.hasAttribute(PICKER_HOST_ATTRIBUTE) || candidate.hasAttribute(ACTIVITY_OVERLAY_HOST_ATTRIBUTE));
}

function isInsideFluxiqHost(node: Node): boolean {
  for (let current: Node | null = node; current;) {
    if (isFluxiqHost(current)) return true;
    if (current.parentNode) {
      current = current.parentNode;
    } else if (typeof current === "object" && "host" in current && current.nodeType === DOCUMENT_FRAGMENT_NODE) {
      current = (current as ShadowRoot).host;
    } else {
      break;
    }
  }
  return false;
}

function suppressWrapperLists(
  lists: Set<Element>,
  records: Set<Element>,
  listRuns: Map<Element, readonly Element[]>,
  cache: ListAnalysisCache
): void {
  const suppressed = new Set<Element>();
  let changed = true;
  while (changed) {
    changed = false;
    for (const [outer, outerMembers] of listRuns) {
      if (suppressed.has(outer)) continue;
      const outerTag = outer.tagName.toLowerCase();
      if (outerTag === "table" || outerTag === "tbody" || outerTag === "dl") continue;
      const descendants = [...listRuns.entries()].filter(([inner]) => inner !== outer && !suppressed.has(inner) && composedContains(outer, inner));
      const isDocOuter = DOCUMENT_CONTAINER_TAGS.has(outerTag);
      const isEditorialOuter = isDocOuter && !isExplicitListContainer(outer)
        && (outerMembers.some((m) => EDITORIAL_PROSE_ITEM_TAGS.has(m.tagName.toLowerCase()))
          || descendants.some(([inner]) => STRUCTURED_DATA_LIST_TAGS.has(inner.tagName.toLowerCase()))
          || subtreeRecordStats(outer, cache).hasNestedTableOrDl);
      const isProseOverList = isDocOuter && outerMembers.length > 0
        && outerMembers.every((m) => m.tagName.toLowerCase() === "p")
        && descendants.some(([inner]) => EXPLICIT_LIST_CONTAINER_TAGS.has(inner.tagName.toLowerCase()));
      if (isEditorialOuter || isProseOverList) {
        suppressed.add(outer);
        changed = true;
        continue;
      }
      if (descendants.length === 0) continue;
      let wrappedMembers = 0;
      let largestInnerSize = 0;
      for (const member of outerMembers) {
        const innerInsideMember = descendants.filter(([inner]) => composedContains(member, inner));
        if (innerInsideMember.length > 0) {
          wrappedMembers += 1;
          for (const [, innerMembers] of innerInsideMember) {
            if (innerMembers.length > largestInnerSize) largestInnerSize = innerMembers.length;
          }
        }
      }
      if (wrappedMembers === 0) continue;
      const explicitList = isExplicitListContainer(outer);
      const dominatesWrapper = !explicitList
        && largestInnerSize > outerMembers.length
        && (wrappedMembers * 2 >= outerMembers.length || largestInnerSize >= outerMembers.length * 3);
      if (dominatesWrapper) {
        suppressed.add(outer);
        changed = true;
      }
    }
  }
  if (suppressed.size === 0) return;
  for (const outer of suppressed) {
    lists.delete(outer);
    listRuns.delete(outer);
  }
  const survivingMembers = new Set<Element>();
  for (const members of listRuns.values()) {
    for (const member of members) survivingMembers.add(member);
  }
  for (const rec of [...records]) {
    if (!survivingMembers.has(rec)) records.delete(rec);
  }
}

function suppressNestedCardLists(
  lists: Set<Element>,
  records: Set<Element>,
  listRuns: Map<Element, readonly Element[]>
): void {
  const suppressed = new Set<Element>();
  for (const [inner, innerMembers] of listRuns) {
    if (suppressed.has(inner)) continue;
    const innerTag = inner.tagName.toLowerCase();
    if (innerTag === "table" || innerTag === "tbody" || innerTag === "dl") continue;
    for (const [outer, outerMembers] of listRuns) {
      if (outer === inner || suppressed.has(outer)) continue;
      if (innerMembers.length > outerMembers.length) continue;
      if (outerMembers.some((member) => member !== inner && composedContains(member, inner))) {
        suppressed.add(inner);
        break;
      }
    }
  }
  if (suppressed.size === 0) return;
  for (const inner of suppressed) {
    lists.delete(inner);
    listRuns.delete(inner);
  }
  const survivingMembers = new Set<Element>();
  for (const members of listRuns.values()) {
    for (const member of members) survivingMembers.add(member);
  }
  for (const rec of [...records]) {
    if (!survivingMembers.has(rec)) records.delete(rec);
  }
}

function assignPaginationOwners(
  listRuns: ReadonlyMap<Element, readonly Element[]>,
  paginationCache: ReturnType<typeof createPaginationScanCache>,
  paginatedLists: Set<Element>,
  nextPageControls: Set<Element>
): void {
  type Claim = { readonly container: Element; readonly depth: number; readonly size: number };
  const ownerByControl = new Map<Element, Claim>();
  for (const [container, members] of listRuns) {
    const match = analyzeListPaginationWithDepth(members, container, paginationCache);
    if (!match.paginated || match.controls.length === 0) continue;
    for (const control of match.controls) {
      const candidate: Claim = { container, depth: match.depth, size: members.length };
      const existing = ownerByControl.get(control);
      if (
        existing === undefined
        || candidate.depth < existing.depth
        || (candidate.depth === existing.depth && candidate.size > existing.size)
      ) {
        ownerByControl.set(control, candidate);
      }
    }
  }
  for (const [control, owner] of ownerByControl) {
    nextPageControls.add(control);
    paginatedLists.add(owner.container);
  }
}

function significantClassSet(element: Element, cache: ListAnalysisCache): ReadonlySet<string> {
  const cached = cache.sigClassSet.get(element);
  if (cached !== undefined) return cached;
  const set = new Set(significantClasses(element, cache));
  cache.sigClassSet.set(element, set);
  return set;
}

function compatibleSignificantClass(anchor: Element, candidate: Element, cache: ListAnalysisCache): boolean {
  const left = significantClasses(anchor, cache);
  const right = significantClasses(candidate, cache);
  if (left.length === 0 || right.length === 0) return false;
  const leftSet = significantClassSet(anchor, cache);
  const rightSet = significantClassSet(candidate, cache);
  if (left.every((name) => rightSet.has(name)) || right.every((name) => leftSet.has(name))) return true;
  if (!left.some((name) => rightSet.has(name))) return false;
  return hasContentLinkOrMedia(anchor, cache) && hasContentLinkOrMedia(candidate, cache);
}

function isChromeOrControlSlot(element: Element, cache: ListAnalysisCache): boolean {
  const cached = cache.chrome.get(element);
  if (cached !== undefined) return cached;
  const result = computeChromeOrControlSlot(element, cache);
  cache.chrome.set(element, result);
  return result;
}

function computeChromeOrControlSlot(element: Element, cache: ListAnalysisCache): boolean {
  const tag = element.tagName.toLowerCase();
  const role = writtenRole(element);
  if (CONTROL_TAGS.has(tag) || tag === "form" || (role !== undefined && (CONTROL_ROLES.has(role) || NAV_ROLES.has(role)))) {
    return true;
  }
  if (hasFacetFilterControls(element, cache) && !hasContentLinkOrMedia(element, cache)) {
    return true;
  }
  const children = cache.childrenOf(element);
  return children.some((child) => {
    const childTag = child.tagName.toLowerCase();
    const childRole = writtenRole(child);
    return childTag === "input" || childTag === "form" || childRole === "search" || childRole === "searchbox";
  }) && !isDataRecord(element, cache);
}

function isSelfFacetControl(node: Element): boolean {
  const tag = node.tagName.toLowerCase();
  if (tag === "form" || tag === "input" || tag === "select" || tag === "textarea") return true;
  const role = writtenRole(node);
  return (role !== undefined && FACET_ROLES.has(role)) || node.hasAttribute("aria-expanded");
}

function hasFacetFilterControls(element: Element, cache: ListAnalysisCache): boolean {
  const cached = cache.facet.get(element);
  if (cached !== undefined) return cached;
  let result = false;
  for (const child of cache.childrenOf(element)) {
    if (isSelfFacetControl(child) || hasFacetFilterControls(child, cache)) {
      result = true;
      break;
    }
  }
  cache.facet.set(element, result);
  return result;
}

function isSelfContentLinkOrMedia(node: Element): boolean {
  const tag = node.tagName.toLowerCase();
  if (tag === "img") return true;
  if (tag !== "a" || !node.hasAttribute("href")) return false;
  const role = writtenRole(node);
  return role === undefined || !FACET_ROLES.has(role);
}

function hasContentLinkOrMedia(element: Element, cache: ListAnalysisCache): boolean {
  const cached = cache.media.get(element);
  if (cached !== undefined) return cached;
  let result = false;
  for (const child of cache.childrenOf(element)) {
    if (isSelfContentLinkOrMedia(child) || hasContentLinkOrMedia(child, cache)) {
      result = true;
      break;
    }
  }
  cache.media.set(element, result);
  return result;
}

function shapeSignature(element: Element, cache: ListAnalysisCache, depth: number): string {
  const tag = element.tagName.toLowerCase();
  if (depth >= 2) return tag;
  const store = depth === 0 ? cache.shape0 : cache.shape1;
  const cached = store.get(element);
  if (cached !== undefined) return cached;
  const parts: string[] = [];
  for (const node of element.childNodes) {
    if (node.nodeType === TEXT_NODE && (node.textContent ?? "").trim().length > 0) {
      parts.push("#");
    } else if (node.nodeType === ELEMENT_NODE) {
      parts.push(shapeSignature(node as Element, cache, depth + 1));
    }
  }
  const deduped = parts.filter((part, index) => part !== parts[index - 1]);
  const signature = `${tag}(${deduped.join(",")})`;
  store.set(element, signature);
  return signature;
}

function classSignature(element: Element, cache: ListAnalysisCache): string | undefined {
  if (cache.classSig.has(element)) return cache.classSig.get(element);
  const filtered = significantClasses(element, cache);
  const signature = filtered.length > 0 ? `${element.tagName.toLowerCase()}.${[...filtered].sort().join(".")}` : undefined;
  cache.classSig.set(element, signature);
  return signature;
}

function hasExplicitRecordAncestor(element: Element, cache: ListAnalysisCache): boolean {
  const cached = cache.explicitRecordAncestor.get(element);
  if (cached !== undefined) return cached;
  const parent = element.parentElement;
  const result = parent !== null && (isExplicitRecord(parent) || hasExplicitRecordAncestor(parent, cache));
  cache.explicitRecordAncestor.set(element, result);
  return result;
}

function subtreeRecordStats(element: Element, cache: ListAnalysisCache): SubtreeRecordStats {
  const cached = cache.recordStats.get(element);
  if (cached !== undefined) return cached;
  const selfTag = element.tagName.toLowerCase();
  let textLeaves = 0;
  let textChars = 0;
  let outsideControlChars = 0;
  let structures = 0;
  let hasInput = false;
  let hasContentLink = false;
  let hasSectionHeading = false;
  let hasNestedListTag = false;
  let hasNestedTableOrDl = false;
  let hasAnyHeading = HEADING_TAGS.has(selfTag) || (element.hasAttribute("role") && writtenRole(element) === "heading");
  let hasBodyContent = BODY_CONTENT_TAGS.has(selfTag);

  for (const child of element.childNodes) {
    if (child.nodeType === TEXT_NODE) {
      const len = (child.textContent ?? "").trim().length;
      if (len > 0) {
        textLeaves += 1;
        textChars += len;
        outsideControlChars += len;
      }
      continue;
    }
    if (child.nodeType !== ELEMENT_NODE) continue;
    const childEl = child as Element;
    const childTag = childEl.tagName.toLowerCase();
    if (INACTIVE_TEXT_TAGS.has(childTag)) continue;
    const childStats = subtreeRecordStats(childEl, cache);
    textLeaves += childStats.textLeaves;
    textChars += childStats.textChars;
    structures += (STRUCTURE_TAGS.has(childTag) ? 1 : 0) + childStats.structures;
    if (childTag === "input" || childTag === "select" || childTag === "textarea" || childStats.hasInput) {
      hasInput = true;
    }
    if (SECTION_HEADING_TAGS.has(childTag) || childStats.hasSectionHeading) hasSectionHeading = true;
    if (EXPLICIT_LIST_CONTAINER_TAGS.has(childTag) || childStats.hasNestedListTag) hasNestedListTag = true;
    if (STRUCTURED_DATA_LIST_TAGS.has(childTag) || childStats.hasNestedTableOrDl) hasNestedTableOrDl = true;
    if (childStats.hasAnyHeading) hasAnyHeading = true;
    if (childStats.hasBodyContent) hasBodyContent = true;
    if (!isControlElement(childEl)) {
      outsideControlChars += childStats.outsideControlChars;
      if ((childTag === "a" && childEl.hasAttribute("href")) || childStats.hasContentLink) {
        hasContentLink = true;
      }
    }
  }

  const stats: SubtreeRecordStats = {
    textLeaves,
    textChars,
    outsideControlChars,
    structures,
    hasInput,
    hasContentLink,
    hasSectionHeading,
    hasNestedListTag,
    hasNestedTableOrDl,
    hasAnyHeading,
    hasBodyContent
  };
  cache.recordStats.set(element, stats);
  return stats;
}

function isDataRecord(element: Element, cache: ListAnalysisCache): boolean {
  const cached = cache.dataRecord.get(element);
  if (cached !== undefined) return cached;
  const result = computeDataRecord(element, cache);
  cache.dataRecord.set(element, result);
  return result;
}

function computeDataRecord(element: Element, cache: ListAnalysisCache): boolean {
  const tag = element.tagName.toLowerCase();
  if (INACTIVE_TEXT_TAGS.has(tag) || isControlElement(element)) return false;
  const stats = subtreeRecordStats(element, cache);
  if (stats.hasInput && stats.structures === 0) return false;
  // Plain inline metadata rows (e.g. `div.css-cardLine` / `p.css-cardLine` holding only `<span>` text
  // inside a `<li>` product card) are card properties, never nested list records.
  if (hasExplicitRecordAncestor(element, cache) && !isExplicitRecord(element) && stats.structures === 0 && !stats.hasContentLink) {
    return false;
  }
  return stats.outsideControlChars > 0 && stats.textLeaves >= 2 && stats.textChars >= 12 && (stats.structures > 0 || (tag !== "a" && tag !== "span"));
}
