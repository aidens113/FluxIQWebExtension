import assert from "node:assert/strict";
import test from "node:test";
import type { ClientGatewayDatasetCaptureAck, ClientGatewayDatasetCaptureRequest } from "@fluxiq/contracts/client-gateway";
import { createContentDatasetCaptureWriter, contentDatasetCapture, withContentDatasetCapture } from "..";

const grant = { version: 1 as const, datasetId: "command.one", sourceKey: "command.one", chunkBytes: 65_536, required: true };
const begin = { datasetId: grant.datasetId, sourceKey: grant.sourceKey, mediaType: "application/json" as const, schemaKey: "synthetic.v1" };
const chunk = { captureId: "capture.one", sequence: 0, recordIndex: 0, partIndex: 0, finalPart: true, bytesBase64: "c2FmZQ==", digest: "0".repeat(64) };

test("the content writer awaits begin, pipelines bounded concurrent appends in order, and drains before finish", async () => {
  const sent: ClientGatewayDatasetCaptureRequest[] = [];
  const replies: Array<{ request: ClientGatewayDatasetCaptureRequest; resolve: (ack: ClientGatewayDatasetCaptureAck) => void }> = [];
  let requestId = 0;
  const writer = createContentDatasetCaptureWriter({ commandId: "command.one", grant, requestId: () => `request.${++requestId}`, send: async (request) => {
    sent.push(request);
    return new Promise((resolve) => replies.push({ request, resolve }));
  } });

  const opening = writer.begin(begin);
  const queuedBeforeBegin = writer.append(chunk);
  await Promise.resolve();
  assert.deepEqual(sent.map((request) => request.operation), ["begin"], "appends wait for begin ack");

  const beginReply = replies.shift()!;
  beginReply.resolve({ requestId: beginReply.request.requestId, commandId: "command.one", operation: "begin", ok: true, result: { version: 1, captureId: "capture.one", datasetId: grant.datasetId } });
  assert.equal((await opening).captureId, "capture.one");

  const appends = [queuedBeforeBegin];
  for (let seq = 1; seq < 12; seq += 1) appends.push(writer.append({ ...chunk, sequence: seq, recordIndex: seq }));
  const finishing = writer.finish({ captureId: "capture.one", recordCount: 12, byteCount: 48, chunkCount: 12, digest: "0".repeat(64), state: "complete", exclusions: { count: 0, reasons: [] }, issues: [] });
  await Promise.resolve();
  await Promise.resolve();

  // 1 begin + 8 concurrent in-flight appends; remaining 4 wait and finish waits.
  assert.equal(sent.length, 9);
  assert.equal(replies.length, 8);
  assert.deepEqual(sent.slice(1).map((request) => request.operation === "append" ? request.input.sequence : -1), [0, 1, 2, 3, 4, 5, 6, 7]);

  while (replies.length > 0) {
    assert.ok(replies.length <= 8, "concurrent in-flight appends never exceed window");
    const next = replies.shift()!;
    if (next.request.operation === "append") {
      next.resolve({ requestId: next.request.requestId, commandId: "command.one", operation: "append", ok: true, result: { nextSequence: next.request.input.sequence + 1 } });
    } else if (next.request.operation === "finish") {
      next.resolve({ requestId: next.request.requestId, commandId: "command.one", operation: "finish", ok: true, result: { version: 1, captureId: "capture.one", datasetId: grant.datasetId, state: "complete", recordCount: 12, byteCount: 48, chunkCount: 12, exclusions: { count: 0, reasons: [] }, issues: [] } });
    }
    await new Promise<void>((resolve) => setImmediate(resolve));
  }

  await Promise.all(appends);
  assert.equal((await finishing).state, "complete");
  assert.deepEqual(sent.map((request) => request.operation), ["begin", ...Array(12).fill("append"), "finish"]);
  assert.deepEqual(sent.slice(1, 13).map((request) => request.operation === "append" ? request.input.sequence : -1), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
});

test("mid-stream refusal fails fast, suppresses queued appends, and blocks finish", async () => {
  const sent: ClientGatewayDatasetCaptureRequest[] = [];
  const replies: Array<{ request: ClientGatewayDatasetCaptureRequest; resolve: (ack: ClientGatewayDatasetCaptureAck) => void }> = [];
  let requestId = 0;
  const writer = createContentDatasetCaptureWriter({ commandId: "command.one", grant, requestId: () => `request.${++requestId}`, send: async (request) => {
    sent.push(request);
    return new Promise((resolve) => replies.push({ request, resolve }));
  } });

  const appends = Array.from({ length: 12 }, (_, seq) => writer.append({ ...chunk, sequence: seq, recordIndex: seq }).then(() => undefined, (error: unknown) => error));
  const finishing = writer.finish({ captureId: "capture.one", recordCount: 12, byteCount: 48, chunkCount: 12, digest: "0".repeat(64), state: "complete", exclusions: { count: 0, reasons: [] }, issues: [] }).then(() => undefined, (error: unknown) => error);
  await Promise.resolve();
  assert.equal(sent.length, 8);

  // Refuse chunk 0; chunks 8..11 must never be sent and finish must never be sent.
  const first = replies.shift()!;
  first.resolve({ requestId: first.request.requestId, commandId: "command.one", operation: "append", ok: false, code: "capture.storage_failed" });
  await new Promise<void>((resolve) => setImmediate(resolve));

  assert.equal(sent.length, 8, "queued appends must not be sent after a refusal");
  while (replies.length > 0) {
    const next = replies.shift()!;
    if (next.request.operation === "append") {
      next.resolve({ requestId: next.request.requestId, commandId: "command.one", operation: "append", ok: true, result: { nextSequence: next.request.input.sequence + 1 } });
    }
    await new Promise<void>((resolve) => setImmediate(resolve));
  }

  assert.match(String(await appends[0]), /capture\.storage_failed/u);
  for (let seq = 8; seq < 12; seq += 1) assert.match(String(await appends[seq]), /capture\.storage_failed/u);
  assert.match(String(await finishing), /capture\.storage_failed/u);
  assert.equal(sent.some((request) => request.operation === "finish"), false);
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
