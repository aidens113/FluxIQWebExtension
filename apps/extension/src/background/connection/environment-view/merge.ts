import { environmentViewWithoutSecrets, type EnvironmentNode, type EnvironmentView } from "@fluxiq/contracts/environment-nodes";

/**
 * Merges a tab's top-frame `EnvironmentView` with every answered child frame's
 * view, keeping the top frame's context, combining nodes in frame order without
 * spread stack limits, reporting `settled` only when every frame is settled,
 * and dropping any secret attribute values.
 */
export function mergeFrameEnvironmentViews(topView: EnvironmentView, childViews: readonly EnvironmentView[]): EnvironmentView {
  const nodes: EnvironmentNode[] = [];
  for (const node of topView.nodes) nodes.push(node);
  let settled = topView.settled;
  for (const child of childViews) {
    if (!child.settled) settled = false;
    for (const node of child.nodes) nodes.push(node);
  }
  const merged: EnvironmentView = {
    nodes,
    settled,
    ...(topView.context !== undefined ? { context: { ...topView.context } } : {})
  };
  return environmentViewWithoutSecrets(merged);
}
