import assert from "node:assert/strict";
import test from "node:test";
import type { EnvironmentNode, EnvironmentNodeAttributeMap } from "@fluxiq/contracts/environment-nodes";
import { matchEnvironmentNode, type EnvironmentNodeRules } from "fluxiq/automation";
import { captureEnvironmentView } from "..";
import { describeElement } from "../../describe-element";
import { isSemanticTextElement } from "../../element-traits";
import { createTestDocument, withTestDom, type TestElement } from "./dom-harness";

const rules: EnvironmentNodeRules = {
  environmentId: "web",
  identity: { idFrom: ["frame", "testId", "elementId", "role", "tag", "text"] },
  attributes: {
    tag: { weight: 7, compare: "loose" },
    role: { weight: 10, compare: "loose" },
    accessibleName: { weight: 24, compare: "text" },
    label: { weight: 20, compare: "text" },
    stableName: { weight: 20, compare: "text" },
    testId: { weight: 28, compare: "exact" },
    elementId: { weight: 26, compare: "exact" },
    selector: { weight: 14, compare: "path", separators: "/.>[]()=:" },
    xpath: { weight: 11, compare: "path", separators: "/.>[]()=:" },
    href: { weight: 10, compare: "path", separators: "/.?=&" },
    classNames: { weight: 5, compare: "set" },
    attributes: { weight: 6, compare: "pairs" },
    drawing: { weight: 6, compare: "exact" },
    recordKey: { weight: 20, compare: "exact" },
    dialogName: { weight: 10, compare: "exact" }
  }
};

function stripReadAttributes(attrs: EnvironmentNodeAttributeMap): EnvironmentNodeAttributeMap {
  const out: EnvironmentNodeAttributeMap = {};
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "text" || key === "value" || key === "link" || value === undefined) continue;
    out[key] = value;
  }
  return out;
}

function collectNodes(nodes: readonly EnvironmentNode[]): EnvironmentNode[] {
  const flat: EnvironmentNode[] = [];
  const visit = (items: readonly EnvironmentNode[]): void => {
    for (const item of items) {
      flat.push({
        ref: item.ref,
        attributes: stripReadAttributes(item.attributes),
        ...(item.actions === undefined ? {} : { actions: item.actions })
      });
      if (item.children) visit(item.children);
    }
  };
  visit(nodes);
  return flat;
}

test("readable sibling prose blocks (<p>, <pre>, <code>, <blockquote>) disambiguate offline even after read attributes are stripped", () => {
  const buildDoc = (rewrittenFirstBody?: string) => {
    const doc = createTestDocument("https://developer.mozilla.test/en-US/docs/Web/API/Document/querySelector", "Document.querySelector()");
    const makeSection = (heading: string, firstText: string, secondText: string, codeText: string, quoteText: string): TestElement =>
      doc.el("section", {}, [
        doc.el("header", {}, [doc.el("h2", {}, [heading])]),
        doc.el("div", { class: "section-content" }, [
          doc.el("p", {}, [firstText]),
          doc.el("p", {}, [secondText]),
          doc.el("pre", {}, [doc.el("code", {}, [codeText])]),
          doc.el("blockquote", {}, [quoteText])
        ])
      ]);

    const main = doc.el("main", {}, [
      doc.el("h1", {}, ["Document.querySelector()"]),
      makeSection(
        "Syntax",
        rewrittenFirstBody ?? "Returns the first Element within the document matching the selector.",
        "Returns the matching descendant even when nested inside shadowless subtrees.",
        "document.querySelector(selectors)",
        "Note: Passing an invalid CSS selector throws a SyntaxError exception."
      ),
      makeSection(
        "Return value",
        "The first descendant Element matching at least one specified selector group.",
        "If no matches are found, the returned value is null.",
        "const el = document.querySelector('.myclass')",
        "Throws SyntaxError when the selector string cannot be parsed."
      )
    ]);
    doc.body.appendChild(main);
    return doc;
  };

  const savedDoc = buildDoc();
  const savedView = withTestDom(savedDoc, () => captureEnvironmentView({ frameId: 0 }));
  const savedCandidates = collectNodes(savedView.nodes);
  const targetTags = new Set(["p", "pre", "code", "blockquote"]);
  const savedProse = savedCandidates.filter((node) => targetTags.has(String(node.attributes.tag)));

  assert.ok(savedProse.length >= 8, `expected >= 8 prose blocks, got ${savedProse.length}`);
  for (const node of savedProse) {
    assert.equal(typeof node.attributes.label, "string", `missing prose disambiguator on ${String(node.attributes.tag)}`);
    const result = matchEnvironmentNode(rules, node, savedCandidates);
    assert.equal(result.status, "matched", `expected offline match for ${node.attributes.selector}, got ${result.status}`);
    if (result.status === "matched") {
      assert.equal(result.node.ref, node.ref);
    }
  }

  // Simulate live text drift on the first paragraph while staying in the same section slot.
  const driftedDoc = buildDoc("Completely reworded overview description when documentation updates.");
  const driftedView = withTestDom(driftedDoc, () => captureEnvironmentView({ frameId: 0 }));
  const driftedCandidates = collectNodes(driftedView.nodes);
  const firstSavedParagraph = savedProse.find((node) => node.attributes.tag === "p");
  assert.ok(firstSavedParagraph);
  const driftedMatch = matchEnvironmentNode(rules, firstSavedParagraph, driftedCandidates);
  assert.equal(driftedMatch.status, "matched", `expected structural match across text rewrite, got ${driftedMatch.status}`);
});

