import { createPaginationScanCache } from "../extraction";
import { currentShadowHostAncestors } from "../extraction/pager-reading";
import { textOutsideSensitiveControls } from "../sensitive-text";
import { composedParent } from "../shadow-dom";
import { writtenRole } from "./roles";

const NAV_ROLES = new Set(["navigation", "toolbar", "menu", "menubar", "tablist", "banner", "search"]);
const NAV_TAGS = new Set(["nav", "header", "footer"]);
const CONTROL_TAGS = new Set(["button", "input", "select", "option", "textarea", "label"]);
const CONTROL_ROLES = new Set(["button", "combobox", "checkbox", "radio", "switch", "textbox", "slider", "spinbutton"]);
const HEADING_TAGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);
const PAGER_SKIP_LANDMARK_TAGS = new Set(["main", "header", "footer", "aside"]);
const PAGER_BOUNDARY_TAGS = new Set(["aside", "li", "tr", "article"]);
const PAGER_STOP_AFTER_TAGS = new Set(["main", "section", "body"]);
const PAGER_BOUNDARY_ROLES = new Set(["complementary", "listitem", "row", "article"]);
const PAGER_PREV_LABEL = /\bprev(?:ious)?\s+(?:(?:\p{L}+\s+){0,2})?page\b|^[^\p{L}\p{N}]*(?:prev(?:ious)?|earlier|newer)(?:\s+\p{L}+)?[^\p{L}\p{N}]*$/u;
const PAGER_NEXT_LABEL = /\bnext\s+(?:(?:\p{L}+\s+){0,2})?page\b|^next\b[^\p{L}\p{N}]*$/u;
const PAGER_STEP_BACK_LABEL = /^back\b[^\p{L}\p{N}]*$/u;
const PAGER_CANDIDATE_TAGS = new Set(["a", "button"]);
const PAGER_CANDIDATE_ROLES = new Set(["button", "link"]);

export type SmallPagerBranchSummary = {
  readonly hasDirectional: boolean;
  readonly digitCount: number;
  readonly hasCurrentGt1: boolean;
};

export type SmallPagerScanCache = {
  readonly branch: WeakMap<Element, SmallPagerBranchSummary>;
  readonly hidden: WeakMap<Element, boolean>;
};

export type SmallListDeps = {
  readonly childrenOf: (el: Element) => readonly Element[];
  readonly isExplicitListContainer: (el: Element) => boolean;
  readonly isExplicitRecord: (el: Element) => boolean;
  readonly hasExplicitRecordAncestor: (el: Element) => boolean;
  readonly isChromeOrControlSlot: (el: Element) => boolean;
  readonly isDataRecord: (el: Element) => boolean;
  readonly hasContentLinkOrMedia: (el: Element) => boolean;
  readonly shapeSignature: (el: Element) => string;
  readonly classSignature: (el: Element) => string | undefined;
  readonly structureCount: (el: Element) => number;
  readonly hasContentLink: (el: Element) => boolean;
};

/** Detects 1-2 item trailing paginated lists and explicit single-row table bodies without flagging layout divs. */
export function detectSmallList(
  parent: Element,
  children: readonly Element[],
  deps: SmallListDeps,
  paginationCache: ReturnType<typeof createPaginationScanCache>,
  smallPagerCache: SmallPagerScanCache,
  listSubtrees: ReadonlySet<Element>,
  lists: Set<Element>,
  records: Set<Element>,
  listRuns: Map<Element, readonly Element[]>
): boolean {
  const parentTag = parent.tagName.toLowerCase();
  if (HEADING_TAGS.has(parentTag)) return false;
  if (parentTag === "table" && children.some((child) => child.tagName.toLowerCase() === "tbody")) return false;
  const explicitContainer = deps.isExplicitListContainer(parent);
  if (parentTag !== "tbody" && deps.hasExplicitRecordAncestor(parent)) return false;

  const candidates = children.filter((child) => isSmallListCandidate(child, parent, deps));
  if (candidates.length === 0 || candidates.length > 2) return false;
  if (candidates.length === 2 && !sameSmallShapeOrClass(candidates[0]!, candidates[1]!, deps)) return false;

  const sample = candidates[0]!;
  const structures = deps.structureCount(sample);
  const accept = explicitContainer
    ? isTableBodyDataRow(sample, parent, deps)
      || structures > 0
      || (candidates.length === 2 && deps.hasContentLink(sample))
      || hasSurroundingPager(candidates, parent, paginationCache, smallPagerCache, listSubtrees)
    : deps.isExplicitRecord(sample)
      ? (structures > 0 || deps.hasContentLinkOrMedia(sample))
        && hasSurroundingPager(candidates, parent, paginationCache, smallPagerCache, listSubtrees)
      : structures > 0
        && deps.hasContentLinkOrMedia(sample)
        && hasSurroundingPager(candidates, parent, paginationCache, smallPagerCache, listSubtrees);

  if (!accept) return false;
  lists.add(parent);
  for (const member of candidates) records.add(member);
  listRuns.set(parent, candidates);
  return true;
}

