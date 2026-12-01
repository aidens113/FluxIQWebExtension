import assert from "node:assert/strict";
import test from "node:test";
import { fixturePacket } from "../../tests/packet-fixture";
import { webLlmLeanPageView } from "..";
import { sanitizeWebLlmSnapshotWithBindings } from "../../../sanitize";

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

// t1122: the user's rule is "the model gets the entire page, no exceptions". An element that is not a control and
// says nothing of its own, but carries a name the page wrote on it (a rating drawn as stars, a link-less anchor, a
// tooltip-only badge, an icon), printed no line, so its words never reached the model and its handle was never
// published. A name the page computed from the element's content is that content, which its children print.
test("a name the page wrote on an element that is no control reaches the model, and a name made of its content is not said twice", () => {
  const raw = (tagName: string, selector: string, fields: Record<string, unknown>): Record<string, unknown> => ({
    tagName, selector, documentBounds: { x: 10, y: 10, width: 200, height: 20 }, isVisibleOnViewport: true, ownText: "", ...fields
  });
  const { evidence } = sanitizeWebLlmSnapshotWithBindings({
    url: "https://catalogue.test/items",
    title: "Items",
    interactiveElements: [
      /* t1 */ raw("div", "#item", {}),
      /* t2 */ raw("a", "#item > a", { parent: 0, accessibleName: "Lantern details", attributes: { "aria-label": "Lantern details" } }),
      /* t3 */ raw("span", "#item > .stars", { parent: 0, accessibleName: "Rated 4 out of 5", attributes: { "aria-label": "Rated 4 out of 5" } }),
      /* t4 */ raw("div", "#item > .badge", { parent: 0, accessibleName: "Ships within a week", attributes: { title: "Ships within a week" } }),
      /* t5 */ raw("svg", "#item > svg", { parent: 0, accessibleName: "Checked by the seller" }),
      /* t6 */ raw("li", "#item > li", { parent: 0, accessibleName: "Brass lantern", visibleText: "Brass lantern" }),
      /* t7 */ raw("span", "#item > li > span", { parent: 5, ownText: "Brass lantern", visibleText: "Brass lantern" })
    ]
  });
  const lines = webLlmLeanPageView(evidence).lines.map((line) => line.text.trim());
  assert.ok(lines.includes('t2 a "Lantern details"'), lines.join("\n"));
  assert.ok(lines.includes('t3 span "Rated 4 out of 5"'), lines.join("\n"));
  assert.ok(lines.includes('t4 div "Ships within a week"'), lines.join("\n"));
  assert.ok(lines.includes('t5 svg "Checked by the seller"'), lines.join("\n"));
  assert.ok(lines.includes('t7 span "Brass lantern"'), lines.join("\n"));
  assert.equal(lines.filter((line) => line.includes("Brass lantern")).length, 1, "the list item's name is its child's words, said once");
});

test("a wrapper outside document bounds does not hide a visible child control", () => {
  const evidence = fixturePacket([{ tag: "div", box: { x: -100, y: 10, width: 10, height: 10 } }, { tag: "button", parent: "t1", text: "Continue" }]);
  const text = webLlmLeanPageView(evidence).lines.map((line) => line.text).join("\n");
  assert.match(text, /t2 button "Continue"/u);
});
