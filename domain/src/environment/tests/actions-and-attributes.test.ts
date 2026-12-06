import assert from "node:assert/strict";
import { test } from "node:test";
import { defineEnvironment, EnvironmentDefinitionError } from "@fluxiq/contracts/environment-nodes";
import {
  environmentNodeRules,
  scoreEnvironmentNode
} from "fluxiq/automation";
import { WEB_AUTOMATION_DOMAIN_ID } from "../../constants";
import { webEnvironment } from "../index";
import type { WebLayerFlags } from "../index";

test("consequences and read contracts are declared accurately on webEnvironment actions", () => {
  assert.equal(webEnvironment.actions.click.consequences, "declared");
  assert.equal(webEnvironment.actions.keypress.consequences, "declared");
  assert.equal(webEnvironment.actions.dialog.consequences, "declared");
  assert.deepEqual(webEnvironment.actions.type.consequences, { declaredWhen: "submit" });

  assert.equal(webEnvironment.actions.read.offeredOn, "shown");
  assert.deepEqual(webEnvironment.actions.read.reads, ["text", "value", "link"]);

  assert.equal("offeredOn" in webEnvironment.actions.read_list, false);
  assert.equal("reads" in webEnvironment.actions.read_list, false);
});

test("Core defineEnvironment rejects invalid offeredOn or reads declarations", () => {
  assert.throws(
    () =>
      defineEnvironment({
        ...webEnvironment,
        id: WEB_AUTOMATION_DOMAIN_ID,
        actions: {
          ...webEnvironment.actions,
          click: { ...webEnvironment.actions.click, offeredOn: "shown" }
        }
      }),
    EnvironmentDefinitionError
  );

  assert.throws(
    () =>
      defineEnvironment({
        ...webEnvironment,
        id: WEB_AUTOMATION_DOMAIN_ID,
        actions: {
          ...webEnvironment.actions,
          read: { ...webEnvironment.actions.read, reads: ["undeclared_attribute"] }
        }
      }),
    EnvironmentDefinitionError
  );
});

test("chosen and passive state attributes carry state markers without weights or idFrom membership", () => {
  const chosenNames = ["checked", "selected", "pressed", "current", "marked"] as const;
  const passiveStateNames = [
    "unchecked",
    "open",
    "closed",
    "disabled",
    "required",
    "readonly",
    "invalid",
    "focused",
    "value",
    "options",
    "covered",
    "covers"
  ] as const;
  const idFromSet = new Set<string>(webEnvironment.identity.idFrom);

  for (const name of chosenNames) {
    const decl = webEnvironment.attributes[name];
    assert.ok(decl, `missing chosen attribute ${name}`);
    assert.equal(decl.state, "chosen");
    assert.equal(decl.weight ?? 0, 0);
    assert.equal(idFromSet.has(name), false);
  }

  for (const name of passiveStateNames) {
    const decl = webEnvironment.attributes[name];
    assert.ok(decl, `missing state attribute ${name}`);
    assert.equal(decl.state, true);
    assert.equal(decl.weight ?? 0, 0);
    assert.equal(idFromSet.has(name), false);
  }

  assert.deepEqual(webEnvironment.attributes.coveredBy, { showToModel: true, modelFormat: "node" });
});

test("Core defineEnvironment rejects putting weight or idFrom on any state attribute", () => {
  assert.throws(
    () =>
      defineEnvironment({
        ...webEnvironment,
        attributes: {
          ...webEnvironment.attributes,
          checked: { state: "chosen", weight: 5, compare: "exact", showToModel: true }
        }
      }),
    EnvironmentDefinitionError
  );

  assert.throws(
    () =>
      defineEnvironment({
        ...webEnvironment,
        identity: {
          ...webEnvironment.identity,
          idFrom: [...webEnvironment.identity.idFrom, "checked"]
        }
      }),
    EnvironmentDefinitionError
  );
});

test("G24 layer flags are hidden client attributes typed by WebLayerFlags", () => {
  const layerFlags: WebLayerFlags = { wayOut: true, offer: false };
  assert.equal(layerFlags.wayOut, true);
  assert.equal(webEnvironment.attributes.wayOut?.showToModel, false);
  assert.equal(webEnvironment.attributes.offer?.showToModel, false);
  assert.equal(webEnvironment.attributes.wayOut?.weight ?? 0, 0);
  assert.equal(webEnvironment.attributes.offer?.weight ?? 0, 0);
});

test("G28 stableName preserves identity score when visible label carries changing counts", () => {
  assert.deepEqual(webEnvironment.attributes.stableName, {
    weight: 20,
    compare: "text",
    showToModel: false
  });

  const rules = environmentNodeRules(webEnvironment);
  const savedWithStable = {
    attributes: { kind: "button", text: "Queue (3)", stableName: "Queue", role: "button", tag: "button" }
  };
  const liveChangedCount = {
    attributes: { kind: "button", text: "Queue (14)", stableName: "Queue", role: "button", tag: "button" }
  };
  const liveMissingStable = {
    attributes: { kind: "button", text: "Queue (14)", role: "button", tag: "button" }
  };

  const scoreWithStable = scoreEnvironmentNode(rules, savedWithStable, liveChangedCount);
  const scoreWithoutStable = scoreEnvironmentNode(rules, savedWithStable, liveMissingStable);
  assert.ok(
    scoreWithStable.normalizedScore > scoreWithoutStable.normalizedScore,
    `expected stableName normalizedScore (${scoreWithStable.normalizedScore}) > missing (${scoreWithoutStable.normalizedScore})`
  );
});
