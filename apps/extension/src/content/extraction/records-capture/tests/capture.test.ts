import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import type { AutomationStudioDatasetCaptureChunk, AutomationStudioDatasetCaptureFinish, AutomationStudioDatasetCaptureWriter } from "fluxiq/automation";
import { captureWebRecords } from "..";

type DeferredAppend = {
  chunk: AutomationStudioDatasetCaptureChunk;
  resolve(value: { nextSequence: number }): void;
  reject(error: unknown): void;
};

function flushMicrotasks(): Promise<void> {
  return new Promise<void>((resolve) => setImmediate(resolve));
}

function createHarness() {
  const events: string[] = [];
  const received: AutomationStudioDatasetCaptureChunk[] = [];
  const pendingAppends: DeferredAppend[] = [];
  let resolveBegin: ((ref: { version: 1; captureId: string; datasetId: string }) => void) | undefined;
  let inFlight = 0;
  let peakInFlight = 0;
  let finishInFlightAtCall = -1;
  let failInFlightAtCall = -1;
  const finishInputs: AutomationStudioDatasetCaptureFinish[] = [];
  const failInputs: Array<{ captureId: string; issue: string }> = [];

  const writer: AutomationStudioDatasetCaptureWriter = {
    begin: () => {
      events.push("begin");
      return new Promise((resolve) => { resolveBegin = resolve; });
    },
    append: (chunk) => {
      events.push(`append:${chunk.sequence}`);
      received.push({ ...chunk });
      inFlight += 1;
      if (inFlight > peakInFlight) peakInFlight = inFlight;
      return new Promise((resolve, reject) => {
        pendingAppends.push({
          chunk,
          resolve: (value) => {
            inFlight -= 1;
            resolve(value);
          },
          reject: (error) => {
            inFlight -= 1;
            reject(error);
          }
        });
      });
    },
    finish: async (input) => {
      events.push("finish");
      finishInFlightAtCall = inFlight;
      finishInputs.push({ ...input });
      return { version: 1, datasetId: "dataset.records", ...input };
    },
    fail: async (input) => {
      events.push("fail");
      failInFlightAtCall = inFlight;
      failInputs.push({ ...input });
      return { version: 1, captureId: input.captureId, datasetId: "dataset.records", state: "failed", recordCount: 0, byteCount: 0, chunkCount: received.length, exclusions: { count: 0, reasons: [] }, issues: [input.issue] };
    }
  };

  return {
    writer,
    events,
    received,
    pendingAppends,
    resolveBegin: () => resolveBegin!({ version: 1, captureId: "capture.records", datasetId: "dataset.records" }),
    inFlight: () => inFlight,
    peakInFlight: () => peakInFlight,
    finishInFlightAtCall: () => finishInFlightAtCall,
    failInFlightAtCall: () => failInFlightAtCall,
    finishInputs,
    failInputs
  };
}

test("captureWebRecords awaits begin, pipelines >8 chunks concurrently, and drains before finish", async () => {
  const h = createHarness();
  const rows = Array.from({ length: 14 }, (_, index) => ({ index, text: `row-${index}-${"x".repeat(40)}` }));

  const capture = captureWebRecords({
    records: rows,
    writer: h.writer,
    begin: { datasetId: "dataset.records", sourceKey: "source.records", schemaKey: "web.records.v1", mediaType: "application/json" },
    check: () => {},
    chunkBytes: 64
  });

  await flushMicrotasks();
  assert.deepEqual(h.events, ["begin"], "no append may start before begin acknowledges");
  assert.equal(h.pendingAppends.length, 0);

  h.resolveBegin();
  await flushMicrotasks();
  assert.equal(h.pendingAppends.length, 8, "pipelines 8 concurrent appends immediately after begin");
  assert.equal(h.finishInputs.length, 0);

  while (h.pendingAppends.length > 0) {
    assert.ok(h.inFlight() <= 8);
    assert.equal(h.finishInputs.length, 0, "finish must never be emitted while appends are in flight");
    const next = h.pendingAppends.shift()!;
    next.resolve({ nextSequence: next.chunk.sequence + 1 });
    await flushMicrotasks();
  }

  const receipt = await capture;
  assert.equal(receipt.state, "complete");
  assert.equal(h.peakInFlight(), 8);
  assert.equal(h.finishInFlightAtCall(), 0, "all in-flight appends settle before finish");
  assert.equal(h.finishInputs.length, 1);
  assert.equal(h.failInputs.length, 0);

  const bytes = Buffer.concat(h.received.map((chunk) => Buffer.from(chunk.bytesBase64, "base64")));
  assert.equal(h.finishInputs[0]!.digest, createHash("sha256").update(bytes).digest("hex"));
  assert.equal(h.finishInputs[0]!.recordCount, rows.length);
  assert.equal(h.finishInputs[0]!.chunkCount, h.received.length);

  const decoded: unknown[] = [];
  let parts: Buffer[] = [];
  for (const chunk of h.received) {
    parts.push(Buffer.from(chunk.bytesBase64, "base64"));
    if (chunk.finalPart) {
      decoded.push(JSON.parse(Buffer.concat(parts).toString("utf8")));
      parts = [];
    }
  }
  assert.deepEqual(decoded, rows);
});

test("captureWebRecords stops on mid-stream transport failure, drains in-flight chunks, and fails without finish", async () => {
  const h = createHarness();
  const rows = Array.from({ length: 20 }, (_, index) => ({ index, text: `row-${index}-${"y".repeat(48)}` }));

  const capture = captureWebRecords({
    records: rows,
    writer: h.writer,
    begin: { datasetId: "dataset.records", sourceKey: "source.records", schemaKey: "web.records.v1", mediaType: "application/json" },
    check: () => {},
    chunkBytes: 64
  });

  await flushMicrotasks();
  h.resolveBegin();
  await flushMicrotasks();
  assert.equal(h.pendingAppends.length, 8);

  const failed = h.pendingAppends.shift()!;
  failed.reject(new Error("capture.storage_failed"));
  await flushMicrotasks();

  const sentAfterFailure = h.received.length;
  assert.equal(h.failInputs.length, 0, "fail must wait until remaining in-flight appends settle");

  while (h.pendingAppends.length > 0) {
    const remaining = h.pendingAppends.shift()!;
    remaining.resolve({ nextSequence: remaining.chunk.sequence + 1 });
    await flushMicrotasks();
  }

  const receipt = await capture;
  assert.equal(receipt.state, "failed");
  assert.equal(h.received.length, sentAfterFailure);
  assert.equal(h.finishInputs.length, 0, "finish is never emitted after a mid-stream failure");
  assert.equal(h.failInputs.length, 1);
  assert.equal(h.failInFlightAtCall(), 0, "fail ran only after every in-flight append settled");
});
