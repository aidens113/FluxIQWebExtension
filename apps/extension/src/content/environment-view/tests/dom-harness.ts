// Minimal standards-faithful DOM harness for environment-view unit tests in Node.

import { collectDescendants, matchesSelector, querySelectorElements } from "./selector-match";

const ELEMENT_NODE = 1;
const TEXT_NODE = 3;
const DOCUMENT_NODE = 9;
const DOCUMENT_FRAGMENT_NODE = 11;

export type StubRect = { left: number; top: number; right: number; bottom: number; width: number; height: number; x: number; y: number };
export type StubStyle = { display?: string; visibility?: string; position?: string; cursor?: string; overflowX?: string; overflowY?: string; backgroundImage?: string; marginLeft?: string; marginRight?: string };
export type TestElement = TestHTMLElement;
export interface TestDocument {
  documentElement: TestElement;
  body: TestElement;
  title: string;
  referrer: string;
  visibilityState: DocumentVisibilityState;
  readyState: DocumentReadyState;
  activeElement: TestElement | null;
  location: { href: string };
  defaultView: Record<string, unknown>;
  selectionText: string;
  selectionAnchor: TestNode | null;
  selectionFocus: TestNode | null;
  elementFromPointFn?: (x: number, y: number) => TestElement | null;
  el(tag: string, attrs?: Record<string, string>, children?: Array<TestNode | string>): TestElement;
  getElementById(id: string): TestElement | null;
  querySelectorAll(selector: string): TestElement[];
  querySelector(selector: string): TestElement | null;
}

const ZERO_RECT: StubRect = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 };

class TestNode {
  parentElement: TestElement | null = null;
  parentNode: TestNode | null = null;
  ownerDocument: TestDocument | null = null;
  constructor(readonly nodeType: number) {}
  get isConnected(): boolean {
    if (!this.ownerDocument) return false;
    let cur: TestNode | null = this;
    while (cur) {
      if (cur === this.ownerDocument.documentElement) return true;
      cur = cur instanceof TestShadowRoot ? cur.host : cur.parentNode;
    }
    return false;
  }
  getRootNode(): TestNode {
    let cur: TestNode = this;
    while (cur.parentNode) cur = cur.parentNode;
    return cur;
  }
  get textContent(): string { return ""; }
}

class TestText extends TestNode {
  constructor(public nodeValue: string, ownerDocument: TestDocument) {
    super(TEXT_NODE);
    this.ownerDocument = ownerDocument;
  }
  override get textContent(): string { return this.nodeValue; }
}

class TestShadowRoot extends TestNode {
  readonly childNodes: TestNode[] = [];
  activeElement: TestElement | null = null;
  readonly mode: "open" | "closed" = "open";
  constructor(readonly host: TestElement, ownerDocument: TestDocument) {
    super(DOCUMENT_FRAGMENT_NODE);
    this.ownerDocument = ownerDocument;
  }
  get children(): TestElement[] { return this.childNodes.filter((n): n is TestElement => n instanceof TestHTMLElement); }
  appendChild<T extends TestNode>(child: T): T {
    child.parentNode = this;
    child.parentElement = null;
    propagateDocument(child, this.ownerDocument);
    this.childNodes.push(child);
    return child;
  }
  querySelectorAll(selector: string): TestElement[] { return querySelectorElements(this.children, selector, undefined) as TestElement[]; }
  querySelector(selector: string): TestElement | null { return this.querySelectorAll(selector)[0] ?? null; }
  elementFromPoint?: (x: number, y: number) => TestElement | null;
}

class TestClassList {
  constructor(private readonly el: StubElement) {}
  private tokens(): string[] {
    const raw = this.el.getAttribute("class") ?? "";
    return raw.trim() ? raw.trim().split(/\s+/u) : [];
  }
  get length(): number { return this.tokens().length; }
  contains(name: string): boolean { return this.tokens().includes(name); }
  *[Symbol.iterator](): Iterator<string> { yield* this.tokens(); }
}

