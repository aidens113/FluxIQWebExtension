import assert from "node:assert/strict";
import test from "node:test";
import type { EnvironmentNode } from "@fluxiq/contracts/environment-nodes";
import { buildEnvironmentViewFromSnapshot, captureEnvironmentView, describeElementAsEnvironmentNode } from "..";
import type { DomSnapshot } from "../../types";
import { SHOWN_ATTRIBUTE_NAMES } from "../snapshot-attributes";
import { withEnvironmentViewStyleMemo } from "../style-memo";
import { applyVisualGrammar } from "../visual-grammar";
import { createTestDocument, withTestDom, type StubRect, type TestElement } from "./dom-harness";

function rect(x: number, y: number, width: number, height: number): StubRect {
  return { x, y, left: x, top: y, right: x + width, bottom: y + height, width, height };
}

function setStyle(el: TestElement, extra: Record<string, string>): void {
  Object.assign(el.stubStyle, extra);
}

function findAll(nodes: readonly EnvironmentNode[], pred: (n: EnvironmentNode) => boolean): EnvironmentNode[] {
  const out: EnvironmentNode[] = [];
  for (const n of nodes) {
    if (pred(n)) out.push(n);
    if (n.children) out.push(...findAll(n.children, pred));
  }
  return out;
}

function ensureRects(el: TestElement, fallback: StubRect): void {
  if (el.stubRect.width === 0 && el.stubRect.height === 0) el.stubRect = fallback;
  const own = el.stubRect;
  for (const child of el.children) ensureRects(child, own);
}

