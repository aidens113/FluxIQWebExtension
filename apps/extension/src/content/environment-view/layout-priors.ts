import type { EnvironmentNode } from "@fluxiq/contracts/environment-nodes";
import { composedContains, composedParent } from "../shadow-dom";
import { writtenRole } from "./roles";

export type LayoutZone = "header" | "left_rail" | "main" | "right_rail" | "footer" | "overlay";
export type ListRole = "dominant" | "secondary" | "carousel" | "spec_table" | "facet_list" | "nav_list";
export type RegionRole = "search_bar" | "toolbar" | "filter_rail" | "buy_box" | "breadcrumb" | "pager";
export type ControlShape = "icon_only" | "compact_select";

export type LayoutPriorsInput = {
  readonly nodes: readonly EnvironmentNode[];
  readonly elementsByNode: WeakMap<EnvironmentNode, Element>;
  readonly doc: Document;
  readonly rects: WeakMap<Element, DOMRect>;
};

type ViewportBounds = {
  readonly width: number;
  readonly height: number;
  readonly scrollY: number;
  readonly scrollHeight: number;
};

type FlatEntry = {
  readonly node: EnvironmentNode;
  readonly element: Element;
  readonly tag: string;
  readonly role: string | undefined;
  readonly rect: DOMRect | undefined;
  readonly parent: FlatEntry | undefined;
  zone: LayoutZone | undefined;
};

const LANDMARK_TAGS = new Set([
  "header", "footer", "aside", "main", "nav", "section", "search", "form", "dialog", "table"
]);
const LANDMARK_ROLES = new Set([
  "banner", "contentinfo", "complementary", "main", "navigation", "search",
  "toolbar", "region", "dialog", "alertdialog", "tablist", "form"
]);
const SECTIONING_SCOPES = new Set(["article", "main", "section"]);
const NAV_OR_CHROME_TAGS = new Set(["nav", "header", "footer"]);
const NAV_OR_CHROME_ROLES = new Set(["navigation", "banner", "contentinfo", "menubar", "menu", "tablist"]);
const CONTROL_KINDS = new Set([
  "button", "link", "clickable", "toggle", "tab", "select", "combobox",
  "field", "field[search]", "checkbox", "radio", "switch", "menuitem", "option", "treeitem"
]);
const ICON_CONTROL_KINDS = new Set(["button", "link", "clickable", "toggle", "tab"]);
const FACET_ROLES = new Set(["checkbox", "radio", "switch"]);
const BUY_BOX_CUE_PATTERN = /\b(?:add\s+to\s+(?:cart|bag|basket)|buy\s+now|purchase\s+now|add\s+to\s+order)\b/iu;
const PRICE_CUE_PATTERN = /(?:[$€£¥]\s?\d|\b\d{1,4}[.,]\d{2}\b)/u;
const CAROUSEL_CUE_PATTERN = /\b(?:prev(?:ious)?|next)\s+(?:slide|item|video|photo|image|card)|carousel\b/iu;
const BREADCRUMB_CUE_PATTERN = /\bbreadcrumb/iu;
const PAGER_CUE_PATTERN = /\b(?:pagination|pager|pages)\b/iu;
const FILTER_CUE_PATTERN = /\b(?:filter|filters|facet|facets|refine)\b/iu;
const SEARCH_CUE_PATTERN = /\bsearch\b/iu;
const NON_WORD_SYMBOL_PATTERN = /^[^\p{L}\p{N}]{1,2}$/u;
const WORD_CHAR_PATTERN = /[\p{L}\p{N}]/u;

