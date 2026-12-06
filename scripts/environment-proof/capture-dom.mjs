// Converts a serialized recorded `capture.json` tree (or prove-page test tree) into
// standards-faithful Document and Element objects so the product's own builder
// (`captureEnvironmentView` + `mergeFrameEnvironmentViews`) runs directly over it.

import { matchesSelector, querySelectorElements, unescapeCssToken } from "./selector-match.mjs";

const ELEMENT_NODE = 1;
const TEXT_NODE = 3;
const DOCUMENT_NODE = 9;
const DOCUMENT_FRAGMENT_NODE = 11;

const DEFAULT_STYLE = Object.freeze({ display: "block", visibility: "visible", position: "static", cursor: "auto", overflowX: "visible", overflowY: "visible" });
const HIDDEN_STYLE = Object.freeze({ display: "none", visibility: "visible", position: "static", cursor: "auto", overflowX: "visible", overflowY: "visible" });

class CaptureNode {
  parentElement = null;
  parentNode = null;
  ownerDocument = null;
  constructor(nodeType) { this.nodeType = nodeType; }
  get isConnected() {
    if (!this.ownerDocument) return false;
    let cur = this;
    while (cur) {
      if (cur === this.ownerDocument.documentElement) return true;
      cur = cur.parentNode;
    }
    return false;
  }
  getRootNode() {
    let cur = this;
    while (cur.parentNode) cur = cur.parentNode;
    return cur;
  }
  get textContent() { return ""; }
}

class CaptureText extends CaptureNode {
  constructor(nodeValue, ownerDocument) {
    super(TEXT_NODE);
    this.nodeValue = nodeValue;
    this.ownerDocument = ownerDocument;
  }
  get textContent() { return this.nodeValue; }
}

class CaptureClassList {
  constructor(el) { this.el = el; }
  _tokens() {
    const trimmed = (this.el.getAttribute("class") ?? "").trim();
    return trimmed ? trimmed.split(/\s+/u) : [];
  }
  get length() { return this._tokens().length; }
  contains(name) { return this._tokens().includes(name); }
  *[Symbol.iterator]() { yield* this._tokens(); }
}

class CaptureElement extends CaptureNode {
  constructor(tag, attrs, ownerDocument, rawNode) {
    super(ELEMENT_NODE);
    this.tagName = String(tag).toUpperCase();
    this.ownerDocument = ownerDocument;
    this.rawNode = rawNode;
    this.childNodes = [];
    this.children = [];
    this.attrs = new Map(Object.entries(attrs ?? {}));
    this.classList = new CaptureClassList(this);
    this.shadowRoot = null;
    this.assignedSlot = null;
    this.isContentEditable = attrs?.contenteditable !== undefined && String(attrs.contenteditable).trim().toLowerCase() !== "false";
    this.stubStyle = rawNode?.visible === false ? HIDDEN_STYLE : DEFAULT_STYLE;
    this.stubRect = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 };
    if (rawNode?.frameUnavailable) this.frameUnavailable = true;
    this.contentDocument = null;
  }
  get id() { return this.attrs.get("id") ?? ""; }
  get localName() { return this.tagName.toLowerCase(); }
  get namespaceURI() { return this.localName === "svg" ? "http://www.w3.org/2000/svg" : "http://www.w3.org/1999/xhtml"; }
  get attributes() { return [...this.attrs.entries()].map(([name, value]) => ({ name, value })); }
  get firstChild() { return this.childNodes[0] ?? null; }
  get firstElementChild() { return this.children[0] ?? null; }
  get childElementCount() { return this.children.length; }
  get previousElementSibling() {
    const parent = this.parentNode;
    if (!parent?.children) return null;
    const idx = parent.children.indexOf(this);
    return idx > 0 ? parent.children[idx - 1] ?? null : null;
  }
  get textContent() { return this.childNodes.map((n) => n.textContent).join(""); }
  get innerText() { return this.textContent; }
  get scrollHeight() { return this.stubRect.height || 800; }
  getAttribute(name) { return this.attrs.has(name) ? this.attrs.get(name) : null; }
  getAttributeNames() { return [...this.attrs.keys()]; }
  hasAttribute(name) { return this.attrs.has(name); }
  appendChild(child) {
    child.parentNode = this;
    child.parentElement = this;
    this.childNodes.push(child);
    if (child instanceof CaptureElement) this.children.push(child);
    return child;
  }
  contains(other) {
    for (let cur = other; cur; cur = cur.parentNode) {
      if (cur === this) return true;
    }
    return false;
  }
  getBoundingClientRect() { return this.stubRect; }
  getClientRects() {
    return this.rawNode?.visible === false ? [] : [{ left: 0, top: 0, right: 10, bottom: 10, width: 10, height: 10, x: 0, y: 0 }];
  }
  checkVisibility() { return this.rawNode?.visible !== false; }
  matches(selector) { return matchesSelector(this, selector, undefined); }
  closest(selector) {
    for (let cur = this; cur; cur = cur.parentElement) {
      if (cur.matches(selector)) return cur;
    }
    return null;
  }
  querySelectorAll(selector) { return querySelectorElements(this.children, selector, this); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
}