class StubElement extends TestNode {
  readonly tagName: string;
  readonly childNodes: TestNode[] = [];
  private readonly attrs = new Map<string, string>();
  readonly classList: TestClassList;
  shadowRoot: TestShadowRoot | null = null;
  assignedSlot: TestElement | null = null;
  stubStyle: StubStyle = { display: "block", visibility: "visible", position: "static", cursor: "auto", overflowX: "visible", overflowY: "visible" };
  stubRect: StubRect = ZERO_RECT;
  isContentEditable = false;
  frameUnavailable?: boolean;
  contentDocument?: Document | null;
  onclick?: (() => void) | null;

  constructor(tag: string, attrs: Record<string, string>, ownerDocument: TestDocument) {
    super(ELEMENT_NODE);
    this.tagName = tag.toUpperCase();
    this.ownerDocument = ownerDocument;
    this.classList = new TestClassList(this);
    for (const [k, v] of Object.entries(attrs)) this.attrs.set(k, v);
    if (attrs.contenteditable !== undefined && attrs.contenteditable !== "false") this.isContentEditable = true;
  }
  get id(): string { return this.attrs.get("id") ?? ""; }
  get localName(): string { return this.tagName.toLowerCase(); }
  get attributes(): Array<{ name: string; value: string }> { return [...this.attrs.entries()].map(([name, value]) => ({ name, value })); }
  get children(): TestElement[] { return this.childNodes.filter((n): n is TestElement => n instanceof TestHTMLElement); }
  get firstChild(): TestNode | null { return this.childNodes[0] ?? null; }
  get firstElementChild(): TestElement | null { return this.children[0] ?? null; }
  get childElementCount(): number { return this.children.length; }
  get previousElementSibling(): TestElement | null {
    const parent = this.parentNode as { children?: TestElement[] } | null;
    if (!parent?.children) return null;
    const idx = parent.children.indexOf(this as unknown as TestElement);
    return idx > 0 ? (parent.children[idx - 1] ?? null) : null;
  }
  get nextElementSibling(): TestElement | null {
    const parent = this.parentNode as { children?: TestElement[] } | null;
    if (!parent?.children) return null;
    const idx = parent.children.indexOf(this as unknown as TestElement);
    return idx >= 0 && idx + 1 < parent.children.length ? (parent.children[idx + 1] ?? null) : null;
  }
  override get textContent(): string { return this.childNodes.map((n) => n.textContent).join(""); }
  getAttribute(name: string): string | null { return this.attrs.get(name) ?? null; }
  getAttributeNames(): string[] { return [...this.attrs.keys()]; }
  setAttribute(name: string, value: string): void { this.attrs.set(name, value); }
  hasAttribute(name: string): boolean { return this.attrs.has(name); }
  appendChild<T extends TestNode>(child: T): T {
    child.parentNode = this;
    child.parentElement = this as unknown as TestElement;
    propagateDocument(child, this.ownerDocument);
    this.childNodes.push(child);
    return child;
  }
  remove(): void {
    if (this.parentNode && "childNodes" in this.parentNode) {
      const list = (this.parentNode as { childNodes: TestNode[] }).childNodes;
      const idx = list.indexOf(this);
      if (idx >= 0) list.splice(idx, 1);
    }
    this.parentNode = null;
    this.parentElement = null;
  }
  attachShadow(_init: { mode: "open" | "closed" }): TestShadowRoot {
    const root = new TestShadowRoot(this as unknown as TestElement, this.ownerDocument!);
    this.shadowRoot = root;
    return root;
  }
  contains(other: TestNode | null): boolean {
    for (let cur = other; cur; cur = cur.parentNode) {
      if (cur === this) return true;
    }
    return false;
  }
  getBoundingClientRect(): StubRect { return this.stubRect; }
  getClientRects(): StubRect[] {
    if (this.stubStyle.display === "none") return [];
    if (this.stubRect.width > 0 || this.stubRect.height > 0) return [this.stubRect];
    return [{ left: 0, top: 0, right: 10, bottom: 10, width: 10, height: 10, x: 0, y: 0 }];
  }
  checkVisibility(): boolean {
    return this.stubStyle.display !== "none" && this.stubStyle.visibility !== "hidden" && this.stubStyle.visibility !== "collapse";
  }
  matches(selector: string): boolean { return matchesSelector(this, selector, undefined); }
  closest(selector: string): TestElement | null {
    for (let cur: TestElement | null = this as unknown as TestElement; cur; cur = cur.parentElement) {
      if (cur.matches(selector)) return cur;
    }
    return null;
  }
  querySelectorAll(selector: string): TestElement[] { return querySelectorElements(this.children, selector, this) as TestElement[]; }
  querySelector(selector: string): TestElement | null { return this.querySelectorAll(selector)[0] ?? null; }
}

