import assert from "node:assert/strict";
import test from "node:test";
import type { ClientGatewayDatasetCaptureAck, ClientGatewayDatasetCaptureRequest } from "@fluxiq/contracts/client-gateway";
import { createContentDatasetCaptureWriter, contentDatasetCapture, withContentDatasetCapture } from "..";

const grant = { version: 1 as const, datasetId: "command.one", sourceKey: "command.one", chunkBytes: 65_536, required: true };
const begin = { datasetId: grant.datasetId, sourceKey: grant.sourceKey, mediaType: "application/json" as const, schemaKey: "synthetic.v1" };
const chunk = { captureId: "capture.one", sequence: 0, recordIndex: 0, partIndex: 0, finalPart: true, bytesBase64: "c2FmZQ==", digest: "0".repeat(64) };

test("the content writer awaits matching acknowledgements and applies sequential backpressure", async () => {
  const sent: ClientGatewayDatasetCaptureRequest[] = [];
  const replies: Array<(ack: ClientGatewayDatasetCaptureAck) => void> = [];
  let requestId = 0;
  const writer = createContentDatasetCaptureWriter({ commandId: "command.one", grant, requestId: () => `request.${++requestId}`, send: async (request) => {
    sent.push(request);
    return new Promise((resolve) => replies.push(resolve));
  } });
  const opening = writer.begin(begin);
  await Promise.resolve();
  replies.shift()!({ requestId: "request.1", commandId: "command.one", operation: "begin", ok: true, result: { version: 1, captureId: "capture.one", datasetId: grant.datasetId } });
  assert.equal((await opening).captureId, "capture.one");
  const one = writer.append(chunk);
  const two = writer.append({ ...chunk, sequence: 1, recordIndex: 1 });
  await Promise.resolve();
  assert.deepEqual(sent.map((request) => request.operation), ["begin", "append"]);
  replies.shift()!({ requestId: "request.2", commandId: "command.one", operation: "append", ok: true, result: { nextSequence: 1 } });
  await one;
  await Promise.resolve();
  assert.equal(sent.length, 3);
  replies.shift()!({ requestId: "request.3", commandId: "command.one", operation: "append", ok: true, result: { nextSequence: 2 } });
  await two;
});

test("foreign acknowledgements, changed server names and failed storage never become successful writes", async () => {
  const writer = createContentDatasetCaptureWriter({ commandId: "command.one", grant, requestId: () => "request.one", send: async () => ({ requestId: "request.other", commandId: "command.one", operation: "begin", ok: true, result: { version: 1, captureId: "capture.one", datasetId: grant.datasetId } }) });
  await assert.rejects(writer.begin(begin), /invalid_acknowledgement/u);
  await assert.rejects(writer.begin({ ...begin, datasetId: "forged" }), /not_authorized/u);
  const failed = createContentDatasetCaptureWriter({ commandId: "command.one", grant, requestId: () => "request.one", send: async (request) => ({ requestId: request.requestId, commandId: request.commandId, operation: request.operation, ok: false, code: "capture.storage_failed" }) });
  await assert.rejects(failed.append(chunk), /capture.storage_failed/u);
  await assert.rejects(failed.append({ ...chunk, bytesBase64: "a".repeat(90_000) }), /invalid_chunk/u);
});

test("only the addressed active command exposes a writer and a thrown action cleans its registry entry", async () => {
  assert.equal(contentDatasetCapture("command.one"), undefined);
  await assert.rejects(withContentDatasetCapture("command.one", { grant, token: "private.synthetic.token" }, async () => {
    const context = contentDatasetCapture("command.one")!;
    assert.deepEqual(context.begin, { datasetId: grant.datasetId, sourceKey: grant.sourceKey, mediaType: "application/json" });
    assert.equal(context.provenance.readId, "command.one");
    assert.equal(contentDatasetCapture("another.command"), undefined);
    throw new Error("synthetic action failure");
  }), /synthetic action failure/u);
  assert.equal(contentDatasetCapture("command.one"), undefined);
});

test("malformed successful acknowledgements fail without exposing their content", async () => {
  for (const response of [null, {}, { ok: true }, { ok: true, result: null }, { ok: "true", result: {} }]) {
    const writer = createContentDatasetCaptureWriter({ commandId: "command.one", grant, requestId: () => "request.one", send: async () => ({ requestId: "request.one", commandId: "command.one", operation: "begin", ...response }) });
    await assert.rejects(writer.begin(begin), /capture.invalid_acknowledgement/u);
  }
});

test("a rejected append remains rejected while its queued failure can be recorded", async () => {
  const operations: string[] = [];
  let sequence = 0;
  const writer = createContentDatasetCaptureWriter({ commandId: "command.one", grant, requestId: () => `request.${++sequence}`, send: async (request) => {
    operations.push(request.operation);
    if (request.operation === "append") throw new Error("capture.storage_failed");
    return { requestId: request.requestId, commandId: request.commandId, operation: "fail", ok: true, result: { version: 1, captureId: chunk.captureId, datasetId: grant.datasetId, state: "failed" } };
  } });
  const append = writer.append(chunk);
  const failed = writer.fail({ captureId: chunk.captureId, issue: "source.write_failed" });
  await assert.rejects(append, /capture.storage_failed/u);
  assert.equal((await failed).state, "failed");
  assert.deepEqual(operations, ["append", "fail"]);
});
