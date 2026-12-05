import assert from "node:assert/strict";
import test from "node:test";
import type { ClientGatewayDatasetCaptureAck, ClientGatewayDatasetCaptureRequest } from "@fluxiq/contracts/client-gateway";
import { ACT_MARK_MESSAGE } from "../../shared/act-mark-message";
import { ACTION_PROGRESS_MESSAGE } from "../../shared/action-progress";
import { CONTENT_DATASET_CAPTURE } from "../../shared/dataset-capture";
import { PAGE_MOVE_MARK_MESSAGE } from "../../shared/extraction-continuation";
import { PAGE_LOAD_PACE_MESSAGE } from "../../shared/protocol";
import { DatasetCaptureCommands } from "../connection/dataset-capture";
import { isDedicatedRuntimeMessage } from "../dedicated-runtime-message";

test("dedicated runtime messages are yielded by the general background listener", () => {
  for (const type of [CONTENT_DATASET_CAPTURE, PAGE_LOAD_PACE_MESSAGE, ACTION_PROGRESS_MESSAGE, ACT_MARK_MESSAGE, PAGE_MOVE_MARK_MESSAGE]) {
    assert.equal(isDedicatedRuntimeMessage({ type }), true);
  }
  assert.equal(isDedicatedRuntimeMessage({ type: "fluxiq.getStatus" }), false);
  assert.equal(isDedicatedRuntimeMessage(null), false);
  assert.equal(isDedicatedRuntimeMessage("string"), false);
});

test("general listener before DatasetCaptureCommands lets async server.dataset_capture_ack win sendResponse", async () => {
  type Listener = (message: unknown, sender: chrome.runtime.MessageSender, respond: (value: unknown) => void) => boolean | void;
  const listeners: Listener[] = [];
  const events = {
    addListener(listener: Listener) { listeners.push(listener); },
    removeListener(listener: Listener) {
      const index = listeners.indexOf(listener);
      if (index >= 0) listeners.splice(index, 1);
    }
  };
  // Register the general background listener first, just like apps/extension/src/background/index.ts at startup.
  events.addListener((message, _sender, sendResponse) => {
    if (isDedicatedRuntimeMessage(message)) return false;
    void Promise.resolve({ ok: false, error: "Unknown FluxIQ extension message." }).then(sendResponse);
    return true;
  });

  const sent: ClientGatewayDatasetCaptureRequest[] = [];
  const captures = new DatasetCaptureCommands({
    sessionId: () => "session.one",
    send: async (request) => { sent.push(request); },
    extensionId: () => "ext.one",
    events,
    token: () => "token.one"
  });
  const grant = { version: 1 as const, datasetId: "dataset.one", sourceKey: "dataset.one", chunkBytes: 65_536, required: true };
  captures.begin("cmd.one", grant);
  captures.dispatched("cmd.one", { tabId: 7, frameId: 0, documentId: "doc.one" });

  // Chrome delivers only the first sendResponse call across all registered listeners.
  const firstResponse = new Promise<unknown>((resolve) => {
    let settled = false;
    const respond = (value: unknown) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const message = {
      type: CONTENT_DATASET_CAPTURE,
      token: "token.one",
      request: {
        requestId: "req.1",
        commandId: "cmd.one",
        operation: "begin" as const,
        input: { datasetId: grant.datasetId, sourceKey: grant.sourceKey, schemaKey: "web.hierarchy.v1", mediaType: "application/json" as const }
      }
    };
    const sender = { id: "ext.one", tab: { id: 7 }, frameId: 0, documentId: "doc.one" } as chrome.runtime.MessageSender;
    for (const listener of [...listeners]) listener(message, sender, respond);
  });

  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(sent.length, 1);
  const ack: ClientGatewayDatasetCaptureAck = {
    requestId: "req.1",
    commandId: "cmd.one",
    operation: "begin",
    ok: true,
    result: { version: 1, captureId: "capture.1", datasetId: grant.datasetId }
  };
  captures.acknowledged(ack);
  assert.deepEqual(await firstResponse, ack);
  captures.end("cmd.one");
});
