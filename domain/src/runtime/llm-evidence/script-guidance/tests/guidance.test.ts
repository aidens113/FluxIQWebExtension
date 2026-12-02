import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { assertAutomationStudioFlowScriptGuidance } from "fluxiq/automation";
import type { WebLlmEvidenceGateway } from "../../capture";
import { createWebAutomationLlmEvidenceRuntime } from "../../tools";
import { WEB_FLOW_SCRIPT_EXAMPLES } from "../../script-examples";
import { WEB_FLOW_SCRIPT_CONTROL_OPERATIONS, WEB_FLOW_SCRIPT_GUIDANCE } from "../index";

test("web guidance preserves the three frozen original operation paragraphs in order", () => {
  assert.equal(WEB_FLOW_SCRIPT_GUIDANCE.version, "web-guidance-1");
  assert.deepEqual(Object.keys(WEB_FLOW_SCRIPT_GUIDANCE).sort(), ["act", "version"]);
  assert.deepEqual(Object.keys(WEB_FLOW_SCRIPT_GUIDANCE.act!), ["controlOperations"]);
  assert.equal(WEB_FLOW_SCRIPT_GUIDANCE.act!.controlOperations, WEB_FLOW_SCRIPT_CONTROL_OPERATIONS);
  assert.equal(WEB_FLOW_SCRIPT_CONTROL_OPERATIONS.length, 3);
  assert.equal(createHash("sha256").update(JSON.stringify(WEB_FLOW_SCRIPT_CONTROL_OPERATIONS), "utf8").digest("hex"), "a018e68d494074a7c9eb859ca9689c6d39d2b1e208e45800b743b0b5b21d65da");
  const accepted = assertAutomationStudioFlowScriptGuidance(WEB_FLOW_SCRIPT_GUIDANCE, "web-automation");
  assert.deepEqual(accepted, WEB_FLOW_SCRIPT_GUIDANCE);
  assert.notEqual(accepted, WEB_FLOW_SCRIPT_GUIDANCE);
});

test("the actual web runtime supplies guidance independently of examples without gateway calls", () => {
  let executions = 0;
  const gateway: WebLlmEvidenceGateway = {
    eligibleSessionIds: () => [],
    executeAction: async () => {
      executions += 1;
      throw new Error("no gateway should execute");
    }
  };
  const runtime = createWebAutomationLlmEvidenceRuntime(gateway);
  assert.equal(runtime.flowScriptGuidance, WEB_FLOW_SCRIPT_GUIDANCE);
  assert.deepEqual(assertAutomationStudioFlowScriptGuidance(runtime.flowScriptGuidance, runtime.domainId), WEB_FLOW_SCRIPT_GUIDANCE);
  // Core's renderer of the act section went with its script format (t1114); what stays checkable here is
  // that the guidance is supplied apart from the examples, so the examples never carry the paragraphs.
  for (const paragraph of WEB_FLOW_SCRIPT_CONTROL_OPERATIONS) {
    assert.ok(!WEB_FLOW_SCRIPT_EXAMPLES.act!.join("\n").includes(paragraph));
  }
  assert.equal(executions, 0);
});
