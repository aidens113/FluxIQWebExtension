import assert from "node:assert/strict";
import test from "node:test";
import type { EnvironmentNode } from "@fluxiq/contracts/environment-nodes";
import { captureEnvironmentView } from "../capture";
import { analyzeLists } from "../lists";
import { createTestDocument, withTestDom, type TestElement } from "./dom-harness";

function countNodes(root: Element): number {
  let total = 1;
  for (const child of root.children) total += countNodes(child);
  return total;
}

test("analyzeLists excludes Polymer style-scope wrappers, avoids querySelectorAll('*'), and completes under 200ms on a 1,500+ node deep DOM", () => {
  const doc = createTestDocument("https://www.youtube.com/results?search_query=typescript", "YouTube");

  let wildcardSelectorCalls = 0;
  const countWildcards = (el: Element): void => {
    const orig = (el as unknown as { querySelectorAll: (selector: string) => unknown }).querySelectorAll.bind(el);
    (el as unknown as { querySelectorAll: (selector: string) => unknown }).querySelectorAll = (selector: string) => {
      if (selector.trim() === "*") wildcardSelectorCalls += 1;
      return orig(selector);
    };
  };

  // Polymer header/sidebar/chrome wrappers sharing only `style-scope` across distinct non-repeating shapes (2 each of 6 shapes = 12).
  const unrelatedComponents: TestElement[] = [];
  const shapeFactories = [
    (i: number) => [doc.el("header", {}, ["Head"]), doc.el("a", { href: `/w/${i}` }, [`Widget ${i}`]), doc.el("span", {}, [`Note ${i}`])],
    (i: number) => [doc.el("p", {}, [`Body ${i}`]), doc.el("a", { href: `/w/${i}` }, [`Link ${i}`]), doc.el("strong", {}, [`Tag ${i}`])],
    (i: number) => [doc.el("figure", {}, [doc.el("span", {}, [`Fig ${i}`])]), doc.el("a", { href: `/w/${i}` }, [`Card ${i}`])],
    (i: number) => [doc.el("dl", {}, [doc.el("dt", {}, ["K"]), doc.el("dd", {}, [`Val ${i}`])]), doc.el("a", { href: `/w/${i}` }, [`Item ${i}`])],
    (i: number) => [doc.el("blockquote", {}, [`Quote ${i}`]), doc.el("a", { href: `/w/${i}` }, [`Ref ${i}`]), doc.el("em", {}, [`Sub ${i}`])],
    (i: number) => [doc.el("pre", {}, [`Code ${i}`]), doc.el("a", { href: `/w/${i}` }, [`Snippet ${i}`]), doc.el("small", {}, [`Info ${i}`])]
  ];
  for (let i = 0; i < 12; i += 1) {
    const inner = shapeFactories[i % shapeFactories.length]!(i);
    unrelatedComponents.push(
      doc.el("div", { class: `style-scope ytd-unrelated-widget-${i}` }, [
        doc.el("style", { class: "style-scope" }, [".unused-polymer-css { display: block; color: red; }"]),
        ...inner
      ])
    );
  }
  const bareScopeHost = doc.el("div", { class: "style-scope" }, unrelatedComponents);

  // Nested facet rail + repeating YouTube video list with interleaved ads (style-scope + ytd-item-section-renderer).
  const videoStreamChildren: TestElement[] = [];
  for (let i = 0; i < 80; i += 1) {
    if (i % 6 === 0) {
      videoStreamChildren.push(
        doc.el("ytd-ad-slot-renderer", { class: "style-scope ytd-item-section-renderer" }, [
          doc.el("span", {}, ["Sponsored"]),
          doc.el("a", { href: `https://ads.test/${i}` }, [`Ad slot ${i} offer`])
        ])
      );
    }
    videoStreamChildren.push(
      doc.el("ytd-video-renderer", { class: "style-scope ytd-item-section-renderer" }, [
        doc.el("div", { id: "dismissible", class: "style-scope ytd-video-renderer" }, [
          doc.el("a", { id: "thumbnail", href: `/watch?v=${i}` }, [
            doc.el("img", { src: `/thumb/${i}.jpg`, alt: `Thumb ${i}` }, [])
          ]),
          doc.el("div", { id: "meta", class: "style-scope ytd-video-renderer" }, [
            doc.el("h3", {}, [doc.el("a", { id: "video-title", href: `/watch?v=${i}` }, [`TypeScript Lecture ${i}`])]),
            doc.el("div", { id: "metadata", class: "style-scope ytd-video-meta-block" }, [
              doc.el("span", {}, [`Channel ${i}`]),
              doc.el("span", {}, [`${i + 1}0K views`]),
              doc.el("span", {}, [`${i % 12 + 1} days ago`])
            ])
          ])
        ])
      ])
    );
  }
  const contents = doc.el("div", { id: "contents", class: "style-scope ytd-section-list-renderer" }, videoStreamChildren);

  // Wikipedia-like article container with > 100 distinct rich siblings (headings, paragraphs, tables, divs, facet boxes).
  const wikiBlocks: TestElement[] = [];
  for (let i = 0; i < 110; i += 1) {
    wikiBlocks.push(
      doc.el(i % 5 === 0 ? "div" : "p", { class: i % 5 === 0 ? "hatnote style-scope" : "" }, [
        doc.el("span", {}, [`Article paragraph ${i} intro`]),
        doc.el("a", { href: `/wiki/Topic_${i}` }, [`Topic ${i}`]),
        doc.el("sup", {}, [doc.el("a", { href: `#cite_${i}` }, [`[${i}]`])]),
        doc.el("span", {}, [`further reference notes ${i}`])
      ])
    );
  }
  const articleShell = doc.el("div", { class: "mw-parser-output" }, wikiBlocks);

  // Deeply nested Polymer shell holding all sections (depth > 8 up to body).
  let wrapped: TestElement = doc.el("div", { id: "primary", class: "style-scope ytd-two-column-browse-results-renderer" }, [
    bareScopeHost,
    contents,
    articleShell
  ]);
  for (let depth = 0; depth < 8; depth += 1) {
    wrapped = doc.el("div", { class: `style-scope shell-depth-${depth}` }, [wrapped]);
  }
  doc.body.appendChild(wrapped);

  const totalNodes = countNodes(doc.body as unknown as Element);
  assert.ok(totalNodes >= 1500, `expected >= 1500 nodes, got ${totalNodes}`);

  // Spy on container/ancestor levels (`body`, shells, list containers) to verify pagination never runs `level.querySelectorAll("*")`.
  countWildcards(doc.body as unknown as Element);
  for (let cur: TestElement | null = wrapped; cur && cur !== bareScopeHost && cur !== contents && cur !== articleShell; cur = cur.children[0] ?? null) {
    countWildcards(cur as unknown as Element);
  }
  countWildcards(bareScopeHost as unknown as Element);
  countWildcards(contents as unknown as Element);
  countWildcards(articleShell as unknown as Element);

  const startMs = performance.now();
  const analysis = withTestDom(doc, () => analyzeLists(doc.body as unknown as Element, (el) => Array.from(el.children)));
  const elapsedMs = performance.now() - startMs;

  assert.equal(wildcardSelectorCalls, 0, "analyzeLists must never call querySelectorAll('*') during pagination scanning");
  assert.ok(elapsedMs < 200, `expected analyzeLists on ${totalNodes} nodes to finish < 200ms, took ${elapsedMs.toFixed(1)}ms`);
  assert.equal(analysis.lists.has(bareScopeHost as unknown as Element), false, "unrelated style-scope widgets must not cluster into a list");
  assert.equal(analysis.lists.has(contents as unknown as Element), true, "repeating video slots with ads must still be detected as a list");
});