class CaptureHTMLElement extends CaptureElement {}

class CaptureHTMLInputElement extends CaptureHTMLElement {
  constructor(attrs, doc, rawNode) {
    super("input", attrs, doc, rawNode);
    this.value = typeof rawNode?.value === "string" ? rawNode.value : (attrs?.value ?? "");
    this.checked = typeof rawNode?.checked === "boolean" ? rawNode.checked : attrs?.checked !== undefined;
    this.disabled = Boolean(rawNode?.disabled) || attrs?.disabled !== undefined;
    this.readOnly = attrs?.readonly !== undefined;
  }
  get type() { return this.getAttribute("type") ?? "text"; }
  get labels() {
    const out = [];
    if (this.id && this.ownerDocument) {
      for (const label of this.ownerDocument.querySelectorAll(`label[for="${cssEsc(this.id)}"]`)) out.push(label);
    }
    const anc = this.closest("label");
    if (anc && !out.includes(anc)) out.push(anc);
    return out;
  }
}

class CaptureHTMLTextAreaElement extends CaptureHTMLElement {
  constructor(attrs, doc, rawNode) {
    super("textarea", attrs, doc, rawNode);
    this._value = typeof rawNode?.value === "string" ? rawNode.value : undefined;
    this.disabled = Boolean(rawNode?.disabled) || attrs?.disabled !== undefined;
    this.readOnly = attrs?.readonly !== undefined;
  }
  get value() { return this._value ?? this.textContent; }
}

class CaptureHTMLSelectElement extends CaptureHTMLElement {
  constructor(attrs, doc, rawNode) {
    super("select", attrs, doc, rawNode);
    const rawVal = rawNode?.value;
    this._fallbackValue = Array.isArray(rawVal) ? (rawVal[0] ?? "") : (typeof rawVal === "string" ? rawVal : "");
    this.disabled = Boolean(rawNode?.disabled) || attrs?.disabled !== undefined;
    this.multiple = attrs?.multiple !== undefined;
    this.size = Number(attrs?.size ?? 1) || 1;
  }
  get options() { return this.querySelectorAll("option"); }
  get value() {
    const selected = this.options.find((o) => o.selected);
    return selected ? selected.value : this._fallbackValue;
  }
}

class CaptureHTMLOptionElement extends CaptureHTMLElement {
  constructor(attrs, doc, rawNode) {
    super("option", attrs, doc, rawNode);
    this.selected = typeof rawNode?.selected === "boolean" ? rawNode.selected : attrs?.selected !== undefined;
  }
  get value() { return this.getAttribute("value") ?? this.textContent.trim(); }
  get label() { return this.getAttribute("label") ?? this.textContent.trim(); }
}

class CaptureHTMLAnchorElement extends CaptureHTMLElement {
  constructor(attrs, doc, rawNode) { super("a", attrs, doc, rawNode); }
  get href() {
    const raw = this.getAttribute("href");
    if (!raw) return "";
    const base = this.ownerDocument?.location.href ?? "https://example.test/";
    return URL.canParse(raw, base) ? new URL(raw, base).href : raw;
  }
  get protocol() { return URL.canParse(this.href) ? new URL(this.href).protocol : ""; }
}

class CaptureHTMLDialogElement extends CaptureHTMLElement {
  constructor(attrs, doc, rawNode) { super("dialog", attrs, doc, rawNode); }
  get open() { return this.hasAttribute("open"); }
  matches(selector) {
    if (selector.trim() === ":modal") return this.getAttribute("aria-modal") === "true";
    return super.matches(selector);
  }
}

