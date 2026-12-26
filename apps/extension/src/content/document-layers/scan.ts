// Pure DOM viewport dialog and layer occlusion scanning (`document-layers/`).
// Lives as a leaf under `content/` so both `environment-view/` and
// `extraction/` can hit-test covering layers without creating an import cycle.

import { isExtensionUiNode } from "../picker-host";
import { activeSelectorMemo, deepElementFromPoint, type SelectorMemo } from "../selector";
import { composedContains, composedParent } from "../shadow-dom";

export type LayerScanResult = {
  readonly dialogs: readonly Element[];
  readonly blockerByVictim: ReadonlyMap<Element, Element>;
  readonly victimsByBlocker: ReadonlyMap<Element, readonly Element[]>;
};

type ClipBox = { left: number; top: number; right: number; bottom: number };
type ClipEntry = { readonly box: ClipBox | null; readonly fixed: boolean };
type ViewportInfo = { width: number; height: number; scrollX: number; scrollY: number };
type CoveringCandidate = { readonly el: Element; readonly rect: DOMRect };

type LayerCaptureMemo = {
  readonly viewports: WeakMap<Document, ViewportInfo | null>;
  rects: WeakMap<Element, DOMRect>;
  readonly offscreen: WeakMap<Element, boolean>;
};

const layerCaptureMemos = new WeakMap<SelectorMemo, LayerCaptureMemo>();

function activeLayerMemo(sharedRects?: WeakMap<Element, DOMRect>): LayerCaptureMemo | undefined {
  const selMemo = activeSelectorMemo();
  if (!selMemo) return undefined;
  let memo = layerCaptureMemos.get(selMemo);
  if (!memo) {
    memo = { viewports: new WeakMap(), rects: sharedRects ?? new WeakMap(), offscreen: new WeakMap() };
    layerCaptureMemos.set(selMemo, memo);
  } else if (sharedRects && memo.rects !== sharedRects) {
    memo.rects = sharedRects;
  }
  return memo;
}

function cachedRect(
  element: Element,
  memo: LayerCaptureMemo | undefined,
  sharedRects?: WeakMap<Element, DOMRect>
): DOMRect | undefined {
  if (typeof element.getBoundingClientRect !== "function") return undefined;
  const store = sharedRects ?? memo?.rects;
  const cached = store?.get(element);
  if (cached !== undefined) return cached;
  const rect = element.getBoundingClientRect();
  store?.set(element, rect);
  if (memo && store !== memo.rects) memo.rects.set(element, rect);
  return rect;
}

const CHROME_LANDMARK_TAGS = new Set(["header", "nav", "footer"]);
const CHROME_LANDMARK_ROLES = new Set(["banner", "navigation", "contentinfo", "search"]);
const NON_OVERLAY_CONTENT_TAGS = new Set(["a", "button", "p", "span", "li", "h1", "h2", "h3", "h4", "h5", "h6", "label", "img"]);
const BACKDROP_CONTAINER_TAGS = new Set(["div", "section", "aside"]);
const INTERACTIVE_CHILD_SELECTOR = 'a[href],button,input,select,textarea,h1,h2,h3,h4,h5,h6';

