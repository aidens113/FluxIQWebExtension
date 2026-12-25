import assert from "node:assert/strict";
import { test } from "node:test";
import type { EnvironmentActionCall, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { webEnvironment } from "../index";

function makeCall(action: string, params: EnvironmentActionCall["params"], nodes: EnvironmentActionCall["nodes"] = {}): EnvironmentActionCall {
  return { action, params, nodes };
}

test("check allows opening http(s) navigation when view.context.url is absent or blank, while still blocking bad schemes", () => {
  const check = webEnvironment.check!;
  const noContextView: EnvironmentView = { settled: true, nodes: [] };
  const blankView: EnvironmentView = { settled: true, context: { url: "about:blank" }, nodes: [] };
  const newTabView: EnvironmentView = { settled: true, context: { url: "chrome://newtab" }, nodes: [] };

  assert.equal(check(makeCall("navigate", { url: "https://example.test/start" }), noContextView), true);
  assert.equal(check(makeCall("navigate", { url: "http://example.test/start" }), blankView), true);
  assert.equal(check(makeCall("navigate", { url: "https://example.test/start" }), newTabView), true);

  assert.notEqual(check(makeCall("navigate", { url: "javascript:alert(1)" }), noContextView), true);
  assert.notEqual(check(makeCall("navigate", { url: "/relative/only" }), noContextView), true);
  assert.notEqual(check(makeCall("navigate", { url: "   " }), noContextView), true);
});

test("check enforces navigate targets against view.context.url and shown link/href nodes", () => {
  const check = webEnvironment.check!;
  const view: EnvironmentView = {
    settled: true,
    context: { url: "https://example.test/base/?a=1&b=2#intro" },
    nodes: [
      { ref: "n1", attributes: { kind: "link", link: "/section/one?x=10" } },
      { ref: "n2", attributes: { kind: "link", href: "https://example.test/exact?token=hidden-full", link: "/exact [parameters left out]" } },
      { ref: "n3", attributes: { kind: "link", link: "/truncated [parameters left out]" } },
      { ref: "n4", attributes: { kind: "link", link: "#/panel/two" } },
      { ref: "n5", secret: ["href", "link"], attributes: { kind: "link", href: "https://example.test/secret-route" } },
      { ref: "n6", attributes: { kind: "link", link: "/base/#/panel/four" } },
      { ref: "n7", hidden: true, attributes: { kind: "link", href: "https://example.test/hidden-route" } }
    ]
  };

  assert.equal(check(makeCall("navigate", { url: "https://example.test/base?b=2&a=1" }), view), true);
  assert.equal(check(makeCall("navigate", { url: "https://example.test/section/one?x=10#top" }), view), true);
  assert.equal(check(makeCall("navigate", { url: "https://example.test/exact?token=hidden-full" }), view), true);
  assert.equal(check(makeCall("navigate", { url: "https://example.test/truncated" }), view), true);
  assert.equal(check(makeCall("navigate", { url: "https://example.test/base/?a=1&b=2#/panel/two" }), view), true);
  assert.equal(check(makeCall("navigate", { url: "https://example.test/base/#/panel/four" }), view), true);

  const unshown = check(makeCall("navigate", { url: "https://example.test/other" }), view);
  assert.equal(typeof unshown, "string");
  assert.ok(!unshown.toString().includes("hidden-full"), "refusal must not leak unshown href details");

  assert.notEqual(check(makeCall("navigate", { url: "https://example.test/section/one?x=99" }), view), true);
  assert.notEqual(check(makeCall("navigate", { url: "https://example.test/truncated?added=1" }), view), true);
  assert.notEqual(check(makeCall("navigate", { url: "https://example.test/base/#/panel/three" }), view), true);
  assert.notEqual(check(makeCall("navigate", { url: "https://example.test/secret-route" }), view), true);
  assert.notEqual(check(makeCall("navigate", { url: "https://example.test/hidden-route" }), view), true);
});

test("check enforces select against target.options and refuses missing or unlisted options", () => {
  const check = webEnvironment.check!;
  const view: EnvironmentView = {
    settled: true,
    context: { url: "https://example.test/form" },
    nodes: [
      { ref: "n1", attributes: { kind: "select", options: ["Alpha", "Beta"] } },
      { ref: "n2", attributes: { kind: "select" } },
      { ref: "n3", attributes: { kind: "select", options: [] } }
    ]
  };

  assert.equal(check(makeCall("select", { target: "n1", option: "Beta" }, { target: { options: ["Alpha", "Beta"] } }), view), true);

  const unlisted = check(makeCall("select", { target: "n1", option: "Gamma" }, { target: { options: ["Alpha", "Beta"] } }), view);
  assert.equal(typeof unlisted, "string");

  assert.equal(typeof check(makeCall("select", { target: "n2", option: "Alpha" }, { target: {} }), view), "string");
  assert.equal(typeof check(makeCall("select", { target: "n3", option: "Alpha" }, { target: { options: [] } }), view), "string");
  assert.equal(typeof check(makeCall("select", { target: "n_missing", option: "Alpha" }), view), "string");
  assert.equal(typeof check(makeCall("select", { target: "n1", option: 123 as unknown as string }, { target: { options: ["Alpha", "Beta"] } }), view), "string");

  const comboView: EnvironmentView = {
    settled: true,
    context: { url: "https://example.test/search" },
    nodes: [{ ref: "c1", attributes: { kind: "combobox", role: "combobox" }, actions: ["click", "select"] }]
  };
  assert.equal(check(makeCall("select", { target: "c1", option: "Most stars" }, { target: { kind: "combobox", role: "combobox" } }), comboView), true);
  assert.equal(
    typeof check(makeCall("select", { target: "c1", option: "Unknown" }, { target: { kind: "combobox", options: ["Most stars"] } }), comboView),
    "string"
  );
});

test("check refuses next_page on disabled pagination control or settled list offering no next_page", () => {
  const check = webEnvironment.check!;
  const view: EnvironmentView = {
    settled: true,
    context: { url: "https://example.test/team" },
    nodes: [
      { ref: "n1", attributes: { kind: "list", tag: "div" }, actions: ["read_list"] },
      { ref: "n2", attributes: { kind: "list", tag: "div" }, actions: ["read_list", "next_page"] },
      { ref: "n3", attributes: { kind: "button", tag: "button", disabled: true }, actions: ["click", "next_page"] },
      { ref: "n4", attributes: { kind: "button", tag: "button" }, actions: ["click", "next_page"] }
    ]
  };

  assert.equal(typeof check(makeCall("next_page", { list: "n1" }, { list: { kind: "list" } }), view), "string");
  assert.equal(typeof check(makeCall("next_page", { list: "n4" }, { list: { kind: "button" } }), view), "string");
  assert.equal(typeof check(makeCall("next_page", { list: "n2", control: "n3" }, { list: { kind: "list" }, control: { disabled: true } }), view), "string");
  assert.equal(check(makeCall("next_page", { list: "n2" }, { list: { kind: "list" } }), view), true);
  assert.equal(check(makeCall("next_page", { list: "n2", control: "n4" }, { list: { kind: "list" }, control: { kind: "button" } }), view), true);
});

test("scope.atStart matches origin, normalized pathname, and query params only", () => {
  const atStart = webEnvironment.scope!.atStart!;

  assert.equal(
    atStart({ settled: true, context: { url: "https://EXAMPLE.TEST/list/?b=2&a=1#frag" }, nodes: [] }, "https://example.test/list?a=1&b=2"),
    true
  );
  assert.equal(
    atStart({ settled: true, context: { url: "https://example.test/" }, nodes: [] }, "https://example.test"),
    true
  );

  assert.equal(
    atStart({ settled: true, context: { url: "http://example.test/list?a=1&b=2" }, nodes: [] }, "https://example.test/list?a=1&b=2"),
    false
  );
  assert.equal(
    atStart({ settled: true, context: { url: "https://example.test/list/sub" }, nodes: [] }, "https://example.test/list"),
    false
  );
  assert.equal(
    atStart({ settled: true, context: { url: "https://example.test/list?a=1" }, nodes: [] }, "https://example.test/list?a=1&b=2"),
    false
  );
  assert.equal(atStart({ settled: true, context: { url: "about:blank" }, nodes: [] }, "https://example.test/list"), false);
  assert.equal(atStart({ settled: true, nodes: [] }, "https://example.test/list"), false);
});

test("check allows navigate to revisit URLs recorded in view.context.visited and validates multi-field read", () => {
  const check = webEnvironment.check!;
  const detailView: EnvironmentView = {
    settled: true,
    context: {
      url: "https://example.test/items/42",
      visited: "https://example.test/search?q=cameras&page=2\nhttps://example.test/"
    },
    nodes: [
      { ref: "0:title", attributes: { kind: "heading", text: "Rangefinder 42" }, actions: ["read"] },
      { ref: "0:note", attributes: { kind: "text", text: "In stock" }, actions: ["read"] }
    ]
  };
  assert.equal(
    check(makeCall("navigate", { url: "https://example.test/search?q=cameras&page=2" }), detailView),
    true
  );
  assert.equal(
    typeof check(makeCall("navigate", { url: "https://other.test/unseen" }), detailView),
    "string"
  );

  assert.equal(check(makeCall("read", { target: "0:title" }, { target: { kind: "heading" } }), detailView), true);
  assert.equal(
    check(
      makeCall("read", {
        fields: [
          { name: "title", target: "0:title" },
          { name: "note", target: "0:note", fallback: "N/A" },
          { name: "source", fallback: "detail" }
        ]
      }),
      detailView
    ),
    true
  );
  assert.equal(typeof check(makeCall("read", {}), detailView), "string");
  assert.equal(
    typeof check(makeCall("read", { target: "0:title", fields: [{ name: "title", target: "0:title" }] }), detailView),
    "string"
  );
  assert.equal(
    typeof check(makeCall("read", { fields: [{ name: "title" }] }), detailView),
    "string"
  );
  assert.equal(
    typeof check(makeCall("read", { fields: [{ name: "title", fallback: "a" }, { name: "title", fallback: "b" }] }), detailView),
    "string"
  );
});
