import assert from "node:assert/strict";
import test from "node:test";
import { fixturePacket } from "../../tests/packet-fixture";
import { webLlmLeanPageView } from "..";

test("shortens only captured record subtrees, keeps every outside control and expands without changing capture", () => {
  const elements = [{ target: "t1", tag: "ul", ownText: "" }, ...Array.from({ length: 12 }, (_, i) => ({ target: `t${i + 2}`, parent: "t1", tag: "li", text: `Record ${i + 1}` })), { target: "t14", tag: "button", text: "Next page" }];
  const evidence = fixturePacket(elements);
  const text = webLlmLeanPageView(evidence, { source: "current", shownItems: new Map([["t1", 10]]) }).lines.map((line) => line.text).join("\n");
  assert.match(text, /10 of 12 captured records shown/u);
  assert.match(text, /Record 10/u);
  assert.doesNotMatch(text, /Record 11/u);
  assert.match(text, /t14 button "Next page"/u);
  const expanded = webLlmLeanPageView(evidence, { source: "current", starts: new Map([["t1", 10]]) });
  assert.match(expanded.lines.map((line) => line.text).join("\n"), /Record 12/u);
  assert.doesNotMatch(expanded.lines.map((line) => line.text).join("\n"), /Record 1"/u);
  assert.equal(evidence.elements.length, 14);
});

test("drops wrapper and attribute noise only in display, preserving text, control state and private address", () => {
  const href = `https://shop.test/item?tracking=${"abcdef".repeat(40)}`;
  const evidence = fixturePacket([{ tag: "div", ownText: "", attributes: [["class", "long-layout-class"], ["data-tracking", "tracking-value"]] }, { tag: "input", parent: "t1", inputType: "search", name: "Search", value: "kettle" }, { tag: "a", parent: "t1", name: "Product", href }, { tag: "p", parent: "t1", text: "Every visible condition stays." }]);
  const text = webLlmLeanPageView(evidence).lines.map((line) => line.text).join("\n");
  assert.doesNotMatch(text, /long-layout-class|tracking-value|tracking=|t1 div/u);
  assert.match(text, /t2 field\[search\] "Search" ="kettle"/u);
  assert.match(text, /Every visible condition stays/u);
  assert.equal(evidence.elements[2]!.href, href);
  assert.equal(evidence.elements[0]!.attributes?.length, 2);
});

test("a wrapper outside document bounds does not hide a visible child control", () => {
  const evidence = fixturePacket([{ tag: "div", box: { x: -100, y: 10, width: 10, height: 10 } }, { tag: "button", parent: "t1", text: "Continue" }]);
  const text = webLlmLeanPageView(evidence).lines.map((line) => line.text).join("\n");
  assert.match(text, /t2 button "Continue"/u);
});
