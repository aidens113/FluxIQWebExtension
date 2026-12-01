import { createAutomationStudioDatasetCaptureDigest } from "@fluxiq/contracts/dataset-capture-digest";
import type { WebAutomationHierarchyNode } from "@fluxiq-web-extension/domain/client";
import { captureJsonTokens as hierarchyJsonTokens } from "../capture-stream";
import { hierarchyLiveState } from "./live-state";
import type { HierarchyPrivacy } from "./privacy";
import { hierarchyAncestors } from "./ancestors";

/** Observe every entered DOM boundary; final live-state hashes catch property-only control changes too. */
export class HierarchySnapshot {
  readonly issues = new Set<string>();
  private changed = false;
  private readonly observers = new Map<Document, MutationObserver | undefined>();
  private readonly observations = new WeakMap<Node, MutationObserverInit>();
  private readonly watched = new Set<Node>();
  private readonly ancestors = new Set<Node>();
  private readonly documents = new Map<Document, Element | null>();
  private readonly frames = new Map<HTMLIFrameElement, Document | null>();
  private readonly controls = new Map<Element, string>();
  private readonly listeners: Array<() => void> = [];
  private readonly dirty = (): void => { this.changed = true; };

  constructor(roots: readonly Element[], private readonly privacy: HierarchyPrivacy) { for (const root of roots) { if (root.isConnected === false) this.issues.add("source.root_detached");
    this.watch(root); } }

  watch(root: Node): void {
    if (this.watched.has(root)) return;
    this.watched.add(root);
    for (const ancestor of hierarchyAncestors(root)) {
      this.ancestors.add(ancestor);
      if (ancestor.nodeType === 1) this.observe(ancestor, { attributes: true });
    }
    const document = root.nodeType === 9 ? root as Document : root.ownerDocument;
    if (!document) { this.issues.add("source.observer_unavailable");
      return; }
    this.observer(document);
    this.observe(root, { subtree: true, attributes: true, childList: true, characterData: true });
    if (typeof root.addEventListener === "function") for (const type of ["input", "change", "slotchange"]) {
      root.addEventListener(type, this.dirty, true);
      this.listeners.push(() => root.removeEventListener(type, this.dirty, true));
    }
  }

  private observer(document: Document): MutationObserver | undefined {
    if (!this.documents.has(document)) this.documents.set(document, document.documentElement);
    if (!this.observers.has(document)) {
      const Constructor = document.defaultView?.MutationObserver ?? globalThis.MutationObserver;
      const observer = typeof Constructor === "function" ? new Constructor((records) => { if (records.some((record) => this.affected(record))) this.changed = true; }) : undefined;
      this.observers.set(document, observer);
      if (observer) { const options = { subtree: true, childList: true };
        observer.observe(document, options);
        this.observations.set(document, options); }
      else this.issues.add("source.observer_unavailable");
    }
    return this.observers.get(document);
  }

  private observe(node: Node, options: MutationObserverInit): void {
    const document = node.nodeType === 9 ? node as Document : node.ownerDocument;
    if (!document) { this.issues.add("source.observer_unavailable");
      return; }
    const observer = this.observer(document);
    const prior = this.observations.get(node);
    const merged = { subtree: Boolean(prior?.subtree || options.subtree), attributes: Boolean(prior?.attributes || options.attributes), childList: Boolean(prior?.childList || options.childList), characterData: Boolean(prior?.characterData || options.characterData) };
    this.observations.set(node, merged);
    observer?.observe(node, merged);
  }

  frame(element: HTMLIFrameElement, document: Document | null): void {
    if (this.frames.has(element)) { if (this.frames.get(element) !== document) this.changed = true;
      return; }
    this.frames.set(element, document);
    if (document) this.watch(document);
    if (typeof element.addEventListener === "function") {
      element.addEventListener("load", this.dirty, true);
      this.listeners.push(() => element.removeEventListener("load", this.dirty, true));
    }
  }

  control(element: Element, state: Extract<WebAutomationHierarchyNode, { kind: "element" }>["state"]): void {
    if (state === undefined) return;
    const current = stamp(state), before = this.controls.get(element);
    if (before !== undefined && before !== current) throw new Error("source.changed");
    this.controls.set(element, current);
  }

  check(final = false): void {
    for (const observer of this.observers.values()) if (observer?.takeRecords().some((record) => this.affected(record))) this.changed = true;
    if (this.changed) throw new Error("source.changed");
    if (final) {
      this.privacy.verifyInputProtection();
      for (const [document, element] of this.documents) if (document.documentElement !== element) throw new Error("source.changed");
      for (const [frame, document] of this.frames) {
        let current: Document | null = null;
        try { current = frame.contentDocument; } catch { /* best-effort: a previously unavailable frame remains an explicit gap; loss of accessible content fails below. */ if (document !== null) throw new Error("source.changed"); }
        if (current !== document) throw new Error("source.changed");
      }
      for (const [element, before] of this.controls) if (stamp(hierarchyLiveState(element, this.privacy)) !== before) throw new Error("source.changed");
      for (const observer of this.observers.values()) if (observer?.takeRecords().some((record) => this.affected(record))) throw new Error("source.changed");
    }
  }

  close(): void {
    for (const observer of this.observers.values()) observer?.disconnect();
    for (const remove of this.listeners) remove();
  }

  private affected(record: MutationRecord): boolean {
    if (record.type === "attributes" && this.ancestors.has(record.target)) return true;
    for (const ancestor of hierarchyAncestors(record.target)) if (this.watched.has(ancestor)) return true;
    return record.type === "childList" && Array.from(record.removedNodes).some((removed) => this.ancestors.has(removed));
  }
}

function stamp(value: unknown): string {
  const digest = createAutomationStudioDatasetCaptureDigest();
  const encoder = new TextEncoder();
  for (const token of hierarchyJsonTokens(value ?? null)) digest.update(encoder.encode(token));
  return digest.digestHex();
}
