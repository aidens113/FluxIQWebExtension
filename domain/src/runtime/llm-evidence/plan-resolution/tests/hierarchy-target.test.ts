import assert from "node:assert/strict";
import test from "node:test";
import { createWebAutomationLlmEvidenceRuntime } from "../../tools";
import { webAutomationOutputNodeId } from "../../../../output-nodes";
import { WEB_LLM_RUN_NODE_TOOL_ID } from "../../vocabulary";
import { webPlanReadIdentity } from "../read-identity";

test("hierarchy authoring resolves a published container handle to private fingerprint and marks its changing words as data", async () => {
  const container = { selector: "#orders", tagName: "section", id: "orders", accessibleName: "Orders", visibleText: "Order one and order two", attributes: { id: "orders", "aria-label": "Orders" } };
  const runtime = createWebAutomationLlmEvidenceRuntime({ eligibleSessionIds: () => ["session"], executeAction: async () => ({ status: "succeeded", payload: { snapshot: { url: "https://example.test/orders", title: "Orders", interactiveElements: [container] } } }) });
  const scope = { projectId: "project", flowId: "flow" };
  const shown = await runtime.executeTool({ ...scope, callId: "look", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } });
  assert.doesNotMatch(JSON.stringify(shown.evidence), /#orders/u);
  const resolved = await runtime.resolvePlanNodeParameters({ ...scope, nodeDefinitionId: webAutomationOutputNodeId("web.dom.extract_hierarchy"), parameters: { target: { handle: "t1" } }, declaredConsequences: [] });
  assert.equal(resolved.status, "resolved", JSON.stringify(resolved));
  if (resolved.status !== "resolved") return;
  assert.equal(resolved.parameters.selector, "#orders");
  assert.equal((resolved.parameters.element as { readsWords?: boolean }).readsWords, true);
  assert.equal(resolved.parameters.extractList, undefined);
  assert.deepEqual(webPlanReadIdentity(webAutomationOutputNodeId("web.dom.extract_hierarchy"), {}, container), { ...container, readsWords: true });
});