test("interactive role paragraphs (<p role=button>) keep standard control identity without synthetic prose labels", () => {
  const doc = createTestDocument("https://example.test/controls", "Controls");
  doc.body.appendChild(doc.el("p", { role: "button" }, ["Continue checkout"]));
  const view = withTestDom(doc, () => captureEnvironmentView({ frameId: 0 }));
  const flat = collectNodes(view.nodes);
  const buttonP = flat.find((node) => node.attributes.role === "button");
  assert.ok(buttonP);
  assert.equal(buttonP.attributes.label, undefined);
});

test("MDN <mdn-code-example><pre><code> syntax-highlighted blocks disambiguate offline across light and shadow DOM", () => {
  const doc = createTestDocument("https://developer.mozilla.test/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce", "Array.prototype.reduce()");
  const codeBlock = (fnName: string, sharedDirect: string) => {
    const code = doc.el("code", { class: "language-js" }, [
      doc.el("span", { class: "token function" }, [fnName]),
      "(",
      sharedDirect,
      ")"
    ]);
    return doc.el("pre", { class: "brush: js example-good" }, [code]);
  };
  const shadowExample = (fnName: string, sharedDirect: string) => {
    const host = doc.el("mdn-code-example", {}, []);
    const root = host.attachShadow({ mode: "open" });
    root.appendChild(codeBlock(fnName, sharedDirect));
    return host;
  };
  const main = doc.el("main", {}, [
    doc.el("section", { "aria-labelledby": "syntax" }, [
      doc.el("h2", { id: "syntax" }, ["Syntax"]),
      doc.el("div", { class: "section-content" }, [
        doc.el("mdn-code-example", {}, [codeBlock("reduce", "callbackFn, initialValue")])
      ])
    ]),
    doc.el("section", { "aria-labelledby": "examples" }, [
      doc.el("h2", { id: "examples" }, ["Examples"]),
      doc.el("div", { class: "section-content" }, [
        shadowExample("map", "callbackFn, initialValue"),
        shadowExample("filter", "callbackFn, initialValue")
      ])
    ])
  ]);
  doc.body.appendChild(main);

  withTestDom(doc, () => {
    const syntaxCode = main.querySelector("code")!;
    assert.equal(isSemanticTextElement(syntaxCode as unknown as Element), true);
    assert.equal(isSemanticTextElement(main.querySelector("pre")! as unknown as Element), true);
    assert.equal(describeElement(syntaxCode as unknown as Element).visibleText, "reduce(callbackFn, initialValue)");

    const view = captureEnvironmentView({ frameId: 0 });
    const candidates = collectNodes(view.nodes);
    const codeNodes = candidates.filter((node) => node.attributes.tag === "code");
    assert.equal(codeNodes.length, 3);
    const labels = codeNodes.map((node) => String(node.attributes.label ?? ""));
    assert.equal(new Set(labels).size, 3, `expected 3 distinct code labels, got ${JSON.stringify(labels)}`);
    assert.match(labels[0]!, /\breduce\b/u);
    assert.match(labels[1]!, /\bmap\b/u);
    assert.match(labels[2]!, /\bfilter\b/u);

    for (const node of codeNodes) {
      const match = matchEnvironmentNode(rules, node, candidates);
      assert.equal(match.status, "matched", `expected offline match for ${node.attributes.selector}, got ${match.status}`);
      if (match.status === "matched") assert.equal(match.node.ref, node.ref);
    }
  });
});

