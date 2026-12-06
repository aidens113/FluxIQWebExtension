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