function isTableBodyDataRow(element: Element, parent: Element, deps: SmallListDeps): boolean {
  const parentTag = parent.tagName.toLowerCase();
  if ((parentTag !== "tbody" && parentTag !== "table") || element.tagName.toLowerCase() !== "tr") return false;
  if (deps.isChromeOrControlSlot(element)) return false;
  let dataCells = 0;
  for (const cell of deps.childrenOf(element)) {
    if (cell.tagName.toLowerCase() === "td" && textOutsideSensitiveControls(cell).trim().length > 0) dataCells += 1;
  }
  return dataCells >= 2;
}

function isSmallListCandidate(element: Element, parent: Element, deps: SmallListDeps): boolean {
  const tag = element.tagName.toLowerCase();
  const role = writtenRole(element);
  if (NAV_TAGS.has(tag) || (role !== undefined && NAV_ROLES.has(role))) return false;
  return !isControlElement(element) && !deps.isChromeOrControlSlot(element) && (isTableBodyDataRow(element, parent, deps) || deps.isDataRecord(element));
}

function isControlElement(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (CONTROL_TAGS.has(tag)) return true;
  const role = writtenRole(element);
  return role !== undefined && CONTROL_ROLES.has(role);
}

function sameSmallShapeOrClass(left: Element, right: Element, deps: SmallListDeps): boolean {
  if (deps.shapeSignature(left) === deps.shapeSignature(right)) return true;
  const leftClass = deps.classSignature(left);
  return leftClass !== undefined && leftClass === deps.classSignature(right);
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
    const levelTag = level.tagName.toLowerCase();
    const levelRole = writtenRole(level);
    if (levelTag === "body") break;
    const summary = summarizeOutsideListSubtrees(level, prevChild, runSet, listSubtrees, paginationCache, smallPagerCache);
    if (summary.hasDirectional) return true;
    if (summary.digitCount >= 2 && summary.hasCurrentGt1) return true;
    if (PAGER_BOUNDARY_TAGS.has(levelTag) || PAGER_STOP_AFTER_TAGS.has(levelTag) || (levelRole !== undefined && PAGER_BOUNDARY_ROLES.has(levelRole))) break;
    prevChild = level;
    level = level.parentElement;
  }
  return false;
}

function summarizeOutsideListSubtrees(
  level: Element,
  skipChild: Element | null,
  runSet: ReadonlySet<Element>,
  listSubtrees: ReadonlySet<Element>,
  paginationCache: ReturnType<typeof createPaginationScanCache>,
  smallPagerCache: SmallPagerScanCache
): SmallPagerBranchSummary {
  let digitCount = 0;
  let hasCurrentGt1 = false;
  const shadowAncestors = currentShadowHostAncestors();
  for (const child of level.children) {
    if (child === skipChild || runSet.has(child) || listSubtrees.has(child)) continue;
    if (PAGER_SKIP_LANDMARK_TAGS.has(child.tagName.toLowerCase())) continue;
    if (isHiddenInPager(child, smallPagerCache)) continue;
    const branchSummary = summarizeBranchBottomUp(child, paginationCache, smallPagerCache, shadowAncestors);
    if (branchSummary.hasDirectional) return { hasDirectional: true, digitCount, hasCurrentGt1 };
    digitCount += branchSummary.digitCount;
    if (branchSummary.hasCurrentGt1) hasCurrentGt1 = true;
  }
  return { hasDirectional: false, digitCount, hasCurrentGt1 };
}