class CaptureHTMLTableElement extends CaptureHTMLElement {
  constructor(attrs, doc, rawNode) { super("table", attrs, doc, rawNode); }
  get tHead() {
    const thead = this.children.find((c) => c.tagName === "THEAD");
    return thead ? { rows: thead.children.filter((c) => c instanceof CaptureHTMLTableRowElement) } : null;
  }
  get rows() { return this.querySelectorAll("tr"); }
}

class CaptureHTMLTableRowElement extends CaptureHTMLElement {
  constructor(attrs, doc, rawNode) { super("tr", attrs, doc, rawNode); }
  get cells() { return this.children.filter((c) => c instanceof CaptureHTMLTableCellElement); }
  get rowIndex() {
    const table = this.closest("table");
    return table ? table.rows.indexOf(this) : -1;
  }
}

class CaptureHTMLTableCellElement extends CaptureHTMLElement {
  constructor(tag, attrs, doc, rawNode) { super(tag, attrs, doc, rawNode); }
  get cellIndex() {
    const row = this.parentElement;
    return row instanceof CaptureHTMLTableRowElement ? row.cells.indexOf(this) : -1;
  }
}

class CaptureDocument extends CaptureNode {
  constructor(url, title) {
    super(DOCUMENT_NODE);
    this.ownerDocument = this;
    this.location = { href: url };
    this.title = title ?? "";
    this.referrer = "";
    this.visibilityState = "visible";
    this.readyState = "complete";
    this.activeElement = null;
    this.byId = new Map();
    this.allElements = [];
    this.byTag = new Map();
    this.documentElement = null;
    this.body = null;
    this.defaultView = {
      innerWidth: 1280, innerHeight: 800, scrollX: 0, scrollY: 0,
      getComputedStyle: (el) => el.stubStyle ?? DEFAULT_STYLE,
      getSelection: () => null
    };
    this.defaultView.top = this.defaultView;
  }
  get scrollingElement() { return this.documentElement; }
  registerElement(el) {
    this.allElements.push(el);
    if (el.id && !this.byId.has(el.id)) this.byId.set(el.id, el);
    const tag = el.tagName.toLowerCase();
    const bucket = this.byTag.get(tag) ?? [];
    bucket.push(el);
    this.byTag.set(tag, bucket);
  }
  getElementById(id) { return this.byId.get(id) ?? null; }
  querySelectorAll(selector) {
    const trimmed = selector.trim();
    if (/^#[a-zA-Z0-9_\\:-]+$/u.test(trimmed)) {
      const targetId = unescapeCssToken(trimmed.slice(1));
      return this.allElements.filter((el) => el.id === targetId);
    }
    if (/^[a-zA-Z0-9-]+$/u.test(trimmed)) {
      return this.byTag.get(trimmed.toLowerCase()) ?? [];
    }
    return this.allElements.filter((el) => matchesSelector(el, selector, undefined));
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
}

/** Builds a top-level DOM document plus any child frame documents from a `capture.json` tree. */
export function buildDomFromCapture(capture) {
  const pageUrl = capture.metadata?.finalUrl ?? "https://example.test/";
  const title = capture.metadata?.title ?? "";
  const rawToDom = new Map();
  const domToRaw = new Map();
  const childFrames = [];
  let nextFrameId = 1;

  function buildDoc(rootRaw, docUrl, docTitle) {
    const doc = new CaptureDocument(docUrl, docTitle);
    const buildElement = (raw) => {
      const el = createElement(raw, doc);
      doc.registerElement(el);
      rawToDom.set(raw, el);
      domToRaw.set(el, raw);

      if (raw.tag === "iframe") {
        const subChildren = (raw.children ?? []).filter((c) => c.text === undefined);
        if (!raw.frameUnavailable && subChildren.length > 0) {
          const childFrameId = nextFrameId++;
          const childDoc = buildChildFrameDoc(subChildren, raw.attributes?.src || docUrl, raw.attributes?.title || "");
          el.contentDocument = childDoc;
          childFrames.push({ frameId: childFrameId, frameElement: el, doc: childDoc });
        }
        return el;
      }

      for (const child of raw.children ?? []) {
        if (child.text !== undefined) el.appendChild(new CaptureText(child.text, doc));
        else el.appendChild(buildElement(child));
      }
      return el;
    };

    const rootTag = String(rootRaw.tag ?? "body").toLowerCase();
    if (rootTag === "html") {
      doc.documentElement = buildElement(rootRaw);
      doc.body = doc.documentElement.children.find((c) => c.tagName === "BODY") ?? doc.documentElement;
    } else {
      const html = new CaptureHTMLElement("html", {}, doc, null);
      doc.documentElement = html;
      doc.registerElement(html);
      const bodyEl = buildElement(rootRaw);
      html.appendChild(bodyEl);
      doc.body = bodyEl;
    }

    return doc;
  }

  function buildChildFrameDoc(roots, docUrl, docTitle) {
    if (roots.length === 1 && ["html", "body"].includes(String(roots[0].tag).toLowerCase())) {
      return buildDoc(roots[0], docUrl, docTitle);
    }
    return buildDoc({ tag: "body", attributes: {}, children: roots }, docUrl, docTitle);
  }

  const topDoc = buildDoc(capture.tree, pageUrl, title);
  return { topDoc, childFrames, rawToDom, domToRaw };
}

/** Installs DOM globals temporarily while executing `fn`. */
export function withCaptureDomGlobals(doc, fn) {
  const globals = globalThis;
  const bindings = {
    Node: Object.assign(CaptureNode, { ELEMENT_NODE, TEXT_NODE, DOCUMENT_NODE, DOCUMENT_FRAGMENT_NODE }),
    Element: CaptureElement,
    HTMLElement: CaptureHTMLElement,
    HTMLInputElement: CaptureHTMLInputElement,
    HTMLTextAreaElement: CaptureHTMLTextAreaElement,
    HTMLSelectElement: CaptureHTMLSelectElement,
    HTMLOptionElement: CaptureHTMLOptionElement,
    HTMLAnchorElement: CaptureHTMLAnchorElement,
    HTMLDialogElement: CaptureHTMLDialogElement,
    HTMLTableElement: CaptureHTMLTableElement,
    HTMLTableRowElement: CaptureHTMLTableRowElement,
    HTMLTableCellElement: CaptureHTMLTableCellElement,
    ShadowRoot: class CaptureShadowRoot {},
    Document: CaptureDocument,
    document: doc,
    window: doc.defaultView,
    location: doc.location,
    history: { length: 1 },
    CSS: { escape: cssEsc },
    getComputedStyle: (el) => el.stubStyle ?? DEFAULT_STYLE
  };
  const previous = new Map(Object.keys(bindings).map((k) => [k, Object.getOwnPropertyDescriptor(globals, k)]));
  try {
    for (const [k, v] of Object.entries(bindings)) {
      Object.defineProperty(globals, k, { configurable: true, writable: true, value: v });
    }
    return fn();
  } finally {
    for (const [k, desc] of previous) {
      if (desc) Object.defineProperty(globals, k, desc);
      else Reflect.deleteProperty(globals, k);
    }
  }
}

function createElement(raw, doc) {
  const tag = String(raw.tag).toLowerCase();
  const attrs = raw.attributes ?? {};
  if (tag === "input") return new CaptureHTMLInputElement(attrs, doc, raw);
  if (tag === "textarea") return new CaptureHTMLTextAreaElement(attrs, doc, raw);
  if (tag === "select") return new CaptureHTMLSelectElement(attrs, doc, raw);
  if (tag === "option") return new CaptureHTMLOptionElement(attrs, doc, raw);
  if (tag === "a") return new CaptureHTMLAnchorElement(attrs, doc, raw);
  if (tag === "dialog") return new CaptureHTMLDialogElement(attrs, doc, raw);
  if (tag === "table") return new CaptureHTMLTableElement(attrs, doc, raw);
  if (tag === "tr") return new CaptureHTMLTableRowElement(attrs, doc, raw);
  if (tag === "td" || tag === "th") return new CaptureHTMLTableCellElement(tag, attrs, doc, raw);
  return new CaptureHTMLElement(tag, attrs, doc, raw);
}

function cssEsc(value) {
  return String(value).replace(/[^a-zA-Z0-9_-]/gu, (ch) => `\\${ch}`);
}
