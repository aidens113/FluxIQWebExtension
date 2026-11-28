import assert from "node:assert/strict";
import test from "node:test";
import { fixturePacket } from "../../tests/packet-fixture";
import { webLlmTokenPageView } from "..";

const estimateTokens = (text: string) => ({ estimatedTokens: Math.ceil(new TextEncoder().encode(text).length / 3), method: "test:utf8-bytes/3 estimate" });
function packet() {
  return fixturePacket([{ target: "t1", tag: "ul", ownText: "" }, ...Array.from({ length: 40 }, (_, i) => ({ target: `t${i + 2}`, parent: "t1", tag: "li", text: `Record ${i + 1} with complete task-relevant fields` })), { target: "t42", tag: "button", text: "Next page" }, { target: "t43", tag: "p", text: "All outside text stays intact." }]);
}

test("a list stays complete while the view fits its estimated-token allowance", () => {
  const view = webLlmTokenPageView(packet(), { tokenAllowance: 20_000, estimateTokens });
  assert.match(view.lines.map((line) => line.text).join("\n"), /Record 40/u);
  assert.deepEqual(view.preview?.lists, [{ list: "t1", capturedRecords: 40, shownRecords: 40, startIndex: 0, endIndexExclusive: 40, nextStart: null }]);
  assert.equal(view.preview?.overflow, false);
});

test("only an exceeded estimated allowance shortens record prefixes, while complete captured data is unchanged", () => {
  const evidence = packet();
  const before = JSON.stringify(evidence);
  const view = webLlmTokenPageView(evidence, { tokenAllowance: 500, estimateTokens });
  const text = view.lines.map((line) => line.text).join("\n");
  assert.ok(view.preview!.lists[0]!.shownRecords < 40);
  assert.equal(view.preview!.estimatedTokens <= 500, true);
  assert.equal(view.preview!.method, "test:utf8-bytes/3 estimate");
  assert.match(text, /t42 button "Next page"/u);
  assert.match(text, /All outside text stays intact/u);
  assert.equal(JSON.stringify(evidence), before);
  const expanded = webLlmTokenPageView(evidence, { tokenAllowance: 500, estimateTokens }, { starts: new Map([["t1", 39]]) });
  assert.match(expanded.lines.map((line) => line.text).join("\n"), /Record 40/u);
  assert.equal(expanded.preview?.overflow, false);
  assert.equal(expanded.preview?.lists[0]?.shownRecords, 1);
  assert.doesNotMatch(expanded.lines.map((line) => line.text).join("\n"), /Record 1 with/u);
});

test("an oversized requested record stays reachable with explicit unavoidable overflow", () => {
  const evidence = fixturePacket([{ target: "t1", tag: "ul", ownText: "" }, { tag: "li", parent: "t1", text: "small" }, { tag: "li", parent: "t1", text: "oversized ".repeat(1_000) }, { tag: "button", text: "Continue" }]);
  const view = webLlmTokenPageView(evidence, { tokenAllowance: 500, estimateTokens }, { starts: new Map([["t1", 1]]) });
  assert.equal(view.preview?.overflow, true);
  assert.equal(view.preview?.lists[0]?.shownRecords, 1);
  assert.ok(view.lines.some((line) => line.text.includes("oversized ".repeat(999))));
  assert.ok(view.lines.some((line) => line.text.includes('button "Continue"')));
});

test("unavoidable nonlist overflow is explicit and never truncates controls or text", () => {
  const evidence = fixturePacket([{ tag: "p", text: "outside ".repeat(200) }, { tag: "button", text: "Continue" }]);
  const view = webLlmTokenPageView(evidence, { tokenAllowance: 10, estimateTokens });
  assert.equal(view.preview?.overflow, true);
  assert.ok(view.lines.some((line) => line.text.includes("outside ".repeat(199))));
  assert.ok(view.lines.some((line) => line.text.includes('button "Continue"')));
});
