import assert from "node:assert/strict";
import test from "node:test";
import { automationStudioHarnessOptionRegistry } from "fluxiq/automation";
import { createWebAutomationLlmEvidenceRuntime, webRunnableNodeIds } from "../..";

test("authoring and recovery omit look tools and refuse a direct registry dispatch bypass", async () => {
  let commands = 0;
  const runtime = createWebAutomationLlmEvidenceRuntime({ eligibleSessionIds: () => ["client"], executeAction: async () => {
    commands += 1;
    throw new Error("No browser command should run");
  } });
  assert.deepEqual(runtime.tools.map((tool) => tool.toolId), ["web.show_more"]);
  assert.ok(!runtime.runsNodes?.runnable?.includes("web.output.dom-capture_snapshot"));
  const registry = automationStudioHarnessOptionRegistry({ binding: runtime, nodeIds: webRunnableNodeIds() });
  const scope = { scope: { kind: "domain" as const, domainId: runtime.domainId }, stage: "gather" as const, allowSideEffectsWithoutPolicy: true };
  const loop = registry.evidenceLoopBinding({ projectId: "project", flowId: "flow" }, scope);
  for (const id of ["web.detect_repeating_structure", "web.describe_element", "core.full_page", "web.recovery.detect_repeating_structure", "web.recovery.describe_element"]) {
    assert.equal(loop.tools.some((tool) => tool.toolId === id), false);
    await assert.rejects(loop.executeTool({ callId: "model.call", toolId: id, value: {} }), /not offered/u);
  }
  const result = await loop.executeTool({ callId: "model.snapshot", toolId: "core.run_node", value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } }) as { resultCode?: string };
  assert.equal(result.resultCode, "web.look.retired");
  const openingBypass = await loop.executeTool({ callId: "model.empty.navigation", toolId: "web.recovery.navigate_in_scope", value: {} }) as { resultCode?: string };
  assert.equal(openingBypass.resultCode, "web.look.retired");
  assert.equal(commands, 0);
});
