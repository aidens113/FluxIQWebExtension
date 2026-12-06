// Whether an element is on screen in the sense a loading signal needs: an
// indicator or a busy region that is hidden, transparent or takes no space
// tells a reader nothing, so it is not evidence that the page is working.
// Shared by the snapshot's loading evidence (`loading.ts`) and, through the
// busy-region rule (`busy-region.ts`), by the in-place effect watch.

import { composedClosest, composedParent } from "../shadow-dom";

/** On screen in the sense that matters here: rendered, not hidden, and occupying space. */
export function isPainted(element: Element): boolean {
  if (composedClosest(element, "[hidden],[aria-hidden='true']")) return false;
  return hasVisibleBox(element);
}

/**
 * Visually rendered on screen even when marked `aria-hidden="true"`, as
 * decorative loading skeletons and spinners routinely are. Still excludes
 * `[hidden]` subtrees, hidden/zero-opacity/collapsed-overflow ancestors,
 * screen-reader-only 1px clipped boxes, and zero-area boxes.
 */
export function isVisuallyPainted(element: Element): boolean {
  if (composedClosest(element, "[hidden]")) return false;
  return hasVisibleBox(element);
}

/**
 * Visually painted and intersecting the current viewport when viewport bounds
 * are available. Off-viewport infinite-scroll spinners and below-the-fold lazy
 * loaders stay in the DOM indefinitely until scrolled into view, so they must
 * not hold the current view in a permanent loading state.
 */
export function isVisuallyPaintedInViewport(element: Element): boolean {
  if (!isVisuallyPainted(element)) return false;
  const rect = element.getBoundingClientRect();
  if (
    typeof window === "undefined" ||
    !(window.innerWidth > 0 && window.innerHeight > 0) ||
    typeof rect.top !== "number" ||
    typeof rect.bottom !== "number" ||
    typeof rect.left !== "number" ||
    typeof rect.right !== "number"
  ) {
    return true;
  }
  return rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth;
}

function hasVisibleBox(element: Element): boolean {
  const style = getComputedStyle(element);
  if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return false;
  const rect = element.getBoundingClientRect();
  if (!(rect.width >= 1 && rect.height >= 1)) return false;
  if (typeof rect.right === "number" && rect.right <= 0) return false;
  if (typeof rect.bottom === "number" && rect.bottom <= 0) return false;
  if (isScreenReaderClipped(style, rect)) return false;
  return !hasHiddenAncestor(element);
}

function isScreenReaderClipped(style: CSSStyleDeclaration, rect: DOMRect): boolean {
  if (rect.width > 2 || rect.height > 2) return false;
  const overflow = style.overflow ?? "";
  const clip = style.clip ?? "";
  const clipPath = style.clipPath ?? "";
  return (
    overflow === "hidden" ||
    overflow === "clip" ||
    clip === "rect(0px, 0px, 0px, 0px)" ||
    clip === "rect(1px, 1px, 1px, 1px)" ||
    clipPath.includes("inset(50%)")
  );
}

function hasHiddenAncestor(element: Element): boolean {
  for (let current = composedParent(element); current !== null; current = composedParent(current)) {
    const tag = current.tagName?.toUpperCase();
    if (tag === "HTML" || tag === "BODY") break;
    const style = getComputedStyle(current);
    if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return true;
    const overflow = style.overflow ?? "";
    if (overflow === "hidden" || overflow === "clip") {
      const rect = current.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return true;
      if (isScreenReaderClipped(style, rect)) return true;
    }
  }
  return false;
}
