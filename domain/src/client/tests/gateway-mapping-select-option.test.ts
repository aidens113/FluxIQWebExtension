import assert from "node:assert/strict";
import test from "node:test";
import type { JsonObject } from "fluxiq/core";
import { webEnvironment } from "../../environment";
import { webAutomationActionFromGatewayCommand } from "../gateway-mapping";

const send = (parameters: JsonObject) => webAutomationActionFromGatewayCommand({
  commandId: "sort_price", actionType: "web.dom.select", target: { selector: "#sort" }, parameters: { selector: "#sort", ...parameters }
}) as { status?: string; failure?: { code?: string; actual?: string }; message?: string };

const RECORDED = [
  ["0014: label beside the target", { label: "Price low to high" }],
  ["0026: option with no by", { option: { label: "Price low to high" } }]
] as const;

for (const [name, parameters] of RECORDED) {
  test(`${name} is refused at once as an invalid parameter`, () => {
    const refused = send(parameters);
    assert.equal(refused.status, "rejected");
    assert.equal(refused.failure?.code, "web.action.invalid_parameter");
  });
}

test("a select that names its option by either readable form is dispatched, an empty value included", () => {
  for (const parameters of [{ value: "Price low to high" }, { value: "" }, { option: { by: "label", label: "Price low to high" } }, { option: { by: "index", index: 0 } }]) {
    assert.equal(send(parameters as JsonObject).status, undefined, JSON.stringify(parameters));
  }
});

test("only a select is refused for naming no option", () => {
  const click = webAutomationActionFromGatewayCommand({ commandId: "c", actionType: "web.dom.click", target: { selector: "#go" }, parameters: { selector: "#go" } });
  assert.equal((click as { status?: string }).status, undefined);
});

test("webEnvironment select action declares choice target and option parameters", () => {
  assert.ok(webEnvironment.actions.select);
  assert.deepEqual(Object.keys(webEnvironment.actions.select.params.shape).sort(), ["option", "target"]);
});