const EMPTY_PAGER_SUMMARY: SmallPagerBranchSummary = { hasDirectional: false, digitCount: 0, hasCurrentGt1: false };
const DIRECTIONAL_PAGER_SUMMARY: SmallPagerBranchSummary = { hasDirectional: true, digitCount: 0, hasCurrentGt1: false };

function summarizeBranchBottomUp(
  node: Element,
  paginationCache: ReturnType<typeof createPaginationScanCache>,
  smallPagerCache: SmallPagerScanCache,
  shadowAncestors: ReadonlySet<Element> | undefined
): SmallPagerBranchSummary {
  const cached = smallPagerCache.branch.get(node);
  if (cached !== undefined) return cached;
  if (isSelfHiddenInPager(node)) {
    smallPagerCache.hidden.set(node, true);
    smallPagerCache.branch.set(node, EMPTY_PAGER_SUMMARY);
    return EMPTY_PAGER_SUMMARY;
  }

  let digitCount = 0;
  let hasCurrentGt1 = false;
  if (isPagerCandidateElement(node)) {
    if (isPagerDirectionalControl(node, paginationCache)) {
      smallPagerCache.branch.set(node, DIRECTIONAL_PAGER_SUMMARY);
      return DIRECTIONAL_PAGER_SUMMARY;
    }
    const text = pagerControlLabel(node, paginationCache);
    if (/^\d+$/u.test(text)) {
      digitCount += 1;
      if ((node.getAttribute("aria-current") ?? "false") !== "false" && Number(text) > 1) {
        hasCurrentGt1 = true;
      }
    }
  }

  const children = node.children;
  for (let i = 0; i < children.length; i += 1) {
    const sub = summarizeBranchBottomUp(children[i]!, paginationCache, smallPagerCache, shadowAncestors);
    if (sub.hasDirectional) {
      smallPagerCache.branch.set(node, DIRECTIONAL_PAGER_SUMMARY);
      return DIRECTIONAL_PAGER_SUMMARY;
    }
    digitCount += sub.digitCount;
    if (sub.hasCurrentGt1) hasCurrentGt1 = true;
  }

  if (node.shadowRoot?.children && (shadowAncestors === undefined || shadowAncestors.has(node))) {
    const shadowChildren = node.shadowRoot.children;
    for (let i = 0; i < shadowChildren.length; i += 1) {
      const sub = summarizeBranchBottomUp(shadowChildren[i]!, paginationCache, smallPagerCache, shadowAncestors);
      if (sub.hasDirectional) {
        smallPagerCache.branch.set(node, DIRECTIONAL_PAGER_SUMMARY);
        return DIRECTIONAL_PAGER_SUMMARY;
      }
      digitCount += sub.digitCount;
      if (sub.hasCurrentGt1) hasCurrentGt1 = true;
    }
  }

  const summary = digitCount === 0 && !hasCurrentGt1
    ? EMPTY_PAGER_SUMMARY
    : { hasDirectional: false, digitCount, hasCurrentGt1 };
  smallPagerCache.branch.set(node, summary);
  return summary;
}

function isPagerCandidateElement(el: Element): boolean {
  const tag = el.tagName.toLowerCase();
  if (PAGER_CANDIDATE_TAGS.has(tag)) return true;
  const role = writtenRole(el);
  if (role !== undefined && PAGER_CANDIDATE_ROLES.has(role)) return true;
  return el.getAttribute("aria-disabled") === "true" || el.hasAttribute("disabled") || el.hasAttribute("aria-current");
}

function isSelfHiddenInPager(el: Element): boolean {
  if (el.getAttribute("hidden") !== null || el.getAttribute("aria-hidden")?.trim().toLowerCase() === "true") {
    return true;
  }
  if (typeof getComputedStyle === "function") {
    const s = getComputedStyle(el);
    if (s?.display === "none" || s?.visibility === "hidden" || s?.visibility === "collapse") return true;
  }
  return false;
}

function isHiddenInPager(el: Element, smallPagerCache: SmallPagerScanCache): boolean {
  const cached = smallPagerCache.hidden.get(el);
  if (cached !== undefined) return cached;
  let hidden = false;
  for (let cur: Element | null = el; cur; cur = composedParent(cur)) {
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
