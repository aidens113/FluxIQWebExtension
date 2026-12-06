import assert from "node:assert/strict";
import test from "node:test";
import type { JsonObject } from "fluxiq/core";
import { webAutomationActionFromGatewayCommand } from "../../../client";
import { webAutomationExtractListRequestValue } from "../read-request";
import { webAutomationRecordedExtraction } from "../recorded-definition";

const request = { item: "tr.order-line", fields: { sku: "td.sku", qty: "td.qty" } };

const definition = {
  form: "list",
  datasetId: "order-lines:4f1c9a",
  label: "Order lines",
  itemCount: 3,
  request,
  fieldLabels: { sku: "SKU", qty: "Quantity" }
};

function recorded(browserFrameId: number, url: string): JsonObject {
  return { kind: "data.extract", sequence: 3, url, title: "Checkout", eventTimestampMs: 1_100, browserFrameId, extraction: definition } as unknown as JsonObject;
}

function frameParameters(payload: JsonObject): JsonObject {
  const parsed = webAutomationRecordedExtraction(payload.extraction);
  const browserFrameId = typeof payload.browserFrameId === "number" ? payload.browserFrameId : undefined;
  const browserFrameUrlPath = browserFrameId !== undefined && browserFrameId > 0 && typeof payload.url === "string"
    ? new URL(payload.url).pathname
    : undefined;
  return {
    ...(parsed?.form === "list" ? { extractList: parsed.request as unknown as JsonObject } : {}),
    ...(browserFrameId !== undefined ? { browserFrameId } : {}),
    ...(browserFrameUrlPath !== undefined ? { browserFrameUrlPath } : {})
  };
}

test("a request is read when it names no frame", () => {
  assert.deepEqual(webAutomationExtractListRequestValue(request), request);
});

test("a request that names a frame is refused whole, rather than read against another document", () => {
  for (const key of ["frame", "frameId", "frameSelector", "frameUrlPath"]) {
    assert.equal(
      webAutomationExtractListRequestValue({ ...request, [key]: key === "frameId" ? 4 : "iframe#payment" }),
      undefined,
      `a request naming ${key} is not an extraction request`
    );
  }
  assert.equal(webAutomationExtractListRequestValue({ ...request, frameId: 0 }), undefined);
});

test("a recorded extraction replays into the frame it was recorded in, with no frame in its request", () => {
  const parameters = frameParameters(recorded(4, "http://127.0.0.1:5174/scenarios/iframe-checkout/payment?session=tok-123"));
  assert.deepEqual(parameters.extractList, request, "the node carries the request, and the request names no frame");
  assert.equal(parameters.browserFrameId, 4, "the recorded frame is on the node");
  assert.equal(parameters.browserFrameUrlPath, "/scenarios/iframe-checkout/payment", "and its document path, which finds the frame again after Chrome renumbers it");
  assert.equal(JSON.stringify(parameters).includes("session=tok-123"), false, "the pathname alone, so a frame's query carries no token into the node");

  const command = webAutomationActionFromGatewayCommand({ commandId: "command.order-lines", actionType: "web.dom.extract_list", parameters });
  assert.equal("status" in command, false, "the command is not rejected");
  if ("status" in command) return;
  assert.equal(command.frameId, 4, "the dispatched command is addressed to that frame");
  assert.equal(command.frameUrlPath, "/scenarios/iframe-checkout/payment");
  assert.deepEqual(command.extractList, request, "and the read it runs there is the one that was recorded");
});

test("a top-frame extraction names no path, and frame 0 survives as a frame", () => {
  const parameters = frameParameters(recorded(0, "http://127.0.0.1:5174/scenarios/iframe-checkout"));
  assert.equal(parameters.browserFrameId, 0);
  assert.equal(parameters.browserFrameUrlPath, undefined, "the top frame is never renumbered, so it needs no path");
  const command = webAutomationActionFromGatewayCommand({ commandId: "command.top", actionType: "web.dom.extract_list", parameters });
  assert.equal("status" in command ? undefined : command.frameId, 0, "frame 0 is the top frame, not an absent frame");
});