test("analyzeLists detects 1-2 item trailing pagination pages and explicit lists without flagging 2-child layout divs", () => {
  const doc = createTestDocument("https://shop.test/catalog?page=3", "Catalog Page 3");

  // 1. Paginated <div> grid with 2 trailing product cards (18 = 8 + 8 + 2) + Previous / disabled Next
  const card = (title: string, price: string) =>
    doc.el("article", { class: "card" }, [
      doc.el("h3", {}, [title]),
      doc.el("p", {}, [price]),
      doc.el("p", {}, ["In stock"])
    ]);
  const trailingGrid = doc.el("div", { class: "results-grid" }, [
    card("Cedar Lamp", "$58.00"),
    card("Slate Pitcher", "$44.00")
  ]);
  const pager = doc.el("nav", { "aria-label": "Pagination" }, [
    doc.el("button", { type: "button" }, ["Previous"]),
    doc.el("button", { type: "button", disabled: "" }, ["Next"])
  ]);
  const main = doc.el("main", {}, [trailingGrid, pager]);

  // 2. Paginated <ul> with 1 trailing product item + numbered pager (aria-current="page" on 3)
  const singleUl = doc.el("ul", { class: "catalog" }, [
    doc.el("li", {}, [doc.el("a", { href: "/p/17" }, ["Final Item"]), doc.el("span", {}, ["$19.00 · In stock"])])
  ]);
  const numberedSection = doc.el("section", {}, [
    singleUl,
    doc.el("nav", { "aria-label": "Pages" }, [
      doc.el("a", { href: "?p=1" }, ["1"]),
      doc.el("a", { href: "?p=2" }, ["2"]),
      doc.el("a", { href: "?p=3", "aria-current": "page" }, ["3"])
    ])
  ]);

  // 3. Explicit <tbody> with 1 row (no pager needed)
  const tbody = doc.el("tbody", {}, [
    doc.el("tr", {}, [doc.el("td", {}, ["SKU-99"]), doc.el("td", {}, ["$12.00"])])
  ]);
  const table = doc.el("table", {}, [
    doc.el("thead", {}, [doc.el("tr", {}, [doc.el("th", {}, ["SKU"]), doc.el("th", {}, ["Price"])])]),
    tbody
  ]);

  // 4. Negative: ordinary 2-child layout <div> (even inside a section without pager) must NOT emit a list
  const layoutDiv = doc.el("div", { class: "two-col" }, [
    doc.el("div", {}, [doc.el("h2", {}, ["About Us"]), doc.el("p", {}, ["Handcrafted goods since 2010."])]),
    doc.el("div", {}, [doc.el("h2", {}, ["Our Promise"]), doc.el("p", {}, ["Built to last for decades."])])
  ]);

  // 5. Negative: 2-child plain link list <ul> must NOT emit a list
  const navUl = doc.el("ul", {}, [
    doc.el("li", {}, [doc.el("a", { href: "/about" }, ["About"])]),
    doc.el("li", {}, [doc.el("a", { href: "/contact" }, ["Contact"])])
  ]);

  // 6. Negative: non-paginated <div> with 2 card-like divs must NOT emit a list
  const unpaginatedDiv = doc.el("div", { class: "featured" }, [
    doc.el("div", {}, [doc.el("h3", {}, ["Feature One"]), doc.el("p", {}, ["Read the full overview here."])]),
    doc.el("div", {}, [doc.el("h3", {}, ["Feature Two"]), doc.el("p", {}, ["Explore all options today."])])
  ]);

  doc.body.appendChild(main);
  doc.body.appendChild(numberedSection);
  doc.body.appendChild(table);
  doc.body.appendChild(layoutDiv);
  doc.body.appendChild(navUl);
  doc.body.appendChild(unpaginatedDiv);

  const analysis = withTestDom(doc, () => analyzeLists(doc.body as unknown as Element, (el) => Array.from(el.children)));

  assert.equal(analysis.lists.has(trailingGrid as unknown as Element), true, "2-item paginated trailing grid must be detected");
  assert.equal(analysis.lists.has(main as unknown as Element), false, "wrapper <main> around trailing grid must not be detected");
  assert.equal(analysis.lists.has(singleUl as unknown as Element), true, "1-item trailing paginated <ul> must be detected");
  assert.equal(analysis.lists.has(tbody as unknown as Element), true, "1-row explicit <tbody> must be detected");
  assert.equal(analysis.lists.has(table as unknown as Element), false, "<table> wrapping <tbody> must not duplicate list");
  assert.equal(analysis.lists.has(layoutDiv as unknown as Element), false, "ordinary 2-child layout <div> must not be detected");
  assert.equal(analysis.lists.has(navUl as unknown as Element), false, "plain 2-link <ul> must not be detected");
  assert.equal(analysis.lists.has(unpaginatedDiv as unknown as Element), false, "unpaginated 2-card <div> must not be detected");
});

