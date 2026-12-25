import { analyzeListPagination, createPaginationScanCache } from "../extraction";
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
const INACTIVE_TEXT_TAGS = new Set(["script", "style", "noscript", "template"]);
const FRAMEWORK_WRAPPER_CLASSES = new Set(["style-scope", "ng-star-inserted", "ng-scope", "ng-binding", "ember-view"]);
const EXPLICIT_LIST_CONTAINER_TAGS = new Set(["ul", "ol", "dl", "table", "tbody"]);
const EXPLICIT_LIST_CONTAINER_ROLES = new Set(["list", "feed", "grid", "listbox"]);
const PAGER_COMBINED_SELECTOR = 'a,button,[role="button"],[role="link"],[aria-disabled="true"],[disabled],[aria-current]';
const PAGER_BOUNDARY_TAGS = new Set(["aside", "li", "tr", "article"]);
const PAGER_STOP_AFTER_TAGS = new Set(["main", "section", "body"]);
const PAGER_BOUNDARY_ROLES = new Set(["complementary", "listitem", "row", "article"]);
const PAGER_PREV_LABEL = /\bprev(?:ious)?\s+(?:(?:\p{L}+\s+){0,2})?page\b|^[^\p{L}\p{N}]*(?:prev(?:ious)?|earlier|newer)(?:\s+\p{L}+)?[^\p{L}\p{N}]*$/u;
const PAGER_NEXT_LABEL = /\bnext\s+(?:(?:\p{L}+\s+){0,2})?page\b|^next\b[^\p{L}\p{N}]*$/u;
const PAGER_STEP_BACK_LABEL = /^back\b[^\p{L}\p{N}]*$/u;
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

export type ListAnalysis = {
  readonly lists: ReadonlySet<Element>;
  readonly records: ReadonlySet<Element>;
  readonly tableColumns: ReadonlyMap<Element, string>;
  readonly paginatedLists: ReadonlySet<Element>;
  readonly nextPageControls: ReadonlySet<Element>;
};

type SubtreeRecordStats = {
  readonly textLeaves: number;
  readonly textChars: number;
  readonly outsideControlChars: number;
  readonly structures: number;
  readonly hasInput: boolean;
  readonly hasContentLink: boolean;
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
    classSig: new WeakMap()
  };
}

