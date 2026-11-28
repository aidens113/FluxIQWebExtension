import type { HierarchyPrivacy } from "./privacy";
import type { HierarchySnapshot } from "./snapshot";
import { hierarchyLiveState } from "./live-state";

/** Register every accessible boundary before the first async write can let the source change. */
export function registerHierarchySources(roots: readonly Element[], privacy: HierarchyPrivacy, snapshot: HierarchySnapshot): void {
  const pending: Node[] = [...roots];
  const seen = new WeakSet<Node>();
  while (pending.length) {
    const node = pending.pop()!;
    if (seen.has(node)) continue;
    seen.add(node);
    if (privacy.excluded(node)) continue;
    for (const child of node.childNodes ?? []) pending.push(child);
    if (node.nodeType !== 1) continue;
    const element = node as Element;
    snapshot.control(element, hierarchyLiveState(element, privacy));
    const shadow = element.shadowRoot;
    if (shadow) { snapshot.watch(shadow);
      pending.push(shadow); }
    const tag = (element.localName ?? element.tagName).toLowerCase();
    if (tag === "slot" && typeof (element as HTMLSlotElement).assignedNodes === "function") for (const assigned of (element as HTMLSlotElement).assignedNodes({ flatten: false })) { snapshot.watch(assigned);
      pending.push(assigned); }
    if (tag === "template" && (element as HTMLTemplateElement).content) { const content = (element as HTMLTemplateElement).content;
      snapshot.watch(content);
      pending.push(content); }
    if (tag === "iframe" || tag === "frame") {
      let document: Document | null = null;
      try { document = (element as HTMLIFrameElement).contentDocument; } catch { /* best-effort: unobservable frame content has an explicit source gap when serialized. */ }
      snapshot.frame(element as HTMLIFrameElement, document);
      if (document) pending.push(document);
    }
  }
}
