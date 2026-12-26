import assert from "node:assert/strict";
import test from "node:test";
import type { EnvironmentNode } from "@fluxiq/contracts/environment-nodes";
import {
  captureEnvironmentView,
  collectBoundedRenderedElements,
  MAX_CAPTURED_LIST_ITEM_CHILDREN,
  MAX_CAPTURED_READONLY_NODES,
  resolveEnvironmentRef
} from "../environment-view";
import { createTestDocument, withTestDom, type TestElement } from "../environment-view/tests/dom-harness";
import { inferListFromElement } from "../extraction";

function flattenNodes(nodes: readonly EnvironmentNode[]): EnvironmentNode[] {
  const out: EnvironmentNode[] = [];
  for (const node of nodes) {
    out.push(node);
    if (node.children) out.push(...flattenNodes(node.children));
  }
  return out;
}

function makeVisibleRect(el: TestElement, top: number): void {
  el.stubRect = { left: 10, top, right: 300, bottom: top + 20, width: 290, height: 20, x: 10, y: top };
}

test("5,000-row table (30,000+ DOM nodes) caps captured view to first 40 rows without style/layout calls on skipped rows while preserving header, pagination, and full live DOM for read_list", () => {
  const ROW_COUNT = 5_000;
  const doc = createTestDocument("https://packages.test/formulae", "All Formulae");

  const searchInput = doc.el("input", { id: "formula-search", type: "search", placeholder: "Filter formulae" });
  const sortButton = doc.el("button", { id: "sort-installs" }, ["Sort by installs"]);
  const header = doc.el("header", {}, [doc.el("h1", {}, ["Formulae Directory"]), searchInput, sortButton]);

  const thead = doc.el("thead", {}, [
    doc.el("tr", {}, [
      doc.el("th", {}, ["Formula"]),
      doc.el("th", {}, ["Version"]),
      doc.el("th", {}, ["Description"]),
      doc.el("th", {}, ["Installs"])
    ])
  ]);

  const rows: TestElement[] = [];
  for (let i = 1; i <= ROW_COUNT; i += 1) {
    const link = doc.el("a", { href: `/formula/pkg-${i}` }, [`pkg-${i}`]);
    const tr = doc.el("tr", { "data-id": `row-${i}` }, [
      doc.el("td", {}, [link]),
      doc.el("td", {}, [`1.${i}.0`]),
      doc.el("td", {}, [`Utility package number ${i} for CLI workflows`]),
      doc.el("td", {}, [`${10_000 - (i % 5_000)}`])
    ]);
    rows.push(tr);
  }
  const tbody = doc.el("tbody", { id: "formula-rows" }, rows);
  const table = doc.el("table", { id: "formula-table" }, [thead, tbody]);

  const nextButton = doc.el("button", { id: "next-page-btn", "aria-label": "Next page" }, ["Next"]);
  const pager = doc.el("div", { class: "pagination" }, [
    doc.el("span", {}, ["Page 1 of 10"]),
    nextButton
  ]);
  const main = doc.el("main", {}, [table, pager]);
  doc.body.appendChild(header);
  doc.body.appendChild(main);

  // Sanity-check the synthetic DOM really has 30,000+ element nodes (5,000 rows * 6 elements/row).
  assert.ok(rows.length === ROW_COUNT);
  assert.ok(tbody.children.length === ROW_COUNT);

  let styleCalls = 0;
  let rectCalls = 0;
  const origGetStyle = doc.defaultView.getComputedStyle as (el: unknown) => unknown;
  doc.defaultView.getComputedStyle = (el: unknown) => {
    styleCalls += 1;
    return origGetStyle(el);
  };
  for (const row of rows) {
    const origRect = row.getBoundingClientRect.bind(row);
    row.getBoundingClientRect = () => {
      rectCalls += 1;
      return origRect();
    };
  }
  makeVisibleRect(searchInput, 10);
  makeVisibleRect(sortButton, 40);
  makeVisibleRect(nextButton, 600);

  const walkStartedAt = performance.now();
  const boundedWalk = withTestDom(doc, () => collectBoundedRenderedElements(doc as unknown as Document, false, MAX_CAPTURED_LIST_ITEM_CHILDREN));
  const walkElapsedMs = performance.now() - walkStartedAt;
  assert.ok(boundedWalk.elements.length < 400, `expected bounded walk < 400 elements, got ${boundedWalk.elements.length}`);
  assert.ok(walkElapsedMs < 100, `expected bounded DOM walk < 100ms on 30,000+ nodes, took ${walkElapsedMs.toFixed(1)}ms`);

  styleCalls = 0;
  rectCalls = 0;
  const startedAt = performance.now();
  const view = withTestDom(doc, () => captureEnvironmentView());
  const elapsedMs = performance.now() - startedAt;

  const allNodes = flattenNodes(view.nodes);
  assert.ok(allNodes.length < 500, `expected < 500 emitted nodes, got ${allNodes.length}`);
  assert.ok(styleCalls < 600, `expected early-pruned getComputedStyle calls (< 600), got ${styleCalls}`);
  assert.equal(rectCalls <= MAX_CAPTURED_LIST_ITEM_CHILDREN + 5, true, `expected skipped rows never hit getBoundingClientRect, got ${rectCalls}`);
  // Pure-JS dom-harness runs loadingEvidence() querySelectorAll over 30,000 stub nodes (~1s); native Chromium is < 200ms.
  assert.ok(elapsedMs < 6_000, `expected bounded capture under pure-JS dom-harness budget, took ${elapsedMs.toFixed(1)}ms`);

  // List container (`read_list`) is preserved and resolves to the untouched 5,000-row live DOM tbody.
  const listNode = allNodes.find((n) => n.actions?.includes("read_list"));
  assert.ok(listNode, "expected a read_list container node");
  assert.equal(listNode.actions?.includes("next_page"), true, "expected paginated list to advertise next_page");
  const liveListEl = resolveEnvironmentRef(listNode.ref);
  assert.equal(liveListEl, tbody as unknown as Element);
  assert.equal(liveListEl?.children.length, ROW_COUNT, "live DOM rows must remain intact for read_list");

  // Header controls, column headers, and pagination button are all preserved.
  assert.ok(allNodes.some((n) => n.attributes.elementId === "formula-search"), "header search field preserved");
  assert.ok(allNodes.some((n) => n.attributes.elementId === "sort-installs"), "header sort button preserved");
  assert.ok(allNodes.some((n) => n.attributes.kind === "th" && n.attributes.text === "Formula"), "table header preserved");
  const pagerNode = allNodes.find((n) => n.attributes.elementId === "next-page-btn");
  assert.ok(pagerNode, "pagination button preserved");
  assert.equal(pagerNode.actions?.includes("next_page"), true, "pagination button offers next_page");

  // First 40 rows (including clickable drill-down links) are preserved; rows 41..5,000 are omitted from EnvironmentView.
  const drillLinks = allNodes.filter((n) => n.attributes.kind === "link" && typeof n.attributes.text === "string" && n.attributes.text.startsWith("pkg-"));
  assert.equal(drillLinks.length, MAX_CAPTURED_LIST_ITEM_CHILDREN);
  assert.equal(drillLinks[0]!.attributes.text, "pkg-1");
  assert.equal(drillLinks[MAX_CAPTURED_LIST_ITEM_CHILDREN - 1]!.attributes.text, `pkg-${MAX_CAPTURED_LIST_ITEM_CHILDREN}`);
  assert.equal(drillLinks.every((link) => link.actions?.includes("click")), true);
  assert.equal(allNodes.some((n) => n.attributes.text === "pkg-41" || n.attributes.text === "pkg-5000"), false);

  // Live extraction proposal against the resolved DOM container still sees all 5,000 rows directly.
  const proposal = withTestDom(doc, () => inferListFromElement(liveListEl!));
  assert.ok(proposal, "read_list proposal still succeeds on the live table container");
  assert.equal(proposal.itemCount, ROW_COUNT, "read_list extraction still sees all 5,000 live rows");
});