/** Scans open dialogs and live viewport covering layers via clipped center hit-testing. */
export function scanDocumentLayers(
  renderedElements: readonly Element[],
  isControlEl: (el: Element) => boolean,
  doc: Document,
  rects?: WeakMap<Element, DOMRect>
): LayerScanResult {
  const dialogs: Element[] = [];
  for (const element of renderedElements) {
    if (isOpenDialogElement(element)) dialogs.push(element);
  }

  const blockerByVictim = new Map<Element, Element>();
  const victimsMap = new Map<Element, Element[]>();
  const memo = activeLayerMemo(rects);

  const view = resolveViewport(doc, memo);
  if (view && typeof doc.elementFromPoint === "function") {
    const pinnedCache = new Map<Element, boolean>();
    const coveringCandidates = collectCoveringCandidates(renderedElements, view, doc, memo, pinnedCache, rects);
    if (coveringCandidates.length > 0) {
      const clips = new Map<Element, ClipEntry>();
      for (const candidate of renderedElements) {
        if (!isControlEl(candidate)) continue;
        if (isOffscreenOrClipped(candidate, doc, rects)) continue;
        const rect = cachedRect(candidate, memo, rects);
        if (!rect || !(rect.width > 0) || !(rect.height > 0)) continue;
        if (rect.right <= 0 || rect.bottom <= 0 || rect.left >= view.width || rect.top >= view.height) continue;
        if (!hasOverlappingCover(candidate, rect, coveringCandidates)) continue;
        if (hasZeroOpacity(candidate)) continue;
        const point = clippedHitPoint(candidate, rect, clips, view, memo, rects);
        if (!point) continue;
        if (!hasPointInCover(candidate, point, coveringCandidates)) continue;
        const hit = deepElementFromPoint(point.x, point.y);
        if (!hit || hit === candidate || isExtensionUiNode(hit)) continue;
        if (composedContains(candidate, hit) || composedContains(hit, candidate)) continue;
        const blocker = overlayRoot(hit, candidate, doc);
        if (escapedByScrolling(candidate, blocker, doc, view, memo, pinnedCache, rects)) continue;
        blockerByVictim.set(candidate, blocker);
        const bucket = victimsMap.get(blocker) ?? [];
        bucket.push(candidate);
        victimsMap.set(blocker, bucket);
      }

      // Filter out non-blocking chrome bars and incidental overlaps from ordinary page content.
      for (const [blocker, victims] of [...victimsMap.entries()]) {
        if (isBlockingLayer(blocker, victims, view, doc, memo, pinnedCache, rects)) continue;
        victimsMap.delete(blocker);
        for (const victim of victims) {
          if (blockerByVictim.get(victim) === blocker) blockerByVictim.delete(victim);
        }
      }
    }
  }

  return { dialogs, blockerByVictim, victimsByBlocker: victimsMap };
}

/**
 * True when an element is visually hidden via screen-reader clipping (`sr-only`)
 * or positioned permanently outside the scrollable viewport origin (such as off-screen
 * skip links). Zero-sized stub rects in unit harnesses are left untouched.
 */
export function isOffscreenOrClipped(
  element: Element,
  doc: Document,
  rects?: WeakMap<Element, DOMRect>
): boolean {
  const memo = activeLayerMemo(rects);
  const cached = memo?.offscreen.get(element);
  if (cached !== undefined) return cached;
  const result = computeOffscreenOrClipped(element, doc, memo, rects);
  memo?.offscreen.set(element, result);
  return result;
}

function computeOffscreenOrClipped(
  element: Element,
  doc: Document,
  memo: LayerCaptureMemo | undefined,
  rects?: WeakMap<Element, DOMRect>
): boolean {
  const rect = cachedRect(element, memo, rects);
  if (!rect) return false;
  const hasStyle = typeof getComputedStyle === "function";
  const style = hasStyle ? getComputedStyle(element) : undefined;
  if (style && isClippedHidden(style, rect)) return true;
  if (!(rect.width > 0 && rect.height > 0)) return false;

  const view = resolveViewport(doc, memo);
  if (!view) return false;
  if (style?.position === "fixed") {
    return rect.right <= 0 || rect.bottom <= 0 || rect.left >= view.width || rect.top >= view.height;
  }
  const docRight = rect.right + view.scrollX;
  const docBottom = rect.bottom + view.scrollY;
  return docRight <= 0 || docBottom <= 0;
}

/** True when `element` is an open dialog (`<dialog open>`, `role="dialog"|"alertdialog"`, or `aria-modal="true"`). */
export function isOpenDialogElement(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (tag === "dialog") {
    return element.hasAttribute("open") || (element as Element & { open?: unknown }).open === true;
  }
  const role = element.getAttribute("role")?.trim().toLowerCase().split(/\s+/u)[0];
  if (role === "dialog" || role === "alertdialog") return true;
  return element.getAttribute("aria-modal")?.trim().toLowerCase() === "true";
}

/** True when `element` is a modal dialog (`aria-modal="true"` or `:modal`). */
export function isModalDialog(element: Element): boolean {
  if (element.getAttribute("aria-modal")?.trim().toLowerCase() === "true") return true;
  try {
    return typeof element.matches === "function" && element.matches(":modal");
  } catch {
    return false;
  }
}

function resolveViewport(doc: Document, memo?: LayerCaptureMemo): ViewportInfo | undefined {
  const cached = memo?.viewports.get(doc);
  if (cached !== undefined) return cached ?? undefined;
  const defaultView = doc.defaultView as (Window & Partial<ViewportInfo>) | null;
  const globalWin = typeof window !== "undefined" ? window : undefined;
  const width = defaultView?.innerWidth ?? globalWin?.innerWidth ?? 0;
  const height = defaultView?.innerHeight ?? globalWin?.innerHeight ?? 0;
  const result = !(width > 0) || !(height > 0)
    ? null
    : {
        width,
        height,
        scrollX: defaultView?.scrollX ?? globalWin?.scrollX ?? 0,
        scrollY: defaultView?.scrollY ?? globalWin?.scrollY ?? 0
      };
  memo?.viewports.set(doc, result);
  return result ?? undefined;
}