test("visual grammar detects struck, price_old/price_sale pairs, primary prominence/cta, visual heading, and iconMeaning", () => {
  const doc = createTestDocument("https://shop.test/item/42", "Widget");
  doc.documentElement.stubRect = rect(0, 0, 1280, 1200);
  doc.body.stubRect = rect(0, 0, 1280, 1200);
  setStyle(doc.body, { fontSize: "16px", backgroundColor: "rgb(255, 255, 255)", color: "rgb(17, 17, 17)" });

  // Visual heading (non-h1..h6 large bold text) vs semantic h2 vs normal text.
  const visualHeading = doc.el("div", { id: "vis-heading" }, ["Featured Deals"]);
  setStyle(visualHeading, { fontSize: "24px", fontWeight: "700" });
  visualHeading.stubRect = rect(40, 40, 300, 34);

  const semanticH2 = doc.el("h2", { id: "real-h2" }, ["Real Heading"]);
  setStyle(semanticH2, { fontSize: "24px", fontWeight: "700" });
  semanticH2.stubRect = rect(40, 80, 300, 34);

  const normalText = doc.el("p", { id: "normal-p" }, ["Regular description text"]);
  setStyle(normalText, { fontSize: "16px", fontWeight: "400" });
  normalText.stubRect = rect(40, 120, 300, 24);

  // Price pair 1: <del> before bold sale price.
  const oldDel = doc.el("del", { id: "old-del" }, ["$79.99"]);
  setStyle(oldDel, { fontSize: "14px", fontWeight: "400", color: "rgb(119, 119, 119)" });
  oldDel.stubRect = rect(40, 160, 60, 20);

  const saleStrong = doc.el("strong", { id: "sale-strong" }, ["$49.99"]);
  setStyle(saleStrong, { fontSize: "20px", fontWeight: "700", color: "rgb(177, 39, 4)" });
  saleStrong.stubRect = rect(110, 160, 72, 26);
  const priceRow1 = doc.el("div", { id: "price-row-1" }, [oldDel, saleStrong]);
  priceRow1.stubRect = rect(40, 160, 200, 30);

  // Price pair 2: CSS line-through on wrapper propagated to child + sale price before old price.
  const saleFirst = doc.el("span", { id: "sale-first" }, ["$29.00"]);
  setStyle(saleFirst, { fontSize: "16px", fontWeight: "600", color: "rgb(180, 0, 0)" });
  const oldCssChild = doc.el("span", { id: "old-css-child" }, ["$45.00"]);
  setStyle(oldCssChild, { fontSize: "14px", fontWeight: "400", color: "rgb(120, 120, 120)" });
  const oldCssWrap = doc.el("span", { id: "old-css-wrap" }, [oldCssChild]);
  setStyle(oldCssWrap, { textDecorationLine: "line-through", display: "inline" });
  const priceRow2 = doc.el("div", { id: "price-row-2" }, [saleFirst, oldCssWrap]);
  priceRow2.stubRect = rect(40, 200, 200, 26);

  // Strikethrough must NOT propagate past inline-block boundary.
  const nonPropChild = doc.el("span", { id: "non-prop-child" }, ["$99.00"]);
  setStyle(nonPropChild, { display: "inline-block" });
  const struckOuter = doc.el("div", { id: "struck-outer" }, [nonPropChild]);
  setStyle(struckOuter, { textDecoration: "line-through" });
  struckOuter.stubRect = rect(40, 240, 120, 24);

  // Discount copy with currency must NOT get price_old.
  const saveCopy = doc.el("del", { id: "save-copy" }, ["Save $10"]);
  saveCopy.stubRect = rect(40, 270, 90, 20);

  // Unrelated bold price in a separate container must NOT pair with priceRow2's old price.
  const unrelatedPrice = doc.el("strong", { id: "unrelated-price" }, ["$19.99"]);
  setStyle(unrelatedPrice, { fontSize: "20px", fontWeight: "700", color: "rgb(180, 0, 0)" });
  const unrelatedWrap = doc.el("div", { id: "unrelated-wrap" }, [unrelatedPrice]);
  unrelatedWrap.stubRect = rect(300, 200, 100, 28);

  // Buttons: blue primary CTA, yellow primary CTA on white, filled link, ghost button, gray-200 secondary, disabled primary, tiny icon.
  const blueCta = doc.el("button", { id: "blue-cta" }, ["Add to cart"]);
  setStyle(blueCta, { backgroundColor: "rgb(0, 102, 204)", color: "rgb(255, 255, 255)", fontSize: "24px", fontWeight: "700" });
  blueCta.stubRect = rect(40, 310, 180, 44);

  const yellowCta = doc.el("button", { id: "yellow-cta" }, ["Buy now"]);
  setStyle(yellowCta, { backgroundColor: "#ffd814", color: "#0f1111" });
  yellowCta.stubRect = rect(240, 310, 160, 42);

  const primaryLink = doc.el("a", { id: "primary-link", href: "/signup" }, ["Get started"]);
  setStyle(primaryLink, { backgroundColor: "rgb(17, 24, 39)", color: "rgb(255, 255, 255)" });
  primaryLink.stubRect = rect(420, 310, 150, 40);

  const ghostBtn = doc.el("button", { id: "ghost-btn" }, ["Cancel"]);
  setStyle(ghostBtn, { backgroundColor: "rgba(0, 0, 0, 0)", color: "rgb(17, 17, 17)" });
  ghostBtn.stubRect = rect(590, 310, 100, 40);

  const secondaryGray = doc.el("button", { id: "gray-btn" }, ["Details"]);
  setStyle(secondaryGray, { backgroundColor: "#e5e7eb", color: "#111827" });
  secondaryGray.stubRect = rect(710, 310, 100, 40);

  const disabledBtn = doc.el("button", { id: "disabled-btn", disabled: "" }, ["Unavailable"]);
  setStyle(disabledBtn, { backgroundColor: "rgb(0, 102, 204)", color: "rgb(255, 255, 255)" });
  disabledBtn.stubRect = rect(830, 310, 150, 40);

  // Unlabeled magnifying-glass search icon button vs labeled search icon button.
  const searchIconBtn = doc.el("button", { id: "icon-search" }, [
    doc.el("svg", { viewBox: "0 0 24 24" }, [
      doc.el("circle", { cx: "11", cy: "11", r: "8" }, []),
      doc.el("path", { d: "m21 21-4.3-4.3" }, [])
    ])
  ]);
  searchIconBtn.stubRect = rect(1000, 20, 36, 36);

  const labeledSearchBtn = doc.el("button", { id: "labeled-search", "aria-label": "Search catalog" }, [
    doc.el("svg", { viewBox: "0 0 24 24" }, [
      doc.el("circle", { cx: "11", cy: "11", r: "8" }, []),
      doc.el("path", { d: "m21 21-4.3-4.3" }, [])
    ])
  ]);
  labeledSearchBtn.stubRect = rect(1050, 20, 36, 36);

  // Dialog with unlabeled X close button.
  const closeIconBtn = doc.el("button", { id: "dlg-close" }, [
    doc.el("svg", { viewBox: "0 0 24 24" }, [
      doc.el("line", { x1: "18", y1: "6", x2: "6", y2: "18" }, []),
      doc.el("line", { x1: "6", y1: "6", x2: "18", y2: "18" }, [])
    ])
  ]);
  closeIconBtn.stubRect = rect(600, 420, 32, 32);

  // Track getComputedStyle call counts per element to confirm memo reuse.
  const styleCounts = new WeakMap<object, number>();
  for (const el of [visualHeading, semanticH2, normalText, priceRow1, priceRow2, struckOuter, saveCopy, unrelatedWrap, blueCta, yellowCta, primaryLink, ghostBtn, secondaryGray, disabledBtn, searchIconBtn, labeledSearchBtn, closeIconBtn]) {
    doc.body.appendChild(el);
  }
  ensureRects(doc.documentElement, rect(0, 0, 1280, 1200));

  withTestDom(doc, () => {
    const g = globalThis as unknown as { getComputedStyle: (el: TestElement) => unknown };
    const origGlobal = g.getComputedStyle;
    const origView = doc.defaultView.getComputedStyle as (el: TestElement) => unknown;
    const countCall = (fn: (el: TestElement) => unknown) => (el: TestElement) => {
      styleCounts.set(el, (styleCounts.get(el) ?? 0) + 1);
      return fn(el);
    };
    g.getComputedStyle = countCall(origGlobal);
    doc.defaultView.getComputedStyle = countCall(origView);
    const view = captureEnvironmentView({ frameId: 0 });
    // Restore spies before single-node describe calls below.
    g.getComputedStyle = origGlobal;
    doc.defaultView.getComputedStyle = origView;
    const all = findAll(view.nodes, () => true);
    const byId = (id: string) => all.find((n) => n.attributes.elementId === id);

    // Visual heading emitted only on non-semantic large bold text.
    assert.equal(byId("vis-heading")?.attributes.visualRole, "heading");
    assert.equal(byId("real-h2")?.attributes.visualRole, undefined);
    assert.equal(byId("normal-p")?.attributes.visualRole, undefined);

    // Struck + price pairs (both orders and CSS propagation).
    assert.equal(byId("old-del")?.attributes.struck, true);
    assert.equal(byId("old-del")?.attributes.visualRole, "price_old");
    assert.equal(byId("sale-strong")?.attributes.struck, undefined);
    assert.equal(byId("sale-strong")?.attributes.visualRole, "price_sale");

    assert.equal(byId("old-css-child")?.attributes.struck, true);
    assert.equal(byId("old-css-child")?.attributes.visualRole, "price_old");
    assert.equal(byId("sale-first")?.attributes.visualRole, "price_sale");

    // Non-propagation across inline-block.
    assert.equal(byId("non-prop-child")?.attributes.struck, undefined);

    // Discount copy still struck, NOT price_old; unrelated price in sibling card NOT price_sale.
    assert.equal(byId("save-copy")?.attributes.struck, true);
    assert.equal(byId("save-copy")?.attributes.visualRole, undefined);
    assert.equal(byId("unrelated-price")?.attributes.visualRole, undefined);

    // Prominence & CTA.
    assert.equal(byId("blue-cta")?.attributes.prominence, "primary");
    assert.equal(byId("blue-cta")?.attributes.visualRole, "cta");
    assert.equal(byId("yellow-cta")?.attributes.prominence, "primary");
    assert.equal(byId("yellow-cta")?.attributes.visualRole, "cta");
    assert.equal(byId("primary-link")?.attributes.prominence, "primary");
    assert.equal(byId("primary-link")?.attributes.visualRole, undefined);
    assert.equal(byId("ghost-btn")?.attributes.prominence, undefined);
    assert.equal(byId("gray-btn")?.attributes.prominence, undefined);
    assert.equal(byId("disabled-btn")?.attributes.prominence, undefined);

    // iconMeaning emitted only on unlabeled icon controls.
    assert.equal(byId("icon-search")?.attributes.iconMeaning, "search");
    assert.equal(byId("labeled-search")?.attributes.iconMeaning, undefined);
    assert.equal(byId("dlg-close")?.attributes.iconMeaning, "close");

    // Single-node describe parity.
    assert.equal(describeElementAsEnvironmentNode(oldDel as unknown as Element).attributes.struck, true);
    assert.equal(describeElementAsEnvironmentNode(searchIconBtn as unknown as Element).attributes.iconMeaning, "search");

    // Style memoization: getComputedStyle called at most once per element during capture.
    assert.equal(styleCounts.get(blueCta), 1, `expected 1 getComputedStyle call for blueCta, got ${styleCounts.get(blueCta)}`);
    assert.equal(styleCounts.get(visualHeading), 1, `expected 1 getComputedStyle call for visualHeading, got ${styleCounts.get(visualHeading)}`);
  });
});

