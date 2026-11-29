/** Both physical and assigned ancestry matter for privacy; frame and shadow owners remain ancestors. */
export function* hierarchyAncestors(node: Node): Generator<Node> {
  const pending: Node[] = [node];
  const seen = new Set<Node>();
  while (pending.length) {
    const current = pending.pop()!;
    if (seen.has(current)) continue;
    seen.add(current);
    yield current;
    if (current.parentNode) pending.push(current.parentNode);
    const assigned = (current as Element).assignedSlot;
    if (assigned) pending.push(assigned);
    if (current.nodeType === 11 && "host" in current) pending.push((current as ShadowRoot).host);
    if (current.nodeType === 9) {
      try {
        const frame = (current as Document).defaultView?.frameElement;
        if (frame) pending.push(frame);
      } catch { throw new Error("source.policy_unenforceable"); }
    }
  }
}
