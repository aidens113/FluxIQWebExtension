import assert from "node:assert/strict";
import test from "node:test";
import { parseAutomationStudioFailureRecord } from "fluxiq/automation";
import { WEB_AUTOMATION_DOMAIN_ID } from "../../../constants";
import { webEnvironment } from "../../../environment";
import { WEB_AUTOMATION_ENVIRONMENT_ACTIONS_CAPABILITY, webAutomationClientCapabilities } from "../../capabilities";
import { executeActionMessage } from "../../execute-action-message";
import { createWebAutomationRecordingEvent, webAutomationActionFromGatewayCommand } from "../../gateway-mapping";
import {
  createWebAutomationEnvironmentViewUpdate,
  parseEnvironmentRef,
  WEB_AUTOMATION_ENVIRONMENT_ACTION_TYPES,
  WEB_AUTOMATION_ENVIRONMENT_VIEW_INPUT_ID
} from "../index";

test("webAutomationClientCapabilities declares web-automation.actions with every webEnvironment action", () => {
  const cap = webAutomationClientCapabilities.find((entry) => entry.id === "web-automation.actions");
  assert.deepEqual(cap, WEB_AUTOMATION_ENVIRONMENT_ACTIONS_CAPABILITY);
  const expectedActions = Object.keys(webEnvironment.actions).map((name) => `${WEB_AUTOMATION_DOMAIN_ID}.${name}`);
  assert.deepEqual(cap?.actionTypes, expectedActions);
  assert.deepEqual(WEB_AUTOMATION_ENVIRONMENT_ACTION_TYPES, expectedActions);
  assert.equal(cap?.metadata?.answersReconcile, true);
});

test("parseEnvironmentRef parses valid <frameId>:<token> refs and refuses malformed ones", () => {
  assert.deepEqual(parseEnvironmentRef("0:n1"), { frameId: 0, token: "n1" });
  assert.deepEqual(parseEnvironmentRef("12:row:3"), { frameId: 12, token: "row:3" });
  for (const bad of ["", "0:", ":tok", "01:tok", "-1:tok", "abc:tok", "no-colon", 42, null, undefined]) {
    assert.equal(parseEnvironmentRef(bad), undefined, String(bad));
  }
});

test("createWebAutomationEnvironmentViewUpdate sends web-automation.view state_update with secrets stripped", () => {
  const update = createWebAutomationEnvironmentViewUpdate({
    settled: true,
    context: { url: "https://shop.example/" },
    nodes: [{ ref: "0:pw", attributes: { label: "Password", value: "s3cr3t" }, secret: ["value"], actions: ["type"] }]
  });
  assert.deepEqual(update.metadata, { domainId: "web-automation", inputId: WEB_AUTOMATION_ENVIRONMENT_VIEW_INPUT_ID });
  assert.equal(JSON.stringify(update).includes("s3cr3t"), false);
  const view = update.state?.view as { settled?: boolean; nodes?: Array<{ ref: string; attributes: Record<string, unknown> }> };
  assert.equal(view.settled, true);
  assert.equal("value" in (view.nodes?.[0]?.attributes ?? {}), false);
});

test("webAutomationActionFromGatewayCommand maps web-automation.<action> commands for worker and frame-routed DOM actions", () => {
  const clicked = webAutomationActionFromGatewayCommand({
    commandId: "cmd-1",
    actionType: "web-automation.click",
    target: { ref: "4:btn-9" },
    parameters: { target: "4:btn-9" }
  });
  assert.equal("status" in clicked, false);
  if ("status" in clicked) return;
  assert.equal(clicked.actionType, "web-automation.click");
  assert.equal(clicked.frameId, 4);
  assert.deepEqual(clicked.target, { ref: "4:btn-9" });
  assert.deepEqual(executeActionMessage(clicked, undefined), { type: "executeAction", action: clicked, frameId: 4, topFrameOnly: false });

  const nav = webAutomationActionFromGatewayCommand({
    commandId: "cmd-2",
    actionType: "web-automation.navigate",
    parameters: { url: "https://shop.example/orders", new_tab: true }
  });
  assert.equal("status" in nav, false);
  if (!("status" in nav)) {
    assert.equal(nav.url, "https://shop.example/orders");
    assert.equal(nav.newTab, true);
  }

  const switched = webAutomationActionFromGatewayCommand({
    commandId: "cmd-3",
    actionType: "web-automation.tab",
    parameters: { operation: "switch", url: "/orders" }
  });
  assert.equal("status" in switched, false);
  if (!("status" in switched)) assert.deepEqual(switched.tab, { operation: "switch", urlPath: "/orders" });

  const nextPage = webAutomationActionFromGatewayCommand({
    commandId: "cmd-4",
    actionType: "web-automation.next_page",
    target: { ref: "0:list-1" },
    parameters: { list: "0:list-1", control: "2:next-1" }
  });
  assert.equal("status" in nextPage, false);
  if (!("status" in nextPage)) {
    assert.equal(nextPage.frameId, 2);
    assert.deepEqual(nextPage.target, { ref: "2:next-1" });
  }
});

