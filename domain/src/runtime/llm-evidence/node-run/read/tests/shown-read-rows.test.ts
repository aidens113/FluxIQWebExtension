// t1122: a read shows the model the rows it returns, while they fit the model-view token allowance, and the
// shown-address rule counts exactly those rows (user, 2026-11-28: "we can cap it by tokens before collapsing a
// list", "Preview limits never limit captured data"). Since t1106 a read showed counts only, so an address only a row
// held was refused as one the model made up (`../../tests/press-raw-read.test.ts`, before t1122).

import assert from "node:assert/strict";
import test from "node:test";
import { automationStudioDatasetCaptureData } from "fluxiq/automation";
import type { JsonObject, JsonValue } from "fluxiq/core";
import { WEB_LLM_RUN_NODE_TOOL_ID, type WebLlmEvidenceGateway } from "../../..";
import { CAPTURED_DETECTIONS } from "../../../structure/tests/captured-detections";
import { createCapturedRuntimeFixture } from "../../tests/capture-fixture";

const CATALOG = CAPTURED_DETECTIONS["product-catalog-largest"];
const ORIGIN = new URL(CATALOG.url).origin;
const PROJECT = { projectId: "project.rows", flowId: "flow.rows" };
const ROWS = Array.from({ length: 40 }, (_unused, index) => ({ name: `Lantern model ${index + 1}`, url: `${ORIGIN}/items/lantern-${index + 1}` }));
const NAVIGATE = "web.output.browser-navigate";

function catalog(): { gateway: WebLlmEvidenceGateway; reads: JsonObject[] } {
  const reads: JsonObject[] = [];
  const gateway: WebLlmEvidenceGateway = {
    eligibleSessionIds: () => ["session.one"],
    structureDetectionSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      if (command.actionType === "web.dom.extract_list") {
        reads.push(command.parameters);
        return { status: "succeeded", payload: { extracted: ROWS, extraction: { recordCount: ROWS.length, pagesRead: 1, truncated: false, missingFields: [], fieldNames: ["name", "url"] } } };
      }
      if (command.actionType !== "web.dom.capture_snapshot") return { status: "succeeded" };
      return { status: "succeeded", payload: { snapshot: { url: CATALOG.url, title: CATALOG.title, interactiveElements: [] }, structure: structuredClone(CATALOG.structure) as JsonValue } };
    }
  };
  return { gateway, reads };
}

async function readAll(tokenAllowance?: number) {
  const site = catalog();
  const runtime = createCapturedRuntimeFixture(site.gateway, undefined, undefined, tokenAllowance === undefined ? {} : { tokenAllowance });
  const call = (callId: string, node: string, parameters: JsonObject) => runtime.executeTool({ ...PROJECT, callId, toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node, parameters, consequences: [] } });
  const read = await call("call.read", "web.output.dom-extract_list", { extractList: { fields: { name: "product-name", url: "product-link" } } });
  assert.equal(read.resultCode, "web.inspect.succeeded", JSON.stringify(read.evidence).slice(0, 400));
  return { read, preview: ((read.evidence as JsonObject).read as JsonObject).preview as JsonObject, call };
}

test("a read whose rows fit the allowance shows every row it returns, and their addresses are ones the model was shown", async () => {
  const { read, preview, call } = await readAll();
  assert.equal(preview.sampledCount, 40);
  assert.equal(preview.omittedCount, 0);
  assert.deepEqual(preview.values, ROWS);
  assert.equal(preview.note, undefined, "nothing was left out, so nothing needs saying");
  assert.equal((preview.estimate as JsonObject).method, "core:utf8-bytes/3 (estimate)");
  assert.ok(((preview.estimate as JsonObject).estimatedTokens as number) <= ((preview.estimate as JsonObject).allowanceEstimatedTokens as number));
  assert.equal(automationStudioDatasetCaptureData.of(read.evidence) === undefined, true, "the model's view carries no private capture");
  assert.equal((await call("call.last", NAVIGATE, { url: ROWS[39]!.url })).resultCode, "web.action.succeeded");
});

test("rows past the allowance are counted, never shown, and an address only an unshown row holds is still refused", async () => {
  const { read, preview, call } = await readAll(200);
  const shown = preview.sampledCount as number;
  assert.ok(shown > 0 && shown < ROWS.length, `some rows shown, not all: ${shown}`);
  assert.equal(preview.omittedCount, ROWS.length - shown);
  assert.deepEqual(preview.values, ROWS.slice(0, shown), "the leading rows, whole, in order");
  assert.ok(((preview.estimate as JsonObject).estimatedTokens as number) <= 200, "the shown rows fit the allowance");
  assert.match(String(preview.note), new RegExp(`first ${shown} of the 40 rows`, "u"));
  assert.match(String(preview.note), /estimated 200-token allowance/u, "the allowance is named as an estimate");
  assert.equal(JSON.stringify(read.evidence).includes(ROWS[39]!.name), false, "a row past the allowance never reaches the model");
  // The capture behind the read still holds every row: only the model's view is bounded.
  assert.equal(automationStudioDatasetCaptureData.of(read)?.records.length, ROWS.length);
  assert.equal((await call("call.first", NAVIGATE, { url: ROWS[0]!.url })).resultCode, "web.action.succeeded");
  assert.equal((await call("call.last", NAVIGATE, { url: ROWS[39]!.url })).resultCode, "web.action.rejected.address_not_shown");
});