function flatten(nodes: readonly EnvironmentNode[]): EnvironmentNode[] {
  const out: EnvironmentNode[] = [];
  for (const n of nodes) {
    out.push(n);
    if (n.children) out.push(...flatten(n.children));
  }
  return out;
}

test("captureEnvironmentView groups paired multi-row table strides, preserves mixed headers, spans, containers, time[datetime], and nav query strings", () => {
  const doc = createTestDocument("https://news.test/", "News");

  // Paired multi-row table stride (title row + subtext row + spacer row)
  const strideRows: TestElement[] = [];
  for (let i = 1; i <= 4; i += 1) {
    strideRows.push(
      doc.el("tr", { class: "athing" }, [
        doc.el("td", {}, [`${i}.`]),
        doc.el("td", {}, [doc.el("a", { href: `https://story-${i}.test/` }, [`Story ${i}`])])
      ]),
      doc.el("tr", {}, [
        doc.el("td", { colspan: "2", class: "subtext" }, [
          doc.el("span", {}, [`${i * 10} points`]),
          doc.el("time", { datetime: `2026-12-0${i}T12:00:00Z` }, [`${i} hours ago`])
        ])
      ]),
      doc.el("tr", { class: "spacer" }, [])
    );
  }
  const hnTable = doc.el("table", {}, [doc.el("tbody", { id: "hn-tbody" }, strideRows)]);

  // Mixed th/td header row with colspan
  const mixedTable = doc.el("table", {}, [
    doc.el("tr", {}, [doc.el("td", {}, []), doc.el("th", { colspan: "2" }, ["Details"])]),
    doc.el("tr", {}, [doc.el("td", {}, ["1"]), doc.el("td", {}, ["Alpha"]), doc.el("td", {}, ["Beta"])])
  ]);

  // Long navigation/pagination link preserving query params beyond 120 chars
  const longNavHref = `/search?q=${"typescript+".repeat(12)}playwright&page=2&sort=stars`;
  const nav = doc.el("nav", {}, [doc.el("a", { href: longNavHref, rel: "next" }, ["Next page"])]);
  const main = doc.el("main", {}, [hnTable, mixedTable]);
  const form = doc.el("form", {}, [doc.el("div", { role: "combobox", "aria-haspopup": "listbox", "aria-label": "Sort" }, ["Best match"])]);
  doc.body.appendChild(main);
  doc.body.appendChild(nav);
  doc.body.appendChild(form);

  withTestDom(doc, () => {
    const view = captureEnvironmentView();
    const all = flatten(view.nodes);

    // Semantic containers preserved
    assert.equal(all.some((n) => n.attributes.kind === "main"), true);
    assert.equal(all.some((n) => n.attributes.kind === "nav"), true);
    assert.equal(all.some((n) => n.attributes.kind === "form"), true);
    assert.equal(all.some((n) => n.attributes.kind === "table"), true);

    // Multi-row stride grouped into 4 logical story records (no flat subtext/spacer siblings)
    const tbodyNode = all.find((n) => n.attributes.elementId === "hn-tbody")!;
    assert.equal(tbodyNode.children?.length, 4, `expected 4 grouped records, got ${tbodyNode.children?.length}`);
    assert.ok(JSON.stringify(tbodyNode.children![0]).includes("10 points"));

    // time[datetime] preserved
    const timeNode = all.find((n) => n.attributes.kind === "time")!;
    assert.equal(timeNode.attributes.datetime, "2026-12-01T12:00:00Z");

    // Mixed header row preserved column name
    const alphaCell = all.find((n) => n.attributes.text === "Alpha")!;
    assert.equal(alphaCell.attributes.column, "Details");

    // Long navigation link query params preserved
    const nextNode = all.find((n) => n.attributes.text === "Next page")!;
    assert.equal(nextNode.attributes.link, longNavHref);

    // ARIA combobox emitted with kind=combobox and select action
    const combo = all.find((n) => n.attributes.kind === "combobox")!;
    assert.ok(combo.actions?.includes("select"));
  });
});

