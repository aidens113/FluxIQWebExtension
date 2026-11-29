import assert from "node:assert/strict";
import test from "node:test";
import { webAutomationHierarchyNodeValue } from "../index";

test("unreadable source properties fail explicitly without exposing their error text", () => {
  const unreadable = Object.defineProperty({}, "id", { get: () => { throw new Error("private source sentinel"); } });
  assert.throws(() => webAutomationHierarchyNodeValue(unreadable), { message: "source.hierarchy_node_unreadable" });
});

test("preserves large raw strings, namespace/attribute order and independent safe state", () => {
  const value = "a🙂\u0000".repeat(30_000);
  const node = { id: 0, kind: "element", namespace: "urn:original", name: "original:tag", attributes: [{ namespace: "urn:attribute", name: "data:value", value }, { namespace: null, name: "class", value: " a   b " }], children: [1, 2, 3], state: { value, checked: true, selectedIndex: -1 }, shadow: { status: "not_observable" } };
  const parsed = webAutomationHierarchyNodeValue(node);
  assert.deepEqual(parsed, node);
  node.attributes[0]!.value = "changed";
  assert.equal(parsed?.kind === "element" && parsed.attributes[0]?.value, value);
});

test("refuses malformed IDs, sparse relationships, unknown keys and invalid boundary/state shapes", () => {
  const base = { id: 0, kind: "element", namespace: null, name: "DIV", attributes: [], children: [], shadow: { status: "not_observable" } };
  for (const invalid of [{ ...base, id: -1 }, { ...base, children: new Array(2) }, { ...base, leaked: "unrecognized field" }, { ...base, shadow: { status: "closed", rootId: 1 } }, { ...base, state: { value: { invalid: true } } }, { ...base, frame: { status: "accessible" } }, { ...base, assigned: [-1] }]) assert.equal(webAutomationHierarchyNodeValue(invalid), undefined);
  for (const node of [{ id: 1, kind: "text", value: " text " }, { id: 2, kind: "excluded", reason: "sensitive" }, { id: 3, kind: "unavailable", nodeType: 99, reason: "unsupported_node" }, { id: 4, kind: "document", children: [0] }]) assert.deepEqual(webAutomationHierarchyNodeValue(node), node);
});