/** Annotates kept `EnvironmentNode`s with universal coarse layout/spatial priors using a shared rect cache. */
export function applyLayoutPriors(input: LayoutPriorsInput): void {
  const { nodes, elementsByNode, doc, rects } = input;
  if (nodes.length === 0) return;

  const viewport = resolveViewport(doc, rects);
  const hasLayout = viewport !== undefined && hasDocLayout(doc, rects);
  const domZoneMemo = new WeakMap<Element, LayoutZone | null>();
  const flat: FlatEntry[] = [];
  const entriesByNode = new WeakMap<EnvironmentNode, FlatEntry>();

  const collect = (list: readonly EnvironmentNode[], parent: FlatEntry | undefined): void => {
    for (const node of list) {
      if (node.hidden === true) continue;
      const element = elementsByNode.get(node);
      if (!element) {
        if (node.children) collect(node.children, parent);
        continue;
      }
      const tag = element.tagName.toLowerCase();
      const role = writtenRole(element);
      const rect = hasLayout ? readCachedRect(element, rects) : undefined;
      const entry: FlatEntry = {
        node,
        element,
        tag,
        role,
        rect: isValidRect(rect) ? rect : undefined,
        parent,
        zone: undefined
      };
      entry.zone = resolveEntryZone(entry, domZoneMemo, viewport, hasLayout, rects);
      flat.push(entry);
      entriesByNode.set(node, entry);
      if (node.children) collect(node.children, entry);
    }
  };
  collect(nodes, undefined);

  // 1. Classify read_list roles and choose at most one dominant list.
  const listEntries = flat.filter((entry) => entry.node.actions?.includes("read_list"));
  let dominantEntry: FlatEntry | undefined;
  const scoreCandidates: Array<{ entry: FlatEntry; score: number }> = [];

  for (const entry of listEntries) {
    const specialRole = classifySpecialListRole(entry, hasLayout, rects);
    if (specialRole) {
      entry.node.attributes.listRole = specialRole;
      continue;
    }
    scoreCandidates.push({ entry, score: scoreDominantCandidate(entry) });
  }

  if (scoreCandidates.length > 0) {
    scoreCandidates.sort((a, b) => b.score - a.score);
    dominantEntry = scoreCandidates[0]!.entry;
    dominantEntry.node.attributes.listRole = "dominant";
    for (let i = 1; i < scoreCandidates.length; i += 1) {
      scoreCandidates[i]!.entry.node.attributes.listRole = "secondary";
    }
  }

  // 2. Emit `regionRole` (innermost match for `buy_box`, outermost for `filter_rail`).
  const buyBoxEntries = new Set<FlatEntry>();
  for (let i = flat.length - 1; i >= 0; i -= 1) {
    const entry = flat[i]!;
    if (entry.node.actions?.includes("read_list")) continue;
    const region = classifyRegionRole(entry, dominantEntry, viewport, buyBoxEntries);
    if (region) {
      entry.node.attributes.regionRole = region;
      if (region === "buy_box") buyBoxEntries.add(entry);
    }
  }

  // 3. Emit `aboveList`, `zone`, and `controlShape`.
  const dominantRect = dominantEntry?.rect;
  for (const entry of flat) {
    if (entry.zone && shouldEmitZone(entry)) {
      entry.node.attributes.zone = entry.zone;
    }

    if (
      dominantEntry
      && dominantRect
      && entry !== dominantEntry
      && entry.rect
      && entry.zone !== "overlay"
      && isAboveListCandidate(entry)
      && isDirectlyAbove(entry.rect, dominantRect)
      && !composedContains(entry.element, dominantEntry.element)
      && !composedContains(dominantEntry.element, entry.element)
    ) {
      entry.node.attributes.aboveList = dominantEntry.node.ref;
    }

    const shape = classifyControlShape(entry);
    if (shape) entry.node.attributes.controlShape = shape;
  }
}

function readCachedRect(element: Element, rects: WeakMap<Element, DOMRect>): DOMRect | undefined {
  if (typeof element.getBoundingClientRect !== "function") return undefined;
  const cached = rects.get(element);
  if (cached !== undefined) return cached;
  const rect = element.getBoundingClientRect();
  rects.set(element, rect);
  return rect;
}

