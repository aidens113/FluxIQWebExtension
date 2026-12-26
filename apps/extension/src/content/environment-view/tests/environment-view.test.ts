import assert from "node:assert/strict";
import test from "node:test";
import { checkEnvironmentView, environmentViewSchema, type Environment, type EnvironmentNode, type EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import {
  captureEnvironmentView,
  describeElementAsEnvironmentNode,
  parseEnvironmentRef,
  resolveEnvironmentRef
} from "..";
import { createTestDocument, withTestDom, type TestElement } from "./dom-harness";

const TEST_WEB_ENV = {
  id: "web",
  name: "Web",
  attributes: {},
  actions: Object.fromEntries([
    "click", "hover", "type", "clear", "select", "check", "upload",
    "keypress", "scroll", "read", "read_list", "next_page", "navigate",
    "back", "tab", "dialog", "download", "wait_for_text"
  ].map((name) => [name, { description: name }]))
} as unknown as Environment;

function assertValidView(view: EnvironmentView): void {
  const checked = checkEnvironmentView(TEST_WEB_ENV, view);
  assert.equal(checked.ok, true, JSON.stringify(checked));
  environmentViewSchema.parse(JSON.parse(JSON.stringify(view)));
}

function findAll(nodes: readonly EnvironmentNode[], pred: (n: EnvironmentNode) => boolean): EnvironmentNode[] {
  const out: EnvironmentNode[] = [];
  for (const n of nodes) {
    if (pred(n)) out.push(n);
    if (n.children) out.push(...findAll(n.children, pred));
  }
  return out;
}

test("parseEnvironmentRef validates frameId:token shape", () => {
  assert.deepEqual(parseEnvironmentRef("0:1"), { frameId: 0, token: "1" });
  assert.deepEqual(parseEnvironmentRef("12:node_abc"), { frameId: 12, token: "node_abc" });
  assert.equal(parseEnvironmentRef("01:1"), undefined);
  assert.equal(parseEnvironmentRef("-1:1"), undefined);
  assert.equal(parseEnvironmentRef(":1"), undefined);
  assert.equal(parseEnvironmentRef("0:"), undefined);
  assert.equal(parseEnvironmentRef("abc"), undefined);
});

test("resolveEnvironmentRef resolves connected elements per frame and drops disconnected ones", () => {
  const doc = createTestDocument("https://shop.test/items?q=coat&token=secret123", "Shop");
  const btnA = doc.el("button", { id: "add-btn", "data-testid": "add-to-bag" }, ["Add"]);
  const btnB = doc.el("button", { id: "remove-btn" }, ["Remove"]);
  doc.body.appendChild(btnA);
  doc.body.appendChild(btnB);

  withTestDom(doc, () => {
    const view0 = captureEnvironmentView({ frameId: 0 });
    const view3 = captureEnvironmentView({ frameId: 3 });
    assertValidView(view0);
    assertValidView(view3);

    const add0 = view0.nodes.find((n) => n.attributes.elementId === "add-btn")!;
    const add3 = view3.nodes.find((n) => n.attributes.elementId === "add-btn")!;
    assert.equal(parseEnvironmentRef(add0.ref)?.frameId, 0);
    assert.equal(parseEnvironmentRef(add3.ref)?.frameId, 3);
    assert.equal(add3.attributes.frame, 3);
    assert.equal(resolveEnvironmentRef(add0.ref), btnA);
    assert.equal(resolveEnvironmentRef(add3.ref), btnA);

    btnA.remove();
    assert.equal(resolveEnvironmentRef(add0.ref), undefined);
    assert.equal(resolveEnvironmentRef(view0.nodes.find((n) => n.attributes.elementId === "remove-btn")!.ref), btnB);
  });
});

test("captureEnvironmentView carries labels, select options, tables, links, F2 records, F3 folding, and generated-id stripping", () => {
  const doc = createTestDocument("https://ferry.test/times?day=2", "Ferry times");
  const emailLabel = doc.el("label", { for: "email" }, ["Email"]);
  const emailInput = doc.el("input", { id: "email", type: "email", required: "", placeholder: "you@ferry.test" }, []);
  (emailInput as unknown as { value: string }).value = "a@b.test";
  const legend = doc.el("legend", {}, ["Passenger details"]);
  const fieldset = doc.el("fieldset", {}, [emailLabel, emailInput, legend]);

  const singleLink = doc.el("a", { href: "/fares" }, [doc.el("span", {}, ["Fares"])]);
  const longHref = `https://ferry.test/routes/${"segment/".repeat(18)}schedule?promo=winter`;
  const longLink = doc.el("a", { href: longHref }, ["Long Schedule"]);

  const select = doc.el("select", { "aria-label": "Sail time" }, [
    doc.el("option", { value: "am", selected: "" }, ["Morning"]),
    doc.el("option", { value: "pm" }, ["Evening"])
  ]);

  const wrapper = doc.el("div", {}, [
    doc.el("div", {}, [doc.el("button", { id: ":r13b8o:", class: "primary" }, ["Queue (3)"])])
  ]);

  const table = doc.el("table", {}, [
    doc.el("thead", {}, [doc.el("tr", {}, [doc.el("th", {}, ["Route"]), doc.el("th", {}, ["Price"])])]),
    doc.el("tbody", {}, [
      doc.el("tr", { "data-id": "row-101" }, [doc.el("td", {}, ["Harbour"]), doc.el("td", {}, ["$12"])]),
      doc.el("tr", { "data-id": "row-102" }, [doc.el("td", {}, ["Island"]), doc.el("td", {}, ["$15"])]),
      doc.el("tr", { "data-id": "row-103" }, [doc.el("td", {}, ["North"]), doc.el("td", {}, ["$18"])])
    ])
  ]);

  const cards = ["Alpha", "Beta", "Gamma", "Delta", "Epsilon", "Zeta"].map((title) =>
    doc.el("div", {}, [doc.el("h3", {}, [`${title} Crossing`]), doc.el("p", {}, [`Departs hourly from ${title}`])])
  );
  const listContainer = doc.el("div", {}, cards);

  for (const child of [fieldset, singleLink, longLink, select, wrapper, table, listContainer]) {
    doc.body.appendChild(child);
  }
  doc.activeElement = emailInput;

  withTestDom(doc, () => {
    const view = captureEnvironmentView();
    assertValidView(view);

    // Never offer `read` on nodes (`offeredOn: "shown"`)
    const allNodes = findAll(view.nodes, () => true);
    for (const node of allNodes) {
      assert.equal(node.actions?.includes("read") ?? false, false);
    }

    // Label folded onto field, with group & focused & required & value
    const emailNode = allNodes.find((n) => n.attributes.elementId === "email")!;
    assert.equal(emailNode.attributes.kind, "field:email");
    assert.equal(emailNode.attributes.text, "Email");
    assert.equal(emailNode.attributes.value, "a@b.test");
    assert.equal(emailNode.attributes.required, true);
    assert.equal(emailNode.attributes.focused, true);
    assert.equal(emailNode.attributes.group, "Passenger details");
    assert.equal(emailNode.attributes.placeholder, "you@ferry.test");
    assert.deepEqual(emailNode.actions, ["click", "type", "clear", "keypress"]);
    assert.equal(allNodes.some((n) => n.attributes.tag === "label"), false);

    // Single child span carried onto link
    const faresNode = allNodes.find((n) => n.attributes.link === "/fares")!;
    assert.equal(faresNode.attributes.text, "Fares");
    assert.equal(faresNode.children, undefined);

    // Long relative URL drops parameters with marker
    const longNode = allNodes.find((n) => n.attributes.text === "Long Schedule")!;
    assert.ok(String(longNode.attributes.link).endsWith("[parameters left out]"));
    assert.equal(longNode.attributes.href, longHref);

    // Select carries options & chosen value
    const selectNode = allNodes.find((n) => n.attributes.kind === "select")!;
    assert.equal(selectNode.attributes.value, "Morning");
    assert.deepEqual(selectNode.attributes.options, ["Morning", "Evening"]);
    assert.deepEqual(selectNode.actions, ["select"]);

    // F3 meaningless wrappers folded; generated React id stripped; G28 stableName computed
    const queueBtn = allNodes.find((n) => n.attributes.text === "Queue (3)")!;
    assert.equal(queueBtn.attributes.elementId, undefined);
    assert.equal(queueBtn.attributes.stableName, "Queue");
    assert.equal((queueBtn.attributes.attributes as Record<string, string> | undefined)?.id, undefined);
    assert.equal(String(queueBtn.attributes.selector).includes(":r13b8o:"), false);

    // Table row recordKey + cell column
    const priceCell = allNodes.find((n) => n.attributes.text === "$12")!;
    assert.equal(priceCell.attributes.column, "Price");
    assert.equal(priceCell.attributes.recordKey, "data-id:row-101");

    // F2 list + items
    const listNode = allNodes.find((n) => n.attributes.kind === "list")!;
    assert.ok(listNode.actions?.includes("read_list"));
    assert.equal(listNode.children?.length, 6);
    assert.equal(listNode.children?.[0]?.attributes.kind, "item");
  });
});

test("sensitive fields emit node.secret, drop attribute values, and withhold selection", () => {
  const doc = createTestDocument("https://bank.test/login?session=abc999", "Login");
  const pw = doc.el("input", { id: "pw", type: "password", "aria-label": "Password", value: "hunter2" }, []);
  (pw as unknown as { value: string }).value = "hunter2";
  const sensitiveBox = doc.el("textarea", { "data-sensitive": "true", "aria-label": "Recovery phrase" }, ["secret phrase words"]);
  (sensitiveBox as unknown as { value: string }).value = "secret phrase words";

  doc.body.appendChild(pw);
  doc.body.appendChild(sensitiveBox);
  doc.activeElement = pw;
  doc.selectionText = "hunter2";
  doc.selectionAnchor = pw;
  doc.selectionFocus = pw;

  withTestDom(doc, () => {
    const view = captureEnvironmentView();
    assertValidView(view);

    const serialized = JSON.stringify(view);
    assert.equal(serialized.includes("hunter2"), false);
    assert.equal(serialized.includes("secret phrase words"), false);
    assert.equal(serialized.includes("abc999"), false);

    const pwNode = view.nodes.find((n) => n.attributes.elementId === "pw")!;
    assert.deepEqual(pwNode.secret, ["value"]);
    assert.equal(pwNode.attributes.text, "Password");
    assert.equal(Object.hasOwn(pwNode.attributes, "value"), false);
    assert.equal((pwNode.attributes.attributes as Record<string, string> | undefined)?.value, undefined);
    assert.equal(view.context?.selected, undefined);
    assert.equal(view.context?.url, "https://bank.test/login?session=%28withheld%29");

    const single = describeElementAsEnvironmentNode(pw as unknown as Element);
    assert.deepEqual(single.secret, ["value"]);
    assert.equal(Object.hasOwn(single.attributes, "value"), false);
    assert.equal(resolveEnvironmentRef(single.ref), pw as unknown as Element);
  });
});

test("includeHidden emits hidden subtrees with hidden: true while never burying visible descendants", () => {
  const doc = createTestDocument("https://app.test/", "Menu");
  const saveBtn = doc.el("button", {}, ["Save"]);

  const hiddenMenu = doc.el("div", { role: "menu" }, [
    doc.el("button", { role: "menuitem" }, ["Export"])
  ]);
  (hiddenMenu as TestElement).stubStyle = { display: "none", visibility: "visible" };

  const visHiddenWrap = doc.el("div", {}, []);
  (visHiddenWrap as TestElement).stubStyle = { display: "block", visibility: "hidden" };
  const visChildBtn = doc.el("button", {}, ["Still Visible"]);
  (visChildBtn as TestElement).stubStyle = { display: "block", visibility: "visible" };
  visHiddenWrap.appendChild(visChildBtn);

  doc.body.appendChild(saveBtn);
  doc.body.appendChild(hiddenMenu);
  doc.body.appendChild(visHiddenWrap);

  withTestDom(doc, () => {
    const defaultView = captureEnvironmentView();
    const defaultTexts = findAll(defaultView.nodes, () => true).map((n) => n.attributes.text);
    assert.deepEqual(defaultTexts, ["Save", "Still Visible"]);

    const fullView = captureEnvironmentView({ includeHidden: true });
    assertValidView(fullView);
    const hiddenNodes = findAll(fullView.nodes, (n) => n.hidden === true);
    assert.equal(hiddenNodes.some((n) => n.attributes.text === "Export"), true);
    const visibleStill = findAll(fullView.nodes, (n) => n.attributes.text === "Still Visible")[0]!;
    assert.equal(visibleStill.hidden, undefined);
    // Visible child must not sit beneath a hidden ancestor
    const hasHiddenParentWithVisibleChild = findAll(
      fullView.nodes,
      (n) => n.hidden === true && (n.children ?? []).some((c) => c.hidden !== true)
    );
    assert.equal(hasHiddenParentWithVisibleChild.length, 0);
  });
});

test("state flags, set-apart marked chip, icon drawing digest, generated UUID/mat-input ids, and stableName preservation", () => {
  const doc = createTestDocument("https://ui.test/", "UI");
  const detailsOpen = doc.el("details", { open: "" }, [doc.el("summary", {}, ["More options"])]);
  const detailsClosed = doc.el("details", {}, [doc.el("summary", {}, ["Less options"])]);

  const iconBtn = doc.el("button", { id: "mat-input-3", "aria-label": "Close icon" }, [
    doc.el("svg", { viewBox: "0 0 24 24" }, [doc.el("path", { d: "M6 6 L18 18" }, [])])
  ]);
  const wordlessIconBtn = doc.el("button", { id: "550e8400-e29b-41d4-a716-446655440000" }, [
    doc.el("svg", { viewBox: "0 0 24 24" }, [doc.el("path", { d: "M5 12h14" }, [])])
  ]);

  const chips = doc.el("div", {}, [
    doc.el("button", { class: "chip", role: "tab", "aria-selected": "true" }, ["Small"]),
    doc.el("button", { class: "chip chosen", "aria-pressed": "true", "aria-current": "page" }, ["Medium"]),
    doc.el("button", { class: "chip", disabled: "" }, ["Large"])
  ]);

  const roInput = doc.el("input", { readonly: "", "aria-invalid": "true", value: "Bad" }, []);
  const productBtn = doc.el("button", {}, ["Nike Air Max 90"]);
  const multiSpanCart = doc.el("button", {}, [doc.el("span", {}, ["Inbox"]), doc.el("span", {}, [" (12)"])]);

  for (const el of [detailsOpen, detailsClosed, iconBtn, wordlessIconBtn, chips, roInput, productBtn, multiSpanCart]) {
    doc.body.appendChild(el);
  }

  withTestDom(doc, () => {
    const view = captureEnvironmentView();
    assertValidView(view);
    const all = findAll(view.nodes, () => true);

    assert.equal(all.find((n) => n.attributes.text === "More options")?.attributes.open, true);
    assert.equal(all.find((n) => n.attributes.text === "Less options")?.attributes.closed, true);

    const medium = all.find((n) => n.attributes.text === "Medium")!;
    assert.equal(medium.attributes.marked, true);
    assert.equal(medium.attributes.pressed, true);
    assert.equal(medium.attributes.current, true);
    assert.equal((medium.attributes.classNames as string[] | undefined)?.includes("chosen"), false);

    assert.equal(all.find((n) => n.attributes.text === "Small")?.attributes.selected, true);
    assert.equal(all.find((n) => n.attributes.text === "Large")?.attributes.disabled, true);

    const iconNode = all.find((n) => n.attributes.elementId === undefined && n.attributes.accessibleName === "Close icon")!;
    assert.equal(iconNode.attributes.elementId, undefined);

    const drawingNode = all.find((n) => typeof n.attributes.drawing === "string")!;
    assert.ok(String(drawingNode.attributes.drawing).startsWith("d1."));
    assert.equal(drawingNode.attributes.elementId, undefined);

    const roNode = all.find((n) => n.attributes.value === "Bad")!;
    assert.equal(roNode.attributes.readonly, true);
    assert.equal(roNode.attributes.invalid, true);
    assert.deepEqual(roNode.actions, ["click"]);

    assert.equal(all.find((n) => n.attributes.text === "Nike Air Max 90")?.attributes.stableName, undefined);
    assert.equal(all.find((n) => n.attributes.accessibleName === "Inbox (12)")?.attributes.stableName, "Inbox");
  });
});

test("HN-style list container omits volatile recordKey/accessibleName and classifies search inputs as field[search]", () => {
  const buildHn = (doc: ReturnType<typeof createTestDocument>, seed: number, extraBanner: boolean) => {
    const storyRows: TestElement[] = [];
    for (let index = 0; index < 6; index += 1) {
      storyRows.push(
        doc.el("tr", { class: "athing" }, [
          doc.el("td", {}, [`${index + 1}.`]),
          doc.el("td", {}, [doc.el("a", { href: `https://story-${seed}-${index}.test/` }, [`Show HN: Typed Extraction Story ${seed}-${index}`])])
        ]),
        doc.el("tr", {}, [
          doc.el("td", { class: "subtext" }, [
            doc.el("span", { class: "score" }, [`${seed * 10 + index} points`]),
            ` by user${seed} | `,
            doc.el("a", { href: `item?id=${index}` }, [`${index + 1} comments`])
          ])
        ])
      );
    }
    const listTbody = doc.el("tbody", {}, storyRows);
    const outerRows: TestElement[] = [
      doc.el("tr", {}, [doc.el("td", {}, [doc.el("a", { href: "/news" }, ["Hacker News"])])]),
      ...(extraBanner ? [doc.el("tr", {}, [doc.el("td", {}, ["Notice banner"])])] : []),
      doc.el("tr", {}, [doc.el("td", {}, [doc.el("table", {}, [listTbody])])]),
      doc.el("tr", {}, [doc.el("td", {}, [doc.el("input", { type: "text", name: "q", placeholder: "Search" }, [])])])
    ];
    doc.body.appendChild(doc.el("table", { id: "hnmain" }, [doc.el("tbody", {}, outerRows)]));
    doc.body.appendChild(doc.el("input", { type: "text", name: "search_query", placeholder: "Search YouTube" }, []));
  };

  const doc1 = createTestDocument("https://news.ycombinator.com/", "Hacker News");
  buildHn(doc1, 1, false);
  let selector1: unknown;
  withTestDom(doc1, () => {
    const view1 = captureEnvironmentView();
    const list1 = findAll(view1.nodes, (n) => (n.actions ?? []).includes("read_list"))[0]!;
    assert.ok(list1);
    assert.equal(list1.attributes.recordKey, undefined);
    assert.equal(list1.attributes.accessibleName, undefined);
    assert.equal(list1.attributes.stableName, undefined);
    selector1 = list1.attributes.selector;
    const searchNodes = findAll(view1.nodes, (n) => n.attributes.kind === "field[search]");
    assert.equal(searchNodes.length, 2);
  });

  const doc2 = createTestDocument("https://news.ycombinator.com/", "Hacker News");
  buildHn(doc2, 99, true);
  withTestDom(doc2, () => {
    const view2 = captureEnvironmentView();
    const list2 = findAll(view2.nodes, (n) => (n.actions ?? []).includes("read_list"))[0]!;
    assert.ok(list2);
    assert.equal(list2.attributes.recordKey, undefined);
    assert.equal(list2.attributes.accessibleName, undefined);
    assert.notEqual(list2.attributes.selector, selector1);
  });
});

test("YouTube masthead role=banner and a#thumbnail are not flagged as lists, while Auction pagination advertises next_page", () => {
  const doc = createTestDocument("https://shop.test/search", "Search");
  const mastheadContainer = doc.el("div", { id: "container", class: "style-scope ytd-masthead" }, [
    doc.el("div", { id: "start", class: "style-scope ytd-masthead" }, [doc.el("a", { href: "/" }, ["Home"]), doc.el("span", {}, ["YouTube Navigation"])]),
    doc.el("div", { id: "center", class: "style-scope ytd-masthead" }, [doc.el("input", { type: "search", placeholder: "Search" }, [])]),
    doc.el("div", { id: "end", class: "style-scope ytd-masthead" }, [doc.el("button", { type: "button" }, ["Sign in"])])
  ]);
  const masthead = doc.el("ytd-masthead", { id: "masthead", role: "banner" }, [mastheadContainer]);

  const thumbLink = doc.el("a", { id: "thumbnail", href: "/watch?v=1" }, [
    doc.el("img", { alt: "Video thumbnail cover", src: "thumb.jpg" }, []),
    doc.el("div", { class: "badge" }, ["12:34"]),
    doc.el("div", { class: "badge" }, ["4K"]),
    doc.el("div", { class: "badge" }, ["CC"])
  ]);

  const items = Array.from({ length: 4 }, (_, index) =>
    doc.el("li", { class: "s-card" }, [
      doc.el("a", { href: `/itm/${index + 1}` }, [`Item Title Long ${index + 1}`]),
      doc.el("span", {}, [`$${10 + index}.00`])
    ])
  );
  const river = doc.el("ul", { id: "srp-river-results" }, items);
  const pager = doc.el("nav", { "aria-label": "Results pagination" }, [
    doc.el("a", { href: "?_pgn=2", "aria-label": "Go to next search page" }, ["›"])
  ]);
  doc.body.appendChild(masthead);
  doc.body.appendChild(doc.el("main", {}, [thumbLink, river, pager]));

  withTestDom(doc, () => {
    const view = captureEnvironmentView();
    const listNodes = findAll(view.nodes, (n) => (n.actions ?? []).includes("read_list"));
    assert.equal(listNodes.length, 1);
    assert.equal(listNodes[0]!.attributes.elementId, "srp-river-results");
    assert.ok(listNodes[0]!.actions?.includes("next_page"), JSON.stringify(listNodes[0]!.actions));
  });
});

test("Bigbox div grid gets role=list and non-volatile structural label disambiguators distinct from child cards and sibling section rails", () => {
  const makeCard = (doc: ReturnType<typeof createTestDocument>, idx: number) =>
    doc.el("div", { class: "css-card" }, [
      doc.el("a", { href: `/p/${idx}` }, [`Bigbox Product ${idx}`]),
      doc.el("span", {}, [`$${20 + idx}.00`])
    ]);

  // Case A: div search grid (`main > div > section > div:nth-of-type(3)`) vs child div card.
  const gridDoc = createTestDocument("https://bigbox.test/s?q=laptop", "Search");
  const grid = gridDoc.el("div", { class: "css-1u1q07w" }, [makeCard(gridDoc, 1), makeCard(gridDoc, 2), makeCard(gridDoc, 3)]);
  gridDoc.body.appendChild(
    gridDoc.el("main", {}, [
      gridDoc.el("div", {}, [
        gridDoc.el("section", {}, [
          gridDoc.el("div", {}, ["Breadcrumb"]),
          gridDoc.el("div", {}, ["Filters"]),
          grid
        ])
      ])
    ])
  );
  withTestDom(gridDoc, () => {
    const view = captureEnvironmentView();
    const gridNode = findAll(view.nodes, (n) => (n.actions ?? []).includes("read_list"))[0]!;
    assert.equal(gridNode.attributes.role, "list");
    assert.equal(typeof gridNode.attributes.label, "string");
    assert.doesNotMatch(String(gridNode.attributes.label), /Bigbox Product/u);
    assert.ok(String(gridNode.attributes.label).includes("section1div3"));
  });

  // Case B: homepage two <ul role="list" class="css-1ysgock"> rails in section[2] vs section[3] without headings.
  const railDoc = createTestDocument("https://bigbox.test/", "Home");
  const makeRail = (prefix: string) =>
    railDoc.el("ul", { role: "list", class: "css-1ysgock" }, [
      railDoc.el("li", {}, [railDoc.el("a", { href: `/${prefix}/1` }, [`${prefix} First Deal`]), railDoc.el("span", {}, ["$10"])]),
      railDoc.el("li", {}, [railDoc.el("a", { href: `/${prefix}/2` }, [`${prefix} Second Deal`]), railDoc.el("span", {}, ["$12"])]),
      railDoc.el("li", {}, [railDoc.el("a", { href: `/${prefix}/3` }, [`${prefix} Third Deal`]), railDoc.el("span", {}, ["$14"])])
    ]);
  railDoc.body.appendChild(
    railDoc.el("main", {}, [
      railDoc.el("div", {}, [
        railDoc.el("section", {}, ["Hero"]),
        railDoc.el("section", {}, [makeRail("top")]),
        railDoc.el("section", {}, [makeRail("flash")])
      ])
    ])
  );
  withTestDom(railDoc, () => {
    const view = captureEnvironmentView();
    const rails = findAll(view.nodes, (n) => (n.actions ?? []).includes("read_list"));
    assert.equal(rails.length, 2);
    assert.notEqual(rails[0]!.attributes.label, rails[1]!.attributes.label);
    assert.ok(String(rails[0]!.attributes.label).includes("section2ul1"));
    assert.ok(String(rails[1]!.attributes.label).includes("section3ul1"));
    for (const rail of rails) {
      assert.doesNotMatch(String(rail.attributes.label), /First Deal|Second Deal/u);
    }
  });
});

test("Auction Marketplace view: 26 li cards offer read_list+next_page, next control offers next_page, and aside Filters + card details stay non-lists", () => {
  const doc = createTestDocument("https://auction.test/sch/i.html?_nkw=Kestrel+35", "Kestrel 35");
  const rail = doc.el("aside", { class: "css-rail", "aria-label": "Filters" }, [
    doc.el("section", { class: "css-railSection", "aria-label": "Category" }, [
      doc.el("p", { class: "css-railHead" }, ["Category"]),
      doc.el("ul", { class: "css-railList" }, [doc.el("li", {}, ["Cameras"]), doc.el("li", {}, ["Film"])])
    ]),
    doc.el("section", { class: "css-railSection", "aria-label": "Condition" }, [
      doc.el("p", { class: "css-railHead" }, ["Condition"]),
      doc.el("ul", { class: "css-railList" }, [
        doc.el("li", {}, [doc.el("a", { role: "checkbox", "aria-checked": "false", href: "?cond=new" }, ["New (5)"])])
      ])
    ]),
    doc.el("section", { class: "css-railSection", "aria-label": "Model" }, [
      doc.el("div", { class: "css-railHead", "aria-expanded": "false" }, ["Model"]),
      doc.el("ul", { class: "css-railList", hidden: "" }, [doc.el("li", {}, [doc.el("a", { role: "checkbox", "aria-checked": "false", href: "?m=35" }, ["Kestrel 35"])])])
    ]),
    doc.el("section", { class: "css-railSection", "aria-label": "Type" }, [
      doc.el("div", { class: "css-railHead", "aria-expanded": "false" }, ["Type"]),
      doc.el("ul", { class: "css-railList", hidden: "" }, [])
    ]),
    doc.el("section", { class: "css-railSection", "aria-label": "Price" }, [
      doc.el("p", { class: "css-railHead" }, ["Price"]),
      doc.el("form", { class: "css-railPrice" }, [doc.el("input", { type: "text", name: "_udlo" }, []), doc.el("input", { type: "text", name: "_udhi" }, [])])
    ]),
    doc.el("section", { class: "css-railSection", "aria-label": "Item location" }, [
      doc.el("p", { class: "css-railHead" }, ["Item location"]),
      doc.el("ul", { class: "css-railList" }, [doc.el("li", {}, ["Default"]), doc.el("li", {}, ["UK only"])])
    ])
  ]);
  const cards = Array.from({ length: 26 }, (_, index) => {
    const lines = [
      doc.el("div", { class: "css-cardLine" }, [doc.el("span", {}, ["Pre-owned"]), doc.el("span", {}, ["Kestrel"])]),
      doc.el("div", { class: "css-cardLine" }, [doc.el("span", {}, [`£${70 + index}.00`]), doc.el("span", {}, [""])]),
      doc.el("div", { class: "css-cardLine" }, [doc.el("span", {}, [`${index + 2} bids`]), doc.el("span", {}, [""])]),
      doc.el("div", { class: "css-cardLine" }, [doc.el("span", {}, ["1d left"]), doc.el("span", {}, ["(Mon 21 Sep)"])]),
      doc.el("div", { class: "css-cardLine" }, [doc.el("span", {}, ["+£5.20 postage"]), doc.el("span", {}, [""])]),
      doc.el("div", { class: "css-cardLine" }, [doc.el("span", {}, [""]), doc.el("span", {}, [`${index + 5} watchers`])])
    ];
    if (index === 2) lines.push(doc.el("div", { class: "css-cardLine" }, [doc.el("span", {}, ["Sponsored listing line"])]));
    return doc.el("li", { class: "css-card" }, [
      doc.el("div", { class: "css-cardMedia" }, [doc.el("a", { href: `/itm/${index}` }, [doc.el("img", { src: `/i/${index}.svg`, alt: "" }, [])])]),
      doc.el("div", { class: "css-cardInfo" }, [
        doc.el("a", { class: "css-cardTitle", href: `/itm/${index}` }, [`Kestrel Camera ${index + 1}`]),
        doc.el("div", { class: "css-cardSubtitle" }, [`Camera subtitle ${index + 1}`]),
        ...lines
      ])
    ]);
  });
  const listEl = doc.el("ul", { class: "css-list", id: "results-list" }, cards);
  const prevSpan = doc.el("span", { class: "css-pageArrow", "aria-disabled": "true" }, ["‹"]);
  const page1 = doc.el("a", { class: "css-pageLink", href: "?_nkw=Kestrel+35&_pgn=1", "aria-current": "page" }, ["1"]);
  const page2 = doc.el("a", { class: "css-pageLink", href: "?_nkw=Kestrel+35&_pgn=2" }, ["2"]);
  const nextControl = doc.el("a", { class: "css-pageArrow", href: "?_nkw=Kestrel+35&_pgn=2", "aria-label": "Go to next search page" }, ["›"]);
  const pager = doc.el("nav", { class: "css-pagination", "aria-label": "Results pagination" }, [prevSpan, page1, page2, nextControl]);
  doc.body.appendChild(doc.el("main", {}, [rail, doc.el("div", { class: "css-content" }, [listEl, pager])]));

  withTestDom(doc, () => {
    const view = captureEnvironmentView();
    assertValidView(view);
    const listNodes = findAll(view.nodes, (n) => (n.actions ?? []).includes("read_list"));
    assert.equal(listNodes.length, 1, JSON.stringify(listNodes.map((n) => [n.attributes.kind, n.attributes.elementId, n.attributes.label])));
    assert.equal(listNodes[0]!.attributes.elementId, "results-list");
    assert.equal(listNodes[0]!.children?.length, 26);
    assert.ok(listNodes[0]!.actions?.includes("next_page"));

    const nextNode = findAll(view.nodes, (n) => n.attributes.text === "›" || n.attributes.accessibleName === "Go to next search page")[0]!;
    assert.ok(nextNode, "next control missing");
    assert.ok(nextNode.actions?.includes("click"));
    assert.ok(nextNode.actions?.includes("next_page"), JSON.stringify(nextNode.actions));
  });
});

test("YouTube [n5ofs] wraps all 20 organic videos across interleaved ads and HN More link offers next_page", () => {
  const ytDoc = createTestDocument("https://www.youtube.com/results?search_query=TypeScript", "YouTube");
  const adSlot = (idx: number) => ytDoc.el("ytd-ad-slot-renderer", { class: "style-scope ytd-item-section-renderer" }, [
    ytDoc.el("span", {}, ["Sponsored"]),
    ytDoc.el("a", { href: `https://ads.test/${idx}` }, [`Ad ${idx}`])
  ]);
  const videoSlot = (idx: number) => ytDoc.el("ytd-video-renderer", { class: "style-scope ytd-item-section-renderer" }, [
    ytDoc.el("a", { href: `/watch?v=${idx}` }, [`TypeScript Tutorial ${idx}`]),
    ytDoc.el("span", {}, [`Channel ${idx} · 10K views`])
  ]);
  const ytContents = ytDoc.el("div", { id: "contents" }, [
    adSlot(1), videoSlot(1), videoSlot(2), adSlot(2), videoSlot(3), videoSlot(4), adSlot(3),
    ...Array.from({ length: 16 }, (_, offset) => videoSlot(offset + 5))
  ]);
  ytDoc.body.appendChild(ytDoc.el("main", {}, [ytContents]));
  withTestDom(ytDoc, () => {
    const view = captureEnvironmentView();
    assertValidView(view);
    const listNode = findAll(view.nodes, (n) => n.attributes.elementId === "contents")[0]!;
    assert.ok(listNode.actions?.includes("read_list"));
    const wrappedTitles = findAll(listNode.children ?? [], (n) => n.attributes.kind === "item" && JSON.stringify(n).includes("TypeScript Tutorial"));
    assert.equal(wrappedTitles.length, 20, "all 20 organic videos (including #1-#4 between ads) must wrap as item nodes");
  });

  const hnDoc = createTestDocument("https://news.ycombinator.com/", "Hacker News");
  const hnRows: TestElement[] = [];
  for (let i = 1; i <= 4; i += 1) {
    hnRows.push(hnDoc.el("tr", { class: "athing" }, [
      hnDoc.el("td", {}, [`${i}.`]),
      hnDoc.el("td", {}, [hnDoc.el("a", { href: `https://story-${i}.example/` }, [`HN Story ${i}`])])
    ]));
  }
  const moreLink = hnDoc.el("a", { class: "morelink", href: "news?p=2", rel: "next" }, ["More"]);
  hnRows.push(hnDoc.el("tr", {}, [hnDoc.el("td", { colspan: "2" }, [moreLink])]));
  const tbody = hnDoc.el("tbody", { id: "hn-list" }, hnRows);
  hnDoc.body.appendChild(hnDoc.el("table", {}, [tbody]));
  withTestDom(hnDoc, () => {
    const view = captureEnvironmentView();
    assertValidView(view);
    const listNode = findAll(view.nodes, (n) => n.attributes.elementId === "hn-list")[0]!;
    assert.ok(listNode.actions?.includes("read_list"));
    assert.ok(listNode.actions?.includes("next_page"));
    const moreNode = findAll(view.nodes, (n) => n.attributes.text === "More")[0]!;
    assert.ok(moreNode.actions?.includes("click"));
    assert.ok(moreNode.actions?.includes("next_page"), JSON.stringify(moreNode.actions));
  });
});

test("outer ytd-section-list-renderer wrapper and card-internal wrappers are suppressed while duplicate #contents lists get distinct labels", () => {
  const doc = createTestDocument("https://www.youtube.com/results?search_query=TypeScript", "YouTube");
  const makeCard = (idx: number) => doc.el("ytd-video-renderer", { class: "style-scope ytd-item-section-renderer" }, [
    doc.el("a", { href: `/watch?v=${idx}` }, [doc.el("img", { src: `/t/${idx}.jpg`, alt: "thumb" }, [])]),
    doc.el("div", { class: "text-wrapper style-scope ytd-video-renderer" }, [
      doc.el("div", { id: "meta", class: "style-scope ytd-video-renderer" }, [
        doc.el("h3", { class: "title-and-badge style-scope ytd-video-renderer" }, [
          doc.el("a", { class: "style-scope yt-simple-endpoint ytd-video-renderer", href: `/watch?v=${idx}` }, [`TypeScript Tutorial ${idx}`])
        ]),
        doc.el("span", {}, [`${idx}.3M views`])
      ]),
      doc.el("div", { id: "channel-info", class: "style-scope ytd-video-renderer" }, [
        doc.el("a", { href: `/@dev${idx}` }, [`Author ${idx}`])
      ]),
      doc.el("div", { class: "metadata-snippet-container-one-line style-scope ytd-video-renderer" }, [
        doc.el("span", {}, [`Learn TypeScript step by step in lesson ${idx}.`])
      ]),
      doc.el("div", { id: "expandable-metadata", class: "style-scope ytd-video-renderer" }, [
        doc.el("span", {}, [`23 chapters · Episode ${idx}`])
      ])
    ])
  ]);
  const makeSection = (count: number, offset: number) => doc.el("ytd-item-section-renderer", { class: "style-scope ytd-section-list-renderer" }, [
    doc.el("div", { id: "contents", class: "style-scope ytd-item-section-renderer" },
      Array.from({ length: count }, (_, idx) => makeCard(offset + idx))
    )
  ]);
  const outerContents = doc.el("div", { id: "contents", class: "style-scope ytd-section-list-renderer" }, [
    makeSection(8, 1),
    makeSection(4, 20),
    doc.el("ytd-continuation-item-renderer", { class: "style-scope ytd-section-list-renderer" }, [
      doc.el("div", {}, [doc.el("span", {}, ["More results loading sentinel"])])
    ])
  ]);
  doc.body.appendChild(doc.el("main", {}, [doc.el("ytd-section-list-renderer", {}, [outerContents])]));

  withTestDom(doc, () => {
    const view = captureEnvironmentView({ frameId: 0 });
    assertValidView(view);
    const listNodes = findAll(view.nodes, (n) => (n.actions ?? []).includes("read_list"));
    assert.equal(listNodes.length, 2, `expected only 2 inner video lists, got ${JSON.stringify(listNodes.map((n) => [n.attributes.label, n.children?.length]))}`);
    assert.equal(listNodes[0]!.children?.length, 8);
    assert.equal(listNodes[1]!.children?.length, 4);
    assert.notEqual(listNodes[0]!.attributes.label, listNodes[1]!.attributes.label);
  });
});

test("closed <select> options whose checkVisibility() returns false still populate selected value and options list", () => {
  const doc = createTestDocument("https://shop.example/search?q=paper+towels", "Search");
  const optBestMatch = doc.el("option", { value: "best_match" }, ["Best match"]);
  const optLowHigh = doc.el("option", { value: "price_asc" }, ["Price: low to high"]);
  const optRating = doc.el("option", { value: "rating_desc" }, ["Top rated"]);
  for (const opt of [optBestMatch, optLowHigh, optRating]) {
    // Reproduces Chromium closed-<select> behavior where <option> has no rendered box.
    opt.checkVisibility = () => false;
  }
  const sortSelect = doc.el("select", { "aria-label": "Sort by" }, [optBestMatch, optLowHigh, optRating]);
  const groupSelect = doc.el("select", { "aria-label": "Category" }, [
    (() => {
      const grp = doc.el("optgroup", { label: "Household" }, [
        (() => {
          const opt = doc.el("option", { value: "towels", selected: "" }, ["Paper towels"]);
          opt.checkVisibility = () => false;
          return opt;
        })()
      ]);
      grp.checkVisibility = () => false;
      return grp;
    })()
  ]);
  doc.body.appendChild(sortSelect);
  doc.body.appendChild(groupSelect);

  withTestDom(doc, () => {
    const view = captureEnvironmentView({ frameId: 0 });
    assertValidView(view);
    const selects = findAll(view.nodes, (n) => n.attributes.kind === "select");
    assert.equal(selects.length, 2);
    assert.equal(selects[0]!.attributes.text, "Sort by");
    assert.equal(selects[0]!.attributes.value, "Best match");
    assert.deepEqual(selects[0]!.attributes.options, ["Best match", "Price: low to high", "Top rated"]);
    assert.equal(selects[1]!.attributes.text, "Category");
    assert.equal(selects[1]!.attributes.value, "Paper towels");
    assert.deepEqual(selects[1]!.attributes.options, ["Paper towels"]);
  });
});

test("captureEnvironmentView memoizes getComputedStyle per element while forwarding pseudoElt lookups uncached", () => {
  const doc = createTestDocument("https://shop.example/memo", "Memo");
  const list = doc.el("ul", {}, [
    doc.el("li", {}, [doc.el("h3", {}, ["Item Alpha"]), doc.el("p", {}, ["Description alpha"])]),
    doc.el("li", {}, [doc.el("h3", {}, ["Item Beta"]), doc.el("p", {}, ["Description beta"])]),
    doc.el("li", {}, [doc.el("h3", {}, ["Item Gamma"]), doc.el("p", {}, ["Description gamma"])]),
    doc.el("button", {}, ["Apply"])
  ]);
  doc.body.appendChild(list);

  withTestDom(doc, () => {
    const callsPerElement = new WeakMap<object, number>();
    const g = globalThis as unknown as { getComputedStyle: (el: object, pseudo?: string | null) => CSSStyleDeclaration };
    const origGlobalGet = g.getComputedStyle;
    const countingGet = (el: object, pseudo?: string | null) => {
      callsPerElement.set(el, (callsPerElement.get(el) ?? 0) + 1);
      return origGlobalGet(el, pseudo);
    };
    g.getComputedStyle = countingGet;
    doc.defaultView.getComputedStyle = countingGet;

    const view = captureEnvironmentView({ frameId: 0 });
    assertValidView(view);
    const button = list.querySelector("button")!;
    assert.equal(callsPerElement.get(button), 1, `expected single uncached getComputedStyle call per element, got ${callsPerElement.get(button)}`);

    // Original getComputedStyle restored cleanly after captureEnvironmentView; pseudoElt calls bypass memo too.
    assert.equal(g.getComputedStyle, countingGet);
    g.getComputedStyle(button);
    g.getComputedStyle(button, "::before");
    assert.equal(callsPerElement.get(button), 3);
  });
});

test("company-website/team lists do not advertise next_page when Show more people is hidden", () => {
  const doc = createTestDocument("http://127.0.0.1:60325/scenarios/company-website/team", "Meet the team");
  const leadershipCards = ["Gareth", "Helen", "Sian", "Tomasz"].map((name) =>
    doc.el("article", {}, [doc.el("h3", {}, [name]), doc.el("p", {}, ["Director"])])
  );
  const peopleCards = ["Tomasz", "Priya", "James", "Grace"].map((name) =>
    doc.el("article", {}, [doc.el("h3", {}, [name]), doc.el("p", {}, ["Engineer"])])
  );
  const more = doc.el("button", { type: "button", hidden: "" }, ["Show more people"]);
  more.stubStyle.display = "none";
  doc.body.appendChild(doc.el("main", {}, [
    doc.el("section", { "aria-label": "Leadership" }, [doc.el("div", { class: "leadership" }, leadershipCards)]),
    doc.el("section", { "aria-label": "Our people" }, [
      doc.el("div", { class: "grid" }, peopleCards),
      doc.el("p", { role: "status" }, ["That is everyone."]),
      more
    ])
  ]));

  withTestDom(doc, () => {
    const view = captureEnvironmentView({ frameId: 0 });
    assertValidView(view);
    const listNodes = findAll(view.nodes, (n) => (n.actions ?? []).includes("read_list"));
    assert.ok(listNodes.length >= 2);
    for (const node of listNodes) {
      assert.equal(node.actions?.includes("next_page") ?? false, false, `unexpected next_page on list ${JSON.stringify(node.actions)}`);
    }
  });
});