test("captureEnvironmentView completes on a 5,000-node DOM without quadratic xpath id scans", () => {
  const doc = createTestDocument("https://docs.test/reference", "Reference");
  const container = doc.el("main", { id: "doc-main" }, []);
  const dupWrapper = doc.el("div", { id: "dup-id" }, []);
  // 1,000 sections x 5 nodes = 5,000+ nodes sharing duplicate IDs and deep siblings
  for (let i = 0; i < 1000; i += 1) {
    container.appendChild(
      doc.el("section", {}, [
        doc.el("h3", {}, [`Heading ${i}`]),
        doc.el("p", {}, [doc.el("span", {}, [`Summary line ${i} for method documentation.`]), doc.el("a", { href: `/m/${i}` }, [`Link ${i}`])])
      ])
    );
  }
  doc.body.appendChild(dupWrapper);
  doc.body.appendChild(doc.el("div", { id: "dup-id" }, []));
  doc.body.appendChild(container);

  let perIdQueries = 0;
  let allIdQueries = 0;
  const origQuery = doc.querySelectorAll.bind(doc);
  doc.querySelectorAll = (selector: string) => {
    if (selector.includes('[id="')) perIdQueries += 1;
    if (selector === "[id]") allIdQueries += 1;
    return origQuery(selector);
  };

  const startMs = performance.now();
  const view = withTestDom(doc, () => captureEnvironmentView());
  const elapsedMs = performance.now() - startMs;

  assert.ok(countNodes(doc.body as unknown as Element) >= 5000);
  assert.ok(view.nodes.length >= 1);
  assert.equal(perIdQueries, 0, "captureEnvironmentView must not run per-element [id=\"...\"] queries");
  assert.equal(allIdQueries, 1, "captureEnvironmentView must index document IDs in a single pass");
  // Pure-JS dom-harness runs loadingEvidence + recordIdentity in ~155ms; native Chromium is much faster.
  assert.ok(elapsedMs < 600, `expected 5,000-node capture < 600ms in JS dom-harness, took ${elapsedMs.toFixed(1)}ms`);
});

