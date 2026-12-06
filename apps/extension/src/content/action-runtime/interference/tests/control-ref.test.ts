// Covering layer and way-out control tests: covered-layer sentences name the
// cover and its controls without leaking raw client refs, and ref resolution binds directly
// by EnvironmentView ref.

import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { captureEnvironmentView, describeElementAsEnvironmentNode } from "../../../environment-view";
import { el, installStubDocument, stubDocument, type StubElement } from "../../../tests/stub-dom";
import type { BrowserActionCommand } from "../../../types";
import { resolveTarget } from "../../resolve-target";
import { controlRefOf, coveringLayerSentence } from "..";
import { closesOnPress, h, place, withPage, zonedView } from "./fake-layer";

function wireStubDom(t: TestContext, doc: ReturnType<typeof stubDocument>): void {
  const scope = globalThis as unknown as Record<string, unknown>;
  const prevNode = scope.Node;
  scope.Node = { TEXT_NODE: 3, ELEMENT_NODE: 1 };
  t.after(() => {
    if (prevNode === undefined) delete scope.Node;
    else scope.Node = prevNode;
  });
  const rawQuerySelectorAll = doc.querySelectorAll.bind(doc);
  doc.querySelectorAll = ((selector: string) =>
    selector.includes("*=") ? [] : rawQuerySelectorAll(selector)) as typeof doc.querySelectorAll;
  const mutableDoc = doc as unknown as Record<string, unknown>;
  mutableDoc.body = doc.querySelector("body");
  mutableDoc.defaultView = {
    getComputedStyle: (node: StubElement) => ({
      display: node.hasAttribute("hidden") ? "none" : "block",
      visibility: "visible",
      position: "fixed"
    })
  };
  const attach = (node: StubElement): void => {
    Object.defineProperty(node, "ownerDocument", { value: doc, configurable: true });
    (node as unknown as { getClientRects?: () => unknown[] }).getClientRects = () =>
      node.hasAttribute("hidden") ? [] : [{}];
    for (const child of node.children) attach(child);
  };
  for (const child of doc.children) attach(child);
}

function installCatalogue(t: TestContext): { later: Element; subscribe: Element; offer: Element } {
  const document = stubDocument();
  const later = el("button", { type: "button" }, "Maybe later");
  const subscribe = el("button", { type: "button" }, "Subscribe me");
  const offer = el(
    "div",
    { role: "dialog", "aria-modal": "true", "aria-label": "Reading list newsletter" },
    el("h2", {}, "Reading list newsletter"),
    el("p", {}, "New titles in your inbox every week."),
    el("div", {}, later, subscribe)
  );
  document.append(el("html", {}, el("body", {}, offer)));
  wireStubDom(t, document);
  installStubDocument(t, document);
  return {
    later: later as unknown as Element,
    subscribe: subscribe as unknown as Element,
    offer: offer as unknown as Element
  };
}

test("the control pressed is described by identity alone: its address, role, name, text and the layer it sat in", (t) => {
  const { later } = installCatalogue(t);
  const ref = controlRefOf(later);
  assert.ok(ref);
  assert.equal(typeof ref.selector, "string");
  const element = ref.element as Record<string, unknown>;
  assert.equal(element.tagName, "button");
  assert.equal(element.accessibleName, "Maybe later");
  assert.equal(element.visibleText, "Maybe later");
  assert.equal((element.context as Record<string, unknown> | undefined)?.dialog, "Reading list newsletter");
  assert.deepEqual(Object.keys(ref).sort(), ["element", "selector"]);
  assert.equal(Object.hasOwn(element, "bounds"), false);
  assert.ok(JSON.stringify(ref).length < 2_000);
});

test("environment-view ref resolves the live element directly via resolveTarget without scoring", (t) => {
  const { later } = installCatalogue(t);
  captureEnvironmentView({ frameId: 0 });
  const node = describeElementAsEnvironmentNode(later, { frameId: 0 });
  const command = {
    commandId: "cmd-way-out",
    actionType: "web-automation.click",
    target: { ref: node.ref },
    frameId: 0
  } as unknown as BrowserActionCommand;
  const resolved = resolveTarget(command);
  assert.equal(resolved.element, later);
  assert.equal(resolved.resolution.strategy, "ref");
});

test("coveringLayerSentence names the covering node and its controls without leaking raw refs", (t) => {
  const doc = stubDocument();
  const later = el("button", { type: "button" }, "Maybe later");
  const offerBtn = el("button", { type: "button" }, "Accept offer");
  const dialog = el("div", { role: "dialog", "aria-modal": "true", "aria-label": "Newsletter" }, later, offerBtn);
  const underlying = el("button", { type: "button" }, "Target");
  doc.append(el("html", {}, el("body", {}, underlying, dialog)));
  wireStubDom(t, doc);
  installStubDocument(t, doc);
  const view = captureEnvironmentView({ frameId: 0, includeHidden: true, document: doc as unknown as Document });
  const docObj = doc as unknown as { elementFromPoint?: (x: number, y: number) => Element | null };
  docObj.elementFromPoint = () => later as unknown as Element;
  const sentence = coveringLayerSentence(underlying as unknown as Element, { x: 10, y: 10 });
  assert.ok(sentence);
  assert.ok(view.nodes.length >= 1);
  assert.match(sentence, /Newsletter/u);
  assert.match(sentence, /Maybe later/u);
  assert.doesNotMatch(sentence, /\bref\s+0:/u);
});

test("coveringLayerSentence still names way-out controls cleanly on minimal fake layers", () => {
  const target = place(h("button", {}, "Buy"), { box: { x: 100, y: 100, width: 100, height: 40 } });
  const dismiss = place(h("button", {}, "No thanks"), { box: { x: 200, y: 200, width: 80, height: 30 } });
  const layer = place(h("div", { role: "dialog", "aria-label": "Offer" }, [dismiss]), {
    position: "fixed",
    box: { x: 0, y: 0, width: 800, height: 600 }
  });
  closesOnPress(dismiss, layer);
  const body = h("body", {}, [target, layer]);
  withPage(
    body,
    () => {
      const ownerDoc = target.ownerDocument as unknown as Record<string, unknown>;
      const prevElementFromPoint = ownerDoc.elementFromPoint;
      ownerDoc.elementFromPoint = document.elementFromPoint;
      try {
        const sentence = coveringLayerSentence(target, { x: 120, y: 120 });
        assert.ok(sentence);
        assert.match(sentence, /No thanks/u);
      } finally {
        if (prevElementFromPoint === undefined) delete ownerDoc.elementFromPoint;
        else ownerDoc.elementFromPoint = prevElementFromPoint;
      }
    },
    zonedView([layer], body)
  );
});
