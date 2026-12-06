import type { EnvironmentNode, EnvironmentView } from "../../shared/protocol";
import { onTabForgotten } from "../../shared/tab-forget";

export type RememberedNodeTarget = {
  readonly selector?: string | undefined;
};

const targetsByTab = new Map<number, Map<string, RememberedNodeTarget>>();

function recordNodes(nodes: readonly EnvironmentNode[], targetMap: Map<string, RememberedNodeTarget>): void {
  for (const node of nodes) {
    const selector = typeof node.attributes.selector === "string" && node.attributes.selector.trim()
      ? node.attributes.selector.trim()
      : undefined;
    if (selector !== undefined) targetMap.set(node.ref, { selector });
    if (Array.isArray(node.children) && node.children.length > 0) recordNodes(node.children, targetMap);
  }
}

/** Caches selector hints by element ref from the latest `EnvironmentView` seen for `tabId`. */
export function rememberTabEnvironmentTargets(tabId: number, view: EnvironmentView | undefined): void {
  if (view === undefined || view.nodes.length === 0) return;
  const next = new Map<string, RememberedNodeTarget>();
  recordNodes(view.nodes, next);
  if (next.size > 0) targetsByTab.set(tabId, next);
}

/** Returns the last captured selector hint for `ref` on `tabId`, if known. */
export function rememberedTabTarget(tabId: number, ref: string): RememberedNodeTarget | undefined {
  return targetsByTab.get(tabId)?.get(ref);
}

/** Clears cached node targets for `tabId`, or for every tab when omitted (for closed tabs or isolated tests). */
export function forgetTabEnvironmentTargets(tabId?: number): void {
  if (tabId === undefined) targetsByTab.clear();
  else targetsByTab.delete(tabId);
}

onTabForgotten(forgetTabEnvironmentTargets);