function isValidRect(rect: DOMRect | undefined): rect is DOMRect {
  return rect !== undefined && rect.width > 0 && rect.height > 0;
}

function hasDocLayout(doc: Document, rects: WeakMap<Element, DOMRect>): boolean {
  for (const el of [doc.documentElement, doc.body]) {
    if (!el) continue;
    const rect = readCachedRect(el, rects);
    if (isValidRect(rect)) return true;
  }
  return false;
}

function resolveViewport(doc: Document, _rects: WeakMap<Element, DOMRect>): ViewportBounds | undefined {
  const view = doc.defaultView as (Window & { innerWidth?: number; innerHeight?: number; scrollY?: number }) | null;
  const gWin = typeof window !== "undefined" ? window : undefined;
  const width = view?.innerWidth ?? gWin?.innerWidth ?? doc.documentElement?.clientWidth ?? 0;
  const height = view?.innerHeight ?? gWin?.innerHeight ?? doc.documentElement?.clientHeight ?? 0;
  if (!(width > 0) || !(height > 0)) return undefined;
  const scrollY = view?.scrollY ?? gWin?.scrollY ?? 0;
  const scroller = doc.scrollingElement ?? doc.documentElement;
  const scrollHeight = (scroller as Element & { scrollHeight?: number } | null)?.scrollHeight ?? height;
  return { width, height, scrollY, scrollHeight };
}

function resolveEntryZone(
  entry: FlatEntry,
  memo: WeakMap<Element, LayoutZone | null>,
  viewport: ViewportBounds | undefined,
  hasLayout: boolean,
  rects: WeakMap<Element, DOMRect>
): LayoutZone | undefined {
  const node = entry.node;
  if (
    node.attributes.layer !== undefined
    || node.attributes.modal === true
    || entry.tag === "dialog"
    || entry.role === "dialog"
    || entry.role === "alertdialog"
    || entry.element.getAttribute("aria-modal")?.trim().toLowerCase() === "true"
  ) {
    return "overlay";
  }
  if (entry.parent?.zone === "overlay") return "overlay";

  const selfLandmark = landmarkZoneOf(entry.element, entry.tag, entry.role, entry.rect, viewport);
  if (selfLandmark === "header" || selfLandmark === "footer" || selfLandmark === "left_rail" || selfLandmark === "right_rail") {
    return selfLandmark;
  }

  const domLandmark = nearestAncestorLandmarkZone(entry.element, memo, viewport, hasLayout, rects);
  if (domLandmark === "overlay" || domLandmark === "header" || domLandmark === "footer" || domLandmark === "left_rail" || domLandmark === "right_rail") {
    return domLandmark;
  }
  if (selfLandmark === "main" || domLandmark === "main") return "main";

  if (entry.parent?.zone && entry.parent.zone !== "main") return entry.parent.zone;
  if (hasLayout && viewport && entry.rect) {
    return viewportFallbackZone(entry.rect, viewport);
  }
  return entry.parent?.zone;
}

function landmarkZoneOf(
  element: Element,
  tag: string,
  role: string | undefined,
  rect: DOMRect | undefined,
  viewport: ViewportBounds | undefined
): LayoutZone | undefined {
  if (tag === "dialog" || role === "dialog" || role === "alertdialog" || element.getAttribute("aria-modal")?.trim().toLowerCase() === "true") {
    return "overlay";
  }
  if (role === "banner") return "header";
  if (role === "contentinfo") return "footer";
  if (tag === "header" && !hasSectioningAncestor(element)) return "header";
  if (tag === "footer" && !hasSectioningAncestor(element)) return "footer";
  if (tag === "aside" || role === "complementary") {
    if (rect && viewport && viewport.width > 0) {
      return rect.left + rect.width / 2 >= viewport.width * 0.5 ? "right_rail" : "left_rail";
    }
    return "left_rail";
  }
  if (tag === "main" || role === "main") return "main";
  return undefined;
}

