import { layerKind, runOpenedLayers, wayOutIntent } from "../action-runtime/interference";
import { isModalDialog, isOpenDialogElement, scanDocumentLayers, type LayerScanResult } from "../document-layers";
import { frontLayerTest, type LayerKind } from "../evidence";
import { composedParent, shadowHostsOf } from "../shadow-dom";
import { accessibleNameFor } from "./identity-readers";
import { isField } from "./roles";

export { isModalDialog, isOpenDialogElement, scanDocumentLayers, type LayerScanResult };

export type LayerFlags = {
  readonly wayOut?: boolean;
  readonly offer?: boolean;
};

export type FrontLayerPredicate = (element: Element) => boolean;

type FrontLayerMemo = {
  readonly layerKinds: WeakMap<Element, LayerKind | null>;
  readonly enclosingByVictims: WeakMap<ReadonlyMap<Element, readonly Element[]>, WeakMap<Element, Element | null>>;
};

const frontLayerMemos = new WeakMap<FrontLayerPredicate, FrontLayerMemo>();
const agentOpenedLayers = new WeakSet<Element>();

/** Records a dialog, drawer, menu, or overlay layer opened by the agent during this run. */
export function markAgentOpenedLayer(element: Element): void {
  agentOpenedLayers.add(element);
}

/** Whether `element` is a layer opened by the agent during this run and still painted. */
export function isAgentOpenedLayer(element: Element): boolean {
  if (runOpenedLayers.has(element)) return true;
  if (!agentOpenedLayers.has(element)) return false;
  if (element.isConnected !== false && isAgentLayerPainted(element)) return true;
  agentOpenedLayers.delete(element);
  return false;
}

/** Returns `"agent_opened"` when `element` was opened by the agent during this run. */
export function layerOriginFor(element: Element): "agent_opened" | undefined {
  return isAgentOpenedLayer(element) ? "agent_opened" : undefined;
}

function isAgentLayerPainted(element: Element): boolean {
  if (element.hasAttribute?.("hidden")) return false;
  if (element.tagName?.toLowerCase() === "dialog" && !element.hasAttribute?.("open")) return false;
  if (typeof getComputedStyle === "function") {
    const style = getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse") return false;
  }
  if (typeof element.getClientRects === "function") return element.getClientRects().length > 0;
  return true;
}

/** Allocates a per-capture `frontLayerTest()` predicate when `getComputedStyle` is available. */
export function createFrontLayerPredicate(): FrontLayerPredicate | undefined {
  if (typeof getComputedStyle !== "function") return undefined;
  const pred = frontLayerTest();
  frontLayerMemos.set(pred, { layerKinds: new WeakMap(), enclosingByVictims: new WeakMap() });
  return pred;
}

function cachedLayerKind(element: Element, memo: FrontLayerMemo | undefined): LayerKind | undefined {
  if (!memo) return layerKind(element);
  const cached = memo.layerKinds.get(element);
  if (cached !== undefined) return cached ?? undefined;
  const kind = layerKind(element);
  memo.layerKinds.set(element, kind ?? null);
  return kind;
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
    if (isAgentOpenedLayer(blocker)) continue;
    total += victims.length;
    const kind = layerAttributeFor(blocker, true) ?? "layer";
    const name = accessibleNameFor(blocker);
    labels.push(name ? `${kind} ${JSON.stringify(name)} (${victims.length})` : `${kind} (${victims.length})`);
  }
  if (labels.length === 0) return undefined;
  return `${labels.length} layer${labels.length > 1 ? "s" : ""} covering ${total} control${total > 1 ? "s" : ""}: ${labels.join(", ")}`;
}

function findEnclosingInterruptingLayer(
  element: Element,
  victimsByBlocker: ReadonlyMap<Element, readonly Element[]>,
  frontLayer?: FrontLayerPredicate
): Element | undefined {
  const inFront = frontLayer ?? createFrontLayerPredicate();
  const memo = frontLayer ? frontLayerMemos.get(frontLayer) : undefined;
  let enclosingCache: WeakMap<Element, Element | null> | undefined;
  if (memo) {
    enclosingCache = memo.enclosingByVictims.get(victimsByBlocker);
    if (!enclosingCache) {
      enclosingCache = new WeakMap();
      memo.enclosingByVictims.set(victimsByBlocker, enclosingCache);
    }
  }

  const isInterrupting = (node: Element): boolean =>
    isOpenDialogElement(node)
    || victimsByBlocker.has(node)
    || (Boolean(inFront?.(node)) && cachedLayerKind(node, memo) !== undefined);

  const resolve = (node: Element): Element | null => {
    const cached = enclosingCache?.get(node);
    if (cached !== undefined) return cached;
    const tag = node.tagName.toLowerCase();
    if (tag === "html" || tag === "body") {
      enclosingCache?.set(node, null);
      return null;
    }
    if (isInterrupting(node)) {
      enclosingCache?.set(node, node);
      return node;
    }
    const parent = composedParent(node);
    const found = parent ? resolve(parent) : null;
    enclosingCache?.set(node, found);
    return found;
  };

  const found = resolve(element);
  if (found) return found;
  // Connected elements already walked all shadow hosts via `composedParent`; only fallback when detached.
  if (element.isConnected === false) {
    for (const host of shadowHostsOf(element)) {
      if (isInterrupting(host)) return host;
    }
  }
  return undefined;
}
