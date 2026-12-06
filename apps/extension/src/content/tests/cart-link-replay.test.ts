// Cart link resolution and replay under the Environment Definition contract:
// the content script executes strictly by EnvironmentView `ref` (`captureEnvironmentView` /
// `describeElementAsEnvironmentNode`), with identity matching owned by Core rather than on-page scoring.

import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { WEB_AUTOMATION_FAILURE_CODES } from "@fluxiq-web-extension/domain/client";
import { captureEnvironmentView, describeElementAsEnvironmentNode } from "../environment-view";
import { resolveTarget, TargetResolutionError } from "../action-runtime";
import type { BrowserActionCommand } from "../types";
import { el, installStubDocument, stubDocument } from "./stub-dom";

const CART_PATH = "/scenarios/bigbox-retail/cart";

function installShopPage(
  t: TestContext,
  options: { count: number; total: string; miniCartOpen?: boolean; rivalInNav?: boolean }
): { cartLink: Element } {
  const doc = stubDocument();
  const cartLink = el(
    "a",
    { class: "cart", href: CART_PATH },
    el("span", { "aria-hidden": "true" }, "🛒"),
    el("span", { class: "badge" }, String(options.count)),
    el("span", { class: "total" }, options.total)
  );
  const viewCart = el("a", { href: CART_PATH }, "View cart");
  const nav = el(
    "nav",
    {},
    el("a", { href: "#" }, "Reorder My Items"),
    cartLink,
    ...(options.rivalInNav ? [el("a", { href: CART_PATH }, "Basket")] : [])
  );
  const mini = el(
    "div",
    options.miniCartOpen ? { class: "mini" } : { class: "mini", hidden: "" },
    el("strong", {}, "Your cart"),
    viewCart
  );
  const header = el("header", {}, el("div", {}, el("a", { class: "logo", href: "/scenarios/bigbox-retail/" }, "ValueRidge"), nav, mini));
  doc.append(el("html", {}, el("body", {}, header, el("main", {}, el("h1", {}, "Search results")))));
  const rawQuerySelectorAll = doc.querySelectorAll.bind(doc);
  doc.querySelectorAll = ((selector: string) => (selector.includes("*=") ? [] : rawQuerySelectorAll(selector))) as typeof doc.querySelectorAll;
  installStubDocument(t, doc);
  return { cartLink: cartLink as unknown as Element };
}

test("updated cart count resolves by fresh environment view ref directly", (t) => {
  const first = installShopPage(t, { count: 1, total: "$3.97" });
  const view1 = captureEnvironmentView({ frameId: 0 });
  const node1 = describeElementAsEnvironmentNode(first.cartLink, { frameId: 0 });
  assert.ok(view1.nodes.some((entry) => entry.ref === node1.ref));

  const second = installShopPage(t, { count: 2, total: "$5.25", miniCartOpen: true, rivalInNav: true });
  const view2 = captureEnvironmentView({ frameId: 0 });
  const node2 = describeElementAsEnvironmentNode(second.cartLink, { frameId: 0 });
  assert.ok(view2.nodes.some((entry) => entry.ref === node2.ref));

  const resolved = resolveTarget({
    commandId: "cmd-click-cart",
    actionType: "web-automation.click",
    target: { ref: node2.ref },
    frameId: 0
  } as unknown as BrowserActionCommand);
  assert.equal(resolved.element, second.cartLink);
  assert.equal(resolved.resolution.strategy, "ref");
});

test("stale ref from an earlier document refuses with TARGET_NOT_FOUND and effect unacted without on-page re-scoring", (t) => {
  const first = installShopPage(t, { count: 1, total: "$3.97" });
  captureEnvironmentView({ frameId: 0 });
  const staleNode = describeElementAsEnvironmentNode(first.cartLink, { frameId: 0 });

  // A new DOM document replaces the page, rendering the previous DOM node disconnected / stale.
  installShopPage(t, { count: 2, total: "$5.25" });
  captureEnvironmentView({ frameId: 0 });

  assert.throws(
    () => resolveTarget({
      commandId: "cmd-stale-cart",
      actionType: "web-automation.click",
      target: { ref: staleNode.ref },
      frameId: 0
    } as unknown as BrowserActionCommand),
    (error: unknown) => {
      assert.ok(error instanceof TargetResolutionError);
      assert.equal(error.failure.code, WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND);
      assert.equal(error.failure.effect, "unacted");
      return true;
    }
  );
});
