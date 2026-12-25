// Pure DOM viewport dialog and layer occlusion scanning (`document-layers/`).
// Lives as a leaf under `content/` so both `environment-view/` and
// `extraction/` can hit-test covering layers without creating an import cycle.

import { isExtensionUiNode } from "../picker-host";
import { deepElementFromPoint } from "../selector";
import { composedContains, composedParent } from "../shadow-dom";

export type LayerScanResult = {
  readonly dialogs: readonly Element[];
  readonly blockerByVictim: ReadonlyMap<Element, Element>;
  readonly victimsByBlocker: ReadonlyMap<Element, readonly Element[]>;
};

type ClipBox = { left: number; top: number; right: number; bottom: number };
type ViewportInfo = { width: number; height: number; scrollX: number; scrollY: number };

const CHROME_LANDMARK_TAGS = new Set(["header", "nav", "footer"]);
const CHROME_LANDMARK_ROLES = new Set(["banner", "navigation", "contentinfo", "search"]);
const NON_OVERLAY_CONTENT_TAGS = new Set(["a", "button", "p", "span", "li", "h1", "h2", "h3", "h4", "h5", "h6", "label", "img"]);
const BACKDROP_CONTAINER_TAGS = new Set(["div", "section", "aside"]);
const INTERACTIVE_CHILD_SELECTOR = 'a[href],button,input,select,textarea,h1,h2,h3,h4,h5,h6';

