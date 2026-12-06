import assert from "node:assert/strict";
import { test } from "node:test";
import type { JsonObject } from "@fluxiq/contracts/core";
import type { EnvironmentActionReply, EnvironmentNode, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { WEB_AUTOMATION_EVENTS } from "../../constants";
import { webEnvironment } from "../index";

function asTarget(node: EnvironmentNode): JsonObject {
  return node as unknown as JsonObject;
}

function toSchemaCheckParams(params: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "object" && value !== null && !Array.isArray(value) && "attributes" in value) {
      out[key] = "n1";
    } else {
      out[key] = value;
    }
  }
  return out;
}

test("trace.place normalizes URL without fragment or volatile node state", () => {
  const place = webEnvironment.trace!.place!;
  const viewA: EnvironmentView = {
    settled: true,
    context: { url: "https://EXAMPLE.test/items/?b=2&a=1#panel", title: "View A", scrollY: "120", timestamp: "100" },
    nodes: [{ ref: "n1", attributes: { kind: "button", text: "One" } }]
  };
  const viewB: EnvironmentView = {
    settled: true,
    context: { url: "https://example.test/items?a=1&b=2#other", title: "View B", scrollY: "640", timestamp: "999" },
    nodes: [{ ref: "n9", attributes: { kind: "button", text: "Changed" } }]
  };

  assert.equal(place(viewA), "https://example.test/items?a=1&b=2");
  assert.equal(place(viewA), place(viewB));
  assert.equal(place({ settled: true, context: { url: "about:blank" }, nodes: [] }), "");
  assert.equal(place({ settled: true, nodes: [] }), "");
});

test("trace.viewMove and trace.changedNothing classify moves and skipped state checks", () => {
  const viewMove = webEnvironment.trace!.viewMove!;
  const changedNothing = webEnvironment.trace!.changedNothing!;

  assert.equal(viewMove({ action: "navigate", params: { url: "https://example.test" }, nodes: {} }), "absolute");
  assert.equal(viewMove({ action: "back", params: {}, nodes: {} }), "relative");
  assert.equal(viewMove({ action: "scroll", params: { direction: "down" }, nodes: {} }), "relative");
  assert.equal(viewMove({ action: "tab", params: { operation: "switch" }, nodes: {} }), "relative");
  assert.equal(viewMove({ action: "next_page", params: { list: "n1" }, nodes: {} }), "relative");
  assert.equal(viewMove({ action: "click", params: { target: "n1" }, nodes: {} }), undefined);

  const skippedReply: EnvironmentActionReply = { status: "succeeded", payload: { data: { skipped: "already_in_state" } } };
  const normalReply: EnvironmentActionReply = { status: "succeeded", payload: { data: { value: "ok" } } };
  assert.equal(changedNothing(skippedReply), true);
  assert.equal(changedNothing(normalReply), false);
});