function nearestAncestorLandmarkZone(
  element: Element,
  memo: WeakMap<Element, LayoutZone | null>,
  viewport: ViewportBounds | undefined,
  hasLayout: boolean,
  rects: WeakMap<Element, DOMRect>
): LayoutZone | undefined {
  const cached = memo.get(element);
  if (cached !== undefined) return cached ?? undefined;
  const parent = composedParent(element);
  if (!parent) {
    memo.set(element, null);
    return undefined;
  }
  const pTag = parent.tagName.toLowerCase();
  if (pTag === "body" || pTag === "html") {
    memo.set(element, null);
    return undefined;
  }
  const pRole = writtenRole(parent);
  const pRect = hasLayout ? readCachedRect(parent, rects) : undefined;
  const direct = landmarkZoneOf(parent, pTag, pRole, isValidRect(pRect) ? pRect : undefined, viewport);
  const result = direct ?? nearestAncestorLandmarkZone(parent, memo, viewport, hasLayout, rects) ?? null;
  memo.set(element, result);
  return result ?? undefined;
}

function hasSectioningAncestor(element: Element): boolean {
  for (let cur = composedParent(element); cur; cur = composedParent(cur)) {
    const tag = cur.tagName.toLowerCase();
    if (tag === "body" || tag === "html") return false;
    if (SECTIONING_SCOPES.has(tag)) return true;
  }
  return false;
}

function viewportFallbackZone(rect: DOMRect, viewport: ViewportBounds): LayoutZone {
  if (rect.top >= -4 && rect.bottom <= viewport.height * 0.18 && rect.height <= 160) {
    return "header";
  }
  const docTop = rect.top + viewport.scrollY;
  const nearDocBottom = viewport.scrollHeight > viewport.height * 1.2 && docTop >= viewport.scrollHeight - 260;
  const inBottomBand = rect.width >= viewport.width * 0.55 && rect.top >= viewport.height * 0.82 && rect.bottom <= viewport.height + 8 && rect.height <= 220;
  if (nearDocBottom || inBottomBand) return "footer";
  if (rect.height >= 200 && rect.width <= viewport.width * 0.28) {
    if (rect.left >= -4 && rect.right <= viewport.width * 0.30) return "left_rail";
    if (rect.left >= viewport.width * 0.72 && rect.right <= viewport.width + 4) return "right_rail";
  }
  return "main";
}

function shouldEmitZone(entry: FlatEntry): boolean {
  if (entry.node.actions && entry.node.actions.length > 0) return true;
  if (LANDMARK_TAGS.has(entry.tag)) return true;
  if (entry.role && LANDMARK_ROLES.has(entry.role)) return true;
  const kind = typeof entry.node.attributes.kind === "string" ? entry.node.attributes.kind : undefined;
  return kind !== undefined && (CONTROL_KINDS.has(kind) || LANDMARK_TAGS.has(kind) || LANDMARK_ROLES.has(kind));
}

function classifySpecialListRole(
  entry: FlatEntry,
  hasLayout: boolean,
  rects: WeakMap<Element, DOMRect>
): ListRole | undefined {
  const el = entry.element;
  const tag = entry.tag;
  const children = entry.node.children ?? [];
  const itemCount = Math.max(children.length, el.children.length);
  const inRail = entry.zone === "left_rail" || entry.zone === "right_rail";
  const inNavChrome = hasNavChromeAncestor(el) || entry.zone === "header" || entry.zone === "footer";

  // 1. Facet / filter lists
  const facetCount = countFacetControls(el);
  if (itemCount >= 2 && facetCount / itemCount >= 0.6) return "facet_list";
  const listLabel = el.getAttribute("aria-label") ?? "";
  if (inRail && (facetCount >= 2 || FILTER_CUE_PATTERN.test(listLabel))) return "facet_list";

  // 2. Spec tables (`<dl>` or 2-column key/value tables)
  if (tag === "dl") return "spec_table";
  if ((tag === "table" || tag === "tbody") && isSpecTable(el)) return "spec_table";

  // 3. Navigation link lists
  if (inNavChrome && tag !== "table" && tag !== "tbody") return "nav_list";
  if (!inMainLandmark(el) && isPlainNavLinkList(el, itemCount)) return "nav_list";

  // 4. Carousels (single horizontal row + prev/next or scroll cues)
  if (isCarouselList(el, hasLayout, rects)) return "carousel";

  return undefined;
}

