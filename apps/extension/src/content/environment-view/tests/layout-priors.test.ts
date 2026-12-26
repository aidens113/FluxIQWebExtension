import assert from "node:assert/strict";
import test from "node:test";
import type { EnvironmentNode, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { captureEnvironmentView, describeElementAsEnvironmentNode, mergeFrameEnvironmentViews } from "..";
import { applyLayoutPriors } from "../layout-priors";
import { markAgentOpenedLayer } from "../layers";
import { createTestDocument, withTestDom, type StubRect, type TestElement } from "./dom-harness";

function rect(x: number, y: number, width: number, height: number): StubRect {
  return { x, y, left: x, top: y, right: x + width, bottom: y + height, width, height };
}

function findAll(nodes: readonly EnvironmentNode[], pred: (n: EnvironmentNode) => boolean): EnvironmentNode[] {
  const out: EnvironmentNode[] = [];
  for (const n of nodes) {
    if (pred(n)) out.push(n);
    if (n.children) out.push(...findAll(n.children, pred));
  }
  return out;
}

test("layout priors assign zone, listRole, aboveList, regionRole, controlShape, origin, and preserve non-empty landmarks", () => {
  const doc = createTestDocument("https://catalog.test/search?q=kettle", "Catalog");
  doc.documentElement.stubRect = rect(0, 0, 1280, 1600);
  doc.body.stubRect = rect(0, 0, 1280, 1600);

  // Header with icon-only search button, labeled text button, search bar, and nav list.
  const searchIcon = doc.el("button", { id: "hdr-search-icon", "aria-label": "Search" }, [
    doc.el("svg", { viewBox: "0 0 24 24" }, [doc.el("path", { d: "M10 10 L18 18" }, [])])
  ]);
  searchIcon.stubRect = rect(1180, 16, 36, 36);
  const signInBtn = doc.el("button", { id: "hdr-signin" }, ["Sign in"]);
  signInBtn.stubRect = rect(1080, 16, 80, 36);
  const searchBar = doc.el("search", { id: "site-search" }, [
    doc.el("input", { type: "search", placeholder: "Search products" }, [])
  ]);
  searchBar.stubRect = rect(300, 16, 400, 36);
  const headerNavList = doc.el("ul", { id: "hdr-nav-list" }, [
    doc.el("li", {}, [doc.el("a", { href: "/deals" }, ["Deals"])]),
    doc.el("li", {}, [doc.el("a", { href: "/new" }, ["New"])]),
    doc.el("li", {}, [doc.el("a", { href: "/brands" }, ["Brands"])]),
    doc.el("li", {}, [doc.el("a", { href: "/help" }, ["Help"])])
  ]);
  headerNavList.stubRect = rect(40, 20, 240, 32);
  const header = doc.el("header", { id: "page-header" }, [headerNavList, searchBar, signInBtn, searchIcon]);
  header.stubRect = rect(0, 0, 1280, 72);

  // Empty landmarks must be pruned.
  const emptyToolbar = doc.el("div", { id: "empty-toolbar", role: "toolbar" }, []);
  emptyToolbar.stubRect = rect(0, 72, 100, 20);
  const emptyHeader = doc.el("header", { id: "empty-header" }, []);
  emptyHeader.stubRect = rect(0, 72, 100, 20);

  // Left-rail filter aside with facet checkboxes.
  const facetList = doc.el("ul", { id: "facet-list" }, [
    doc.el("li", {}, [doc.el("input", { type: "checkbox", id: "cb-1", "aria-label": "Black" }, [])]),
    doc.el("li", {}, [doc.el("input", { type: "checkbox", id: "cb-2", "aria-label": "Silver" }, [])]),
    doc.el("li", {}, [doc.el("input", { type: "checkbox", id: "cb-3", "aria-label": "Steel" }, [])])
  ]);
  facetList.stubRect = rect(20, 160, 220, 240);
  const leftAside = doc.el("aside", { id: "filters-aside", "aria-label": "Filters" }, [facetList]);
  leftAside.stubRect = rect(0, 120, 260, 700);

  // Right-rail buy box aside.
  const buyBtn = doc.el("button", { id: "add-cart" }, ["Add to cart"]);
  buyBtn.stubRect = rect(1020, 240, 200, 40);
  const buyBox = doc.el("aside", { id: "buy-box" }, [
    doc.el("p", {}, ["$49.99"]),
    buyBtn
  ]);
  buyBox.stubRect = rect(1000, 160, 260, 320);

  // Main column: breadcrumb, unlabeled sort select + toolbar above dominant list, carousel, spec table, pager.
  const breadcrumb = doc.el("nav", { id: "crumbs", "aria-label": "Breadcrumb" }, [
    doc.el("a", { href: "/" }, ["Home"]),
    doc.el("a", { href: "/kitchen" }, ["Kitchen"])
  ]);
  breadcrumb.stubRect = rect(280, 96, 300, 24);

  const sortSelect = doc.el("select", { id: "sort-sel" }, [
    doc.el("option", { value: "rel", selected: "" }, ["Relevance"]),
    doc.el("option", { value: "asc" }, ["Price low"])
  ]);
  sortSelect.stubRect = rect(760, 160, 160, 36);
  const toolbar = doc.el("div", { id: "results-toolbar", role: "toolbar" }, [
    sortSelect,
    doc.el("button", { id: "grid-toggle" }, ["Grid"])
  ]);
  toolbar.stubRect = rect(280, 152, 680, 48);

  const farButton = doc.el("button", { id: "far-btn" }, ["Too far"]);
  farButton.stubRect = rect(280, 10, 100, 24); // gap > 160 above dominant list top=240

  const dominantCards = Array.from({ length: 6 }, (_, i) => {
    const card = doc.el("article", { class: "card" }, [
      doc.el("img", { src: `/k/${i}.jpg`, alt: `Kettle ${i}` }, []),
      doc.el("h3", {}, [doc.el("a", { href: `/item/${i}` }, [`Electric Kettle ${i}`])]),
      doc.el("p", {}, [`$${35 + i}.99`])
    ]);
    card.stubRect = rect(280, 240 + i * 110, 680, 100);
    return card;
  });
  const dominantList = doc.el("div", { id: "dominant-list" }, dominantCards);
  dominantList.stubRect = rect(280, 240, 680, 660);

  const carouselCards = Array.from({ length: 4 }, (_, i) => {
    const card = doc.el("div", { class: "slide" }, [
      doc.el("img", { src: `/c/${i}.jpg`, alt: `Promo ${i}` }, []),
      doc.el("a", { href: `/promo/${i}` }, [`Featured Pick ${i}`]),
      doc.el("span", {}, ["Limited offer"])
    ]);
    card.stubRect = rect(280 + i * 170, 940, 160, 180);
    return card;
  });
  const carouselList = doc.el("div", { id: "carousel-list" }, carouselCards);
  carouselList.stubRect = rect(280, 940, 680, 180);
  const carouselWrap = doc.el("section", { id: "carousel-sec" }, [
    carouselList,
    doc.el("button", { "aria-label": "Next slide" }, ["›"])
  ]);
  carouselWrap.stubRect = rect(280, 930, 680, 200);

  const specTableBody = doc.el("tbody", { id: "specs-body" }, [
    doc.el("tr", {}, [doc.el("th", {}, ["Capacity"]), doc.el("td", {}, ["1.7 L"])]),
    doc.el("tr", {}, [doc.el("th", {}, ["Power"]), doc.el("td", {}, ["1500 W"])]),
    doc.el("tr", {}, [doc.el("th", {}, ["Material"]), doc.el("td", {}, ["Stainless steel"])])
  ]);
  const specTable = doc.el("table", { id: "specs-table" }, [specTableBody]);
  specTable.stubRect = rect(280, 1160, 500, 140);
  specTableBody.stubRect = rect(280, 1160, 500, 140);

  const pager = doc.el("nav", { id: "pager", "aria-label": "Pagination" }, [
    doc.el("a", { href: "?p=1", "aria-current": "page" }, ["1"]),
    doc.el("a", { href: "?p=2", rel: "next" }, ["2"])
  ]);
  pager.stubRect = rect(280, 1320, 300, 40);

  const main = doc.el("main", { id: "main" }, [breadcrumb, toolbar, dominantList, carouselWrap, specTable, pager]);
  main.stubRect = rect(270, 90, 710, 1290);

  const footer = doc.el("footer", { id: "page-footer" }, [doc.el("a", { href: "/privacy" }, ["Privacy"])]);
  footer.stubRect = rect(0, 1450, 1280, 120);

  const agentDrawer = doc.el("div", { id: "agent-drawer", role: "dialog" }, [doc.el("button", {}, ["Apply"])]);
  agentDrawer.stubRect = rect(900, 80, 340, 400);
  markAgentOpenedLayer(agentDrawer as unknown as Element);

  // Measure getBoundingClientRect call count per element to verify WeakMap sharing.
  // Ensure every rendered descendant without an explicit rect inherits a non-zero box
  // inside its parent (matching real browser layout when `hasLayout` is true).
  const rectCounts = new WeakMap<object, number>();
  const ensureRectsAndWrap = (el: TestElement, fallback: StubRect): void => {
    if (el.stubRect.width === 0 && el.stubRect.height === 0) {
      el.stubRect = fallback;
    }
    const ownRect = el.stubRect;
    const orig = el.getBoundingClientRect.bind(el);
    el.getBoundingClientRect = () => {
      rectCounts.set(el, (rectCounts.get(el) ?? 0) + 1);
      return orig();
    };
    for (const child of el.children) ensureRectsAndWrap(child, ownRect);
  };

  doc.body.appendChild(header);
  doc.body.appendChild(emptyToolbar);
  doc.body.appendChild(emptyHeader);
  doc.body.appendChild(farButton);
  doc.body.appendChild(leftAside);
  doc.body.appendChild(main);
  doc.body.appendChild(buyBox);
  doc.body.appendChild(footer);
  doc.body.appendChild(agentDrawer);
  ensureRectsAndWrap(doc.documentElement, rect(0, 0, 1280, 1600));

  withTestDom(doc, () => {
    const view = captureEnvironmentView({ frameId: 0 });
    const all = findAll(view.nodes, () => true);
    const byId = (id: string) => all.find((n) => n.attributes.elementId === id);

    // Empty landmarks pruned.
    assert.equal(byId("empty-toolbar"), undefined);
    assert.equal(byId("empty-header"), undefined);

    // Non-empty landmarks preserved with zones.
    assert.equal(byId("page-header")?.attributes.zone, "header");
    assert.equal(byId("page-footer")?.attributes.zone, "footer");
    assert.equal(byId("filters-aside")?.attributes.zone, "left_rail");
    assert.equal(byId("buy-box")?.attributes.zone, "right_rail");
    assert.equal(byId("main")?.attributes.zone, "main");
    assert.equal(byId("agent-drawer")?.attributes.zone, "overlay");

    // Origin attribute emitted on agent-opened layer (both capture and single-node describe).
    assert.equal(byId("agent-drawer")?.attributes.origin, "agent_opened");
    assert.equal(describeElementAsEnvironmentNode(agentDrawer as unknown as Element).attributes.origin, "agent_opened");

    // Region roles.
    assert.equal(byId("site-search")?.attributes.regionRole, "search_bar");
    assert.equal(byId("filters-aside")?.attributes.regionRole, "filter_rail");
    assert.equal(byId("buy-box")?.attributes.regionRole, "buy_box");
    assert.equal(byId("crumbs")?.attributes.regionRole, "breadcrumb");
    assert.equal(byId("pager")?.attributes.regionRole, "pager");
    assert.equal(byId("results-toolbar")?.attributes.regionRole, "toolbar");

    // Control shapes emitted only on unlabeled/compact controls.
    assert.equal(byId("hdr-search-icon")?.attributes.controlShape, "icon_only");
    assert.equal(byId("hdr-signin")?.attributes.controlShape, undefined);
    assert.equal(byId("sort-sel")?.attributes.controlShape, "compact_select");

    // List roles (dominant, carousel, spec_table from captureEnvironmentView).
    const dominantNode = byId("dominant-list")!;
    assert.equal(dominantNode.attributes.listRole, "dominant");
    assert.equal(byId("carousel-list")?.attributes.listRole, "carousel");
    assert.equal(byId("specs-body")?.attributes.listRole, "spec_table");

    // aboveList points directly to dominant list ref, never to far-away button.
    assert.equal(byId("sort-sel")?.attributes.aboveList, dominantNode.ref);
    assert.equal(byId("results-toolbar")?.attributes.aboveList, dominantNode.ref);
    assert.equal(byId("far-btn")?.attributes.aboveList, undefined);

    // WeakMap rect caching: each element queried at most once during capture.
    assert.equal(rectCounts.get(sortSelect), 1, `expected 1 getBoundingClientRect call for sortSelect, got ${rectCounts.get(sortSelect)}`);
    assert.equal(rectCounts.get(dominantList), 1, `expected 1 getBoundingClientRect call for dominantList, got ${rectCounts.get(dominantList)}`);
  });
});

test("mergeFrameEnvironmentViews demotes subframe dominant listRole to secondary and rewrites aboveList refs", () => {
  const topView: EnvironmentView = {
    settled: true,
    nodes: [
      { ref: "0:1", attributes: { kind: "list", listRole: "dominant" }, actions: ["read_list"] },
      { ref: "0:2", attributes: { kind: "iframe", unavailable: true } }
    ]
  };
  const childView: EnvironmentView = {
    settled: true,
    nodes: [
      { ref: "0:10", attributes: { kind: "select", aboveList: "0:20" }, actions: ["select"] },
      { ref: "0:20", attributes: { kind: "list", listRole: "dominant" }, actions: ["read_list"] }
    ]
  };

  const merged = mergeFrameEnvironmentViews(topView, [{ frameId: 1, frameRef: "0:2", view: childView }]);
  const all = findAll(merged.nodes, () => true);
  const dominantLists = all.filter((n) => n.attributes.listRole === "dominant");
  assert.equal(dominantLists.length, 1);
  assert.equal(dominantLists[0]!.ref, "0:1");

  const childList = all.find((n) => n.ref === "1:20")!;
  const childSelect = all.find((n) => n.ref === "1:10")!;
  assert.equal(childList.attributes.listRole, "secondary");
  assert.equal(childSelect.attributes.aboveList, "1:20");
});

test("applyLayoutPriors classifies secondary, facet_list, and nav_list read_list nodes and viewport-ratio zones", () => {
  const doc = createTestDocument("https://shop.test/items", "Items");
  doc.documentElement.stubRect = rect(0, 0, 1280, 1600);
  doc.body.stubRect = rect(0, 0, 1280, 1600);

  // Non-semantic layout divs (no <header>/<footer>/<aside>/<main>) to exercise viewport-ratio zone fallback.
  const topBtn = doc.el("button", { id: "top-btn" }, ["Search"]);
  topBtn.stubRect = rect(1100, 16, 40, 36);
  const railEl = doc.el("div", { id: "left-div" }, []);
  railEl.stubRect = rect(10, 180, 220, 500);
  const bottomBar = doc.el("div", { id: "bottom-div" }, []);
  bottomBar.stubRect = rect(0, 1480, 1280, 100);

  const makeCard = (label: string) => doc.el("div", {}, [doc.el("a", { href: "/p" }, [label]), doc.el("span", {}, ["$19.99"])]);
  const bigListEl = doc.el("div", { id: "big" }, [makeCard("A"), makeCard("B"), makeCard("C"), makeCard("D")]);
  bigListEl.stubRect = rect(280, 200, 720, 600);
  const smallListEl = doc.el("div", { id: "small" }, [makeCard("X"), makeCard("Y")]);
  smallListEl.stubRect = rect(280, 860, 400, 180);

  const facetEl = doc.el("ul", { id: "facets" }, [
    doc.el("li", {}, [doc.el("input", { type: "checkbox" }, [])]),
    doc.el("li", {}, [doc.el("input", { type: "checkbox" }, [])]),
    doc.el("li", {}, [doc.el("input", { type: "checkbox" }, [])])
  ]);
  facetEl.stubRect = rect(20, 200, 200, 200);
  const navListEl = doc.el("ul", { id: "links" }, [
    doc.el("li", {}, [doc.el("a", { href: "/a" }, ["Alpha"])]),
    doc.el("li", {}, [doc.el("a", { href: "/b" }, ["Beta"])]),
    doc.el("li", {}, [doc.el("a", { href: "/c" }, ["Gamma"])])
  ]);
  navListEl.stubRect = rect(20, 1490, 600, 40);

  const nodes: EnvironmentNode[] = [
    { ref: "0:1", attributes: { kind: "button" }, actions: ["click"] },
    { ref: "0:2", attributes: { kind: "list" }, actions: ["read_list"], children: [{ ref: "0:21", attributes: {} }, { ref: "0:22", attributes: {} }, { ref: "0:23", attributes: {} }, { ref: "0:24", attributes: {} }] },
    { ref: "0:3", attributes: { kind: "list" }, actions: ["read_list"], children: [{ ref: "0:31", attributes: {} }, { ref: "0:32", attributes: {} }] },
    { ref: "0:4", attributes: { kind: "list" }, actions: ["read_list"], children: [{ ref: "0:41", attributes: {} }, { ref: "0:42", attributes: {} }, { ref: "0:43", attributes: {} }] },
    { ref: "0:5", attributes: { kind: "list" }, actions: ["read_list"], children: [{ ref: "0:51", attributes: {} }, { ref: "0:52", attributes: {} }, { ref: "0:53", attributes: {} }] }
  ];
  const elementsByNode = new WeakMap<EnvironmentNode, Element>([
    [nodes[0]!, topBtn as unknown as Element],
    [nodes[1]!, bigListEl as unknown as Element],
    [nodes[2]!, smallListEl as unknown as Element],
    [nodes[3]!, facetEl as unknown as Element],
    [nodes[4]!, navListEl as unknown as Element]
  ]);

  withTestDom(doc, () => {
    applyLayoutPriors({ nodes, elementsByNode, doc: doc as unknown as Document, rects: new WeakMap() });
  });

  assert.equal(nodes[0]!.attributes.zone, "header");
  assert.equal(nodes[1]!.attributes.listRole, "dominant");
  assert.equal(nodes[2]!.attributes.listRole, "secondary");
  assert.equal(nodes[3]!.attributes.listRole, "facet_list");
  assert.equal(nodes[4]!.attributes.listRole, "nav_list");
  assert.equal(nodes[4]!.attributes.zone, "footer");
});