class TestHTMLElement extends StubElement {
  get innerText(): string { return this.textContent; }
  get scrollHeight(): number { return this.stubRect.height || 600; }
  get namespaceURI(): string { return "http://www.w3.org/1999/xhtml"; }
}
class TestHTMLInputElement extends TestHTMLElement {
  value = "";
  checked = false;
  disabled = false;
  readOnly = false;
  constructor(attrs: Record<string, string>, ownerDocument: TestDocument) {
    super("input", attrs, ownerDocument);
    if (attrs.value !== undefined) this.value = attrs.value;
    if (attrs.checked !== undefined) this.checked = true;
    if (attrs.disabled !== undefined) this.disabled = true;
    if (attrs.readonly !== undefined) this.readOnly = true;
  }
  get type(): string { return this.getAttribute("type") ?? "text"; }
  get labels(): TestElement[] {
    const out: TestElement[] = [];
    const doc = this.ownerDocument;
    if (doc && this.id) {
      for (const label of doc.querySelectorAll(`label[for="${cssEsc(this.id)}"]`)) out.push(label);
    }
    const anc = this.closest("label");
    if (anc && !out.includes(anc)) out.push(anc);
    return out;
  }
}
class TestHTMLTextAreaElement extends TestHTMLElement {
  value = "";
  disabled = false;
  readOnly = false;
  constructor(attrs: Record<string, string>, ownerDocument: TestDocument) {
    super("textarea", attrs, ownerDocument);
    if (attrs.disabled !== undefined) this.disabled = true;
    if (attrs.readonly !== undefined) this.readOnly = true;
  }
}
class TestHTMLSelectElement extends TestHTMLElement {
  disabled = false;
  multiple = false;
  size = 1;
  private _value = "";
  constructor(attrs: Record<string, string>, ownerDocument: TestDocument) {
    super("select", attrs, ownerDocument);
    if (attrs.disabled !== undefined) this.disabled = true;
    if (attrs.multiple !== undefined) this.multiple = true;
  }
  get options(): TestHTMLOptionElement[] { return this.querySelectorAll("option") as TestHTMLOptionElement[]; }
  get value(): string { return this.options.find((o) => o.selected)?.value ?? (this._value || (this.options[0]?.value ?? "")); }
  set value(val: string) { this._value = val; }
}
class TestHTMLOptionElement extends TestHTMLElement {
  selected = false;
  constructor(attrs: Record<string, string>, ownerDocument: TestDocument) {
    super("option", attrs, ownerDocument);
    if (attrs.selected !== undefined) this.selected = true;
  }
  get value(): string { return this.getAttribute("value") ?? this.textContent.trim(); }
  get label(): string { return this.getAttribute("label") ?? this.textContent.trim(); }
}
class TestHTMLAnchorElement extends TestHTMLElement {
  constructor(attrs: Record<string, string>, ownerDocument: TestDocument) { super("a", attrs, ownerDocument); }
  get href(): string {
    const raw = this.getAttribute("href");
    if (!raw) return "";
    const base = this.ownerDocument?.location.href ?? "https://example.test/";
    return URL.canParse(raw, base) ? new URL(raw, base).href : raw;
  }
  get protocol(): string { return URL.canParse(this.href) ? new URL(this.href).protocol : ""; }
}
class TestHTMLDialogElement extends TestHTMLElement {
  isModal = false;
  constructor(attrs: Record<string, string>, ownerDocument: TestDocument) { super("dialog", attrs, ownerDocument); }
  get open(): boolean { return this.hasAttribute("open"); }
  override matches(selector: string): boolean {
    if (selector.trim() === ":modal") return this.isModal || this.getAttribute("aria-modal") === "true";
    return super.matches(selector);
  }
}
class TestHTMLTableElement extends TestHTMLElement {
  constructor(attrs: Record<string, string>, ownerDocument: TestDocument) { super("table", attrs, ownerDocument); }
  get tHead(): { rows: TestHTMLTableRowElement[] } | null {
    const thead = this.children.find((c) => c.tagName === "THEAD");
    return thead ? { rows: thead.children.filter((c): c is TestHTMLTableRowElement => c instanceof TestHTMLTableRowElement) } : null;
  }
  get rows(): TestHTMLTableRowElement[] { return this.querySelectorAll("tr") as TestHTMLTableRowElement[]; }
}
class TestHTMLTableRowElement extends TestHTMLElement {
  constructor(attrs: Record<string, string>, ownerDocument: TestDocument) { super("tr", attrs, ownerDocument); }
  get cells(): TestHTMLTableCellElement[] { return this.children.filter((c): c is TestHTMLTableCellElement => c instanceof TestHTMLTableCellElement); }
  get rowIndex(): number {
    const table = this.closest("table") as TestHTMLTableElement | null;
    return table ? table.rows.indexOf(this) : -1;
  }
}
class TestHTMLTableCellElement extends TestHTMLElement {
  constructor(tag: string, attrs: Record<string, string>, ownerDocument: TestDocument) { super(tag, attrs, ownerDocument); }
  get cellIndex(): number {
    const row = this.parentElement;
    return row instanceof TestHTMLTableRowElement ? row.cells.indexOf(this) : -1;
  }
}