function countFacetControls(root: Element): number {
  let count = 0;
  let visited = 0;
  const stack: Element[] = [...root.children];
  while (stack.length > 0 && visited < 120) {
    const el = stack.pop()!;
    visited += 1;
    const tag = el.tagName.toLowerCase();
    const role = writtenRole(el);
    if (
      (tag === "input" && ((el.getAttribute("type") ?? "").toLowerCase() === "checkbox" || (el.getAttribute("type") ?? "").toLowerCase() === "radio"))
      || (role !== undefined && FACET_ROLES.has(role))
    ) {
      count += 1;
      continue;
    }
    for (let i = 0; i < el.children.length; i += 1) stack.push(el.children[i]!);
  }
  return count;
}

function isSpecTable(tableOrBody: Element): boolean {
  const rows: Element[] = [];
  const collectRows = (parent: Element): void => {
    for (const child of parent.children) {
      const cTag = child.tagName.toLowerCase();
      if (cTag === "tr") rows.push(child);
      else if (cTag === "tbody") collectRows(child);
    }
  };
  collectRows(tableOrBody);
  const dataRows = rows.filter((row) => Array.from(row.children).some((c) => c.tagName.toLowerCase() === "td"));
  if (dataRows.length < 2) return false;
  let twoColCount = 0;
  let thKeyCount = 0;
  let shortKeyNoMedia = 0;
  let priceRows = 0;
  for (const row of dataRows) {
    const cells = Array.from(row.children).filter((c) => {
      const t = c.tagName.toLowerCase();
      return t === "td" || t === "th";
    });
    if (cells.length === 2) {
      twoColCount += 1;
      const first = cells[0]!;
      const firstText = (first.textContent ?? "").trim();
      if (first.tagName.toLowerCase() === "th") thKeyCount += 1;
      if (firstText.length > 0 && firstText.length <= 40 && !first.querySelector?.("img,a[href]")) {
        shortKeyNoMedia += 1;
      }
      if (PRICE_CUE_PATTERN.test(row.textContent ?? "")) priceRows += 1;
    }
  }
  if (twoColCount / dataRows.length < 0.6) return false;
  return thKeyCount >= 2 || (shortKeyNoMedia / twoColCount >= 0.8 && priceRows === 0);
}

function isPlainNavLinkList(el: Element, itemCount: number): boolean {
  if (itemCount < 2) return false;
  const children = el.children;
  if (children.length === 0) return false;
  let linkOnly = 0;
  let totalLen = 0;
  for (let i = 0; i < children.length; i += 1) {
    const item = children[i]!;
    const text = (item.textContent ?? "").replace(/\s+/gu, " ").trim();
    if (!text || PRICE_CUE_PATTERN.test(text)) return false;
    if (item.querySelector?.("img,picture,video,h2,h3,h4,p")) return false;
    const hasLink = item.tagName.toLowerCase() === "a" || Boolean(item.querySelector?.("a[href]"));
    if (!hasLink) return false;
    linkOnly += 1;
    totalLen += text.length;
  }
  return linkOnly / children.length >= 0.8 && totalLen / children.length <= 48;
}

