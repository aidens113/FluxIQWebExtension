/** Isolated DOM with ordered attributes, separate document realms and observable mutations; no browser opens. */
export function hierarchyDom() {
  const document = new FakeDocument();
  return {
    document,
    element(tag: string, attributes: Record<string, string> = {}, parent: FakeNode = document.body): FakeElement { const element = new FakeElement(document, tag, attributes);
      parent.append(element);
      return element; },
    text(value: string, parent: FakeNode): FakeNode { const text = new FakeNode(document, 3, value);
      parent.append(text);
      return text; },
    comment(value: string, parent: FakeNode): FakeNode { const comment = new FakeNode(document, 8, value);
      parent.append(comment);
      return comment; },
    node(type: number, value: string | null = null, parent?: FakeNode): FakeNode { const node = new FakeNode(document, type, value);
      parent?.append(node);
      return node; },
    root(node: FakeNode): Element { return node as unknown as Element; }
  };
}

class FakeObserver {
  private static readonly active = new Set<FakeObserver>();
  private readonly targets = new Map<FakeNode, MutationObserverInit>();
  private records: MutationRecord[] = [];
  constructor(private readonly callback: MutationCallback) { FakeObserver.active.add(this); }
  observe(target: FakeNode, options: MutationObserverInit): void { this.targets.set(target, options); }
  takeRecords(): MutationRecord[] { const records = this.records;
    this.records = [];
    return records; }
  disconnect(): void { this.targets.clear();
    this.records = [];
    FakeObserver.active.delete(this); }
  static notify(target: FakeNode, type: MutationRecordType, removedNodes: FakeNode[] = []): void {
    for (const observer of this.active) {
      for (const [root, options] of observer.targets) {
        if (root !== target && !(options.subtree && lightContains(root, target))) continue;
        if (type === "attributes" ? !options.attributes : type === "characterData" ? !options.characterData : !options.childList) continue;
        observer.records.push({ type, target, removedNodes } as unknown as MutationRecord);
        break;
      }
    }
  }
}

class FakeNode {
  parentNode: FakeNode | null = null;
  assignedSlot: FakeElement | null = null;
  readonly childNodes: FakeNode[] = [];
  private readonly listeners = new Map<string, Set<() => void>>();
  constructor(readonly ownerDocument: FakeDocument | null, readonly nodeType: number, public nodeValue: string | null = null) {}
  get isConnected(): boolean { for (let node: FakeNode | null = this; node; node = node instanceof FakeShadow ? node.host : node.parentNode) if (node.nodeType === 9) return true;
    return false; }
  get parentElement(): FakeElement | null { return this.parentNode instanceof FakeElement ? this.parentNode : null; }
  get children(): FakeElement[] { return this.childNodes.filter((node): node is FakeElement => node instanceof FakeElement); }
  get textContent(): string { return this.nodeType === 3 || this.nodeType === 8 ? this.nodeValue ?? "" : this.childNodes.map((child) => child.textContent).join(""); }
  append(...nodes: FakeNode[]): void {
    for (const node of nodes) { if (node.parentNode) node.parentNode.remove(node);
      node.parentNode = this;
      this.childNodes.push(node); }
    FakeObserver.notify(this, "childList");
  }
  remove(node: FakeNode): void { const at = this.childNodes.indexOf(node);
    if (at < 0) throw new Error("fixture missing node");
    this.childNodes.splice(at, 1);
    node.parentNode = null;
    FakeObserver.notify(this, "childList", [node]); }
  setText(value: string): void { this.nodeValue = value;
    FakeObserver.notify(this, "characterData"); }
  addEventListener(type: string, listener: () => void): void { const listeners = this.listeners.get(type) ?? new Set();
    listeners.add(listener);
    this.listeners.set(type, listeners); }
  removeEventListener(type: string, listener: () => void): void { this.listeners.get(type)?.delete(listener); }
  emit(type: string): void { for (let node: FakeNode | null = this; node; node = node instanceof FakeShadow ? node.host : node.parentNode) for (const listener of node.listeners.get(type) ?? []) listener(); }
}

class FakeElement extends FakeNode {
  readonly tagName: string;
  readonly localName: string;
  namespaceURI = "http://www.w3.org/1999/xhtml";
  readonly attributes: Array<{ namespaceURI: string | null; name: string; value: string }> = [];
  shadowRoot: FakeShadow | null = null;
  labels: FakeElement[] = [];
  private assigned: FakeNode[] = [];
  private frame: FakeDocument | null = null;
  frameUnavailable = false;
  value = "";
  checked = false;
  indeterminate = false;
  selected = false;
  selectedIndex = -1;
  open = false;
  files: { length: number } | null = null;
  content: FakeNode | undefined;
  constructor(document: FakeDocument, tag: string, attributes: Record<string, string>) { super(document, 1);
    this.localName = tag.toLowerCase();
    this.tagName = tag.toUpperCase();
    for (const [name, value] of Object.entries(attributes)) this.setAttribute(name, value); }
  get type(): string { return this.getAttribute("type") ?? "text"; }
  getAttribute(name: string): string | null { return this.attributes.find((attribute) => attribute.name === name)?.value ?? null; }
  setAttribute(name: string, value: string): void { this.setAttributeNS(null, name, value); }
  setAttributeNS(namespace: string | null, name: string, value: string): void {
    const own = this.attributes.find((attribute) => attribute.name === name && attribute.namespaceURI === namespace);
    if (own) own.value = value; else this.attributes.push({ namespaceURI: namespace, name, value });
    FakeObserver.notify(this, "attributes");
  }
  attachShadow(mode: "open" | "closed" = "open"): FakeShadow { const shadow = new FakeShadow(this.ownerDocument!, this);
    if (mode === "open") this.shadowRoot = shadow;
    return shadow; }
  assign(...nodes: FakeNode[]): void { this.assigned = nodes;
    for (const node of nodes) node.assignedSlot = this;
    this.emit("slotchange"); }
  assignedNodes(): FakeNode[] { return this.assigned; }
  attachFrame(document: FakeDocument): void { this.frame = document;
    document.defaultView.frameElement = this; }
  get contentDocument(): FakeDocument | null { if (this.frameUnavailable) throw new Error("private fixture frame detail");
    return this.frame; }
}

class FakeShadow extends FakeNode {
  constructor(document: FakeDocument, readonly host: FakeElement) { super(document, 11); }
}

class FakeDocument extends FakeNode {
  readonly defaultView = { MutationObserver: FakeObserver, frameElement: null as FakeElement | null };
  documentElement: FakeElement;
  readonly body: FakeElement;
  constructor() { super(null, 9);
    this.documentElement = new FakeElement(this, "html", {});
    this.body = new FakeElement(this, "body", {});
    this.append(this.documentElement);
    this.documentElement.append(this.body); }
  getElementById(id: string): FakeElement | null {
    const pending: FakeNode[] = [this];
    for (let node = pending.pop(); node; node = pending.pop()) { if (node instanceof FakeElement && node.getAttribute("id") === id) return node;
      pending.push(...node.childNodes); }
    return null;
  }
}

function lightContains(root: FakeNode, node: FakeNode): boolean { for (let current: FakeNode | null = node; current; current = current.parentNode) if (current === root) return true;
  return false; }
