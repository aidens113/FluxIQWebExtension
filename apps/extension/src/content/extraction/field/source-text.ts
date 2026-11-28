import type { WebHierarchySourceWatch } from "../hierarchy";

/** Read protected subtrees/attributes only as policy, never concatenate their contents through a text alias. */
export function readCaptureSourceText(element: Element, source: Pick<WebHierarchySourceWatch, "excluded" | "attributeBlocked">, ordinary: () => string): string {
  const pending: Node[] = [element];
  const visited = new Set<Node>();
  const pieces: string[] = [];
  let protectedPart = false;
  while (pending.length) {
    const node = pending.pop()!;
    if (visited.has(node)) continue;
    visited.add(node);
    if (source.excluded(node)) { 
      protectedPart = true; 
      continue; 
    }
    if (node.nodeType === 3) { 
      pieces.push(node.nodeValue ?? ""); 
      continue; 
    }
    if (node.nodeType !== 1 && node.nodeType !== 11) continue;
    const current = node as Element;
    if (node.nodeType === 1) {
      for (const attribute of Array.from(current.attributes ?? [])) if (source.attributeBlocked(current, attribute.localName ?? attribute.name)) protectedPart = true;
      if (["SCRIPT", "STYLE", "TEMPLATE", "NOSCRIPT"].includes(current.tagName?.toUpperCase())) continue;
    }
    const assigned = node.nodeType === 1 && current.localName === "slot" && typeof (current as HTMLSlotElement).assignedNodes === "function" ? (current as HTMLSlotElement).assignedNodes() : [];
    const children = assigned.length ? assigned : current.shadowRoot?.childNodes ?? node.childNodes;
    for (let index = children.length - 1; index >= 0; index -= 1) if (children[index]) pending.push(children[index]!);
  }
  return protectedPart ? pieces.join("") : ordinary();
}