function isCarouselList(el: Element, hasLayout: boolean, rects: WeakMap<Element, DOMRect>): boolean {
  if (el.getAttribute("aria-roledescription")?.trim().toLowerCase() === "carousel") return true;
  const parent = composedParent(el);
  if (parent?.getAttribute("aria-roledescription")?.trim().toLowerCase() === "carousel") return true;
  const hasCarouselCue = hasNearbyCarouselCue(el) || (parent !== null && hasNearbyCarouselCue(parent));
  if (!hasLayout) return false;

  const items = el.children;
  if (items.length < 3) return false;
  const itemRects: DOMRect[] = [];
  for (let i = 0; i < items.length; i += 1) {
    const r = readCachedRect(items[i]!, rects);
    if (isValidRect(r)) itemRects.push(r);
  }
  if (itemRects.length < 3) return false;
  const first = itemRects[0]!;
  let sameRow = 0;
  let minLeft = first.left;
  let maxLeft = first.left;
  for (const r of itemRects) {
    if (Math.abs(r.top - first.top) <= Math.max(40, first.height * 0.4)) sameRow += 1;
    if (r.left < minLeft) minLeft = r.left;
    if (r.left > maxLeft) maxLeft = r.left;
  }
  if (sameRow / itemRects.length < 0.75 || maxLeft - minLeft <= first.width * 1.1) return false;
  if (hasCarouselCue) return true;
  const style = typeof getComputedStyle === "function" ? getComputedStyle(el) : undefined;
  const scrollsHoriz = style?.overflowX === "auto" || style?.overflowX === "scroll";
  const clientWidth = (el as Element & { clientWidth?: number }).clientWidth ?? 0;
  const scrollWidth = (el as Element & { scrollWidth?: number }).scrollWidth ?? 0;
  return scrollsHoriz || (clientWidth > 0 && scrollWidth > clientWidth + 24);
}

function hasNearbyCarouselCue(container: Element): boolean {
  const aria = container.getAttribute("aria-label") ?? "";
  if (CAROUSEL_CUE_PATTERN.test(aria)) return true;
  const children = container.children;
  for (let i = 0; i < children.length; i += 1) {
    const c = children[i]!;
    const tag = c.tagName.toLowerCase();
    if (tag === "button" || tag === "a") {
      const cue = `${c.getAttribute("aria-label") ?? ""} ${c.textContent ?? ""}`;
      if (CAROUSEL_CUE_PATTERN.test(cue)) return true;
    }
  }
  return false;
}

function scoreDominantCandidate(entry: FlatEntry): number {
  const itemCount = Math.max(entry.node.children?.length ?? 0, entry.element.children.length);
  const area = entry.rect ? entry.rect.width * entry.rect.height : itemCount * 10_000;
  const zoneWeight = entry.zone === "main"
    ? 2.5
    : entry.zone === "overlay"
      ? 0.5
      : entry.zone === "left_rail" || entry.zone === "right_rail"
        ? 0.35
        : entry.zone === "header" || entry.zone === "footer"
          ? 0.2
          : 1.0;

  let contentWeight = inMainLandmark(entry.element) ? 1.5 : 1.0;
  const sampleItems = entry.element.children;
  let hasPrice = false;
  let hasMedia = false;
  let hasHeadingOrLink = false;
  for (let i = 0; i < sampleItems.length; i += 1) {
    const item = sampleItems[i]!;
    if (!hasPrice && PRICE_CUE_PATTERN.test(item.textContent ?? "")) hasPrice = true;
    if (!hasMedia && item.querySelector?.("img,picture,video")) hasMedia = true;
    if (!hasHeadingOrLink && item.querySelector?.("h2,h3,h4,a[href]")) hasHeadingOrLink = true;
    if (hasPrice && hasMedia && hasHeadingOrLink) break;
  }
  if (hasPrice) contentWeight *= 1.6;
  if (hasMedia) contentWeight *= 1.35;
  if (hasHeadingOrLink) contentWeight *= 1.2;
  return area * Math.max(1, itemCount) * zoneWeight * contentWeight;
}

function hasNavChromeAncestor(element: Element): boolean {
  for (let cur = composedParent(element); cur; cur = composedParent(cur)) {
    const tag = cur.tagName.toLowerCase();
    if (tag === "body" || tag === "html") return false;
    const role = writtenRole(cur);
    if (NAV_OR_CHROME_TAGS.has(tag) || (role !== undefined && NAV_OR_CHROME_ROLES.has(role))) return true;
  }
  return false;
}