test("analyzeLists detects repeating <dl> definition lists and open Shadow-DOM lists while skipping FluxIQ host shadow roots", () => {
  const doc = createTestDocument("https://docs.example/reference", "API Reference");
  const dl = doc.el("dl", { id: "methods" }, [
    doc.el("dt", {}, [doc.el("a", { href: "/ref/at" }, [doc.el("code", {}, "at()")])]),
    doc.el("dd", {}, [doc.el("p", {}, "Returns the item at the requested index.")]),
    doc.el("dt", {}, [doc.el("a", { href: "/ref/concat" }, [doc.el("code", {}, "concat()")])]),
    doc.el("dd", {}, [doc.el("p", {}, "Combines two or more sequences into a new sequence.")]),
    doc.el("dd", {}, [doc.el("p", {}, "Leaves existing sequences unchanged.")]),
    doc.el("dt", {}, [doc.el("a", { href: "/ref/slice" }, [doc.el("code", {}, "slice()")])]),
    doc.el("dd", {}, [doc.el("p", {}, "Returns a shallow slice between start and end offsets.")])
  ]);

  const shadowHost = doc.el("compat-widget", {}, []);
  const shadowRoot = shadowHost.attachShadow({ mode: "open" });
  const shadowTbody = doc.el("tbody", {}, [
    doc.el("tr", {}, [doc.el("td", {}, ["Browser A"]), doc.el("td", {}, ["Yes 100"])]),
    doc.el("tr", {}, [doc.el("td", {}, ["Browser B"]), doc.el("td", {}, ["Yes 110"])]),
    doc.el("tr", {}, [doc.el("td", {}, ["Browser C"]), doc.el("td", {}, ["Partial 12"])])
  ]);
  const shadowTable = doc.el("table", {}, [shadowTbody]);
  shadowRoot.appendChild(shadowTable);
  shadowRoot.appendChild(doc.el("button", {}, ["Show all"]));

  const pickerHost = doc.el("div", { "data-fluxiq-picker": "" }, []);
  const pickerRoot = pickerHost.attachShadow({ mode: "open" });
  pickerRoot.appendChild(doc.el("table", {}, [
    doc.el("tbody", {}, [
      doc.el("tr", {}, [doc.el("td", {}, ["Flux row 1"]), doc.el("td", {}, ["Picker UI 1"])]),
      doc.el("tr", {}, [doc.el("td", {}, ["Flux row 2"]), doc.el("td", {}, ["Picker UI 2"])]),
      doc.el("tr", {}, [doc.el("td", {}, ["Flux row 3"]), doc.el("td", {}, ["Picker UI 3"])])
    ])
  ]));

  doc.body.appendChild(doc.el("main", {}, [dl, shadowHost, pickerHost]));

  const view = withTestDom(doc, () => captureEnvironmentView());
  const allNodes: EnvironmentNode[] = [];
  const collect = (nodes: readonly EnvironmentNode[]) => {
    for (const n of nodes) {
      allNodes.push(n);
      if (n.children) collect(n.children);
    }
  };
  collect(view.nodes);

  const listNodes = allNodes.filter((n) => n.actions?.includes("read_list"));
  assert.equal(listNodes.length, 2, `expected light-DOM <dl> and Shadow-DOM <tbody> to offer read_list, got ${JSON.stringify(listNodes.map((n) => n.attributes.selector))}`);
  assert.equal(listNodes.some((n) => n.attributes.selector === "#methods" && n.children?.length === 3), true);
  assert.equal(listNodes.some((n) => String(n.attributes.selector).includes("compat-widget >>") && n.children?.length === 3), true);
  assert.equal(allNodes.some((n) => n.attributes.text === "Flux row 1"), false, "FluxIQ picker shadow host must remain excluded");
  assert.ok(allNodes.some((n) => n.attributes.kind === "button" && n.attributes.text === "Show all"));

  // Direct analyzeLists call rooted inside a FluxIQ overlay host must skip detection too.
  const activityHost = doc.el("div", { "data-fluxiq-activity": "" }, []);
  const activityRoot = activityHost.attachShadow({ mode: "open" });
  const activityTbody = doc.el("tbody", {}, [
    doc.el("tr", {}, [doc.el("td", {}, ["Log 1"]), doc.el("td", {}, ["Detail one"])]),
    doc.el("tr", {}, [doc.el("td", {}, ["Log 2"]), doc.el("td", {}, ["Detail two"])]),
    doc.el("tr", {}, [doc.el("td", {}, ["Log 3"]), doc.el("td", {}, ["Detail three"])])
  ]);
  activityRoot.appendChild(doc.el("table", {}, [activityTbody]));
  const directActivity = withTestDom(doc, () => analyzeLists(activityTbody as unknown as Element, (el) => Array.from(el.children)));
  assert.equal(directActivity.lists.size, 0, "analyzeLists rooted inside data-fluxiq-activity shadow host must return empty");
});

