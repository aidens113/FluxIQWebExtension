import { isWithinSensitiveControl } from "../sensitive-text";
import { styleMemo } from "../style-memo";
import { isTighterPairedChild } from "./value-statement";

const UNDRAWN_BOX_TAGS: ReadonlySet<string> = new Set(["BR", "WBR", "OPTION", "OPTGROUP"]);

function isZeroSizedBox(element: Element, style: CSSStyleDeclaration): boolean {
  return styleMemo.zeroSizedBox(element, () => {
    if (UNDRAWN_BOX_TAGS.has(element.tagName.toUpperCase()) || style.display === "contents") return false;
    const overflowHidden = style.overflow === "hidden" || style.overflowX === "hidden" || style.overflowY === "hidden";
    if (overflowHidden && (style.width === "0px" || style.height === "0px")) return true;
    if (typeof element.getClientRects !== "function") return false;
    const rects = Array.from(element.getClientRects());
    return rects.length === 0 || rects.every((rect) => rect.width <= 0 && rect.height <= 0);
  });
}

/** Whether `element` hides itself and all its descendants via structural attributes or CSS. */
export function isSubtreeCssHidden(element: Element, view: Window | undefined): boolean {
  return styleMemo.subtreeCssHidden(element, view, () => {
    if (element.hasAttribute("hidden") || element.hasAttribute("inert")) return true;
    const style = styleMemo.computedStyle(element, view);
    if (!style) return false;
    if (style.display === "none") return true;
    const opacity = Number.parseFloat(style.opacity ?? "");
    if (Number.isFinite(opacity) && opacity <= 0) return true;
    const rawFont = style.fontSize?.trim() ?? "";
    if (rawFont !== "") {
      const fontSize = Number.parseFloat(rawFont);
      if (Number.isFinite(fontSize) && fontSize <= 0) return true;
    }
    return isZeroSizedBox(element, style);
  });
}

/** Whether `element` itself is CSS visibility-hidden / collapsed. */
export function isOwnVisibilityHidden(element: Element, view: Window | undefined): boolean {
  return styleMemo.ownVisibilityHidden(element, view, () => {
    const style = styleMemo.computedStyle(element, view);
    return style?.visibility === "hidden" || style?.visibility === "collapse";
  });
}

/** Whether `element`'s `aria-hidden="true"` is the chosen tighter rendering inside a paired value statement. */
export function isPairedAriaHidden(element: Element): boolean {
  return styleMemo.pairedAriaHidden(element, () => element.parentElement !== null && isTighterPairedChild(element.parentElement, element));
}

/**
 * Whether `element` is non-rendered chrome/decoy content inside `stopAt`:
 * - `[hidden]`, `[inert]`, `display: none`, `opacity: 0`, `font-size: 0`, or zero-size box on any ancestor
 * - `visibility: hidden` / `collapse` on `element` itself
 * - unpaired `aria-hidden="true"` on any ancestor (paired value-statement copies are preserved).
 */
export function isExtractionHidden(element: Element, stopAt?: Element): boolean {
  return styleMemo.extractionHidden(element, stopAt, () => {
    const view = element.ownerDocument?.defaultView ?? undefined;
    if (isOwnVisibilityHidden(element, view)) return true;
    for (let current: Element | null = element; current && current !== stopAt; current = current.parentElement) {
      if (isSubtreeCssHidden(current, view)) return true;
      if (current.getAttribute("aria-hidden") === "true" && !isPairedAriaHidden(current)) return true;
    }
    return false;
  });
}

const UNDRAWN_TEXT_TAGS: ReadonlySet<string> = new Set(["STYLE", "SCRIPT", "TEMPLATE", "NOSCRIPT"]);

/** Reads visible light/shadow text under `root`, omitting CSS-hidden subtrees, unpaired aria-hidden decoys, and sensitive controls. */
export function visibleElementText(root: Element): string {
  if (isExtractionHidden(root) || isWithinSensitiveControl(root)) return "";
  const parts: string[] = [];
  const visitChildren = (node: Element | ShadowRoot): void => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) {
        parts.push(child.textContent ?? (child as Text).nodeValue ?? "");
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        const element = child as Element;
        if (!UNDRAWN_TEXT_TAGS.has(element.tagName.toUpperCase()) && !isExtractionHidden(element, root) && !isWithinSensitiveControl(element)) {
          visitElement(element);
        }
      }
    }
  };
  const visitElement = (element: Element): void => {
    if (element.childNodes.length > 0) visitChildren(element);
    else if (element.shadowRoot) visitChildren(element.shadowRoot);
  };
  visitElement(root);
  return parts.join("");
}
export function hasHiddenDescendant(root: Element): boolean {
  return styleMemo.hasHiddenDescendant(root, () => {
    const view = root.ownerDocument?.defaultView ?? undefined;
    const visited = new Set<Node>();
    const pending: Element[] = [root];
    for (let current = pending.pop(); current; current = pending.pop()) {
      if (visited.has(current)) continue;
      visited.add(current);
      for (const child of Array.from(current.children)) {
        if (isSubtreeCssHidden(child, view) || isOwnVisibilityHidden(child, view)) return true;
        pending.push(child);
      }
      if (current.shadowRoot) {
        for (const child of Array.from(current.shadowRoot.children)) {
          if (isSubtreeCssHidden(child, view) || isOwnVisibilityHidden(child, view)) return true;
          pending.push(child);
        }
      }
    }
    return false;
  });
}
