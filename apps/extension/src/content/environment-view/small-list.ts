import { createPaginationScanCache } from "../extraction";
import { textOutsideSensitiveControls } from "../sensitive-text";
import { writtenRole } from "./roles";

const NAV_ROLES = new Set(["navigation", "toolbar", "menu", "menubar", "tablist", "banner", "search"]);
const NAV_TAGS = new Set(["nav", "header", "footer"]);
const CONTROL_TAGS = new Set(["button", "input", "select", "option", "textarea", "label"]);
const CONTROL_ROLES = new Set(["button", "combobox", "checkbox", "radio", "switch", "textbox", "slider", "spinbutton"]);
const HEADING_TAGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);
const PAGER_SKIP_LANDMARK_TAGS = new Set(["main", "header", "footer", "aside"]);
const PAGER_COMBINED_SELECTOR = 'a,button,[role="button"],[role="link"],[aria-disabled="true"],[disabled],[aria-current]';
const PAGER_BOUNDARY_TAGS = new Set(["aside", "li", "tr", "article"]);
const PAGER_STOP_AFTER_TAGS = new Set(["main", "section", "body"]);
const PAGER_BOUNDARY_ROLES = new Set(["complementary", "listitem", "row", "article"]);
const PAGER_PREV_LABEL = /\bprev(?:ious)?\s+(?:(?:\p{L}+\s+){0,2})?page\b|^[^\p{L}\p{N}]*(?:prev(?:ious)?|earlier|newer)(?:\s+\p{L}+)?[^\p{L}\p{N}]*$/u;
const PAGER_NEXT_LABEL = /\bnext\s+(?:(?:\p{L}+\s+){0,2})?page\b|^next\b[^\p{L}\p{N}]*$/u;
const PAGER_STEP_BACK_LABEL = /^back\b[^\p{L}\p{N}]*$/u;

export type SmallPagerScanCache = {
  readonly branch: WeakMap<Element, readonly Element[]>;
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
    const found = collectOutsideListSubtrees(level, prevChild, runSet, listSubtrees, smallPagerCache.branch).filter((el) => !isHiddenInPager(el, smallPagerCache));
    if (found.some((el) => isPagerDirectionalControl(el, paginationCache))) return true;
    const digitCount = found.filter((el) => /^\d+$/u.test(pagerControlLabel(el, paginationCache))).length;
    if (digitCount >= 2 && found.some((el) => {
      const text = pagerControlLabel(el, paginationCache);
      return (el.getAttribute("aria-current") ?? "false") !== "false" && /^\d+$/u.test(text) && Number(text) > 1;
    })) return true;
    if (PAGER_BOUNDARY_TAGS.has(levelTag) || PAGER_STOP_AFTER_TAGS.has(levelTag) || (levelRole !== undefined && PAGER_BOUNDARY_ROLES.has(levelRole))) break;
    prevChild = level;
    level = level.parentElement;
  }
  return false;
}

function collectOutsideListSubtrees(
  level: Element,
  skipChild: Element | null,
  runSet: ReadonlySet<Element>,
  listSubtrees: ReadonlySet<Element>,
  cache: WeakMap<Element, readonly Element[]>
): readonly Element[] {
  const out: Element[] = [];
  for (const child of level.children) {
    if (child === skipChild || runSet.has(child) || listSubtrees.has(child)) continue;
    if (PAGER_SKIP_LANDMARK_TAGS.has(child.tagName.toLowerCase())) continue;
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
