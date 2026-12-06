import assert from "node:assert/strict";
import test from "node:test";
import { loadCore } from "../load-core.mjs";
import { matchesSelector, querySelectorElements } from "../selector-match.mjs";

const core = await loadCore("source");
const KEY = new Uint8Array(32).fill(7);

const ELEMENT_NODE = 1;
const TEXT_NODE = 3;
const DOCUMENT_NODE = 9;
const DOCUMENT_FRAGMENT_NODE = 11;

class ProofNode {
  parentElement = null;
  parentNode = null;
  ownerDocument = null;
  constructor(nodeType) { this.nodeType = nodeType; }
  get isConnected() {
    if (!this.ownerDocument) return false;
    let cur = this;
    while (cur) {
      if (cur === this.ownerDocument.documentElement) return true;
      cur = cur instanceof ProofShadowRoot ? cur.host : cur.parentNode;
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

class ProofText extends ProofNode {
  constructor(value, ownerDocument) {
    super(TEXT_NODE);
    this.nodeValue = value;
    this.ownerDocument = ownerDocument;
  }
  get textContent() { return this.nodeValue; }
}

class ProofShadowRoot extends ProofNode {
  childNodes = [];
  activeElement = null;
  constructor(host, ownerDocument) {
    super(DOCUMENT_FRAGMENT_NODE);
    this.host = host;
    this.ownerDocument = ownerDocument;
  }
  get children() { return this.childNodes.filter((n) => n instanceof ProofElement); }
  appendChild(child) {
    child.parentNode = this;
    child.parentElement = null;
    setDoc(child, this.ownerDocument);
    this.childNodes.push(child);
    return child;
  }
  querySelectorAll(sel) { return querySelectorElements(this.children, sel, undefined); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
}

class ProofClassList {
  constructor(el) { this.el = el; }
  _tokens() {
    const raw = (this.el.getAttribute("class") ?? "").trim();
    return raw ? raw.split(/\s+/u) : [];
  }
  get length() { return this._tokens().length; }
  contains(name) { return this._tokens().includes(name); }
  *[Symbol.iterator]() { yield* this._tokens(); }
}

class ProofElement extends ProofNode {
  childNodes = [];
  shadowRoot = null;
  assignedSlot = null;
  stubStyle = { display: "block", visibility: "visible", position: "static", cursor: "auto" };
  stubRect = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 };
  frameUnavailable = false;
  contentDocument = null;
  constructor(tag, attrs, ownerDocument) {
    super(ELEMENT_NODE);
    this.tagName = tag.toUpperCase();
    this.attrs = new Map(Object.entries(attrs ?? {}));
    this.ownerDocument = ownerDocument;
    this.classList = new ProofClassList(this);
  }
  get id() { return this.attrs.get("id") ?? ""; }
  get localName() { return this.tagName.toLowerCase(); }
  get namespaceURI() { return this.localName === "svg" ? "http://www.w3.org/2000/svg" : "http://www.w3.org/1999/xhtml"; }
  get attributes() { return [...this.attrs.entries()].map(([name, value]) => ({ name, value })); }
  get children() { return this.childNodes.filter((n) => n instanceof ProofElement); }
  get firstChild() { return this.childNodes[0] ?? null; }
  get firstElementChild() { return this.children[0] ?? null; }
  get childElementCount() { return this.children.length; }
  get textContent() { return this.childNodes.map((n) => n.textContent).join(""); }
  get innerText() { return this.textContent; }
  get scrollHeight() { return 800; }
  getAttribute(name) { return this.attrs.has(name) ? this.attrs.get(name) : null; }
  getAttributeNames() { return [...this.attrs.keys()]; }
  hasAttribute(name) { return this.attrs.has(name); }
  appendChild(child) {
    child.parentNode = this;
    child.parentElement = this;
    setDoc(child, this.ownerDocument);
    this.childNodes.push(child);
    return child;
  }
  remove() {
    if (this.parentNode?.childNodes) {
      const i = this.parentNode.childNodes.indexOf(this);
      if (i >= 0) this.parentNode.childNodes.splice(i, 1);
    }
    this.parentNode = null;
    this.parentElement = null;
  }
  attachShadow() {
    this.shadowRoot = new ProofShadowRoot(this, this.ownerDocument);
    return this.shadowRoot;
  }
  contains(other) {
    for (let cur = other; cur; cur = cur.parentNode) {
      if (cur === this) return true;
    }
    return false;
  }
  getBoundingClientRect() { return this.stubRect; }
  getClientRects() {
    return this.stubStyle.display === "none" ? [] : [{ left: 0, top: 0, right: 10, bottom: 10, width: 10, height: 10 }];
  }
  checkVisibility() {
    return this.stubStyle.display !== "none" && this.stubStyle.visibility !== "hidden" && this.stubStyle.visibility !== "collapse";
  }
  matches(sel) { return matchesSelector(this, sel, undefined); }
  closest(sel) {
    for (let cur = this; cur; cur = cur.parentElement) {
      if (cur.matches(sel)) return cur;
    }
    return null;
  }
  querySelectorAll(sel) { return querySelectorElements(this.children, sel, this); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
}

class ProofHTMLInputElement extends ProofElement {
  value = "";
  checked = false;
  constructor(attrs, doc) {
    super("input", attrs, doc);
    if (attrs?.value !== undefined) this.value = attrs.value;
    if (attrs?.checked !== undefined) this.checked = true;
  }
  get type() { return this.getAttribute("type") ?? "text"; }
  get labels() { return []; }
}

class ProofDocument extends ProofNode {
  title = "";
  readyState = "complete";
  activeElement = null;
  constructor(url = "https://proof.test/", title = "Proof") {
    super(DOCUMENT_NODE);
    this.ownerDocument = this;
    this.location = { href: url };
    this.title = title;
    this.documentElement = new ProofElement("html", {}, this);
    this.body = new ProofElement("body", {}, this);
    this.documentElement.appendChild(this.body);
    this.defaultView = {
      innerWidth: 1280,
      innerHeight: 800,
      scrollX: 0,
      scrollY: 0,
      getComputedStyle: (el) => el.stubStyle,
      getSelection: () => null
    };
    this.defaultView.top = this.defaultView;
  }
  get scrollingElement() { return this.documentElement; }
  elementFromPoint(x, y) { return this.elementFromPointFn ? this.elementFromPointFn(x, y) : null; }
  getElementById(id) {
    return querySelectorElements([this.documentElement], "*", undefined).find((el) => el.id === id) ?? null;
  }
  querySelectorAll(sel) { return querySelectorElements([this.documentElement], sel, undefined); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
  el(tag, attrs = {}, children = []) {
    const e = tag === "input" ? new ProofHTMLInputElement(attrs, this) : new ProofElement(tag, attrs, this);
    for (const c of children) e.appendChild(typeof c === "string" ? new ProofText(c, this) : c);
    return e;
  }
}

function withProofDom(doc, fn) {
  const g = globalThis;
  const map = {
    Node: Object.assign(ProofNode, { ELEMENT_NODE, TEXT_NODE, DOCUMENT_NODE, DOCUMENT_FRAGMENT_NODE }),
    Element: ProofElement,
    HTMLElement: ProofElement,
    HTMLInputElement: ProofHTMLInputElement,
    HTMLTextAreaElement: ProofElement,
    HTMLSelectElement: ProofElement,
    HTMLAnchorElement: ProofElement,
    HTMLDialogElement: ProofElement,
    HTMLTableElement: ProofElement,
    HTMLTableRowElement: ProofElement,
    HTMLTableCellElement: ProofElement,
    ShadowRoot: ProofShadowRoot,
    Document: ProofDocument,
    document: doc,
    window: doc.defaultView,
    location: doc.location,
    history: { length: 1 },
    CSS: { escape: (v) => String(v).replace(/[^a-zA-Z0-9_-]/gu, (c) => `\\${c}`) },
    getComputedStyle: (el) => el.stubStyle
  };
  const prev = new Map(Object.keys(map).map((k) => [k, Object.getOwnPropertyDescriptor(g, k)]));
  try {
    for (const [k, v] of Object.entries(map)) Object.defineProperty(g, k, { configurable: true, writable: true, value: v });
    return fn();
  } finally {
    for (const [k, d] of prev) {
      if (d) Object.defineProperty(g, k, d);
      else Reflect.deleteProperty(g, k);
    }
  }
}

function setDoc(n, doc) {
  n.ownerDocument = doc;
  for (const c of n.childNodes ?? []) setDoc(c, doc);
  if (n.shadowRoot) setDoc(n.shadowRoot, doc);
}

function findNodes(nodes, pred) {
  const out = [];
  for (const n of nodes) {
    if (pred(n)) out.push(n);
    if (n.children) out.push(...findNodes(n.children, pred));
  }
  return out;
}

test("proves hidden nodes, covers/coveredBy, G24 wayOut/offer, generated ids, secrets, and Core rendering", () => {
  const doc = new ProofDocument("https://proof.test/checkout", "Checkout");
  const payBtn = doc.el("button", { id: ":r13b8o:" }, ["Pay now"]);
  payBtn.stubRect = { x: 40, y: 40, left: 40, top: 40, right: 160, bottom: 80, width: 120, height: 40 };

  const cardInput = doc.el("input", { id: "mat-input-3", name: "cvc", "aria-label": "Security code", value: "987" }, []);
  cardInput.value = "987";

  const hiddenDrawer = doc.el("div", {}, [doc.el("button", {}, ["Hidden Menu Action"])]);
  hiddenDrawer.stubStyle = { display: "none", visibility: "visible", position: "static" };

  const overlay = doc.el("div", { role: "dialog", "aria-modal": "true", "aria-label": "Cookie consent" }, []);
  overlay.stubStyle = { display: "block", visibility: "visible", position: "fixed" };
  overlay.stubRect = { x: 0, y: 0, left: 0, top: 0, right: 600, bottom: 400, width: 600, height: 400 };
  const allowBtn = doc.el("button", {}, ["Accept all cookies"]);
  allowBtn.stubRect = { x: 20, y: 300, left: 20, top: 300, right: 140, bottom: 340, width: 120, height: 40 };
  const declineBtn = doc.el("button", {}, ["Reject optional cookies"]);
  declineBtn.stubRect = { x: 180, y: 300, left: 180, top: 300, right: 320, bottom: 340, width: 140, height: 40 };
  overlay.appendChild(allowBtn);
  overlay.appendChild(declineBtn);

  for (const node of [payBtn, cardInput, hiddenDrawer, overlay]) doc.body.appendChild(node);
  doc.elementFromPointFn = (x, y) => (y >= 300 ? (x < 160 ? allowBtn : declineBtn) : overlay);

  withProofDom(doc, () => {
    const view = core.captureEnvironmentView({ includeHidden: true });
    assert.equal(core.checkEnvironmentView(core.webEnvironment, view).ok, true);
    assert.equal(JSON.stringify(view).includes("987"), false);

    const ids = new core.EnvironmentNodeIds(core.environmentNodeRules(core.webEnvironment), KEY).assign(view);
    const rendered = core.renderEnvironmentView(view, ids, { attributes: core.webEnvironment.attributes }).text;

    assert.equal(rendered.includes("Hidden Menu Action"), false);
    assert.equal(rendered.includes("wayOut"), false);
    assert.equal(rendered.includes("offer"), false);

    const all = findNodes(view.nodes, () => true);
    const payNode = all.find((n) => n.attributes.text === "Pay now");
    const overlayNode = all.find((n) => n.attributes.layer === "dialog");
    const cvcNode = all.find((n) => n.attributes.text === "Security code");
    const allowNode = all.find((n) => n.attributes.text === "Accept all cookies");
    const declineNode = all.find((n) => n.attributes.text === "Reject optional cookies");

    assert.equal(payNode.attributes.elementId, undefined);
    assert.equal(payNode.attributes.covered, true);
    assert.equal(payNode.attributes.coveredBy, overlayNode.ref);
    assert.equal(overlayNode.attributes.covers, 1);
    assert.equal(cvcNode.attributes.elementId, undefined);
    assert.deepEqual(cvcNode.secret, ["value"]);
    assert.equal(allowNode.attributes.offer, true);
    assert.equal(declineNode.attributes.wayOut, true);
    assert.equal(core.resolveEnvironmentRef(payNode.ref), payBtn);
    payBtn.remove();
    assert.equal(core.resolveEnvironmentRef(payNode.ref), undefined);
  });
});

test("proves shadow roots, frame merging, single-node describe, and Core identity stability", () => {
  const topDoc = new ProofDocument("https://site.test/", "Site");
  const widget = topDoc.el("rf-consent", {}, []);
  const shadow = widget.attachShadow();
  const widgetBtn = topDoc.el("button", { class: "primary" }, ["Continue"]);
  shadow.appendChild(widgetBtn);
  const frameEl = topDoc.el("iframe", { id: "child-frame", src: "https://other.test/child" }, []);
  frameEl.contentDocument = null;
  topDoc.body.appendChild(widget);
  topDoc.body.appendChild(frameEl);

  const childDoc = new ProofDocument("https://other.test/child", "Child");
  const childBtn = childDoc.el("button", {}, ["Child Action"]);
  childDoc.body.appendChild(childBtn);

  const topView = withProofDom(topDoc, () => core.captureEnvironmentView({ frameId: 0 }));
  const childView = withProofDom(childDoc, () => core.captureEnvironmentView({ frameId: 1, document: childDoc }));
  const frameNode = findNodes(topView.nodes, (n) => n.attributes.elementId === "child-frame")[0];
  const merged = core.mergeFrameEnvironmentViews(topView, [{ frameId: 1, frameRef: frameNode.ref, view: childView }]);

  assert.equal(core.checkEnvironmentView(core.webEnvironment, merged).ok, true);
  const shadowNode = findNodes(merged.nodes, (n) => n.attributes.text === "Continue")[0];
  assert.ok(String(shadowNode.attributes.selector).endsWith("rf-consent >> button"));

  const mergedChildBtn = findNodes(merged.nodes, (n) => n.attributes.text === "Child Action")[0];
  assert.equal(mergedChildBtn.attributes.frame, 1);
  assert.equal(core.parseEnvironmentRef(mergedChildBtn.ref)?.frameId, 1);

  withProofDom(childDoc, () => {
    const single = core.describeElementAsEnvironmentNode(childBtn, { frameId: 1 });
    assert.equal(single.attributes.frame, 1);
    assert.equal(core.resolveEnvironmentRef(single.ref), childBtn);
  });
});
