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
    "tab", "dialog", "download", "wait_for_text"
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
    assert.deepEqual(emailNode.actions, ["click", "type", "clear"]);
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