class StubDocument extends TestNode implements TestDocument {
  documentElement: TestElement;
  body: TestElement;
  title = "";
  referrer = "";
  visibilityState: DocumentVisibilityState = "visible";
  readyState: DocumentReadyState = "complete";
  activeElement: TestElement | null = null;
  location: { href: string };
  defaultView: Record<string, unknown>;
  selectionText = "";
  selectionAnchor: TestNode | null = null;
  selectionFocus: TestNode | null = null;
  elementFromPointFn?: (x: number, y: number) => TestElement | null;

  constructor(url = "https://example.test/", title = "Test Page") {
    super(DOCUMENT_NODE);
    this.ownerDocument = this;
    this.title = title;
    this.location = { href: url };
    this.documentElement = new TestHTMLElement("html", {}, this);
    this.body = new TestHTMLElement("body", {}, this);
    this.documentElement.appendChild(this.body);
    this.defaultView = {
      innerWidth: 1280, innerHeight: 800, scrollX: 0, scrollY: 0, top: undefined as unknown,
      getComputedStyle: (el: TestElement) => el.stubStyle,
      getSelection: () => this.selectionText ? { anchorNode: this.selectionAnchor, focusNode: this.selectionFocus, rangeCount: 0, toString: () => this.selectionText, getRangeAt: () => ({ intersectsNode: () => false }) } : null
    };
    this.defaultView.top = this.defaultView;
  }
  get scrollingElement(): TestElement { return this.documentElement; }
  createRange(): { selectNodeContents(node: TestNode): void; getClientRects(): StubRect[]; detach(): void } {
    let target: TestNode | null = null;
    return {
      selectNodeContents(node: TestNode): void { target = node; },
      getClientRects(): StubRect[] {
        if (target instanceof StubElement) return target.getClientRects();
        return target?.parentElement ? target.parentElement.getClientRects() : [];
      },
      detach(): void {}
    };
  }
  createTreeWalker(root: TestNode, whatToShow: number, filter?: { acceptNode?(node: TestNode): number }): { nextNode(): TestNode | null } {
    const collected: TestNode[] = [];
    const visit = (node: TestNode): void => {
      if ((whatToShow & 4) !== 0 && node.nodeType === TEXT_NODE) {
        if (!filter?.acceptNode || filter.acceptNode(node) === 1) collected.push(node);
      }
      if ("childNodes" in node && Array.isArray((node as { childNodes: TestNode[] }).childNodes)) {
        for (const child of (node as { childNodes: TestNode[] }).childNodes) visit(child);
      }
    };
    visit(root);
    let index = 0;
    return { nextNode: () => collected[index++] ?? null };
  }
  elementFromPoint(x: number, y: number): TestElement | null { return this.elementFromPointFn ? this.elementFromPointFn(x, y) : null; }
  getElementById(id: string): TestElement | null { return (collectDescendants([this.documentElement]) as TestElement[]).find((el) => el.id === id) ?? null; }
  querySelectorAll(selector: string): TestElement[] { return querySelectorElements([this.documentElement], selector, undefined) as TestElement[]; }
  querySelector(selector: string): TestElement | null { return this.querySelectorAll(selector)[0] ?? null; }
  el(tag: string, attrs: Record<string, string> = {}, children: Array<TestNode | string> = []): TestElement {
    const lower = tag.toLowerCase();
    const element = lower === "input" ? new TestHTMLInputElement(attrs, this)
      : lower === "textarea" ? new TestHTMLTextAreaElement(attrs, this)
        : lower === "select" ? new TestHTMLSelectElement(attrs, this)
          : lower === "option" ? new TestHTMLOptionElement(attrs, this)
            : lower === "a" ? new TestHTMLAnchorElement(attrs, this)
              : lower === "dialog" ? new TestHTMLDialogElement(attrs, this)
                : lower === "table" ? new TestHTMLTableElement(attrs, this)
                  : lower === "tr" ? new TestHTMLTableRowElement(attrs, this)
                    : lower === "td" || lower === "th" ? new TestHTMLTableCellElement(lower, attrs, this)
                      : new TestHTMLElement(lower, attrs, this);
    for (const child of children) element.appendChild(typeof child === "string" ? new TestText(child, this) : child);
    return element;
  }
}