test("analyzeLists preserves <dl> definition lists inside multi-<section> documentation pages and inherits section heading label", () => {
  const doc = createTestDocument("https://docs.example/reference/collection", "Collection Reference");
  const dl = doc.el("dl", { id: "instance-methods-dl" }, [
    doc.el("dt", {}, [doc.el("a", { href: "/ref/at" }, [doc.el("code", {}, "Collection.prototype.at()")])]),
    doc.el("dd", {}, [doc.el("p", {}, "Returns the item at the given integer index.")]),
    doc.el("dt", {}, [doc.el("a", { href: "/ref/concat" }, [doc.el("code", {}, "Collection.prototype.concat()")])]),
    doc.el("dd", {}, [doc.el("p", {}, "Merges two or more collections and returns a new collection.")]),
    doc.el("dt", {}, [doc.el("a", { href: "/ref/filter" }, [doc.el("code", {}, "Collection.prototype.filter()")])]),
    doc.el("dd", {}, [doc.el("p", {}, "Creates a shallow copy filtered down to matching elements.")]),
    doc.el("dt", {}, [doc.el("a", { href: "/ref/slice" }, [doc.el("code", {}, "Collection.prototype.slice()")])]),
    doc.el("dd", {}, [doc.el("p", {}, "Returns a shallow slice between start and end indices.")])
  ]);

  const sections: TestElement[] = [];
  for (let i = 0; i < 10; i += 1) {
    if (i === 4) {
      sections.push(
        doc.el("section", { "aria-labelledby": "instance_methods" }, [
          doc.el("h2", { id: "instance_methods" }, ["Instance methods"]),
          doc.el("div", { class: "section-content" }, [dl])
        ])
      );
    } else {
      sections.push(
        doc.el("section", { "aria-labelledby": `sec_${i}` }, [
          doc.el("h2", { id: `sec_${i}` }, [`Topic section ${i}`]),
          doc.el("div", { class: "section-content" }, [
            doc.el("p", {}, [`Overview paragraph for section ${i} with explanatory details.`]),
            doc.el("a", { href: `/ref/topic-${i}` }, [`See topic ${i}`])
          ])
        ])
      );
    }
  }
  const sectionsHost = doc.el("div", { id: "doc-sections" }, sections);
  doc.body.appendChild(doc.el("article", { id: "content" }, [doc.el("h1", {}, ["Collection"]), sectionsHost]));

  const analysis = withTestDom(doc, () => analyzeLists(doc.body as unknown as Element, (el) => Array.from(el.children)));
  assert.equal(analysis.lists.has(sectionsHost as unknown as Element), false, "outer multi-section document outline must not be detected as list");
  assert.equal(analysis.lists.has(dl as unknown as Element), true, "<dl> inside <section> must be detected as list");

  const view = withTestDom(doc, () => captureEnvironmentView());
  const allNodes = flatten(view.nodes);
  const dlNode = allNodes.find((n) => n.attributes.elementId === "instance-methods-dl");
  assert.ok(dlNode, "expected <dl> node to be emitted in EnvironmentView");
  assert.ok(dlNode.actions?.includes("read_list"), "expected <dl> node to offer read_list");
  assert.equal(dlNode.children?.length, 4);
  assert.equal(dlNode.attributes.label, "Instance methods");
});

test("analyzeLists skips prose <p> runs inside document sections while preserving nested tables and explicit role=list", () => {
  const doc = createTestDocument("https://docs.example/articles/overview", "Article Overview");

  const paragraphs = Array.from({ length: 5 }, (_, idx) =>
    doc.el("p", {}, [
      doc.el("span", {}, [`Paragraph ${idx + 1} explains historical milestones `]),
      doc.el("a", { href: `/topic/${idx + 1}` }, [`Topic ${idx + 1}`]),
      doc.el("span", {}, [" with detailed narrative context."])
    ])
  );
  const summaryBody = doc.el("tbody", { id: "summary-tbody" }, [
    doc.el("tr", {}, [doc.el("td", {}, ["Flight 1"]), doc.el("td", {}, ["1968"]), doc.el("td", {}, ["Orbit"])]),
    doc.el("tr", {}, [doc.el("td", {}, ["Flight 2"]), doc.el("td", {}, ["1969"]), doc.el("td", {}, ["Landing"])]),
    doc.el("tr", {}, [doc.el("td", {}, ["Flight 3"]), doc.el("td", {}, ["1970"]), doc.el("td", {}, ["Survey"])])
  ]);
  const summaryTable = doc.el("table", {}, [
    doc.el("thead", {}, [doc.el("tr", {}, [doc.el("th", {}, ["Mission"]), doc.el("th", {}, ["Year"]), doc.el("th", {}, ["Goal"])])]),
    summaryBody
  ]);
  const introSection = doc.el("section", { id: "intro-section" }, [...paragraphs, summaryTable]);

  // Explicit role="list" container with <p> items (no child table) remains allowed
  const explicitProseList = doc.el("div", { id: "explicit-p-list", role: "list" }, [
    doc.el("p", {}, [doc.el("strong", {}, ["Alpha"]), doc.el("span", {}, [" — status active"])]),
    doc.el("p", {}, [doc.el("strong", {}, ["Beta"]), doc.el("span", {}, [" — status pending"])]),
    doc.el("p", {}, [doc.el("strong", {}, ["Gamma"]), doc.el("span", {}, [" — status archived"])])
  ]);

  // <main> holding prose paragraphs + child <ul> list must not mark <main> itself as a list
  const childUl = doc.el("ul", { id: "child-ul" }, [
    doc.el("li", {}, [doc.el("a", { href: "/r/1" }, ["Record One"]), doc.el("span", {}, [" — Category A"])]),
    doc.el("li", {}, [doc.el("a", { href: "/r/2" }, ["Record Two"]), doc.el("span", {}, [" — Category B"])]),
    doc.el("li", {}, [doc.el("a", { href: "/r/3" }, ["Record Three"]), doc.el("span", {}, [" — Category C"])])
  ]);
  const mainWithRole = doc.el("main", { id: "main-article", role: "list" }, [
    doc.el("p", {}, [doc.el("span", {}, ["Lead note one "]), doc.el("a", { href: "/n/1" }, ["detail one"])]),
    doc.el("p", {}, [doc.el("span", {}, ["Lead note two "]), doc.el("a", { href: "/n/2" }, ["detail two"])]),
    doc.el("p", {}, [doc.el("span", {}, ["Lead note three "]), doc.el("a", { href: "/n/3" }, ["detail three"])]),
    childUl
  ]);

  doc.body.appendChild(introSection);
  doc.body.appendChild(explicitProseList);
  doc.body.appendChild(mainWithRole);

  const analysis = withTestDom(doc, () => analyzeLists(doc.body as unknown as Element, (el) => Array.from(el.children)));
  assert.equal(analysis.lists.has(introSection as unknown as Element), false, "prose <section> with <p> paragraphs must not be a list");
  assert.equal(analysis.lists.has(summaryBody as unknown as Element), true, "nested <tbody> inside prose <section> must be a list");
  assert.equal(analysis.lists.has(explicitProseList as unknown as Element), true, "explicit role=list container with <p> items stays a list");
  assert.equal(analysis.lists.has(mainWithRole as unknown as Element), false, "<main> containing a child <ul> list must not be a list from <p> items");
  assert.equal(analysis.lists.has(childUl as unknown as Element), true, "child <ul> inside <main> must be a list");
});

