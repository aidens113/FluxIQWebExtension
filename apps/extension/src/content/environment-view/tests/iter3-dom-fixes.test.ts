import assert from "node:assert/strict";
import test from "node:test";
import type { EnvironmentNode } from "@fluxiq/contracts/environment-nodes";
import { buildTableGrid } from "../../extraction";
import { captureEnvironmentView } from "..";
import { actionsForDescriptor } from "../snapshot-attributes";
import { createTestDocument, withTestDom, type TestElement } from "./dom-harness";

function findAll(nodes: readonly EnvironmentNode[], pred: (n: EnvironmentNode) => boolean): EnvironmentNode[] {
  const out: EnvironmentNode[] = [];
  for (const n of nodes) {
    if (pred(n)) out.push(n);
    if (n.children) out.push(...findAll(n.children, pred));
  }
  return out;
}

test("aria-haspopup click popovers do not advertise hover; explicit hover handlers and CSS hover-reveal rules do", () => {
  const doc = createTestDocument("https://pkg.test/", "Packages");
  const clickDropdown = doc.el("button", { type: "button", "aria-haspopup": "true", "aria-expanded": "false" }, ["Change language"]);
  const dialogTrigger = doc.el("button", { type: "button", "aria-haspopup": "dialog" }, ["Search"]);
  const jsHoverBtn = doc.el("button", { type: "button", onmouseenter: "openMenu()" }, ["Tooltip info"]);
  const plainLink = doc.el("a", { href: "/docs", class: "nav-link" }, ["Docs"]);

  const hiddenPanel = doc.el("div", { class: "hover-panel" }, [doc.el("a", { href: "/profile" }, ["Profile"])]);
  (hiddenPanel as TestElement).stubStyle = { display: "none", visibility: "visible" };
  const hoverMenuBtn = doc.el("button", { type: "button", class: "hover-menu" }, ["Account"]);
  const menuWrap = doc.el("div", { class: "menu-wrap" }, [hoverMenuBtn, hiddenPanel]);

  doc.body.appendChild(clickDropdown);
  doc.body.appendChild(dialogTrigger);
  doc.body.appendChild(jsHoverBtn);
  doc.body.appendChild(plainLink);
  doc.body.appendChild(menuWrap);

  (doc as unknown as { styleSheets: unknown[] }).styleSheets = [
    {
      cssRules: [
        { selectorText: ".nav-link:hover", style: { color: "red" } },
        { selectorText: ".menu-wrap:hover > .hover-panel", style: { display: "block" } }
      ]
    }
  ];

  withTestDom(doc, () => {
    const view = captureEnvironmentView({ frameId: 0 });
    const all = findAll(view.nodes, () => true);

    assert.equal(all.find((n) => n.attributes.text === "Change language")?.actions?.includes("hover"), false);
    assert.equal(all.find((n) => n.attributes.text === "Search")?.actions?.includes("hover"), false);
    assert.equal(all.find((n) => n.attributes.text === "Docs")?.actions?.includes("hover"), false);
    assert.equal(all.find((n) => n.attributes.text === "Tooltip info")?.actions?.includes("hover"), true);
    assert.equal(all.find((n) => n.attributes.tag === "div" && (n.attributes.classNames as string[] | undefined)?.includes("menu-wrap"))?.actions?.includes("hover") ?? false, false);
    // hoverReveal marks the element matching the trigger selector; make sure `menuWrap` itself is tested when it's a control
  });

  // Control matching `:hover` rule revealing a hidden descendant DOES advertise hover
  hoverMenuBtn.appendChild(hiddenPanel);
  (doc as unknown as { styleSheets: unknown[] }).styleSheets = [
    {
      cssRules: [
        { selectorText: ".hover-menu:hover > .hover-panel", style: { display: "block" } }
      ]
    }
  ];
  withTestDom(doc, () => {
    const view = captureEnvironmentView({ frameId: 0 });
    const all = findAll(view.nodes, () => true);
    assert.equal(all.find((n) => n.attributes.text === "Account")?.actions?.includes("hover"), true);
    assert.equal(all.find((n) => n.attributes.text === "Change language")?.actions?.includes("hover"), false);
  });

  // Serialized descriptor path matches live DOM rule
  assert.equal(
    actionsForDescriptor({ tagName: "button", selector: "#b1", attributes: { "aria-haspopup": "dialog" } }).includes("hover"),
    false
  );
  assert.equal(
    actionsForDescriptor({ tagName: "button", selector: "#b2", attributes: { onmouseover: "showTip()" } }).includes("hover"),
    true
  );
});