export function createTestDocument(url = "https://example.test/", title = "Test Page"): TestDocument { return new StubDocument(url, title); }

export function withTestDom<T>(doc: TestDocument, fn: () => T): T {
  const globals = globalThis as unknown as Record<string, unknown>;
  const bindings: Record<string, unknown> = {
    Node: Object.assign(TestNode, { ELEMENT_NODE, TEXT_NODE, DOCUMENT_NODE, DOCUMENT_FRAGMENT_NODE }),
    NodeFilter: { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2 },
    Element: StubElement, HTMLElement: TestHTMLElement, HTMLInputElement: TestHTMLInputElement,
    HTMLTextAreaElement: TestHTMLTextAreaElement, HTMLSelectElement: TestHTMLSelectElement, HTMLOptionElement: TestHTMLOptionElement,
    HTMLAnchorElement: TestHTMLAnchorElement, HTMLDialogElement: TestHTMLDialogElement, HTMLTableElement: TestHTMLTableElement,
    HTMLTableRowElement: TestHTMLTableRowElement, HTMLTableCellElement: TestHTMLTableCellElement,
    ShadowRoot: TestShadowRoot, Document: StubDocument, document: doc, window: doc.defaultView, location: doc.location,
    history: { length: 1 }, CSS: { escape: cssEsc }, getComputedStyle: (el: TestElement) => el.stubStyle
  };
  const previous = new Map(Object.keys(bindings).map((k) => [k, Object.getOwnPropertyDescriptor(globals, k)]));
  try {
    for (const [k, v] of Object.entries(bindings)) Object.defineProperty(globals, k, { configurable: true, writable: true, value: v });
    return fn();
  } finally {
    for (const [k, desc] of previous) {
      if (desc) Object.defineProperty(globals, k, desc);
      else Reflect.deleteProperty(globals, k);
    }
  }
}

function cssEsc(value: string): string { return value.replace(/[^a-zA-Z0-9_-]/gu, (ch) => `\\${ch}`); }

function propagateDocument(node: TestNode, doc: TestDocument | null): void {
  node.ownerDocument = doc;
  if (node instanceof StubElement) {
    for (const c of node.childNodes) propagateDocument(c, doc);
    if (node.shadowRoot) propagateDocument(node.shadowRoot, doc);
  } else if (node instanceof TestShadowRoot) {
    for (const c of node.childNodes) propagateDocument(c, doc);
  }
}
