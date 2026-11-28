import assert from "node:assert/strict";
import test from "node:test";
import { webAutomationActionDefinitions } from "../../../actions/schemas";
import { WEB_AUTOMATION_ACTION_SAFETY } from "../../../actions/safety";
import { webAutomationOutputNodeDefinitions, webAutomationOutputNodeId } from "../../definitions";
import { createWebAutomationOutputNodeImplementationBundle } from "../../native-runtime";
import { WEB_AUTOMATION_EXTRACT_VALUE_PORT } from "../../extract";

test("registered hierarchy node names a published target and exposes complete private root graphs on stable records port", () => {
  const definition = webAutomationOutputNodeDefinitions.find((node) => node.id === webAutomationOutputNodeId("web.dom.extract_hierarchy"))!;
  assert.ok(definition); 
  assert.equal(WEB_AUTOMATION_ACTION_SAFETY["web.dom.extract_hierarchy"], "safe");
  assert.ok(definition.parameters.some((parameter) => parameter.id === "target"));
  assert.equal(definition.parameters.find((parameter) => parameter.id === "selector")?.shownToModel, false);
  assert.equal(definition.parameters.some((parameter) => parameter.id === "extractList"), false);
  assert.deepEqual(definition.outputs.find((port) => port.id === "records"), { id: "records", label: "Root graphs", valueType: "array", role: "data", resultPath: "records" });
  assert.equal(definition.metadata?.countKind, "root_occurrences");
  assert.ok(webAutomationActionDefinitions.some((action) => action.actionType === "web.dom.extract_list"), "legacy authoring remains until generic graph expansion is runnable");
  assert.ok(createWebAutomationOutputNodeImplementationBundle().implementations["web.dom.extract_hierarchy"]);
  assert.equal(WEB_AUTOMATION_EXTRACT_VALUE_PORT.id, "value"); 
  assert.equal(WEB_AUTOMATION_EXTRACT_VALUE_PORT.resultPath, "records.0.value");
});