/** Scans open dialogs and live viewport covering layers via clipped center hit-testing. */
export function scanDocumentLayers(
  renderedElements: readonly Element[],
  isControlEl: (el: Element) => boolean,
  doc: Document
): LayerScanResult {
  const dialogs: Element[] = [];
  for (const element of renderedElements) {
    if (isOpenDialogElement(element)) dialogs.push(element);
  }

  const blockerByVictim = new Map<Element, Element>();
  const victimsMap = new Map<Element, Element[]>();

  const view = resolveViewport(doc);
  if (view && typeof doc.elementFromPoint === "function") {
    const clips = new Map<Element, ClipBox | null>();
    for (const candidate of renderedElements) {
      if (!isControlEl(candidate)) continue;
      if (isOffscreenOrClipped(candidate, doc) || hasZeroOpacity(candidate)) continue;
      const point = clippedHitPoint(candidate, clips, view);
      if (!point) continue;
      const hit = deepElementFromPoint(point.x, point.y);
      if (!hit || hit === candidate || isExtensionUiNode(hit)) continue;
      if (composedContains(candidate, hit) || composedContains(hit, candidate)) continue;
      const blocker = overlayRoot(hit, candidate, doc);
      if (escapedByScrolling(candidate, blocker, doc, view)) continue;
      blockerByVictim.set(candidate, blocker);
      const bucket = victimsMap.get(blocker) ?? [];
      bucket.push(candidate);
      victimsMap.set(blocker, bucket);
    }

    // Filter out non-blocking chrome bars and incidental overlaps from ordinary page content.
    for (const [blocker, victims] of [...victimsMap.entries()]) {
      if (isBlockingLayer(blocker, victims, view, doc)) continue;
      victimsMap.delete(blocker);
      for (const victim of victims) {
        if (blockerByVictim.get(victim) === blocker) blockerByVictim.delete(victim);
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
export function isOffscreenOrClipped(element: Element, doc: Document): boolean {
  if (typeof element.getBoundingClientRect !== "function") return false;
  const rect = element.getBoundingClientRect();
  const hasStyle = typeof getComputedStyle === "function";
  const style = hasStyle ? getComputedStyle(element) : undefined;
  if (style && isClippedHidden(style, rect)) return true;
  if (!(rect.width > 0 && rect.height > 0)) return false;

  const view = resolveViewport(doc);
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

function resolveViewport(doc: Document): ViewportInfo | undefined {
  const defaultView = doc.defaultView as (Window & Partial<ViewportInfo>) | null;
  const globalWin = typeof window !== "undefined" ? window : undefined;
  const width = defaultView?.innerWidth ?? globalWin?.innerWidth ?? 0;
  const height = defaultView?.innerHeight ?? globalWin?.innerHeight ?? 0;
  if (!(width > 0) || !(height > 0)) return undefined;
  return {
    width,
    height,
    scrollX: defaultView?.scrollX ?? globalWin?.scrollX ?? 0,
    scrollY: defaultView?.scrollY ?? globalWin?.scrollY ?? 0
  };
}

function clippedHitPoint(
  element: Element,
  clips: Map<Element, ClipBox | null>,
  view: ViewportInfo
): { x: number; y: number } | undefined {
  if (typeof element.getBoundingClientRect !== "function") return undefined;
  const rect = element.getBoundingClientRect();
  if (!(rect.width > 0) || !(rect.height > 0)) return undefined;
  let left = Math.max(0, rect.left);
  let top = Math.max(0, rect.top);
  let right = Math.min(view.width, rect.right);
  let bottom = Math.min(view.height, rect.bottom);
  for (const box of clippingAncestors(element, clips)) {
    left = Math.max(left, box.left);
    top = Math.max(top, box.top);
    right = Math.min(right, box.right);
    bottom = Math.min(bottom, box.bottom);
  }
  if (right - left <= 0 || bottom - top <= 0) return undefined;
  return { x: left + (right - left) / 2, y: top + (bottom - top) / 2 };
}

function clippingAncestors(element: Element, clips: Map<Element, ClipBox | null>): ClipBox[] {
  if (typeof getComputedStyle !== "function") return [];
  const boxes: ClipBox[] = [];
  for (let current = composedParent(element); current; current = composedParent(current)) {
    const tag = current.tagName.toLowerCase();
    if (tag === "html" || tag === "body") break;
    const style = getComputedStyle(current);
    let clip = clips.get(current);
    if (clip === undefined) {
      const clipsAxis = (value: string | undefined): boolean =>
        value === "hidden" || value === "scroll" || value === "auto" || value === "clip";
      if (clipsAxis(style.overflowX) || clipsAxis(style.overflowY)) {
        const rect = current.getBoundingClientRect();
        clip = { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
      } else {
        clip = null;
      }
      clips.set(current, clip);
      if (style.position === "fixed") {
        if (clip) boxes.push(clip);
        break;
      }
    }
    if (clip) boxes.push(clip);
  }
  return boxes;
}

function escapedByScrolling(candidate: Element, blocker: Element, doc: Document, view: ViewportInfo): boolean {
  if (!isPinned(blocker, doc) || isPinned(candidate, doc)) return false;
  const scroller = doc.scrollingElement ?? doc.documentElement;
  const scrollHeight = scroller?.scrollHeight ?? view.height;
  const rect = candidate.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const centerY = rect.top + view.scrollY + rect.height / 2;
  const maxScroll = Math.max(0, scrollHeight - view.height);
  const scrollTo = Math.min(Math.max(centerY - view.height / 2, 0), maxScroll);
  const y = centerY - scrollTo;
  const cover = blocker.getBoundingClientRect();
  return !(x >= cover.left && x <= cover.right && y >= cover.top && y <= cover.bottom);
}

function isPinned(element: Element, doc: Document): boolean {
  if (typeof getComputedStyle !== "function") return false;
  for (let current: Element | null = element; current && current !== doc.body && current !== doc.documentElement; current = composedParent(current)) {
    const pos = getComputedStyle(current).position;
    if (pos === "fixed" || pos === "sticky") return true;
  }
  return false;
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
  doc: Document
): boolean {
  if (isOpenDialogElement(blocker)) return true;
  if (typeof blocker.querySelector === "function" && blocker.querySelector("dialog[open],[role='dialog'],[role='alertdialog'],[aria-modal='true']") !== null) {
    return true;
  }
  const tag = blocker.tagName.toLowerCase();
  const role = blocker.getAttribute("role")?.trim().toLowerCase().split(/\s+/u)[0];
  const isChromeLandmark = CHROME_LANDMARK_TAGS.has(tag) || (role !== undefined && CHROME_LANDMARK_ROLES.has(role));
  const rect = typeof blocker.getBoundingClientRect === "function" ? blocker.getBoundingClientRect() : undefined;
  const coversCenter = rect !== undefined
    && rect.left <= view.width / 2
    && rect.right >= view.width / 2
    && rect.top <= view.height / 2
    && rect.bottom >= view.height / 2;
  const blockerArea = rect !== undefined ? Math.max(0, rect.width) * Math.max(0, rect.height) : 0;
  const viewportArea = view.width * view.height;
  const isLarge = viewportArea > 0 && blockerArea >= viewportArea * 0.25;
  const pinned = isPinned(blocker, doc);

  if (pinned && !isChromeLandmark) {
    // Exclude thin top/bottom navigation or announcement bars that do not cover the center of the page.
    if (rect !== undefined && isThinEdgeBar(rect, victims, view, coversCenter)) return false;
    return true;
  }

  if (coversCenter && !NON_OVERLAY_CONTENT_TAGS.has(tag) && !isChromeLandmark) {
    if (pinned || isLarge || hasRaisedZIndex(blocker)) return true;
  }

  // Empty backdrop/scrim containers (`div.scrim`) covering controls are genuine overlays even without dialog ARIA.
  if (BACKDROP_CONTAINER_TAGS.has(tag) && !isChromeLandmark && rect !== undefined && rect.width >= 80 && rect.height >= 80) {
    const hasText = (blocker.textContent ?? "").trim().length > 0;
    const hasControls = typeof blocker.querySelector === "function"
      ? blocker.querySelector(INTERACTIVE_CHILD_SELECTOR) !== null
      : (blocker.children?.length ?? 0) > 0;
    if (!hasText && !hasControls) return true;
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
  const clip = (style.clip ?? "").replace(/\s+/gu, " ").trim().toLowerCase();
  const clipPath = (style.clipPath ?? "").replace(/\s+/gu, " ").trim().toLowerCase();
  if (clip === "rect(0px, 0px, 0px, 0px)" || clip === "rect(0, 0, 0, 0)" || clip === "rect(1px, 1px, 1px, 1px)") {
    return true;
  }
  if (/^inset\(\s*(?:5\d|[6-9]\d|100)%/u.test(clipPath)) {
    return true;
  }
  if (rect.width > 0 && rect.height > 0 && rect.width <= 2 && rect.height <= 2) {
    const overflow = style.overflow ?? "";
    if (overflow === "hidden" || overflow === "clip" || style.overflowX === "hidden" || style.overflowY === "hidden") {
      return true;
    }
  }
  return false;
}