function clippedHitPoint(
  element: Element,
  rect: DOMRect,
  clips: Map<Element, ClipEntry>,
  view: ViewportInfo,
  memo: LayerCaptureMemo | undefined,
  rects?: WeakMap<Element, DOMRect>
): { x: number; y: number } | undefined {
  let left = Math.max(0, rect.left);
  let top = Math.max(0, rect.top);
  let right = Math.min(view.width, rect.right);
  let bottom = Math.min(view.height, rect.bottom);
  if (right - left <= 0 || bottom - top <= 0) return undefined;
  for (const box of clippingAncestors(element, clips, memo, rects)) {
    left = Math.max(left, box.left);
    top = Math.max(top, box.top);
    right = Math.min(right, box.right);
    bottom = Math.min(bottom, box.bottom);
    if (right - left <= 0 || bottom - top <= 0) return undefined;
  }
  return { x: left + (right - left) / 2, y: top + (bottom - top) / 2 };
}

function clippingAncestors(
  element: Element,
  clips: Map<Element, ClipEntry>,
  memo: LayerCaptureMemo | undefined,
  rects?: WeakMap<Element, DOMRect>
): ClipBox[] {
  if (typeof getComputedStyle !== "function") return [];
  const boxes: ClipBox[] = [];
  for (let current = composedParent(element); current; current = composedParent(current)) {
    const tag = current.tagName.toLowerCase();
    if (tag === "html" || tag === "body") break;
    let entry = clips.get(current);
    if (entry === undefined) {
      const style = getComputedStyle(current);
      const clipsAxis = (value: string | undefined): boolean =>
        value === "hidden" || value === "scroll" || value === "auto" || value === "clip";
      let box: ClipBox | null = null;
      if (clipsAxis(style.overflowX) || clipsAxis(style.overflowY)) {
        const rect = cachedRect(current, memo, rects) ?? current.getBoundingClientRect();
        box = { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
      }
      entry = { box, fixed: style.position === "fixed" };
      clips.set(current, entry);
    }
    if (entry.box) boxes.push(entry.box);
    if (entry.fixed) break;
  }
  return boxes;
}

function collectCoveringCandidates(
  renderedElements: readonly Element[],
  view: ViewportInfo,
  doc: Document,
  memo: LayerCaptureMemo | undefined,
  pinnedCache: Map<Element, boolean>,
  rects?: WeakMap<Element, DOMRect>
): CoveringCandidate[] {
  const candidates: CoveringCandidate[] = [];
  const viewportArea = view.width * view.height;
  for (const element of renderedElements) {
    const tag = element.tagName.toLowerCase();
    if (tag === "html" || tag === "body") continue;
    const isDialog = isOpenDialogElement(element);
    if (!isDialog && hasZeroOpacity(element)) continue;
    const rect = cachedRect(element, memo, rects);
    if (!rect || !(rect.width > 0) || !(rect.height > 0)) continue;
    if (rect.right <= 0 || rect.bottom <= 0 || rect.left >= view.width || rect.top >= view.height) continue;
    if (isDialog) {
      candidates.push({ el: element, rect });
      continue;
    }
    const role = element.getAttribute("role")?.trim().toLowerCase().split(/\s+/u)[0];
    const isChromeLandmark = CHROME_LANDMARK_TAGS.has(tag) || (role !== undefined && CHROME_LANDMARK_ROLES.has(role));
    if (isChromeLandmark) continue;
    const coversCenter = rect.left <= view.width / 2
      && rect.right >= view.width / 2
      && rect.top <= view.height / 2
      && rect.bottom >= view.height / 2;
    const pinned = isPinned(element, doc, pinnedCache);
    if (pinned) {
      // Thin fixed top bars are never blocking in `isBlockingLayer` (unless they contain a dialog, caught via `isDialog`).
      if (isThinTopBar(rect, view, coversCenter)) continue;
      candidates.push({ el: element, rect });
      continue;
    }
    if (coversCenter && !NON_OVERLAY_CONTENT_TAGS.has(tag)) {
      const isLarge = viewportArea > 0 && rect.width * rect.height >= viewportArea * 0.25;
      if (isLarge || hasRaisedZIndex(element)) {
        candidates.push({ el: element, rect });
        continue;
      }
    }
    if (isBackdropCandidate(element, tag, rect)) {
      candidates.push({ el: element, rect });
    }
  }
  return candidates;
}

function hasOverlappingCover(candidate: Element, rect: DOMRect, covers: readonly CoveringCandidate[]): boolean {
  for (let i = 0; i < covers.length; i += 1) {
    const cover = covers[i]!;
    if (!(rect.left < cover.rect.right && rect.right > cover.rect.left && rect.top < cover.rect.bottom && rect.bottom > cover.rect.top)) {
      continue;
    }
    if (composedContains(cover.el, candidate) || composedContains(candidate, cover.el)) continue;
    return true;
  }
  return false;
}

function hasPointInCover(candidate: Element, point: { x: number; y: number }, covers: readonly CoveringCandidate[]): boolean {
  for (let i = 0; i < covers.length; i += 1) {
    const cover = covers[i]!;
    if (!(point.x >= cover.rect.left && point.x <= cover.rect.right && point.y >= cover.rect.top && point.y <= cover.rect.bottom)) {
      continue;
    }
    if (composedContains(cover.el, candidate) || composedContains(candidate, cover.el)) continue;
    return true;
  }
  return false;
}

function isThinTopBar(rect: ClipBox, view: ViewportInfo, coversCenter: boolean): boolean {
  if (coversCenter) return false;
  const height = rect.bottom - rect.top;
  const edgeBand = view.height * 0.25;
  return height > 0 && height <= edgeBand && rect.top <= 4 && rect.bottom <= edgeBand + 4;
}

function isBackdropCandidate(element: Element, tag: string, rect: DOMRect): boolean {
  if (!BACKDROP_CONTAINER_TAGS.has(tag) || rect.width < 80 || rect.height < 80) return false;
  const hasControls = typeof element.querySelector === "function"
    ? element.querySelector(INTERACTIVE_CHILD_SELECTOR) !== null
    : (element.children?.length ?? 0) > 0;
  if (hasControls) return false;
  return !hasNonWhitespaceText(element);
}

function hasNonWhitespaceText(element: Element): boolean {
  const nodes = element.childNodes;
  if (!nodes || nodes.length === 0) return (element.textContent ?? "").trim().length > 0;
  const stack: Node[] = [];
  for (let i = 0; i < nodes.length; i += 1) stack.push(nodes[i]!);
  while (stack.length > 0) {
    const node = stack.pop()!;
    if (node.nodeType === 3) {
      if ((node.nodeValue ?? "").trim().length > 0) return true;
      continue;
    }
    const children = node.childNodes;
    if (children && children.length > 0) {
      for (let i = 0; i < children.length; i += 1) stack.push(children[i]!);
    }
  }
  return false;
}

function escapedByScrolling(
  candidate: Element,
  blocker: Element,
  doc: Document,
  view: ViewportInfo,
  memo: LayerCaptureMemo | undefined,
  pinnedCache: Map<Element, boolean>,
  rects?: WeakMap<Element, DOMRect>
): boolean {
  if (!isPinned(blocker, doc, pinnedCache) || isPinned(candidate, doc, pinnedCache)) return false;
  const scroller = doc.scrollingElement ?? doc.documentElement;
  const scrollHeight = scroller?.scrollHeight ?? view.height;
  const rect = cachedRect(candidate, memo, rects) ?? candidate.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const centerY = rect.top + view.scrollY + rect.height / 2;
  const maxScroll = Math.max(0, scrollHeight - view.height);
  const scrollTo = Math.min(Math.max(centerY - view.height / 2, 0), maxScroll);
  const y = centerY - scrollTo;
  const cover = cachedRect(blocker, memo, rects) ?? blocker.getBoundingClientRect();
  return !(x >= cover.left && x <= cover.right && y >= cover.top && y <= cover.bottom);
}

function isPinned(element: Element, doc: Document, cache?: Map<Element, boolean>): boolean {
  if (typeof getComputedStyle !== "function") return false;
  if (!element || element === doc.body || element === doc.documentElement) return false;
  const cached = cache?.get(element);
  if (cached !== undefined) return cached;
  const pos = getComputedStyle(element).position;
  const result = pos === "fixed" || pos === "sticky"
    ? true
    : (() => {
        const parent = composedParent(element);
        return parent ? isPinned(parent, doc, cache) : false;
      })();
  cache?.set(element, result);
  return result;
}

function overlayRoot(hit: Element, candidate: Element, doc: Document): Element {
  let root = hit;
  for (;;) {
    const parent = composedParent(root);
    if (!parent || parent === doc.documentElement || parent === doc.body) break;
    if (composedContains(parent, candidate)) break;
    root = parent;
  }
  return root;
}

function isBlockingLayer(
  blocker: Element,
  victims: readonly Element[],
  view: ViewportInfo,
  doc: Document,
  memo: LayerCaptureMemo | undefined,
  pinnedCache: Map<Element, boolean>,
  rects?: WeakMap<Element, DOMRect>
): boolean {
  if (isOpenDialogElement(blocker)) return true;
  if (typeof blocker.querySelector === "function" && blocker.querySelector("dialog[open],[role='dialog'],[role='alertdialog'],[aria-modal='true']") !== null) {
    return true;
  }
  const tag = blocker.tagName.toLowerCase();
  const role = blocker.getAttribute("role")?.trim().toLowerCase().split(/\s+/u)[0];
  const isChromeLandmark = CHROME_LANDMARK_TAGS.has(tag) || (role !== undefined && CHROME_LANDMARK_ROLES.has(role));
  const rect = cachedRect(blocker, memo, rects);
  const coversCenter = rect !== undefined
    && rect.left <= view.width / 2
    && rect.right >= view.width / 2
    && rect.top <= view.height / 2
    && rect.bottom >= view.height / 2;
  const blockerArea = rect !== undefined ? Math.max(0, rect.width) * Math.max(0, rect.height) : 0;
  const viewportArea = view.width * view.height;
  const isLarge = viewportArea > 0 && blockerArea >= viewportArea * 0.25;
  const pinned = isPinned(blocker, doc, pinnedCache);

  if (pinned && !isChromeLandmark) {
    // Exclude thin top/bottom navigation or announcement bars that do not cover the center of the page.
    if (rect !== undefined && isThinEdgeBar(rect, victims, view, coversCenter)) return false;
    return true;
  }

  if (coversCenter && !NON_OVERLAY_CONTENT_TAGS.has(tag) && !isChromeLandmark) {
    if (pinned || isLarge || hasRaisedZIndex(blocker)) return true;
  }

  // Empty backdrop/scrim containers (`div.scrim`) covering controls are genuine overlays even without dialog ARIA.
  if (rect !== undefined && isBackdropCandidate(blocker, tag, rect) && !isChromeLandmark) {
    return true;
  }

  return false;
}

function isThinEdgeBar(rect: ClipBox & { width?: number; height?: number }, victims: readonly Element[], view: ViewportInfo, coversCenter: boolean): boolean {
  if (coversCenter) return false;
  const height = rect.bottom - rect.top;
  const edgeBand = view.height * 0.25;
  if (!(height > 0 && height <= edgeBand)) return false;
  const atTop = rect.top <= 4 && rect.bottom <= edgeBand + 4;
  if (atTop) return true;
  const atBottom = rect.bottom >= view.height - 4 && rect.top >= view.height - edgeBand - 4;
  return atBottom && victims.length < 2;
}

function hasRaisedZIndex(element: Element): boolean {
  if (typeof getComputedStyle !== "function") return false;
  const raw = getComputedStyle(element).zIndex;
  const parsed = Number.parseInt(raw ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0;
}

function hasZeroOpacity(element: Element): boolean {
  if (typeof getComputedStyle !== "function") return false;
  const raw = getComputedStyle(element).opacity;
  return raw !== undefined && raw !== "" && Number(raw) === 0;
}

function isClippedHidden(style: CSSStyleDeclaration, rect: DOMRect): boolean {
  const rawClip = style.clip;
  if (rawClip && rawClip !== "auto") {
    const clip = rawClip.replace(/\s+/gu, " ").trim().toLowerCase();
    if (clip === "rect(0px, 0px, 0px, 0px)" || clip === "rect(0, 0, 0, 0)" || clip === "rect(1px, 1px, 1px, 1px)") {
      return true;
    }
  }
  const rawClipPath = style.clipPath;
  if (rawClipPath && rawClipPath !== "none") {
    const clipPath = rawClipPath.replace(/\s+/gu, " ").trim().toLowerCase();
    if (/^inset\(\s*(?:5\d|[6-9]\d|100)%/u.test(clipPath)) {
      return true;
    }
  }
  if (rect.width > 0 && rect.height > 0 && rect.width <= 2 && rect.height <= 2) {
    const overflow = style.overflow ?? "";
    if (overflow === "hidden" || overflow === "clip" || style.overflowX === "hidden" || style.overflowY === "hidden") {
      return true;
    }
  }
  return false;
}