test("SHOWN_ATTRIBUTE_NAMES includes Wave 2 attributes and snapshot conversion stays backward compatible", () => {
  for (const name of ["struck", "prominence", "visualRole", "iconMeaning", "entityType"]) {
    assert.equal(SHOWN_ATTRIBUTE_NAMES.has(name), true, `missing ${name}`);
  }
  const legacy: DomSnapshot = {
    url: "https://example.test/",
    title: "Legacy",
    viewport: { width: 1280, height: 800, scrollX: 0, scrollY: 0 },
    interactiveElements: [{ tagName: "button", selector: "#go", text: "Go" }]
  };
  const view = buildEnvironmentViewFromSnapshot(legacy, { frameId: 0, settled: true });
  assert.equal(view.nodes[0]?.attributes.struck, undefined);
  assert.equal(view.nodes[0]?.attributes.iconMeaning, undefined);

  const enriched: DomSnapshot = {
    url: "https://example.test/",
    title: "Enriched",
    viewport: { width: 1280, height: 800, scrollX: 0, scrollY: 0 },
    interactiveElements: [{
      tagName: "button", selector: "#s",
      ...({ prominence: "primary", visualRole: "cta", iconMeaning: "search" } as Record<string, unknown>)
    }]
  };
  const enrichedView = buildEnvironmentViewFromSnapshot(enriched, { frameId: 0, settled: true });
  assert.equal(enrichedView.nodes[0]?.attributes.prominence, "primary");
  assert.equal(enrichedView.nodes[0]?.attributes.visualRole, "cta");
  assert.equal(enrichedView.nodes[0]?.attributes.iconMeaning, "search");
});