test("analyzeLists skips document <section> outlines while preserving nested <dl> and genuine repeating cards/lists", () => {
  const doc = createTestDocument("https://docs.example/guide", "Reference Guide");

  const nestedDl = doc.el("dl", { id: "api-dl" }, [
    doc.el("dt", {}, [doc.el("code", {}, ["open()"])]),
    doc.el("dd", {}, ["Opens the handle for reading."]),
    doc.el("dt", {}, [doc.el("code", {}, ["read()"])]),
    doc.el("dd", {}, ["Reads buffered records sequentially."]),
    doc.el("dt", {}, [doc.el("code", {}, ["close()"])]),
    doc.el("dd", {}, ["Closes the handle and frees resources."])
  ]);
  const docOutline = doc.el("div", { id: "section-outline" }, [
    doc.el("section", {}, [doc.el("h2", {}, ["Overview"]), doc.el("p", {}, ["Intro prose ", doc.el("a", { href: "/a" }, ["link A"]), " details."])]),
    doc.el("section", {}, [doc.el("h2", {}, ["Install"]), doc.el("p", {}, ["Setup prose ", doc.el("a", { href: "/b" }, ["link B"]), " details."])]),
    doc.el("section", {}, [doc.el("h2", {}, ["Methods"]), doc.el("div", {}, [nestedDl])]),
    doc.el("section", {}, [doc.el("h2", {}, ["Errors"]), doc.el("p", {}, ["Error prose ", doc.el("a", { href: "/c" }, ["link C"]), " details."])]),
    doc.el("section", {}, [doc.el("h2", {}, ["Notes"]), doc.el("p", {}, ["Extra prose ", doc.el("a", { href: "/d" }, ["link D"]), " details."])])
  ]);

  const divCards = doc.el("div", { id: "product-grid" }, Array.from({ length: 4 }, (_, i) =>
    doc.el("div", { class: "result-card" }, [
      doc.el("h3", {}, [doc.el("a", { href: `/item/${i}` }, [`Item ${i}`])]),
      doc.el("p", {}, [`$${10 + i}.00 · In stock`])
    ])
  ));
  const articleCards = doc.el("div", { id: "article-feed" }, Array.from({ length: 4 }, (_, i) =>
    doc.el("article", { class: "entry-card" }, [
      doc.el("h3", {}, [doc.el("a", { href: `/post/${i}` }, [`Entry ${i}`])]),
      doc.el("p", {}, [`Published summary ${i} with full details.`])
    ])
  ));
  const liList = doc.el("ul", { id: "repo-list" }, Array.from({ length: 4 }, (_, i) =>
    doc.el("li", {}, [
      doc.el("a", { href: `/repo/${i}` }, [`repo-${i}`]),
      doc.el("span", {}, [`${100 + i} stars`])
    ])
  ));
  const dataTbody = doc.el("tbody", { id: "metrics-tbody" }, Array.from({ length: 3 }, (_, i) =>
    doc.el("tr", {}, [doc.el("td", {}, [`Metric ${i + 1}`]), doc.el("td", {}, [`${(i + 1) * 100}ms`])])
  ));
  const dataTable = doc.el("table", {}, [dataTbody]);

  doc.body.appendChild(docOutline);
  doc.body.appendChild(divCards);
  doc.body.appendChild(articleCards);
  doc.body.appendChild(liList);
  doc.body.appendChild(dataTable);

  const analysis = withTestDom(doc, () => analyzeLists(doc.body as unknown as Element, (el) => Array.from(el.children)));
  assert.equal(analysis.lists.has(docOutline as unknown as Element), false, "<div> of document <section>s must not be a list");
  assert.equal(analysis.lists.has(nestedDl as unknown as Element), true, "nested <dl> inside document <section> must be a list");
  assert.equal(analysis.lists.has(divCards as unknown as Element), true, "repeating <div> cards must remain detected");
  assert.equal(analysis.lists.has(articleCards as unknown as Element), true, "repeating <article> cards must remain detected");
  assert.equal(analysis.lists.has(liList as unknown as Element), true, "repeating <li> list must remain detected");
  assert.equal(analysis.lists.has(dataTbody as unknown as Element), true, "<table>/<tbody> list must remain detected");
});