test("footer pagination row inside a 5,000-row tbody is never skipped by the per-list cap", () => {
  const doc = createTestDocument("https://news.test/items", "Items");
  const rows: TestElement[] = [];
  for (let i = 1; i <= 500; i += 1) {
    rows.push(
      doc.el("tr", {}, [
        doc.el("td", {}, [doc.el("a", { href: `/story/${i}` }, [`Story ${i}`])]),
        doc.el("td", {}, [`${i * 10} points by author${i}`])
      ])
    );
  }
  const moreLink = doc.el("a", { id: "more-link", href: "/items?p=2", rel: "next" }, ["More"]);
  rows.push(doc.el("tr", { class: "pager-row" }, [doc.el("td", { colspan: "2" }, [moreLink])]));

  const tbody = doc.el("tbody", { id: "story-list" }, rows);
  doc.body.appendChild(doc.el("table", {}, [tbody]));

  const view = withTestDom(doc, () => captureEnvironmentView());
  const allNodes = flattenNodes(view.nodes);

  const storyLinks = allNodes.filter((n) => typeof n.attributes.text === "string" && n.attributes.text.startsWith("Story "));
  assert.equal(storyLinks.length, MAX_CAPTURED_LIST_ITEM_CHILDREN);
  assert.equal(allNodes.some((n) => n.attributes.text === "Story 41"), false);

  const preservedMore = allNodes.find((n) => n.attributes.elementId === "more-link");
  assert.ok(preservedMore, "trailing pagination link inside tbody must be preserved");
  assert.equal(preservedMore.actions?.includes("next_page"), true);
});