type SmallPagerScanCache = {
  readonly branch: WeakMap<Element, readonly Element[]>;
  readonly hidden: WeakMap<Element, boolean>;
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

  const cache = createAnalysisCache(childrenOf);
  const paginationCache = createPaginationScanCache();
  const smallPagerCache: SmallPagerScanCache = { branch: new WeakMap(), hidden: new WeakMap() };
  const listSubtrees = new Set<Element>();
  const visit = (parent: Element, inNav: boolean): boolean => {
    const tag = parent.tagName.toLowerCase();
    const role = writtenRole(parent);
    const blocked = inNav || NAV_TAGS.has(tag) || (role !== undefined && NAV_ROLES.has(role));
    const isControlHost = CONTROL_LIST_HOST_TAGS.has(tag) || (role !== undefined && CONTROL_ROLES.has(role));
    const children = childrenOf(parent);

    if (tag === "table") collectTableColumns(parent, childrenOf, tableColumns);

    let foundHere = false;
    if (!blocked && !isControlHost && children.length >= 3) {
      foundHere = detectSiblingRuns(parent, children, cache, lists, records, listRuns);
    }

    let childHasList = false;
    for (const child of children) {
      if (visit(child, blocked)) childHasList = true;
    }

    if (!blocked && !isControlHost && !foundHere && !childHasList && children.length >= 1) {
      foundHere = detectSmallList(parent, children, cache, paginationCache, smallPagerCache, listSubtrees, lists, records, listRuns);
    }

    const subtreeHasList = foundHere || childHasList;
    if (subtreeHasList) listSubtrees.add(parent);
    return subtreeHasList;
  };

  visit(root, false);
  suppressWrapperLists(lists, records, listRuns);
  for (const [container, members] of listRuns) {
    const { paginated, controls } = analyzeListPagination(members, container, paginationCache);
    if (paginated) paginatedLists.add(container);
    for (const control of controls) nextPageControls.add(control);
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
  cache: ListAnalysisCache,
  lists: Set<Element>,
  records: Set<Element>,
  listRuns: Map<Element, readonly Element[]>
): boolean {
  const signatures = children.map((node) => shapeSignature(node, cache, 0));
  const classSigs = children.map((node) => classSignature(node, cache));
  const recordFlags = children.map((node) => isDataRecord(node, cache));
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
          if (chromeFlags[left] || chromeFlags[right]) {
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

function detectSmallList(
  parent: Element,
  children: readonly Element[],
  cache: ListAnalysisCache,
  paginationCache: ReturnType<typeof createPaginationScanCache>,
  smallPagerCache: SmallPagerScanCache,
  listSubtrees: ReadonlySet<Element>,
  lists: Set<Element>,
  records: Set<Element>,
  listRuns: Map<Element, readonly Element[]>
): boolean {
  const parentTag = parent.tagName.toLowerCase();
  if (parentTag === "table" && children.some((child) => child.tagName.toLowerCase() === "tbody")) return false;
  const explicitContainer = isExplicitListContainer(parent);
  if (parentTag !== "tbody" && hasExplicitRecordAncestor(parent, cache)) return false;

  const candidates = children.filter((child) => isSmallListCandidate(child, parent, cache));
  if (candidates.length === 0 || candidates.length > 2) return false;
  if (candidates.length === 2 && !sameSmallShapeOrClass(candidates[0]!, candidates[1]!, cache)) return false;

  const sample = candidates[0]!;
  const stats = subtreeRecordStats(sample, cache);
  const accept = explicitContainer
    ? isTableBodyDataRow(sample, parent, cache)
      || stats.structures > 0
      || (candidates.length === 2 && stats.hasContentLink)
      || hasSurroundingPager(candidates, parent, paginationCache, smallPagerCache, listSubtrees)
    : isExplicitRecord(sample)
      ? (stats.structures > 0 || hasContentLinkOrMedia(sample, cache))
        && hasSurroundingPager(candidates, parent, paginationCache, smallPagerCache, listSubtrees)
      : stats.structures > 0
        && hasContentLinkOrMedia(sample, cache)
        && hasSurroundingPager(candidates, parent, paginationCache, smallPagerCache, listSubtrees);

  if (!accept) return false;
  lists.add(parent);
  for (const member of candidates) records.add(member);
  listRuns.set(parent, candidates);
  return true;
}

function isTableBodyDataRow(element: Element, parent: Element, cache: ListAnalysisCache): boolean {
  const parentTag = parent.tagName.toLowerCase();
  if ((parentTag !== "tbody" && parentTag !== "table") || element.tagName.toLowerCase() !== "tr") return false;
  if (isChromeOrControlSlot(element, cache)) return false;
  let dataCells = 0;
  for (const cell of cache.childrenOf(element)) {
    if (cell.tagName.toLowerCase() === "td" && textOutsideSensitiveControls(cell).trim().length > 0) dataCells += 1;
  }
  return dataCells >= 2;
}

function isSmallListCandidate(element: Element, parent: Element, cache: ListAnalysisCache): boolean {
  const tag = element.tagName.toLowerCase();
  const role = writtenRole(element);
  if (NAV_TAGS.has(tag) || (role !== undefined && NAV_ROLES.has(role))) return false;
  return !isControlElement(element) && !isChromeOrControlSlot(element, cache) && (isTableBodyDataRow(element, parent, cache) || isDataRecord(element, cache));
}

function sameSmallShapeOrClass(left: Element, right: Element, cache: ListAnalysisCache): boolean {
  if (shapeSignature(left, cache, 0) === shapeSignature(right, cache, 0)) return true;
  const leftClass = classSignature(left, cache);
  return leftClass !== undefined && leftClass === classSignature(right, cache);
}

function hasSurroundingPager(
  run: readonly Element[],
  container: Element,
  paginationCache: ReturnType<typeof createPaginationScanCache>,
  smallPagerCache: SmallPagerScanCache,
  listSubtrees: ReadonlySet<Element>
): boolean {
  if (run.length === 0) return false;
  const runSet = new Set(run);
  let level: Element | null = container;
  let prevChild: Element | null = null;
  while (level) {
    const found = collectOutsideListSubtrees(level, prevChild, runSet, listSubtrees, smallPagerCache.branch).filter((el) => !isHiddenInPager(el, smallPagerCache));
    if (found.some((el) => isPagerDirectionalControl(el, paginationCache))) return true;
    const digitCount = found.filter((el) => /^\d+$/u.test(pagerControlLabel(el, paginationCache))).length;
    if (digitCount >= 2 && found.some((el) => {
      const text = pagerControlLabel(el, paginationCache);
      return (el.getAttribute("aria-current") ?? "false") !== "false" && /^\d+$/u.test(text) && Number(text) > 1;
    })) return true;
    const levelTag = level.tagName.toLowerCase();
    const levelRole = writtenRole(level);
    if (PAGER_BOUNDARY_TAGS.has(levelTag) || PAGER_STOP_AFTER_TAGS.has(levelTag) || (levelRole !== undefined && PAGER_BOUNDARY_ROLES.has(levelRole))) break;
    prevChild = level;
    level = level.parentElement;
  }
  return false;
}

function collectOutsideListSubtrees(level: Element, skipChild: Element | null, runSet: ReadonlySet<Element>, listSubtrees: ReadonlySet<Element>, cache: WeakMap<Element, readonly Element[]>): readonly Element[] {
  const out: Element[] = [];
  for (const child of level.children) {
    if (child === skipChild || runSet.has(child) || listSubtrees.has(child)) continue;
    let found = cache.get(child);
    if (found === undefined) {
      const matches = typeof (child as { querySelectorAll?: unknown }).querySelectorAll === "function" ? Array.from(child.querySelectorAll(PAGER_COMBINED_SELECTOR)) : [];
      if (typeof child.matches === "function" && child.matches(PAGER_COMBINED_SELECTOR)) matches.unshift(child);
      found = matches;
      cache.set(child, found);
    }
    for (const el of found) out.push(el);
  }
  return out;
}

function isHiddenInPager(el: Element, smallPagerCache: SmallPagerScanCache): boolean {
  const cached = smallPagerCache.hidden.get(el);
  if (cached !== undefined) return cached;
  let hidden = false;
  for (let cur: Element | null = el; cur; cur = cur.parentElement) {
    if (cur.getAttribute("hidden") !== null || cur.getAttribute("aria-hidden")?.trim().toLowerCase() === "true") {
      hidden = true;
      break;
    }
    if (typeof getComputedStyle === "function") {
      const s = getComputedStyle(cur);
      if (s?.display === "none" || s?.visibility === "hidden" || s?.visibility === "collapse") {
        hidden = true;
        break;
      }
    }
  }
  smallPagerCache.hidden.set(el, hidden);
  return hidden;
}

function pagerControlLabel(el: Element, paginationCache: ReturnType<typeof createPaginationScanCache>): string {
  const existing = paginationCache.plainText.get(el);
  const rawText = existing ?? textOutsideSensitiveControls(el);
  if (existing === undefined) paginationCache.plainText.set(el, rawText);
  return (el.getAttribute("aria-label") ?? rawText).replace(/\s+/gu, " ").trim().toLowerCase();
}

function isPagerDirectionalControl(el: Element, paginationCache: ReturnType<typeof createPaginationScanCache>): boolean {
  const relTokens = el.getAttribute("rel")?.trim().toLowerCase().split(/\s+/u) ?? [];
  if (relTokens.includes("prev") || relTokens.includes("next")) return true;
  const label = pagerControlLabel(el, paginationCache);
  if (PAGER_PREV_LABEL.test(label)) return true;
  if (!PAGER_NEXT_LABEL.test(label)) return false;
  return !Array.from(el.parentElement?.children ?? []).some((sib) => sib !== el && PAGER_STEP_BACK_LABEL.test(pagerControlLabel(sib, paginationCache)));
}

function significantClasses(element: Element, cache: ListAnalysisCache): readonly string[] {
  const cached = cache.sigClasses.get(element);
  if (cached !== undefined) return cached;
  const hostTags = ancestorCustomTagSet(element);
  const filtered: string[] = [];
  for (const name of element.classList) {
    if (!name || FRAMEWORK_WRAPPER_CLASSES.has(name)) continue;
    if (name.includes("-") && hostTags.has(name.toLowerCase())) continue;
    filtered.push(name);
  }
  cache.sigClasses.set(element, filtered);
  return filtered;
}

function ancestorCustomTagSet(element: Element): ReadonlySet<string> {
  const tags = new Set<string>();
  for (let current: Element | null = element; current; current = current.parentElement) {
    const tag = current.tagName.toLowerCase();
    if (tag.includes("-")) tags.add(tag);
  }
  return tags;
}

function isExplicitListContainer(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (EXPLICIT_LIST_CONTAINER_TAGS.has(tag)) return true;
  const role = writtenRole(element);
  return role !== undefined && EXPLICIT_LIST_CONTAINER_ROLES.has(role);
}

function hasDetectedRecordAncestor(element: Element, records: ReadonlySet<Element>): boolean {
  for (let current = element.parentElement; current; current = current.parentElement) {
    if (records.has(current)) return true;
  }
  return false;
}

function suppressWrapperLists(
  lists: Set<Element>,
  records: Set<Element>,
  listRuns: Map<Element, readonly Element[]>
): void {
  const suppressed = new Set<Element>();
  let changed = true;
  while (changed) {
    changed = false;
    for (const [outer, outerMembers] of listRuns) {
      if (suppressed.has(outer)) continue;
      const outerTag = outer.tagName.toLowerCase();
      if (outerTag === "table" || outerTag === "tbody") continue;
      const descendants = [...listRuns.entries()].filter(
        ([inner]) => inner !== outer && !suppressed.has(inner) && outer.contains(inner)
      );
      if (descendants.length === 0) continue;
      let wrappedMembers = 0;
      let largestInnerSize = 0;
      for (const member of outerMembers) {
        const innerInsideMember = descendants.filter(([inner]) => member.contains(inner));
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
  for (const child of element.children) {
    if (isSelfContentLinkOrMedia(child) || hasContentLinkOrMedia(child, cache)) {
      result = true;
      break;
    }
  }
  cache.media.set(element, result);
  return result;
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

function isExplicitRecord(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (RECORD_CONTAINER_TAGS.has(tag)) return true;
  const role = writtenRole(element);
  return role !== undefined && EXPLICIT_RECORD_ROLES.has(role);
}

function hasExplicitRecordAncestor(element: Element, cache: ListAnalysisCache): boolean {
  const cached = cache.explicitRecordAncestor.get(element);
  if (cached !== undefined) return cached;
  const parent = element.parentElement;
  const result = parent !== null && (isExplicitRecord(parent) || hasExplicitRecordAncestor(parent, cache));
  cache.explicitRecordAncestor.set(element, result);
  return result;
}

function isControlElement(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (CONTROL_TAGS.has(tag)) return true;
  const role = writtenRole(element);
  return role !== undefined && CONTROL_ROLES.has(role);
}

function subtreeRecordStats(element: Element, cache: ListAnalysisCache): SubtreeRecordStats {
  const cached = cache.recordStats.get(element);
  if (cached !== undefined) return cached;
  let textLeaves = 0;
  let textChars = 0;
  let outsideControlChars = 0;
  let structures = 0;
  let hasInput = false;
  let hasContentLink = false;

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
    if (!isControlElement(childEl)) {
      outsideControlChars += childStats.outsideControlChars;
      if ((childTag === "a" && childEl.hasAttribute("href")) || childStats.hasContentLink) {
        hasContentLink = true;
      }
    }
  }

  const stats: SubtreeRecordStats = { textLeaves, textChars, outsideControlChars, structures, hasInput, hasContentLink };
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
