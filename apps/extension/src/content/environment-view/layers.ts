import { layerKind, wayOutIntent } from "../action-runtime/interference";
import { isModalDialog, isOpenDialogElement, scanDocumentLayers, type LayerScanResult } from "../document-layers";
import { frontLayerTest } from "../evidence";
import { composedParent, shadowHostsOf } from "../shadow-dom";
import { accessibleNameFor } from "./identity-readers";
import { isField } from "./roles";

export { isModalDialog, isOpenDialogElement, scanDocumentLayers, type LayerScanResult };

export type LayerFlags = {
  readonly wayOut?: boolean;
  readonly offer?: boolean;
};

export type FrontLayerPredicate = (element: Element) => boolean;

/** Allocates a per-capture `frontLayerTest()` predicate when `getComputedStyle` is available. */
export function createFrontLayerPredicate(): FrontLayerPredicate | undefined {
  return typeof getComputedStyle === "function" ? frontLayerTest() : undefined;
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
