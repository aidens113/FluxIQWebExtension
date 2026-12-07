// Contract coverage for the `captureEnvironmentView` route in `../../message-handler`:
// frame addressing (`frameId: 0` top frame vs child frame) and `includeHidden`.

import assert from "node:assert/strict";
import test from "node:test";
import type { EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { el, stubDocument, type StubElement } from "../../tests/stub-dom";

const STUBBED = [
  "window", "document", "location", "MutationObserver", "Node", "chrome",
  "getComputedStyle", "CSS", "Element", "HTMLElement", "SVGElement", "ShadowRoot",
  "HTMLInputElement", "HTMLTextAreaElement", "HTMLSelectElement", "HTMLButtonElement",
  "HTMLAnchorElement", "HTMLOptionElement", "HTMLLabelElement", "HTMLFormElement"
] as const;

test("message-handler routes captureEnvironmentView with frame addressing and includeHidden", async (t) => {
  const globals = globalThis as unknown as Record<string, unknown>;
  const previous = new Map(STUBBED.map((name) => [name, Object.getOwnPropertyDescriptor(globals, name)]));
  const noop = () => undefined;

  const doc = stubDocument();
  const visibleBtn = el("button", { type: "button", id: "pay" }, "Pay now");
  const hiddenBtn = el("button", { type: "button", id: "secret-btn", hidden: "" }, "Hidden control");
  const body = el("body", {}, visibleBtn, hiddenBtn);
  doc.append(el("html", {}, body));
  const rawQuerySelectorAll = doc.querySelectorAll.bind(doc);
  doc.querySelectorAll = ((selector: string) => (selector.includes("*=") ? [] : rawQuerySelectorAll(selector))) as typeof doc.querySelectorAll;

  const mutableDoc = doc as unknown as Record<string, unknown>;
  mutableDoc.body = body;
  mutableDoc.title = "Checkout";
  mutableDoc.readyState = "complete";
  mutableDoc.addEventListener = noop;
  mutableDoc.removeEventListener = noop;
  const computeStyle = (element: StubElement) => ({
    display: element.hasAttribute("hidden") ? "none" : "block",
    visibility: "visible"
  });
  mutableDoc.defaultView = { getComputedStyle: computeStyle };
  const attach = (node: StubElement): void => {
    Object.defineProperty(node, "ownerDocument", { value: doc, configurable: true });
    (node as unknown as { getClientRects?: () => unknown[] }).getClientRects = () => (node.hasAttribute("hidden") ? [] : [{ width: 80, height: 24 }]);
    (node as unknown as { getBoundingClientRect?: () => unknown }).getBoundingClientRect = () => (
      node.hasAttribute("hidden")
        ? { x: 0, y: 0, width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0 }
        : { x: 10, y: 10, width: 80, height: 24, top: 10, left: 10, right: 90, bottom: 34 }
    );
    for (const child of node.children) attach(child);
  };
  for (const child of doc.children) attach(child);

  const stubWindow: Record<string, unknown> = {
    addEventListener: noop,
    removeEventListener: noop,
    innerWidth: 1280,
    innerHeight: 800
  };
  stubWindow["top"] = stubWindow;
  stubWindow["getComputedStyle"] = computeStyle;
  globals["window"] = stubWindow;
  globals["document"] = doc;
  globals["location"] = { href: "https://shop.example/checkout", origin: "https://shop.example" };
  globals["MutationObserver"] = class { observe = noop; disconnect = noop; };
  globals["Node"] = { TEXT_NODE: 3, ELEMENT_NODE: 1 };
  globals["chrome"] = { runtime: { sendMessage: () => Promise.resolve() } };
  globals["getComputedStyle"] = computeStyle;
  globals["CSS"] = { escape: (value: string) => value };
  const dummyClass = class {};
  for (const name of [
    "Element", "HTMLElement", "SVGElement", "ShadowRoot",
    "HTMLInputElement", "HTMLTextAreaElement", "HTMLSelectElement", "HTMLButtonElement",
    "HTMLAnchorElement", "HTMLOptionElement", "HTMLLabelElement", "HTMLFormElement"
  ]) {
    globals[name] = name === "HTMLElement" || name === "Element" ? visibleBtn.constructor : dummyClass;
  }

  t.after(() => {
    for (const [name, descriptor] of previous) {
      if (descriptor === undefined) delete globals[name];
      else Object.defineProperty(globals, name, descriptor);
    }
  });

  const { routeMessage } = await import("../../message-handler");

  const topVisibleRoute = routeMessage({ type: "captureEnvironmentView", frameId: 0 });
  assert.ok(topVisibleRoute, "top frame should handle frameId 0");
  const topVisibleReply = await new Promise<{ ok: boolean; view: EnvironmentView }>((resolve) => {
    topVisibleRoute.answer((reply) => resolve(reply as { ok: boolean; view: EnvironmentView }));
  });
  assert.equal(topVisibleReply.ok, true);
  const visibleRefs = JSON.stringify(topVisibleReply.view.nodes);
  assert.match(visibleRefs, /"0:/u);
  assert.doesNotMatch(visibleRefs, /Hidden control/u);

  const topHiddenRoute = routeMessage({ type: "captureEnvironmentView", frameId: 0, includeHidden: true });
  assert.ok(topHiddenRoute, "top frame should handle frameId 0 with includeHidden");
  const topHiddenReply = await new Promise<{ ok: boolean; view: EnvironmentView }>((resolve) => {
    topHiddenRoute.answer((reply) => resolve(reply as { ok: boolean; view: EnvironmentView }));
  });
  assert.equal(topHiddenReply.ok, true);
  assert.match(JSON.stringify(topHiddenReply.view.nodes), /Hidden control/u);

  assert.equal(routeMessage({ type: "captureEnvironmentView", frameId: 7 }), undefined, "top frame skips child frameId");

  stubWindow["top"] = {};
  assert.equal(routeMessage({ type: "captureEnvironmentView", frameId: 0 }), undefined, "child frame skips top frameId");
  const childRoute = routeMessage({ type: "captureEnvironmentView", frameId: 7 });
  assert.ok(childRoute, "child frame handles non-zero frameId");
  const childReply = await new Promise<{ ok: boolean; view: EnvironmentView }>((resolve) => {
    childRoute.answer((reply) => resolve(reply as { ok: boolean; view: EnvironmentView }));
  });
  assert.equal(childReply.ok, true);
  assert.match(JSON.stringify(childReply.view.nodes), /"7:/u);

  // If captureEnvironmentView throws (e.g. selector SyntaxError or revoked document), route replies cleanly instead of dropping the IPC callback.
  doc.querySelectorAll = (() => {
    throw new Error("boom during capture");
  }) as typeof doc.querySelectorAll;
  const errorRoute = routeMessage({ type: "captureEnvironmentView", frameId: 7 });
  assert.ok(errorRoute);
  const errorReply = await new Promise<Record<string, unknown>>((resolve) => {
    errorRoute.answer((reply) => resolve(reply as Record<string, unknown>));
  });
  assert.equal(errorReply.ok, false);
  assert.equal(errorReply.error, "boom during capture");
});
