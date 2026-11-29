import { hierarchyAncestors } from "./ancestors";
import { hierarchySensitiveElement } from "./sensitive";
import type { WebHierarchyPrivacyMask } from "./privacy-mask";

/** Enforce resolved source exclusions before reading their values, not after serialization. */
export class HierarchyPrivacy {
  private readonly subtrees = new Set<Node>();
  private readonly attributes = new Map<Element, Array<{ namespace: string | null; name: string }>>();
  private readonly counts = new Map<string, number>();
  private readonly sensitive = new WeakMap<Element, boolean>();
  private readonly inputProtection = new Map<Element, boolean>();

  constructor(roots: readonly Element[], masks: readonly WebHierarchyPrivacyMask[]) {
    const targets = new Set<Node>(roots);
    for (const mask of masks) {
      if (!mask || !mask.target || typeof mask.target.nodeType !== "number" || ![...hierarchyAncestors(mask.target)].some((node) => targets.has(node))) throw new Error("source.policy_unenforceable");
      if (mask.kind === "subtree") this.subtrees.add(mask.target);
      else if (mask.kind === "attribute" && mask.target.nodeType === 1 && (mask.namespace === null || typeof mask.namespace === "string") && typeof mask.name === "string" && mask.name.length > 0) {
        const own = this.attributes.get(mask.target) ?? [];
        own.push({ namespace: mask.namespace, name: mask.name });
        this.attributes.set(mask.target, own);
      } else throw new Error("source.policy_unenforceable");
    }
  }

  excluded(node: Node): "sensitive" | "policy" | undefined {
    for (const ancestor of hierarchyAncestors(node)) {
      if (this.subtrees.has(ancestor)) return "policy";
      if (ancestor.nodeType !== 1) continue;
      const element = ancestor as Element;
      const protectedBefore = this.inputProtection.get(element);
      if (protectedBefore !== undefined && hierarchySensitiveElement(element) !== protectedBefore) throw new Error("source.changed");
      let sensitive = this.sensitive.get(element);
      if (sensitive === undefined) {
        sensitive = hierarchySensitiveElement(element);
        this.sensitive.set(element, sensitive);
        if ((element.namespaceURI === null || element.namespaceURI === "http://www.w3.org/1999/xhtml") && (element.localName ?? element.tagName).toLowerCase() === "input") this.inputProtection.set(element, sensitive);
      }
      if (sensitive) return "sensitive";
    }
    return undefined;
  }

  /** Associated labels can live outside the captured tree; a policy transition refuses before another part. */
  verifyInputProtection(): void { for (const [element, before] of this.inputProtection) if (hierarchySensitiveElement(element) !== before) throw new Error("source.changed"); }

  attributeBlocked(element: Element, namespace: string | null, name: string): boolean {
    return this.attributes.get(element)?.some((mask) => mask.namespace === namespace && mask.name === name) ?? false;
  }

  stateBlocked(element: Element): boolean {
    for (const ancestor of hierarchyAncestors(element)) if (this.subtrees.has(ancestor)) return true;
    if (this.attributeBlocked(element, null, "value")) return true;
    if (element.localName?.toLowerCase() === "select") for (const [target, attributes] of this.attributes) {
      if (attributes.some((attribute) => attribute.namespace === null && attribute.name === "value") && [...hierarchyAncestors(target)].includes(element)) return true;
    }
    return false;
  }

  note(reason: string): void { this.counts.set(reason, (this.counts.get(reason) ?? 0) + 1); }
  snapshot(): Map<string, number> { return new Map(this.counts); }
  account(before: ReadonlyMap<string, number> = new Map()): { count: number; reasons: string[] } {
    const reasons: string[] = [];
    let count = 0;
    for (const [reason, total] of this.counts) { const difference = total - (before.get(reason) ?? 0);
      if (difference > 0) { reasons.push(reason);
      count += difference; } }
    return { count, reasons: reasons.sort() };
  }
}
