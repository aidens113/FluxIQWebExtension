import type { WebAutomationHierarchyNode } from "@fluxiq-web-extension/domain/client";
import { hierarchyLiveState } from "./live-state";
import type { HierarchyPrivacy } from "./privacy";
import type { HierarchySnapshot } from "./snapshot";

/** Per-occurrence node IDs preserve original child order and reference assigned nodes without duplication. */
export class HierarchyGraph {
  readonly issues = new Set<string>();
  private readonly ids = new WeakMap<Node, number>();
  private readonly pending: Array<Node | undefined> = [];
  private next = 0;

  constructor(root: Element, private readonly privacy: HierarchyPrivacy, private readonly snapshot: HierarchySnapshot) { this.id(root); }

  private id(node: Node): number {
    const prior = this.ids.get(node);
    if (prior !== undefined) return prior;
    const id = this.pending.length;
    if (!Number.isSafeInteger(id)) throw new Error("source.identifier_exhausted");
    this.ids.set(node, id);
    this.pending.push(node);
    return id;
  }

  private children(node: Node): number[] { return Array.from(node.childNodes ?? [], (child) => this.id(child)); }

  *nodes(): Generator<WebAutomationHierarchyNode> {
    while (this.next < this.pending.length) {
      const id = this.next++, node = this.pending[id]!;
      this.pending[id] = undefined;
      const excluded = this.privacy.excluded(node);
      if (excluded) { this.privacy.note(`source.${excluded}_excluded`);
        yield { id, kind: "excluded", reason: excluded };
        continue; }
      if (node.nodeType === 1) { yield this.element(node as Element, id);
        continue; }
      if (node.nodeType === 3 || node.nodeType === 4 || node.nodeType === 8) { yield { id, kind: node.nodeType === 3 ? "text" : node.nodeType === 4 ? "cdata" : "comment", value: node.nodeValue ?? "" };
        continue; }
      if (node.nodeType === 9 || node.nodeType === 11) { yield { id, kind: node.nodeType === 9 ? "document" : "host" in node ? "shadow-root" : "fragment", children: this.children(node) };
        continue; }
      if (node.nodeType === 10) { const type = node as DocumentType;
        yield { id, kind: "doctype", name: type.name, publicId: type.publicId, systemId: type.systemId };
        continue; }
      if (node.nodeType === 7) { const instruction = node as ProcessingInstruction;
        yield { id, kind: "processing-instruction", target: instruction.target, data: instruction.data };
        continue; }
      this.issues.add("source.node_unavailable");
      yield { id, kind: "unavailable", nodeType: node.nodeType, reason: "unsupported_node" };
    }
  }

  private element(element: Element, id: number): Extract<WebAutomationHierarchyNode, { kind: "element" }> {
    const tag = (element.localName ?? element.tagName).toLowerCase();
    const file = (element.namespaceURI === null || element.namespaceURI === "http://www.w3.org/1999/xhtml") && tag === "input" && ((element as HTMLInputElement).type ?? "").toLowerCase() === "file";
    const attributes: Array<{ namespace: string | null; name: string; value: string }> = [];
    for (const attribute of Array.from(element.attributes)) {
      const namespace = attribute.namespaceURI ?? null;
      if (this.privacy.attributeBlocked(element, namespace, attribute.name) || file && attribute.name.toLowerCase() === "value") { this.privacy.note(file && attribute.name.toLowerCase() === "value" ? "source.local_file_excluded" : "source.policy_excluded");
        continue; }
      attributes.push({ namespace, name: attribute.name, value: attribute.value });
    }
    const state = hierarchyLiveState(element, this.privacy);
    this.snapshot.control(element, state);
    const record: Extract<WebAutomationHierarchyNode, { kind: "element" }> = { id, kind: "element", namespace: element.namespaceURI ?? null, name: element.tagName, attributes, children: this.children(element), shadow: { status: "not_observable" }, ...(state === undefined ? {} : { state }) };
    const shadow = element.shadowRoot;
    if (shadow) { this.snapshot.watch(shadow);
      record.shadow = { status: "open", rootId: this.id(shadow) }; }
    if (tag === "template" && (element as HTMLTemplateElement).content) { const content = (element as HTMLTemplateElement).content;
      this.snapshot.watch(content);
      record.template = { rootId: this.id(content) }; }
    if (tag === "slot" && typeof (element as HTMLSlotElement).assignedNodes === "function") record.assigned = (element as HTMLSlotElement).assignedNodes({ flatten: false }).map((assigned) => { this.snapshot.watch(assigned);
      return this.id(assigned); });
    if (tag === "iframe" || tag === "frame") {
      let document: Document | null = null;
      try { document = (element as HTMLIFrameElement).contentDocument; } catch { /* best-effort: unavailable frame content is recorded explicitly below, never presented as complete. */ }
      if (document?.documentElement) { this.snapshot.frame(element as HTMLIFrameElement, document);
        record.frame = { status: "accessible", rootId: this.id(document) }; }
      else { record.frame = { status: "unavailable", reason: "not_observable" };
        this.issues.add("source.frame_unavailable"); }
    }
    return record;
  }
}
