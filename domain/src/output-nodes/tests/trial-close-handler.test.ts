// A layer a trial closed became Core's handler at the next submission (P6, CC7, t799): the handler pressed
// this domain's click with the `controlRef` the client reported for the way out, and Core checked the
// whole plan against this domain's nodes and their parameter contracts. Core's lowering of explored
// layers into handlers left with candidate authoring (t1114); what remains here is the check with this
// domain's nodes: the click run with the `controlRef` itself as its parameters (`{ selector, element }`,
// as the domain resolved them) is a valid step. The form `{ target: controlRef }` lacks the `selector`
// only resolution fills and was refused (t799 headed proof).

import assert from "node:assert/strict";
import test from "node:test";
import { validateAutomationStudioFlowBootstrapPlan, type AutomationStudioFlowBootstrapPlan } from "fluxiq/automation";
import { AutomationStudioNodeRegistry } from "fluxiq/components/automation";
import type { JsonObject } from "fluxiq/core";
import { WEB_AUTOMATION_DOMAIN_ID } from "../../constants";
import { webAutomationOutputNodeDefinitions, webAutomationOutputNodeId } from "../definitions";
import { WEB_AUTOMATION_RUNTIME_CAPABILITIES, WEB_AUTOMATION_RUNTIME_PERMISSIONS } from "../native-runtime";
import { webAutomationOutputNodeParameterContracts } from "../parameter-contracts";

const CLICK = webAutomationOutputNodeId("web.dom.click");
const resolution = { scope: { kind: "domain" as const, domainId: WEB_AUTOMATION_DOMAIN_ID }, runtimeCapabilities: WEB_AUTOMATION_RUNTIME_CAPABILITIES, permissions: WEB_AUTOMATION_RUNTIME_PERMISSIONS };
const NAME = "Join the reading club";
/** The client's durable target for the offer's close control (`interference/obstruction/`), as the cleared layer carries it. */
const CONTROL_REF: JsonObject = {
  selector: "div[role=\"dialog\"] button.close",
  element: { tagName: "button", selector: "div[role=\"dialog\"] button.close", accessibleName: "Close", role: "button", context: { dialog: NAME } }
};

function registry(): AutomationStudioNodeRegistry {
  const value = new AutomationStudioNodeRegistry();
  for (const definition of webAutomationOutputNodeDefinitions) value.register(definition);
  for (const [nodeId, contract] of Object.entries(webAutomationOutputNodeParameterContracts)) value.bindParameterContract(nodeId, contract);
  return value;
}

function plan(nodes: AutomationStudioFlowBootstrapPlan["subflows"][number]["nodes"]): AutomationStudioFlowBootstrapPlan {
  return { schemaVersion: "0.1", router: { name: "Borrow", rules: [], fallback: { kind: "subflow", targetSubflowKey: "primary" } }, subflows: [{ key: "primary", name: "Primary", role: "primary", nodes, edges: [] }] };
}

const version = webAutomationOutputNodeDefinitions.find((candidate) => candidate.id === CLICK)!.version;

test("a click run with the reported controlRef as its parameters passes Core's check of the plan", () => {
  const result = validateAutomationStudioFlowBootstrapPlan({ plan: plan([{ key: "close", definitionId: CLICK, definitionVersion: version, parameters: CONTROL_REF, outputActionId: "web.dom.click", consequences: [] }]), registry: registry(), resolution });
  assert.equal(result.ok, true, JSON.stringify(result.issues));
});

