import { layerKind, wayOutIntent } from "../action-runtime/interference";
import { frontLayerTest } from "../evidence";
import { isExtensionUiNode } from "../picker-host";
import { deepElementFromPoint } from "../selector";
import { composedContains, composedParent, shadowHostsOf } from "../shadow-dom";
import { accessibleNameFor } from "./identity-readers";
import { isField, writtenRole } from "./roles";

export type LayerFlags = {
  readonly wayOut?: boolean;
  readonly offer?: boolean;
};

export type FrontLayerPredicate = (element: Element) => boolean;

/** Allocates a per-capture `frontLayerTest()` predicate when `getComputedStyle` is available. */
export function createFrontLayerPredicate(): FrontLayerPredicate | undefined {
  return typeof getComputedStyle === "function" ? frontLayerTest() : undefined;
}

type ClipBox = { left: number; top: number; right: number; bottom: number };

export type LayerScanResult = {
  readonly dialogs: readonly Element[];
  readonly blockerByVictim: ReadonlyMap<Element, Element>;
  readonly victimsByBlocker: ReadonlyMap<Element, readonly Element[]>;
};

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
  }

  return { dialogs, blockerByVictim, victimsByBlocker: victimsMap };
}

/** True when `element` is an open dialog (`<dialog open>`, `role="dialog"|"alertdialog"`, or `aria-modal="true"`). */
export function isOpenDialogElement(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (tag === "dialog") {
    return element.hasAttribute("open") || (element as Element & { open?: unknown }).open === true;
  }
  const role = writtenRole(element);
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

/** Layer attribute string (`"dialog"`, `"consent"`, `"rate_limit"`, `"robot_check"`, or `"layer"`). */
export function layerAttributeFor(element: Element, isBlocker: boolean): string | undefined {
  if (isOpenDialogElement(element)) return "dialog";
  if (!isBlocker) return undefined;
  return layerKind(element) ?? "layer";
}

/**
 * Computes G24 client-side `wayOut` and `offer` flags for an interactive control
 * standing inside an interrupting dialog or overlay layer.
 */
export function layerFlagsFor(
  element: Element,
  isControlEl: boolean,
  victimsByBlocker: ReadonlyMap<Element, readonly Element[]>,
  frontLayer?: FrontLayerPredicate
): LayerFlags | undefined {
  if (!isControlEl || isField(element)) return undefined;
  const enclosingLayer = findEnclosingInterruptingLayer(element, victimsByBlocker, frontLayer);
  if (!enclosingLayer) return undefined;
  const intent = wayOutIntent(enclosingLayer, element);
  if (intent === "dismiss") return { wayOut: true };
  if (intent === "accept") return { offer: true };
  return undefined;
}

/** Builds a concise summary line for open dialogs in `view.context.dialog`. */
export function summarizeDialogs(dialogs: readonly Element[]): string | undefined {
  if (dialogs.length === 0) return undefined;
  const parts = dialogs.map((dlg) => {
    const label = accessibleNameFor(dlg);
    const kind = layerKind(dlg);
    const modal = isModalDialog(dlg) ? "modal" : undefined;
    const pieces = [label ? JSON.stringify(label) : "dialog", modal, kind].filter(Boolean);
    return pieces.join(" ");
  });
  return parts.join(" · ");
}

/** Builds a concise summary line for viewport covering blockers in `view.context.covering`. */
export function summarizeCovering(victimsByBlocker: ReadonlyMap<Element, readonly Element[]>): string | undefined {
  if (victimsByBlocker.size === 0) return undefined;
  let total = 0;
  const labels: string[] = [];
  for (const [blocker, victims] of victimsByBlocker) {
    total += victims.length;
    const kind = layerAttributeFor(blocker, true) ?? "layer";
    const name = accessibleNameFor(blocker);
    labels.push(name ? `${kind} ${JSON.stringify(name)} (${victims.length})` : `${kind} (${victims.length})`);
  }
  return `${victimsByBlocker.size} layer${victimsByBlocker.size > 1 ? "s" : ""} covering ${total} control${total > 1 ? "s" : ""}: ${labels.join(", ")}`;
}

function findEnclosingInterruptingLayer(
  element: Element,
  victimsByBlocker: ReadonlyMap<Element, readonly Element[]>,
  frontLayer?: FrontLayerPredicate
): Element | undefined {
  const inFront = frontLayer ?? createFrontLayerPredicate();
  for (let current: Element | null = element; current; current = composedParent(current)) {
    const tag = current.tagName.toLowerCase();
    if (tag === "html" || tag === "body") break;
    if (isOpenDialogElement(current) || victimsByBlocker.has(current)) return current;
    if (inFront?.(current) && layerKind(current) !== undefined) return current;
  }
  for (const host of shadowHostsOf(element)) {
    if (isOpenDialogElement(host) || victimsByBlocker.has(host)) return host;
    if (inFront?.(host) && layerKind(host) !== undefined) return host;
  }
  return undefined;
}

type ViewportInfo = { width: number; height: number; scrollX: number; scrollY: number };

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