test("un-anchored search input cues and expanded field names classify as field[search] while excluding non-search inputs", () => {
  const doc = createTestDocument("https://store.test/", "Storefront");
  const searchCases: Array<[string, Record<string, string>]> = [
    ["s-item", { type: "text", placeholder: "Item search" }],
    ["s-type", { type: "text", placeholder: "Type to search..." }],
    ["s-looking", { type: "text", placeholder: "What are you looking for?" }],
    ["s-product", { type: "text", "aria-label": "Product search" }],
    ["s-catalog", { type: "text", placeholder: "Catalog search" }],
    ["s-lookup", { type: "text", placeholder: "Lookup SKU" }],
    ["s-look-up", { type: "text", "aria-label": "Look up item" }],
    ["s-name-k", { type: "text", name: "k" }],
    ["s-name-text", { type: "text", name: "text" }],
    ["s-name-term", { type: "text", name: "search_term" }],
    ["s-name-st", { type: "text", name: "st" }],
    ["s-name-str", { type: "text", name: "str" }]
  ];
  const nonSearchCases: Array<[string, Record<string, string>]> = [
    ["ns-email", { type: "email", placeholder: "Find your account email" }],
    ["ns-email-text", { type: "text", placeholder: "Enter email to find deals" }],
    ["ns-password", { type: "password", placeholder: "Search password" }],
    ["ns-newsletter", { type: "text", placeholder: "Subscribe to newsletter to find offers" }],
    ["ns-comment", { type: "text", name: "text", placeholder: "Leave a comment" }],
    ["ns-coupon", { type: "text", placeholder: "Find promo or coupon code" }],
    ["ns-zip", { type: "text", placeholder: "Enter zip code to find stores" }],
    ["ns-postal", { type: "text", placeholder: "Postal code lookup" }],
    ["ns-address", { type: "text", placeholder: "Find your street address" }],
    ["ns-phone", { type: "text", placeholder: "Find by phone number" }],
    ["ns-fullname", { type: "text", name: "full_name", placeholder: "Your name" }],
    ["ns-bare-name", { type: "text", name: "name", placeholder: "Name" }]
  ];

  const main = doc.el("main", {}, [
    ...searchCases.map(([id, attrs]) => doc.el("input", { id, ...attrs }, [])),
    ...nonSearchCases.map(([id, attrs]) => doc.el("input", { id, ...attrs }, []))
  ]);
  doc.body.appendChild(main);

  withTestDom(doc, () => {
    const view = captureEnvironmentView({ frameId: 0 });
    const all: EnvironmentNode[] = [];
    const walk = (items: readonly EnvironmentNode[]) => {
      for (const item of items) {
        all.push(item);
        if (item.children) walk(item.children);
      }
    };
    walk(view.nodes);

    for (const [id] of searchCases) {
      const n = all.find((item) => item.attributes.elementId === id);
      assert.ok(n, `missing search input #${id}`);
      assert.equal(n.attributes.kind, "field[search]", `expected #${id} to be field[search], got ${String(n.attributes.kind)}`);
    }
    for (const [id] of nonSearchCases) {
      const n = all.find((item) => item.attributes.elementId === id);
      assert.ok(n, `missing non-search input #${id}`);
      assert.notEqual(n.attributes.kind, "field[search]", `expected #${id} NOT to be field[search]`);
    }
  });
});