test("analyzeLists excludes editorial <section> holding style, summary div, infobox table, paragraphs, and figures while keeping nested <tbody>", () => {
  const doc = createTestDocument("https://docs.example/articles/program", "Program Overview");

  const infoTbody = doc.el("tbody", { id: "infobox-tbody" }, [
    doc.el("tr", {}, [doc.el("th", {}, ["Country"]), doc.el("td", {}, ["United States"])]),
    doc.el("tr", {}, [doc.el("th", {}, ["Duration"]), doc.el("td", {}, ["1961–1972"])]),
    doc.el("tr", {}, [doc.el("th", {}, ["Flights"]), doc.el("td", {}, ["11 crewed"])]),
    doc.el("tr", {}, [doc.el("th", {}, ["Landings"]), doc.el("td", {}, ["6 lunar"])])
  ]);
  const infoTable = doc.el("table", { class: "infobox" }, [infoTbody]);

  const figures = Array.from({ length: 3 }, (_, idx) =>
    doc.el("figure", { class: "editorial-figure" }, [
      doc.el("a", { href: `/media/photo-${idx + 1}` }, [
        doc.el("img", { src: `/img/photo-${idx + 1}.jpg`, alt: `Vehicle ${idx + 1}` }, [])
      ]),
      doc.el("figcaption", {}, [
        doc.el("span", {}, [`Launch vehicle stage ${idx + 1} during `]),
        doc.el("a", { href: `/tests/stage-${idx + 1}` }, [`test flight ${idx + 1}`])
      ])
    ])
  );

  const paragraphs = Array.from({ length: 4 }, (_, idx) =>
    doc.el("p", {}, [
      doc.el("span", {}, [`Editorial overview paragraph ${idx + 1} covering `]),
      doc.el("a", { href: `/phase/${idx + 1}` }, [`phase ${idx + 1}`]),
      doc.el("span", {}, [" engineering milestones and mission outcomes."])
    ])
  );

  const leadSection = doc.el("section", { id: "lead-section" }, [
    doc.el("style", {}, [".infobox { float: right; }"]),
    doc.el("div", { class: "shortdescription" }, ["Spaceflight program summary"]),
    infoTable,
    paragraphs[0]!,
    figures[0]!,
    paragraphs[1]!,
    figures[1]!,
    paragraphs[2]!,
    figures[2]!,
    paragraphs[3]!
  ]);

  // Also check contiguous figures inside a <section> with no nested table at all
  const figureOnlySection = doc.el("section", { id: "figures-section" }, [
    doc.el("h2", {}, ["Gallery"]),
    ...Array.from({ length: 3 }, (_, idx) =>
      doc.el("figure", { class: "editorial-figure" }, [
        doc.el("a", { href: `/gallery/${idx}` }, [doc.el("img", { src: `/g/${idx}.jpg`, alt: `Slide ${idx}` }, [])]),
        doc.el("figcaption", {}, [doc.el("span", {}, [`Diagram ${idx} `]), doc.el("a", { href: `/d/${idx}` }, [`details ${idx}`])])
      ])
    )
  ]);

  doc.body.appendChild(doc.el("main", {}, [leadSection, figureOnlySection]));

  const analysis = withTestDom(doc, () => analyzeLists(doc.body as unknown as Element, (el) => Array.from(el.children)));
  assert.equal(analysis.lists.has(leadSection as unknown as Element), false, "editorial <section> with style, shortdescription, infobox table, <p>, and <figure> must not be in lists");
  assert.equal(analysis.lists.has(figureOnlySection as unknown as Element), false, "<section> whose repeating children are <figure> elements must not be in lists");
  assert.equal(analysis.lists.has(infoTbody as unknown as Element), true, "nested infobox <tbody> inside <section> must remain in lists");
});