test("recording maps all 11 browser event actions over EnvironmentNodes and filters invalid cases", () => {
  const rec = webEnvironment.recording!;
  const btn: EnvironmentNode = { ref: "n1", attributes: { kind: "button", tag: "button", text: "Apply" } };
  const textField: EnvironmentNode = { ref: "n2", attributes: { kind: "field", tag: "input", attributes: "type=text" } };
  const secretField: EnvironmentNode = { ref: "n3", secret: ["text"], attributes: { kind: "field", tag: "input", attributes: "type=password" } };
  const selectEl: EnvironmentNode = { ref: "n4", attributes: { kind: "select", tag: "select", options: ["One", "Two"] } };
  const checkEl: EnvironmentNode = { ref: "n5", attributes: { kind: "checkbox", tag: "input", attributes: "type=checkbox" } };
  const fileEl: EnvironmentNode = { ref: "n6", secret: ["files"], attributes: { kind: "file", tag: "input", attributes: "type=file" } };
  const listEl: EnvironmentNode = { ref: "n7", attributes: { kind: "list", tag: "ul" } };

  const mappedCases = [
    rec[WEB_AUTOMATION_EVENTS.elementClicked]!({ eventType: WEB_AUTOMATION_EVENTS.elementClicked, target: asTarget(btn) }),
    rec[WEB_AUTOMATION_EVENTS.elementInputChanged]!({ eventType: WEB_AUTOMATION_EVENTS.elementInputChanged, target: asTarget(textField), payload: { inputValue: "abc", submit: true } }),
    rec[WEB_AUTOMATION_EVENTS.elementInputChanged]!({ eventType: WEB_AUTOMATION_EVENTS.elementInputChanged, target: asTarget(secretField), payload: {} }),
    rec[WEB_AUTOMATION_EVENTS.elementInputChanged]!({ eventType: WEB_AUTOMATION_EVENTS.elementInputChanged, target: asTarget(textField), payload: { inputValue: "" } }),
    rec[WEB_AUTOMATION_EVENTS.elementChanged]!({ eventType: WEB_AUTOMATION_EVENTS.elementChanged, target: asTarget(selectEl), payload: { option: "Two" } }),
    rec[WEB_AUTOMATION_EVENTS.elementChanged]!({ eventType: WEB_AUTOMATION_EVENTS.elementChanged, target: asTarget(checkEl), payload: { checked: true } }),
    rec[WEB_AUTOMATION_EVENTS.elementChanged]!({ eventType: WEB_AUTOMATION_EVENTS.elementChanged, target: asTarget(fileEl), payload: { inputValue: "C:\\fakepath\\sample.txt" } }),
    rec[WEB_AUTOMATION_EVENTS.keyboardPressed]!({ eventType: WEB_AUTOMATION_EVENTS.keyboardPressed, target: asTarget(btn), payload: { key: "Enter" } }),
    rec[WEB_AUTOMATION_EVENTS.keyboardPressed]!({ eventType: WEB_AUTOMATION_EVENTS.keyboardPressed, payload: { key: " " } }),
    rec[WEB_AUTOMATION_EVENTS.scrollChanged]!({ eventType: WEB_AUTOMATION_EVENTS.scrollChanged, payload: { deltaY: 200 } }),
    rec[WEB_AUTOMATION_EVENTS.scrollChanged]!({ eventType: WEB_AUTOMATION_EVENTS.scrollChanged, target: asTarget(btn), payload: { direction: "into_view" } }),
    rec[WEB_AUTOMATION_EVENTS.pageNavigated]!({ eventType: WEB_AUTOMATION_EVENTS.pageNavigated, payload: { url: "https://example.test/p2", newTab: true } }),
    rec[WEB_AUTOMATION_EVENTS.tabStateChanged]!({ eventType: WEB_AUTOMATION_EVENTS.tabStateChanged, payload: { operation: "switch", url: "https://example.test/p2" } }),
    rec[WEB_AUTOMATION_EVENTS.dataExtractionDefined]!({ eventType: WEB_AUTOMATION_EVENTS.dataExtractionDefined, target: asTarget(listEl) })
  ];

  assert.deepEqual(
    mappedCases.map((entry) => entry?.action),
    ["click", "type", "type", "clear", "select", "check", "upload", "keypress", "keypress", "scroll", "scroll", "navigate", "tab", "read_list"]
  );

  for (const mapped of mappedCases) {
    assert.ok(mapped);
    const schema = webEnvironment.actions[mapped.action as keyof typeof webEnvironment.actions].params;
    assert.doesNotThrow(() => schema.parse(toSchemaCheckParams(mapped.params)));
  }

  // Upload never retains local fakepath strings
  assert.deepEqual(mappedCases[6]!.params.files, []);
  // Secret text field produces empty string placeholder for Core $state replacement
  assert.equal(mappedCases[2]!.params.text, "");

  // Wrapped environmentNode target also maps cleanly
  const wrappedClick = rec[WEB_AUTOMATION_EVENTS.elementClicked]!({
    eventType: WEB_AUTOMATION_EVENTS.elementClicked,
    target: { environmentNode: asTarget(btn) }
  });
  assert.equal(wrappedClick?.action, "click");
  assert.deepEqual(wrappedClick?.params.target, btn);

  // Negative/filtered cases return null
  assert.equal(rec[WEB_AUTOMATION_EVENTS.elementInputChanged]!({ eventType: WEB_AUTOMATION_EVENTS.elementInputChanged, target: asTarget(textField), payload: {} }), null);
  assert.equal(rec[WEB_AUTOMATION_EVENTS.elementChanged]!({ eventType: WEB_AUTOMATION_EVENTS.elementChanged, target: asTarget(fileEl), payload: { inputValue: "" } }), null);
  assert.equal(rec[WEB_AUTOMATION_EVENTS.keyboardPressed]!({ eventType: WEB_AUTOMATION_EVENTS.keyboardPressed, target: asTarget(selectEl), payload: { key: "ArrowDown" } }), null);
  assert.equal(rec[WEB_AUTOMATION_EVENTS.keyboardPressed]!({ eventType: WEB_AUTOMATION_EVENTS.keyboardPressed, target: asTarget(selectEl), payload: { key: "a" } }), null);
  assert.equal(rec[WEB_AUTOMATION_EVENTS.scrollChanged]!({ eventType: WEB_AUTOMATION_EVENTS.scrollChanged, payload: { direction: "into_view" } }), null);
  assert.equal(rec[WEB_AUTOMATION_EVENTS.pageNavigated]!({ eventType: WEB_AUTOMATION_EVENTS.pageNavigated, payload: { url: "about:blank" } }), null);
  assert.equal(rec[WEB_AUTOMATION_EVENTS.tabStateChanged]!({ eventType: WEB_AUTOMATION_EVENTS.tabStateChanged, payload: { operation: "unknown" } }), null);
});
