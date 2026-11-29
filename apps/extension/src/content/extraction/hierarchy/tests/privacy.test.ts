import assert from "node:assert/strict";
import test from "node:test";
import { captureWebElementHierarchy } from "../index";
import { hierarchyDom } from "./dom";
import { captureOptions } from "./options";
import { CaptureWriter } from "./writer";

test("protected shadow/frame/composed ancestors are excluded before their values are accessed", async () => {
  const dom = hierarchyDom(), inner = hierarchyDom();
  const sensitive = dom.element("custom-safe", { "data-sensitive": "true" });
  const shadow = sensitive.attachShadow();
  const child = dom.element("input", { type: "text" }, shadow);
  Object.defineProperty(child, "value", { get() { throw new Error("protected shadow value accessed"); } });
  const frame = dom.element("iframe", { "data-sensitive": "true" });
  frame.attachFrame(inner.document);
  const framed = inner.element("input");
  Object.defineProperty(framed, "value", { get() { throw new Error("protected frame value accessed"); } });
  const writer = new CaptureWriter();
  const receipt = await captureWebElementHierarchy(captureOptions([dom.root(child), inner.root(framed)], writer));
  assert.equal(receipt.state, "complete");
  assert.equal(receipt.exclusions.count, 2);
  for (const record of writer.recordsValue()) assert.deepEqual(record.nodes, [{ id: 0, kind: "excluded", reason: "sensitive" }]);
  assert.doesNotMatch(writer.bytes().toString("utf8"), /protected shadow value|protected frame value/u);
});

test("policy masks and local-file exclusions prevent attribute and live-value reads without losing ordinary fields", async () => {
  const dom = hierarchyDom();
  const root = dom.element("section", { "data-hidden-answer-column": "kept whole" });
  const input = dom.element("input", { type: "text", value: "masked", "data-other": "ordinary" }, root);
  const hidden = input.attributes.find((attribute) => attribute.name === "value")!;
  Object.defineProperty(hidden, "value", { get() { throw new Error("masked attribute read"); } });
  Object.defineProperty(input, "value", { get() { throw new Error("masked alias read"); } });
  const subtree = dom.element("div", {}, root);
  const secret = dom.text("", subtree);
  Object.defineProperty(secret, "nodeValue", { get() { throw new Error("masked text read"); } });
  const file = dom.element("input", { type: "file", value: "local file name" }, root);
  Object.defineProperty(file, "value", { get() { throw new Error("local file value read"); } });
  file.files = { length: 1 };
  const writer = new CaptureWriter();
  const receipt = await captureWebElementHierarchy({ ...captureOptions([dom.root(root)], writer), privacyMasks: [{ kind: "attribute", target: dom.root(input), namespace: null, name: "value" }, { kind: "subtree", target: dom.root(subtree) }] });
  assert.equal(receipt.state, "complete");
  assert.equal(receipt.exclusions.count, 3);
  const bytes = writer.bytes().toString("utf8");
  assert.doesNotMatch(bytes, /masked attribute read|masked alias read|masked text read|local file name/u);
  assert.match(bytes, /kept whole/u);
  assert.match(bytes, /ordinary/u);
  assert.match(bytes, /hasFiles/u);
});

test("unresolved or out-of-scope exclusions fail closed before any writer begins", async () => {
  const dom = hierarchyDom();
  const root = dom.element("section"), outside = dom.element("section");
  for (const target of [null, dom.root(outside)]) {
    const writer = new CaptureWriter();
    await assert.rejects(captureWebElementHierarchy({ ...captureOptions([dom.root(root)], writer), privacyMasks: [{ kind: "subtree", target }] }), /^Error: source\.policy_unenforceable$/u);
    assert.equal(writer.begins, 0);
    assert.equal(writer.chunks.length, 0);
  }
});
