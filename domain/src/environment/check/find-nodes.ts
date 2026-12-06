import type { EnvironmentNode, EnvironmentView } from "@fluxiq/contracts/environment-nodes";

/** Walks every node in `view.nodes` depth-first until `visit` returns `true`. */
export function visitEnvironmentNodes(view: EnvironmentView, visit: (node: EnvironmentNode) => boolean | void): void {
  const seen = new Set<EnvironmentNode>();
  const walk = (node: EnvironmentNode): boolean => {
    if (seen.has(node)) return false;
    seen.add(node);
    if (visit(node) === true) return true;
    for (const child of node.children ?? []) {
      if (walk(child)) return true;
    }
    return false;
  };
  for (const node of view.nodes) {
    if (walk(node)) return;
  }
}