test("card-internal metadata lists, headings, header widgets, and sidebar filters do not hijack pagination or spam read_list", () => {
  const doc = createTestDocument("https://code.test/search?q=pw", "Search results");

  // Header widget outside <main> holding 1 div + 7 <link> tags (must NOT steal <main>'s pager)
  const headerWidget = doc.el("div", { class: "header-widget" }, [
    doc.el("link", { rel: "preload" }, []),
    doc.el("div", { class: "widget-body" }, [
      doc.el("a", { href: "/home" }, ["Home Portal"]),
      doc.el("img", { src: "/logo.png", alt: "Logo" }, []),
      doc.el("span", {}, ["Welcome message here"])
    ])
  ]);
  const header = doc.el("header", {}, [headerWidget]);

  // Sidebar filter groups further from pagination (depth > results-list depth)
  const filterGroups = doc.el("ul", { "data-testid": "filter-groups", role: "list" }, [
    doc.el("li", {}, [doc.el("a", { href: "?type=repo" }, ["Repositories"])]),
    doc.el("li", {}, [doc.el("a", { href: "?type=code" }, ["Code"])]),
    doc.el("li", {}, [doc.el("a", { href: "?type=issues" }, ["Issues"])]),
    doc.el("li", {}, [doc.el("a", { href: "?type=docs" }, ["Docs"])])
  ]);
  const facetsPane = doc.el("div", { "data-testid": "facets-pane" }, [
    doc.el("div", {}, [doc.el("div", {}, [doc.el("div", {}, [filterGroups])])])
  ]);

  // 6 repeating search result cards, each with an h3 header (img+link) and a 3-item footer <ul>
  const cards = Array.from({ length: 6 }, (_, i) =>
    doc.el("div", { class: "result-card" }, [
      doc.el("h3", { class: "card-head" }, [
        doc.el("div", { class: "head-row" }, [
          doc.el("img", { src: `/a/${i}.png`, alt: "" }, []),
          doc.el("a", { href: `/org/repo-${i}` }, [`org/repo-${i}`])
        ])
      ]),
      doc.el("p", {}, [`Repository description number ${i} for testing.`]),
      doc.el("ul", { class: "card-footer" }, [
        doc.el("li", {}, [doc.el("span", {}, ["TypeScript"])]),
        doc.el("li", {}, [doc.el("a", { href: `/org/repo-${i}/stargazers` }, [`${100 + i}`])]),
        doc.el("li", {}, [doc.el("span", {}, ["Updated Oct 6"])])
      ])
    ])
  );
  const resultsList = doc.el("div", { "data-testid": "results-list" }, cards);
  const page1 = doc.el("a", { href: "?page=1", "aria-current": "page", "aria-label": "Page 1" }, ["1"]);
  const page2 = doc.el("a", { href: "?page=2", "aria-label": "Page 2" }, ["2"]);
  const nextLink = doc.el("a", { href: "?page=2", rel: "next", "aria-label": "Next Page" }, ["Next"]);
  const pager = doc.el("nav", { "aria-label": "Pagination" }, [page1, page2, nextLink]);

  const mainColumn = doc.el("div", { class: "main-col" }, [resultsList, pager]);
  const layout = doc.el("div", { class: "layout" }, [facetsPane, mainColumn]);
  doc.body.appendChild(header);
  doc.body.appendChild(doc.el("main", {}, [layout]));

  withTestDom(doc, () => {
    const view = captureEnvironmentView({ frameId: 0 });
    const all = findAll(view.nodes, () => true);
    const lists = all.filter((n) => n.actions?.includes("read_list"));
    const nexts = all.filter((n) => n.actions?.includes("next_page"));

    assert.equal(lists.some((n) => n.attributes.testId === "results-list"), true, "results-list must be detected");
    assert.equal(lists.some((n) => n.attributes.tag === "h3"), false, "heading h3 must not be detected as a list");
    assert.equal(lists.some((n) => (n.attributes.classNames as string[] | undefined)?.includes("card-footer")), false, "card-internal footer ul must be suppressed");
    assert.equal(lists.some((n) => (n.attributes.classNames as string[] | undefined)?.includes("header-widget")), false, "header widget must not steal main pager");

    // Only results-list and explicit Next link carry next_page (not filter-groups, not Page 2)
    assert.equal(nexts.length, 2, JSON.stringify(nexts.map((n) => [n.attributes.tag, n.attributes.testId, n.attributes.text])));
    assert.equal(nexts.some((n) => n.attributes.testId === "results-list"), true);
    assert.equal(nexts.some((n) => n.attributes.text === "Next"), true);
    assert.equal(nexts.some((n) => n.attributes.testId === "filter-groups"), false);
    assert.equal(nexts.some((n) => n.attributes.text === "2"), false);
  });
});

test("buildTableGrid recovers accessible img alt header name for icon-only th columns", () => {
  const doc = createTestDocument("https://wiki.test/quests", "Quests");
  const thName = doc.el("th", {}, ["Name"]);
  const thPoints = doc.el("th", {}, [
    doc.el("span", {}, [doc.el("a", { href: "/points", title: "Quest points" }, [doc.el("img", { alt: "Quest points", src: "/qp.png" }, [])])])
  ]);
  const row1 = doc.el("tr", {}, [doc.el("td", {}, ["Druidic Ritual"]), doc.el("td", {}, ["4"])]);
  const row2 = doc.el("tr", {}, [doc.el("td", {}, ["Cook's Assistant"]), doc.el("td", {}, ["1"])]);
  const table = doc.el("table", {}, [doc.el("tbody", {}, [doc.el("tr", {}, [thName, thPoints]), row1, row2])]);
  doc.body.appendChild(table);

  withTestDom(doc, () => {
    const grid = buildTableGrid(table as unknown as Element);
    assert.deepEqual(grid.columnHeaders, ["Name", "Quest points"]);
    assert.equal(grid.cellForHeader(row1 as unknown as Element, "Quest points")?.textContent, "4");
    assert.equal(grid.cellForHeader(row2 as unknown as Element, "Quest points")?.textContent, "1");
  });
});