function inMainLandmark(element: Element): boolean {
  for (let cur: Element | null = element; cur; cur = composedParent(cur)) {
    const tag = cur.tagName.toLowerCase();
    if (tag === "main" || writtenRole(cur) === "main") return true;
    if (tag === "body" || tag === "html") return false;
  }
  return false;
}

function classifyRegionRole(
  entry: FlatEntry,
  dominantEntry: FlatEntry | undefined,
  viewport: ViewportBounds | undefined,
  buyBoxEntries: ReadonlySet<FlatEntry>
): RegionRole | undefined {
  const { tag, role, element, node } = entry;
  const aria = element.getAttribute("aria-label") ?? "";
  const isContainer = LANDMARK_TAGS.has(tag) || (role !== undefined && LANDMARK_ROLES.has(role));
  if (!isContainer) return undefined;

  if (tag === "search" || role === "search") return "search_bar";
  if (tag === "form" && (SEARCH_CUE_PATTERN.test(aria) || hasNodeDescendant(node, (n) => n.attributes.kind === "field[search]"))) {
    return "search_bar";
  }

  if (tag === "nav" || role === "navigation") {
    if (BREADCRUMB_CUE_PATTERN.test(aria)) return "breadcrumb";
    if (PAGER_CUE_PATTERN.test(aria) || hasPagerControls(node, element)) return "pager";
  }
  if (role === "region" && PAGER_CUE_PATTERN.test(aria)) return "pager";

  if (
    role === "toolbar"
    || (
      dominantEntry?.rect
      && entry.rect
      && entry.zone !== "header"
      && entry.zone !== "footer"
      && isDirectlyAbove(entry.rect, dominantEntry.rect)
      && countDirectOrNestedControls(node) >= 2
      && !composedContains(entry.element, dominantEntry.element)
    )
  ) {
    return "toolbar";
  }

  if (
    (tag === "aside" || role === "complementary" || entry.zone === "left_rail" || entry.zone === "right_rail")
    && (FILTER_CUE_PATTERN.test(aria) || countFacetControls(element) >= 2)
    && !hasAncestorRegionRole(entry, "filter_rail")
  ) {
    return "filter_rail";
  }

  if (
    tag !== "body"
    && tag !== "main"
    && !hasDescendantInSet(entry, buyBoxEntries)
    && (!viewport || !entry.rect || entry.rect.width <= viewport.width * 0.55)
    && countDirectOrNestedControls(node) <= 12
    && isBuyBoxNode(node)
  ) {
    return "buy_box";
  }

  return undefined;
}

function hasNodeDescendant(node: EnvironmentNode, pred: (n: EnvironmentNode) => boolean): boolean {
  if (!node.children) return false;
  for (const child of node.children) {
    if (pred(child) || hasNodeDescendant(child, pred)) return true;
  }
  return false;
}

function hasPagerControls(node: EnvironmentNode, element: Element): boolean {
  if (element.querySelector?.('a[rel="next"],a[rel="prev"]')) return true;
  let hasNext = false;
  let digits = 0;
  const walk = (n: EnvironmentNode): void => {
    if (n.actions?.includes("next_page")) hasNext = true;
    if (typeof n.attributes.text === "string" && /^\d+$/u.test(n.attributes.text.trim())) digits += 1;
    if (n.children) for (const c of n.children) walk(c);
  };
  walk(node);
  return hasNext || digits >= 2;
}

function countDirectOrNestedControls(node: EnvironmentNode): number {
  let count = 0;
  const walk = (n: EnvironmentNode): void => {
    if (n.actions?.some((a) => a === "click" || a === "select" || a === "type" || a === "check")) count += 1;
    if (count > 16 || !n.children) return;
    for (const c of n.children) walk(c);
  };
  if (node.children) for (const c of node.children) walk(c);
  return count;
}