test("applyVisualGrammar runs in < 3ms for 300 kept nodes", () => {
  const doc = createTestDocument("https://bench.test/", "Bench");
  doc.documentElement.stubRect = rect(0, 0, 1280, 2000);
  doc.body.stubRect = rect(0, 0, 1280, 2000);
  setStyle(doc.body, { fontSize: "16px", backgroundColor: "#ffffff" });
  const nodes: EnvironmentNode[] = [];
  const elementsByNode = new WeakMap<EnvironmentNode, Element>();
  const rects = new WeakMap<Element, DOMRect>();
  for (let i = 0; i < 300; i += 1) {
    const tag = i % 5 === 0 ? "button" : "span";
    const el = doc.el(tag, {}, [i % 3 === 0 ? "$19.99" : `Item ${i}`]);
    setStyle(el, i % 5 === 0 ? { backgroundColor: "#0066cc", color: "#ffffff" } : { fontSize: "16px" });
    const r = rect(20, i * 30, 140, 36);
    el.stubRect = r;
    doc.body.appendChild(el);
    const node: EnvironmentNode = { ref: `0:${i + 1}`, attributes: { kind: tag === "button" ? "button" : "span", text: i % 3 === 0 ? "$19.99" : `Item ${i}` } };
    nodes.push(node);
    elementsByNode.set(node, el as unknown as Element);
    rects.set(el as unknown as Element, r as unknown as DOMRect);
  }
  withTestDom(doc, () => {
    withEnvironmentViewStyleMemo(doc as unknown as Document, () => {
      // Warm JIT and style memo once (mirrors captureEnvironmentView), then check median steady-state overhead < 3ms.
      applyVisualGrammar({ nodes, elementsByNode, doc: doc as unknown as Document, rects });
      const samples: number[] = [];
      for (let run = 0; run < 5; run += 1) {
        const start = performance.now();
        applyVisualGrammar({ nodes, elementsByNode, doc: doc as unknown as Document, rects });
        samples.push(performance.now() - start);
      }
      samples.sort((a, b) => a - b);
      const medianMs = samples[2]!;
      assert.ok(medianMs < 3, `expected median warm visual grammar pass < 3ms, got ${medianMs.toFixed(2)}ms (${samples.map((n) => n.toFixed(2)).join(", ")})`);
    });
  });
});
