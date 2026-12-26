import type { EnvironmentNode, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { parseEnvironmentRef } from "./refs";

export type ChildFrameEnvironmentView = {
  readonly frameId: number;
  readonly frameRef?: string | undefined;
  readonly view: EnvironmentView;
};

/**
 * Attaches child frame `EnvironmentView` trees into `topView`, scoping each child node's `ref`,
 * internal `coveredBy` references, and `frame` attribute by its `frameId`, and attaching under
 * `frameRef` when present in `topView` (or appending at top level otherwise).
 */
export function mergeFrameEnvironmentViews(
  topView: EnvironmentView,
  childViews: ReadonlyArray<ChildFrameEnvironmentView>
): EnvironmentView {
  let mergedNodes = cloneNodes(topView.nodes);
  let settled = topView.settled;
  let hasDominantList = hasDominantListNode(mergedNodes);
  const extraDialogs: string[] = [];
  const extraCovering: string[] = [];

  for (const entry of childViews) {
    const childFrameId = entry.frameId;
    settled = settled && entry.view.settled;

    const refMapping = new Map<string, string>();
    const existingRefs = collectRefs(mergedNodes);
    const scopedNodes = scopeChildNodes(entry.view.nodes, childFrameId, existingRefs, refMapping);
    rewriteChildNodeRefs(scopedNodes, refMapping);
    hasDominantList = demoteExtraDominantLists(scopedNodes, hasDominantList);

    if (entry.frameRef) {
      const inserted = insertUnderFrameRef(mergedNodes, entry.frameRef, scopedNodes);
      if (!inserted) mergedNodes = [...mergedNodes, ...scopedNodes];
    } else {
      mergedNodes = [...mergedNodes, ...scopedNodes];
    }

    if (entry.view.context?.dialog) extraDialogs.push(entry.view.context.dialog);
    if (entry.view.context?.covering) extraCovering.push(entry.view.context.covering);
  }

  const context = mergeContexts(topView.context, mergedNodes, extraDialogs, extraCovering);
  return context ? { nodes: mergedNodes, settled, context } : { nodes: mergedNodes, settled };
}

function cloneNodes(nodes: readonly EnvironmentNode[]): EnvironmentNode[] {
  return nodes.map((node) => {
    const copy: EnvironmentNode = {
      ref: node.ref,
      attributes: { ...node.attributes }
    };
    if (node.secret) copy.secret = [...node.secret];
    if (node.actions) copy.actions = [...node.actions];
    if (node.hidden) copy.hidden = true;
    if (node.children) copy.children = cloneNodes(node.children);
    return copy;
  });
}

function collectRefs(nodes: readonly EnvironmentNode[], target = new Set<string>()): Set<string> {
  for (const node of nodes) {
    target.add(node.ref);
    if (node.children) collectRefs(node.children, target);
  }
  return target;
}

function scopeChildNodes(
  nodes: readonly EnvironmentNode[],
  frameId: number,
  usedRefs: Set<string>,
  refMapping: Map<string, string>
): EnvironmentNode[] {
  return nodes.map((node) => {
    const parsed = parseEnvironmentRef(node.ref);
    const token = parsed ? parsed.token : node.ref;
    const baseRef = `${frameId}:${token}`;
    let nextRef = baseRef;
    let suffix = 2;
    while (usedRefs.has(nextRef)) {
      nextRef = `${baseRef}_${suffix}`;
      suffix += 1;
    }
    usedRefs.add(nextRef);
    refMapping.set(node.ref, nextRef);

    const nextAttributes = { ...node.attributes };
    if (frameId > 0) nextAttributes.frame = frameId;
    else Reflect.deleteProperty(nextAttributes, "frame");

    const out: EnvironmentNode = { ref: nextRef, attributes: nextAttributes };
    if (node.secret) out.secret = [...node.secret];
    if (node.actions) out.actions = [...node.actions];
    if (node.hidden) out.hidden = true;
    if (node.children) out.children = scopeChildNodes(node.children, frameId, usedRefs, refMapping);
    return out;
  });
}

function rewriteChildNodeRefs(nodes: EnvironmentNode[], refMapping: ReadonlyMap<string, string>): void {
  for (const node of nodes) {
    for (const attr of ["coveredBy", "aboveList"] as const) {
      const raw = node.attributes[attr];
      if (typeof raw === "string") {
        const mapped = refMapping.get(raw);
        if (mapped) node.attributes[attr] = mapped;
      } else if (Array.isArray(raw)) {
        node.attributes[attr] = raw.map((ref) => refMapping.get(ref) ?? ref);
      }
    }
    if (node.children) rewriteChildNodeRefs(node.children, refMapping);
  }
}

function hasDominantListNode(nodes: readonly EnvironmentNode[]): boolean {
  for (const node of nodes) {
    if (node.hidden !== true && node.attributes.listRole === "dominant") return true;
    if (node.children && hasDominantListNode(node.children)) return true;
  }
  return false;
}

function demoteExtraDominantLists(nodes: EnvironmentNode[], hasDominant: boolean): boolean {
  let seenDominant = hasDominant;
  for (const node of nodes) {
    if (node.hidden !== true && node.attributes.listRole === "dominant") {
      if (seenDominant) node.attributes.listRole = "secondary";
      else seenDominant = true;
    }
    if (node.children) seenDominant = demoteExtraDominantLists(node.children, seenDominant);
  }
  return seenDominant;
}

function insertUnderFrameRef(
  nodes: EnvironmentNode[],
  frameRef: string,
  childNodes: readonly EnvironmentNode[]
): boolean {
  for (const node of nodes) {
    if (node.ref === frameRef) {
      Reflect.deleteProperty(node.attributes, "unavailable");
      node.children = node.children ? [...node.children, ...childNodes] : [...childNodes];
      return true;
    }
    if (node.children && insertUnderFrameRef(node.children, frameRef, childNodes)) return true;
  }
  return false;
}

function mergeContexts(
  topContext: Record<string, string> | undefined,
  mergedNodes: readonly EnvironmentNode[],
  extraDialogs: readonly string[],
  extraCovering: readonly string[]
): Record<string, string> | undefined {
  const out: Record<string, string> = topContext ? { ...topContext } : {};
  const remainingUnavailable = countUnavailableFrames(mergedNodes);
  if (remainingUnavailable > 0) {
    out.frames = `${remainingUnavailable} unreachable`;
  } else {
    Reflect.deleteProperty(out, "frames");
  }
  if (extraDialogs.length > 0) {
    out.dialog = out.dialog ? [out.dialog, ...extraDialogs].join(" · ") : extraDialogs.join(" · ");
  }
  if (extraCovering.length > 0) {
    out.covering = out.covering ? [out.covering, ...extraCovering].join(" · ") : extraCovering.join(" · ");
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function countUnavailableFrames(nodes: readonly EnvironmentNode[]): number {
  let count = 0;
  const visit = (node: EnvironmentNode): void => {
    if (node.attributes.kind === "frame" && node.attributes.unavailable === true) count += 1;
    if (node.children) {
      for (const child of node.children) visit(child);
    }
  };
  for (const node of nodes) visit(node);
  return count;
}