test("malformed web-automation.<action> commands are refused before acting with effect: unacted", () => {
  const badRef = webAutomationActionFromGatewayCommand({
    commandId: "cmd-bad-ref",
    actionType: "web-automation.click",
    target: { ref: "not-a-ref" },
    parameters: { target: "not-a-ref" }
  });
  assert.equal("status" in badRef && badRef.status === "rejected", true);
  if ("failure" in badRef) {
    assert.equal(badRef.failure.code, "web.action.invalid_parameter");
    assert.equal(badRef.failure.effect, "unacted");
    assert.deepEqual(parseAutomationStudioFailureRecord(badRef.failure), badRef.failure);
  }

  const badTab = webAutomationActionFromGatewayCommand({
    commandId: "cmd-bad-tab",
    actionType: "web-automation.tab",
    parameters: { operation: "reload" }
  });
  assert.equal("status" in badTab && badTab.status === "rejected", true);
  if ("failure" in badTab) assert.equal(badTab.failure.effect, "unacted");
});

test("createWebAutomationRecordingEvent forwards sanitized environmentNode on target", () => {
  const event = createWebAutomationRecordingEvent({
    kind: "dom.click",
    sequence: 1,
    url: "https://shop.example/",
    title: "Shop",
    eventTimestampMs: 100,
    environmentNode: { ref: "0:btn", attributes: { text: "Pay", value: "card-secret" }, secret: ["value"], actions: ["click"] }
  }, { tabId: 2, frameId: 0 });
  assert.equal(event.domainId, "web-automation");
  assert.equal(JSON.stringify(event).includes("card-secret"), false);
  assert.deepEqual(event.target, { ref: "0:btn", attributes: { text: "Pay" }, secret: ["value"], actions: ["click"] });
});

test("webAutomationActionFromGatewayCommand accepts multi-field read and back commands and validates field refs", () => {
  const multiRead = webAutomationActionFromGatewayCommand({
    commandId: "cmd-multi-read",
    actionType: "web-automation.read",
    parameters: {
      fields: [
        { name: "title", target: "0:h1" },
        { name: "stars", fallback: "0" }
      ]
    }
  });
  assert.equal("actionType" in multiRead && multiRead.actionType, "web-automation.read");
  if (!("status" in multiRead)) assert.equal(multiRead.frameId, 0);

  const recordRead = webAutomationActionFromGatewayCommand({
    commandId: "cmd-rec-read",
    actionType: "web-automation.read",
    parameters: {
      fields: {
        title: "2:h1",
        summary: { fallback: "n/a" }
      }
    }
  });
  assert.equal("actionType" in recordRead && recordRead.actionType, "web-automation.read");
  if (!("status" in recordRead)) assert.equal(recordRead.frameId, 2);

  const backCmd = webAutomationActionFromGatewayCommand({
    commandId: "cmd-back",
    actionType: "web-automation.back",
    parameters: {}
  });
  assert.equal("actionType" in backCmd && backCmd.actionType, "web-automation.back");

  const badFieldRef = webAutomationActionFromGatewayCommand({
    commandId: "cmd-bad-field",
    actionType: "web-automation.read",
    parameters: { fields: [{ name: "title", target: "not-a-ref" }] }
  });
  assert.equal("status" in badFieldRef && badFieldRef.status === "rejected", true);
});