test("icon-only buttons and links fall back to generic semantic UI labels only when all authored and visible text are empty", () => {
  const doc = createTestDocument("https://store.test/", "Storefront");
  const svgUseSearch = doc.el("button", { id: "btn-svg-use-search" }, [
    doc.el("svg", { viewBox: "0 0 24 24" }, [doc.el("use", { href: "#icon-search" }, [])])
  ]);
  const svgClassSearch = doc.el("button", { id: "btn-header-search", class: "header__search" }, [
    doc.el("svg", { class: "icon-search", viewBox: "0 0 24 24" }, [doc.el("path", { d: "M1 1" }, [])])
  ]);
  const summarySearch = doc.el("details", {}, [
    doc.el("summary", { id: "sum-search", class: "header__icon--search" }, [
      doc.el("svg", { viewBox: "0 0 24 24" }, [doc.el("path", { d: "M2 2" }, [])])
    ])
  ]);
  const hiddenTitleEl = doc.el("title", {}, ["Search"]);
  (hiddenTitleEl as TestElement).stubStyle = { display: "none" };
  const svgHiddenTitle = doc.el("button", { id: "btn-hidden-svg-title" }, [
    doc.el("svg", { "aria-hidden": "true" }, [hiddenTitleEl])
  ]);
  const closeXlink = doc.el("button", { id: "btn-xlink-close" }, [
    doc.el("svg", {}, [doc.el("use", { "xlink:href": "#close" }, [])])
  ]);
  const searchModalClose = doc.el("button", { id: "btn-search-close", class: "search-modal__close-button" }, [
    doc.el("svg", { class: "icon-close" }, [])
  ]);
  const searchClear = doc.el("button", { id: "btn-search-clear", class: "search-clear" }, [
    doc.el("svg", { class: "icon-search" }, [])
  ]);
  const menuLink = doc.el("a", { id: "lnk-nav-toggle", href: "#menu", class: "nav-toggle" }, [
    doc.el("svg", {}, [doc.el("path", { d: "M3 3" }, [])])
  ]);
  const filterRoleBtn = doc.el("div", { id: "div-filter", role: "button", "data-testid": "filter-drawer" }, [
    doc.el("svg", {}, [doc.el("path", { d: "M4 4" }, [])])
  ]);
  const sortBtn = doc.el("button", { id: "btn-sort", "data-action": "sort-toggle" }, [
    doc.el("svg", {}, [doc.el("path", { d: "M5 5" }, [])])
  ]);
  const explicitAriaWins = doc.el("button", { id: "btn-explicit", class: "header__search", "aria-label": "Account" }, [
    doc.el("svg", { class: "icon-search" }, [])
  ]);
  const wordlessUnknown = doc.el("button", { id: "btn-plain-svg" }, [
    doc.el("svg", { viewBox: "0 0 24 24" }, [doc.el("path", { d: "M0 0h10" }, [])])
  ]);

  doc.body.appendChild(
    doc.el("header", {}, [
      svgUseSearch,
      svgClassSearch,
      summarySearch,
      svgHiddenTitle,
      closeXlink,
      searchModalClose,
      searchClear,
      menuLink,
      filterRoleBtn,
      sortBtn,
      explicitAriaWins,
      wordlessUnknown
    ])
  );

  withTestDom(doc, () => {
    const view = captureEnvironmentView({ frameId: 0 });
    const all: EnvironmentNode[] = [];
    const walk = (items: readonly EnvironmentNode[]) => {
      for (const item of items) {
        all.push(item);
        if (item.children) walk(item.children);
      }
    };
    walk(view.nodes);
    const byId = (id: string) => {
      const found = all.find((n) => n.attributes.elementId === id);
      assert.ok(found, `missing node #${id}`);
      return found;
    };

    for (const id of ["btn-svg-use-search", "btn-header-search", "sum-search", "btn-hidden-svg-title"]) {
      const n = byId(id);
      assert.equal(n.attributes.text, "Search", `#${id} text`);
      assert.equal(n.attributes.accessibleName, "Search", `#${id} accessibleName`);
      assert.equal(n.attributes.label, "Search", `#${id} label`);
    }
    for (const id of ["btn-xlink-close", "btn-search-close"]) {
      const n = byId(id);
      assert.equal(n.attributes.text, "Close", `#${id} text`);
      assert.equal(n.attributes.accessibleName, "Close", `#${id} accessibleName`);
    }
    assert.equal(byId("btn-search-clear").attributes.text, undefined);
    assert.equal(byId("btn-search-clear").attributes.accessibleName, undefined);
    assert.equal(byId("lnk-nav-toggle").attributes.text, "Menu");
    assert.equal(byId("div-filter").attributes.text, "Filter");
    assert.equal(byId("btn-sort").attributes.text, "Sort");
    assert.equal(byId("btn-explicit").attributes.text, "Account");
    assert.equal(byId("btn-explicit").attributes.accessibleName, "Account");
    assert.equal(byId("btn-plain-svg").attributes.text, undefined);
    assert.equal(byId("btn-plain-svg").attributes.accessibleName, undefined);
  });
});