function hasAncestorRegionRole(entry: FlatEntry, role: RegionRole): boolean {
  for (let p = entry.parent; p; p = p.parent) {
    if (p.node.attributes.regionRole === role) return true;
  }
  return false;
}

function hasDescendantInSet(entry: FlatEntry, set: ReadonlySet<FlatEntry>): boolean {
  for (const item of set) {
    for (let p = item.parent; p; p = p.parent) {
      if (p === entry) return true;
    }
  }
  return false;
}

function isBuyBoxNode(node: EnvironmentNode): boolean {
  let textLen = 0;
  let hasPrice = false;
  let hasBuyBtn = false;
  const walk = (n: EnvironmentNode): void => {
    if (hasPrice && hasBuyBtn) return;
    if (typeof n.attributes.text === "string") {
      textLen += n.attributes.text.length;
      if (textLen > 2_000) return;
      if (!hasPrice && PRICE_CUE_PATTERN.test(n.attributes.text)) hasPrice = true;
    }
    const kind = n.attributes.kind;
    if (kind === "button" || kind === "link" || kind === "clickable") {
      const cue = `${String(n.attributes.name ?? "")} ${String(n.attributes.text ?? "")}`;
      if (BUY_BOX_CUE_PATTERN.test(cue)) hasBuyBtn = true;
    }
    if (n.children) {
      for (const c of n.children) walk(c);
    }
  };
  walk(node);
  return textLen <= 2_000 && hasPrice && hasBuyBtn;
}

function isAboveListCandidate(entry: FlatEntry): boolean {
  if (entry.node.attributes.regionRole === "toolbar" || entry.role === "toolbar" || entry.role === "tablist") return true;
  if (entry.node.actions?.some((a) => a === "click" || a === "select" || a === "type" || a === "check")) return true;
  const kind = typeof entry.node.attributes.kind === "string" ? entry.node.attributes.kind : undefined;
  return kind !== undefined && CONTROL_KINDS.has(kind);
}

function isDirectlyAbove(rect: DOMRect, listRect: DOMRect): boolean {
  if (rect.width < 16 || rect.height < 12) return false;
  const gap = listRect.top - rect.bottom;
  if (gap < -8 || gap > 160) return false;
  const overlap = Math.min(rect.right, listRect.right) - Math.max(rect.left, listRect.left);
  const minWidth = Math.min(rect.width, listRect.width);
  return minWidth > 0 && overlap / minWidth >= 0.4;
}

function classifyControlShape(entry: FlatEntry): ControlShape | undefined {
  const kind = typeof entry.node.attributes.kind === "string" ? entry.node.attributes.kind : undefined;
  if (!kind) return undefined;

  if (kind === "select" || kind === "combobox") {
    const text = typeof entry.node.attributes.text === "string" ? entry.node.attributes.text : undefined;
    const name = typeof entry.node.attributes.name === "string" ? entry.node.attributes.name : undefined;
    if (!text && !name) return "compact_select";
    if (entry.rect && entry.rect.width <= 200 && entry.rect.height <= 48 && (text?.length ?? 0) <= 16) {
      return "compact_select";
    }
    return undefined;
  }

  if (ICON_CONTROL_KINDS.has(kind) && entry.node.actions?.includes("click")) {
    const domText = (entry.element.textContent ?? "").replace(/\s+/gu, " ").trim();
    if (domText.length > 0 && WORD_CHAR_PATTERN.test(domText)) return undefined;
    if (entry.rect && (entry.rect.width > 88 || entry.rect.height > 88)) return undefined;
    const hasVisualIcon = entry.node.attributes.drawing !== undefined
      || NON_WORD_SYMBOL_PATTERN.test(domText)
      || Boolean(entry.element.querySelector?.("svg,img,i"));
    if (hasVisualIcon) return "icon_only";
  }

  return undefined;
}
