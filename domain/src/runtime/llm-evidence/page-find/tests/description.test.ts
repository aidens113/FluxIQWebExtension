// The description of one element (`../description.ts`). The model is no longer
// offered a tool that asks for it: `web.describe_element` is retired (user,
// 2026-11-28: "remove the look action entirely"; t1103), and the runtime-level
// test of that tool went with it (t1120).

import assert from "node:assert/strict";
import test from "node:test";
import type { WebLlmPageEvidence } from "../../sanitize";
import { RecoverableToolRejection } from "../../tool-rejection";
import { webLlmDescribeElement } from "../description";

const VIEWPORT = { width: 1280, height: 720, scrollX: 0, scrollY: 0 };

function page(): WebLlmPageEvidence {
  return {
    schemaVersion: "web-llm-evidence.v2",
    trust: "untrusted-page-evidence",
    location: "https://shop.test/s",
    truncated: false,
    viewport: VIEWPORT,
    elements: [
      { target: "t1", tag: "select", name: "Search in", attributes: [["id", "searchDropdownBox"], ["data-testid", "scope"]], box: { x: 10, y: 20, width: 120, height: 30 }, onViewport: true, selectedValue: "All", options: [{ value: "all", label: "All" }, { value: "tv", label: "Electronics" }], landmark: "search" },
      { target: "t2", tag: "a", name: "Your orders", href: "https://shop.test/orders", hidden: true },
      { target: "t3", tag: "span" }
    ]
  };
}

test("describes one element whole: its line, every attribute, its box and where, and every other field", () => {
  const described = webLlmDescribeElement(page(), "t1");
  assert.equal(described.schemaVersion, "web-llm-describe.v1");
  assert.equal(described.location, "https://shop.test/s");
  assert.deepEqual(described.element.split("\n"), [
    "t1 <select> select \"Search in\"",
    "attributes: id=\"searchDropdownBox\" data-testid=\"scope\"",
    "box: x=10 y=20 120x30, on screen",
    "context: name=\"Search in\" onViewport=true selectedValue=\"All\" options=[{\"value\":\"all\",\"label\":\"All\"},{\"value\":\"tv\",\"label\":\"Electronics\"}] landmark=\"search\""
  ]);
});

test("a hidden element the full page lists, and one with nothing to say, are described as they are", () => {
  assert.deepEqual(webLlmDescribeElement(page(), "t2").element.split("\n").slice(0, 3), ["t2 <a> link \"Your orders\"", "attributes: none", "box: none, not rendered"]);
  assert.deepEqual(webLlmDescribeElement(page(), "target.3").element.split("\n"), ["t3 <span>", "attributes: none", "box: none, on screen", "context: none"]);
});

test("a handle not on the page is refused as unobserved", () => {
  assert.throws(() => webLlmDescribeElement(page(), "t9"), (error) => error instanceof RecoverableToolRejection && error.code === "target_unobserved" && error.detail?.reason === "handle_not_in_packet");
});
