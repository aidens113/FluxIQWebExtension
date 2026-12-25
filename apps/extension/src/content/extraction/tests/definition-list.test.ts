import assert from "node:assert/strict";
import test from "node:test";
import { detectDefinitionList } from "../definition-list";
import { detectStructure } from "../detect-structure";
import { directListProposal, inferListFromElement, inwardListProposal, isThinProposal } from "../infer-list";
import { extractList } from "../list-reader";
import { isInsideShadowRoot, querySelectorAllDeep, querySelectorDeep } from "../shadow-query";
import { el, page, type PageElement } from "./selector-page";

function attachTestShadow(host: PageElement, children: PageElement[]) {
  const container = el("shadow-root", {}, children);
  const shadow = {
    nodeType: 11,
    host,
    children: container.children,
    querySelectorAll: (selector: string) => container.querySelectorAll(selector),
    querySelector: (selector: string) => container.querySelector(selector)
  };
  const bindRoot = (node: PageElement): void => {
    Object.defineProperty(node, "getRootNode", { value: () => shadow, configurable: true });
    for (const child of node.children) bindRoot(child);
  };
  for (const child of children) {
    child.parentElement = null;
    bindRoot(child);
  }
  Object.defineProperty(host, "shadowRoot", { value: shadow, configurable: true });
  return shadow;
}

test("detectDefinitionList and extraction proposals synthesize records from <dl> with >= 3 <dt>/<dd> pairs", async () => {
  const dl = el("dl", { id: "method-index" }, [
    el("dt", {}, [el("a", { href: "https://docs.example/ref/at" }, [el("code", {}, "Collection.prototype.at()")])]),
    el("dd", {}, [el("p", {}, "Returns the item at the given integer index.")]),
    el("dt", {}, [el("a", { href: "https://docs.example/ref/concat" }, [el("code", {}, "Collection.prototype.concat()")])]),
    el("dd", {}, [el("p", {}, "Merges two or more collections into a new collection.")]),
    el("dd", {}, [el("p", {}, "Does not mutate the existing collections.")]),
    el("dt", {}, [el("a", { href: "https://docs.example/ref/filter" }, [el("code", {}, "Collection.prototype.filter()")])]),
    el("dd", {}, [el("p", {}, "Creates a shallow copy containing only elements passing the predicate.")]),
    el("dt", {}, [el("code", {}, "Collection.prototype.length")]),
    el("dd", {}, [el("p", {}, "Reflects the number of elements in the collection.")])
  ]);
  const main = el("main", {}, [el("h1", {}, "Collection Reference"), dl]);
  const stood = page(el("body", {}, [main]));
  try {
    const detected = detectDefinitionList(dl as unknown as Element);
    assert.ok(detected);
    assert.equal(detected.terms.length, 4);
    assert.equal(detected.maxDescriptions, 2);
    assert.equal(detected.entries[1]?.descriptions.length, 2);
    assert.equal(detected.entries[2]?.descriptions.length, 1);

    const direct = directListProposal(dl as unknown as Element);
    assert.ok(direct);
    assert.equal(direct.itemCount, 4);
    assert.equal(isThinProposal(direct), false);
    assert.equal(direct.item, "#method-index > dt");

    const inward = inwardListProposal(main as unknown as Element);
    assert.ok(inward);
    assert.equal(inward.item, direct.item);
    assert.equal(inward.itemCount, 4);

    const fromDt = inferListFromElement(dl.children[0] as unknown as Element);
    assert.ok(fromDt);
    assert.equal(fromDt.item, direct.item);
    assert.equal(fromDt.itemCount, 4);

    const fromDd = inferListFromElement(dl.children[1] as unknown as Element);
    assert.ok(fromDd);
    assert.equal(fromDd.item, direct.item);
    assert.equal(fromDd.itemCount, 4);

    const pageWide = detectStructure({});
    assert.equal(pageWide.ok, true);
    if (!pageWide.ok) return;
    assert.equal(pageWide.proposal.item, "#method-index > dt");
    assert.equal(pageWide.proposal.itemCount, 4);

    const fields = Object.fromEntries(direct.fields.map((field) => [field.key, field.spec]));
    const outcome = await extractList({ item: direct.item, fields });
    assert.equal(outcome.records.length, 4);
    assert.deepEqual(outcome.records[0], {
      term: "Collection.prototype.at()",
      term_url: "https://docs.example/ref/at",
      description: "Returns the item at the given integer index.",
      description_2: null
    });
    assert.deepEqual(outcome.records[1], {
      term: "Collection.prototype.concat()",
      term_url: "https://docs.example/ref/concat",
      description: "Merges two or more collections into a new collection.",
      description_2: "Does not mutate the existing collections."
    });
    assert.deepEqual(outcome.records[2], {
      term: "Collection.prototype.filter()",
      term_url: "https://docs.example/ref/filter",
      description: "Creates a shallow copy containing only elements passing the predicate.",
      description_2: null
    });
    assert.deepEqual(outcome.records[3], {
      term: "Collection.prototype.length",
      term_url: null,
      description: "Reflects the number of elements in the collection.",
      description_2: null
    });
  } finally {
    stood.restore();
  }
});

test("<dl> with fewer than 3 <dt> children is not detected as a repeating definition list", () => {
  const smallDl = el("dl", { id: "receipt" }, [
    el("dt", {}, "Order"),
    el("dd", {}, "ORD-1001"),
    el("dt", {}, "Status"),
    el("dd", {}, "Confirmed")
  ]);
  const stood = page(el("body", {}, [el("main", {}, [smallDl])]));
  try {
    assert.equal(detectDefinitionList(smallDl as unknown as Element), undefined);
    const picked = inferListFromElement(smallDl.children[1] as unknown as Element);
    assert.ok(picked);
    assert.equal(picked.itemCount, 1);
  } finally {
    stood.restore();
  }
});

test("shadow-query resolves nested >> shadow-piercing selectors in extractList and detects shadow membership", async () => {
  const tbody = el("tbody", {}, [
    el("tr", { class: "row" }, [el("td", { class: "feature" }, "alpha"), el("td", { class: "support" }, "yes")]),
    el("tr", { class: "row" }, [el("td", { class: "feature" }, "beta"), el("td", { class: "support" }, "partial")]),
    el("tr", { class: "row" }, [el("td", { class: "feature" }, "gamma"), el("td", { class: "support" }, "no")])
  ]);
  const innerHost = el("inner-table", {}, []);
  attachTestShadow(innerHost, [el("table", {}, [tbody])]);
  const outerHost = el("outer-widget", {}, []);
  attachTestShadow(outerHost, [innerHost]);
  const stood = page(el("body", {}, [outerHost]));

  try {
    assert.equal(isInsideShadowRoot(outerHost as unknown as Element), false);
    assert.equal(isInsideShadowRoot(innerHost as unknown as Element), true);
    assert.equal(isInsideShadowRoot(tbody as unknown as Element), true);

    const deepRows = querySelectorAllDeep("outer-widget >> inner-table >> tbody > tr.row");
    assert.equal(deepRows.length, 3);
    assert.equal(querySelectorDeep("outer-widget >> inner-table >> tbody"), tbody as unknown as Element);

    const outcome = await extractList({
      item: "outer-widget >> inner-table >> tbody > tr.row",
      fields: {
        feature: { kind: "text", selector: "td.feature" },
        support: { kind: "text", selector: "td.support" }
      }
    });
    assert.deepEqual(outcome.records, [
      { feature: "alpha", support: "yes" },
      { feature: "beta", support: "partial" },
      { feature: "gamma", support: "no" }
    ]);
  } finally {
    stood.restore();
  }
});
