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

test("definitionListProposal and extractList emit fragment anchor term_url from dt[id], child a[name]/[id], and preceding anchor", async () => {
  const dtOwnId = el("dt", { id: "entry-alpha" }, "Alpha");
  const ddOwnId = el("dd", {}, "First entry description.");
  const dtChildName = el("dt", {}, [el("a", { name: "entry beta/2" }, ""), el("code", {}, "Beta")]);
  const ddChildName = el("dd", {}, "Second entry description.");
  const dtChildId = el("dt", {}, [el("span", { id: "entry-gamma" }, "Gamma")]);
  const ddChildId = el("dd", { id: "prev-dd-should-not-bleed" }, "Third entry description.");
  const dtNoAnchor = el("dt", {}, "Delta");
  const ddNoAnchor = el("dd", {}, "Fourth entry without anchor.");
  const prevAnchorName = el("a", { name: "entry-epsilon" }, "");
  const dtPrevAnchor = el("dt", {}, "Epsilon");
  const ddPrevAnchor = el("dd", {}, "Fifth entry with preceding named anchor.");
  const prevAnchorId = el("span", { id: "entry-zeta" }, "");
  const dtPrevId = el("dt", {}, "Zeta");
  const ddPrevId = el("dd", {}, "Sixth entry with preceding id anchor.");

  const dl = el("dl", { id: "glossary-ref" }, [
    dtOwnId,
    ddOwnId,
    dtChildName,
    ddChildName,
    dtChildId,
    ddChildId,
    dtNoAnchor,
    ddNoAnchor,
    prevAnchorName,
    dtPrevAnchor,
    ddPrevAnchor,
    prevAnchorId,
    dtPrevId,
    ddPrevId
  ]);

  const fakeDoc = { location: { href: "https://docs.example/reference/glossary?v=2#existing-hash" } };
  for (const term of [dtOwnId, dtChildName, dtChildId, dtNoAnchor, dtPrevAnchor, dtPrevId]) {
    Object.defineProperty(term, "ownerDocument", { value: fakeDoc, configurable: true });
  }

  const stood = page(el("body", {}, [el("main", {}, [dl])]));
  try {
    const direct = directListProposal(dl as unknown as Element);
    assert.ok(direct);
    assert.equal(direct.itemCount, 6);
    const termUrlField = direct.fields.find((f) => f.key === "term_url");
    assert.ok(termUrlField, "Expected term_url field to be proposed for anchored <dt> terms");
    assert.equal(termUrlField.spec.kind, "link");
    assert.equal(termUrlField.spec.selector, ":scope");

    const fields = Object.fromEntries(direct.fields.map((field) => [field.key, field.spec]));
    const outcome = await extractList({ item: direct.item, fields });
    assert.equal(outcome.records.length, 6);
    assert.deepEqual(outcome.records, [
      { term: "Alpha", term_url: "https://docs.example/reference/glossary?v=2#entry-alpha", description: "First entry description." },
      { term: "Beta", term_url: "https://docs.example/reference/glossary?v=2#entry%20beta%2F2", description: "Second entry description." },
      { term: "Gamma", term_url: "https://docs.example/reference/glossary?v=2#entry-gamma", description: "Third entry description." },
      { term: "Delta", term_url: null, description: "Fourth entry without anchor." },
      { term: "Epsilon", term_url: "https://docs.example/reference/glossary?v=2#entry-epsilon", description: "Fifth entry with preceding named anchor." },
      { term: "Zeta", term_url: "https://docs.example/reference/glossary?v=2#entry-zeta", description: "Sixth entry with preceding id anchor." }
    ]);
  } finally {
    stood.restore();
  }
});

test("mixed <dl> preserves <a href> links alongside fragment anchor fallbacks and skips non-http(s) base URLs", async () => {
  // Sub-case 1: Mixed <a href> and fragment anchor fallbacks using baseURI
  const dlMixed = el("dl", { id: "mixed-ref" }, [
    el("dt", { id: "ignored-when-href-exists" }, [el("a", { href: "https://docs.example/api/open" }, "open()")]),
    el("dd", {}, "Opens the stream."),
    el("dt", { id: "method-close" }, "close()"),
    el("dd", {}, "Closes the stream."),
    el("a", { name: "method-flush" }, ""),
    el("dt", {}, "flush()"),
    el("dd", {}, "Flushes buffered bytes."),
    el("dt", {}, "status"),
    el("dd", {}, "Current status text.")
  ]);
  const stoodMixed = page(el("body", {}, [el("main", {}, [dlMixed])]));
  try {
    const direct = directListProposal(dlMixed as unknown as Element);
    assert.ok(direct);
    const fields = Object.fromEntries(direct.fields.map((field) => [field.key, field.spec]));
    const outcome = await extractList({ item: direct.item, fields });
    assert.deepEqual(outcome.records, [
      { term: "open()", term_url: "https://docs.example/api/open", description: "Opens the stream." },
      { term: "close()", term_url: "http://page.test/results#method-close", description: "Closes the stream." },
      { term: "flush()", term_url: "http://page.test/results#method-flush", description: "Flushes buffered bytes." },
      { term: "status", term_url: null, description: "Current status text." }
    ]);
  } finally {
    stoodMixed.restore();
  }

  // Sub-case 2: Non-http/https document URL must NOT emit fragment anchor term_url
  const dt1 = el("dt", { id: "a1" }, "One");
  const dt2 = el("dt", { id: "a2" }, "Two");
  const dt3 = el("dt", { id: "a3" }, "Three");
  for (const dt of [dt1, dt2, dt3]) {
    Object.defineProperty(dt, "ownerDocument", { value: { location: { href: "about:blank" } }, configurable: true });
    Object.defineProperty(dt, "baseURI", { value: "file:///local/doc.html", configurable: true });
  }
  const dlLocal = el("dl", { id: "local-ref" }, [
    dt1, el("dd", {}, "First"),
    dt2, el("dd", {}, "Second"),
    dt3, el("dd", {}, "Third")
  ]);
  const stoodLocal = page(el("body", {}, [el("main", {}, [dlLocal])]));
  try {
    const direct = directListProposal(dlLocal as unknown as Element);
    assert.ok(direct);
    assert.equal(direct.fields.some((f) => f.key === "term_url"), false);
  } finally {
    stoodLocal.restore();
  }
});