test("global read-only cap bounds prose leaf text at 1,800 while preserving interactive controls, h1/h2, read_list containers, and pagination after the cap", () => {
  const doc = createTestDocument("https://docs.test/reference", "Reference Handbook");
  const mainChildren: TestElement[] = [doc.el("h1", {}, ["Reference Handbook"])];

  for (let i = 1; i <= 2_300; i += 1) {
    mainChildren.push(doc.el("p", {}, [`Read-only documentation paragraph number ${i} describing API details.`]));
  }

  // Trailing interactive controls, h2 heading, read_list container, and pagination AFTER 2,300 read-only paragraphs.
  const trailingH2 = doc.el("h2", { id: "tail-heading" }, ["Trailing Section"]);
  const tailLink = doc.el("a", { id: "tail-link", href: "/guide" }, ["Full Guide"]);
  const tailButton = doc.el("button", { id: "tail-btn" }, ["Run Example"]);
  const tailInput = doc.el("input", { id: "tail-input", type: "text", placeholder: "Query" });
  const tailSelect = doc.el("select", { id: "tail-select", "aria-label": "Version" }, [
    doc.el("option", { value: "5" }, ["v5"])
  ]);
  const tailCheckbox = doc.el("input", { id: "tail-check", type: "checkbox", "aria-label": "Strict" });
  const tailRadio = doc.el("input", { id: "tail-radio", type: "radio", "aria-label": "ESM" });
  const tailCombo = doc.el("div", { id: "tail-combo", role: "combobox", "aria-label": "Target" }, ["ES2022"]);
  const tailTab = doc.el("div", { id: "tail-tab", role: "tab" }, ["Config"]);
  const tailMenuItem = doc.el("div", { id: "tail-menuitem", role: "menuitem" }, ["Export"]);
  const tailOption = doc.el("div", { id: "tail-option", role: "option" }, ["NodeNext"]);

  const tailTable = doc.el("table", {}, [
    doc.el("tbody", { id: "tail-list" }, [
      doc.el("tr", {}, [doc.el("td", {}, [doc.el("a", { href: "/opt/1" }, ["opt-1"])]), doc.el("td", {}, ["First option description"])]),
      doc.el("tr", {}, [doc.el("td", {}, [doc.el("a", { href: "/opt/2" }, ["opt-2"])]), doc.el("td", {}, ["Second option description"])]),
      doc.el("tr", {}, [doc.el("td", {}, [doc.el("a", { href: "/opt/3" }, ["opt-3"])]), doc.el("td", {}, ["Third option description"])])
    ])
  ]);
  const tailPager = doc.el("a", { id: "tail-next", href: "/reference?page=2", rel: "next" }, ["Next"]);

  mainChildren.push(
    trailingH2,
    tailLink,
    tailButton,
    tailInput,
    tailSelect,
    tailCheckbox,
    tailRadio,
    tailCombo,
    tailTab,
    tailMenuItem,
    tailOption,
    tailTable,
    tailPager
  );
  doc.body.appendChild(doc.el("main", {}, mainChildren));

  const view = withTestDom(doc, () => captureEnvironmentView());
  const allNodes = flattenNodes(view.nodes);

  const proseNodes = allNodes.filter((n) => typeof n.attributes.text === "string" && n.attributes.text.startsWith("Read-only documentation paragraph"));
  assert.equal(proseNodes.length, MAX_CAPTURED_READONLY_NODES);
  assert.equal(String(proseNodes[0]!.attributes.text ?? "").includes("number 1 "), true);
  assert.equal(String(proseNodes.at(-1)!.attributes.text ?? "").includes(`number ${MAX_CAPTURED_READONLY_NODES} `), true);

  for (const id of [
    "tail-heading",
    "tail-link",
    "tail-btn",
    "tail-input",
    "tail-select",
    "tail-check",
    "tail-radio",
    "tail-combo",
    "tail-tab",
    "tail-menuitem",
    "tail-option",
    "tail-list",
    "tail-next"
  ]) {
    assert.ok(allNodes.some((n) => n.attributes.elementId === id), `expected trailing protected node #${id} to be preserved`);
  }
  const tailListNode = allNodes.find((n) => n.attributes.elementId === "tail-list");
  assert.equal(tailListNode?.actions?.includes("read_list"), true);
});

test("non-list sidebar link lists and checkbox filter panels with >40 items are not prematurely pruned", () => {
  const doc = createTestDocument("https://docs.test/api", "API");
  const sidebarItems = Array.from({ length: 60 }, (_, idx) =>
    doc.el("li", {}, [doc.el("a", { href: `/api/topic-${idx + 1}` }, [`Topic ${idx + 1}`])])
  );
  const filterItems = Array.from({ length: 55 }, (_, idx) =>
    doc.el("li", {}, [
      doc.el("input", { id: `brand-${idx + 1}`, type: "checkbox" }),
      doc.el("label", { for: `brand-${idx + 1}` }, [`Brand ${idx + 1}`])
    ])
  );
  doc.body.appendChild(doc.el("div", { class: "sidebar" }, [doc.el("ul", {}, sidebarItems)]));
  doc.body.appendChild(doc.el("aside", { class: "filters" }, [doc.el("ul", {}, filterItems)]));

  const view = withTestDom(doc, () => captureEnvironmentView());
  const allNodes = flattenNodes(view.nodes);
  const topicLinks = allNodes.filter((n) => n.attributes.kind === "link" && typeof n.attributes.text === "string" && n.attributes.text.startsWith("Topic "));
  const filterChecks = allNodes.filter((n) => n.attributes.kind === "checkbox");
  assert.equal(topicLinks.length, 60);
  assert.equal(filterChecks.length, 55);
});
