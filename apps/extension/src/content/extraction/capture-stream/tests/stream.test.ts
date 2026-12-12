import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import type { AutomationStudioDatasetCaptureChunk, AutomationStudioDatasetCaptureWriter } from "fluxiq/automation";
import { CaptureStream, captureJsonTokens } from "..";

type Deferred = {
  chunk: AutomationStudioDatasetCaptureChunk;
  resolve(value: { nextSequence: number }): void;
  reject(error: unknown): void;
};

function pipelinedWriter() {
  const received: AutomationStudioDatasetCaptureChunk[] = [];
  const pending: Deferred[] = [];
  let inFlight = 0;
  let peakInFlight = 0;
  let finishCalls = 0;
  const writer: AutomationStudioDatasetCaptureWriter = {
    begin: async () => ({ version: 1, captureId: "capture.pipe", datasetId: "dataset.pipe" }),
    append: (chunk) => {
      received.push({ ...chunk });
      inFlight += 1;
      if (inFlight > peakInFlight) peakInFlight = inFlight;
      return new Promise<{ nextSequence: number }>((resolve, reject) => {
        pending.push({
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
      finishCalls += 1;
      return { version: 1, datasetId: "dataset.pipe", ...input };
    },
    fail: async (input) => ({ version: 1, captureId: input.captureId, datasetId: "dataset.pipe", state: "failed", recordCount: 0, byteCount: 0, chunkCount: received.length, exclusions: { count: 0, reasons: [] }, issues: [input.issue] })
  };
  return {
    writer,
    received,
    pending,
    inFlight: () => inFlight,
    peakInFlight: () => peakInFlight,
    finishCalls: () => finishCalls
  };
}

function flushMicrotasks(): Promise<void> {
  return new Promise<void>((resolve) => setImmediate(resolve));
}

test("multi-chunk capture pipelines concurrently within window, preserving order and SHA-256 digest", async () => {
  const harness = pipelinedWriter();
  const stream = new CaptureStream(harness.writer, "capture.pipe", 64, () => {});
  const payload = { title: "lossless-pipeline", body: "0123456789abcdef".repeat(80) };

  const recording = stream.record(captureJsonTokens(payload));
  await flushMicrotasks();

  assert.equal(harness.pending.length, 8, "window fills up to 8 concurrent in-flight appends");
  assert.equal(harness.inFlight(), 8);

  while (harness.pending.length > 0) {
    assert.ok(harness.inFlight() <= 8, "in-flight count never exceeds pipeline concurrency");
    const next = harness.pending.shift()!;
    next.resolve({ nextSequence: next.chunk.sequence + 1 });
    await flushMicrotasks();
  }

  await recording;
  const totals = stream.totals();
  assert.ok(harness.received.length > 16, `expected >16 chunks, saw ${harness.received.length}`);
  assert.equal(harness.peakInFlight(), 8);
  assert.equal(harness.inFlight(), 0);
  assert.deepEqual(harness.received.map((chunk) => chunk.sequence), harness.received.map((_, index) => index));
  assert.deepEqual(harness.received.map((chunk) => chunk.partIndex), harness.received.map((_, index) => index));
  assert.deepEqual(harness.received.map((chunk) => chunk.finalPart), harness.received.map((_, index) => index === harness.received.length - 1));

  const reconstructed = Buffer.concat(harness.received.map((chunk) => Buffer.from(chunk.bytesBase64, "base64")));
  assert.equal(totals.recordCount, 1);
  assert.equal(totals.chunkCount, harness.received.length);
  assert.equal(totals.byteCount, reconstructed.byteLength);
  assert.equal(totals.digest, createHash("sha256").update(reconstructed).digest("hex"));
  for (const chunk of harness.received) {
    assert.equal(createHash("sha256").update(Buffer.from(chunk.bytesBase64, "base64")).digest("hex"), chunk.digest);
  }
  assert.deepEqual(JSON.parse(reconstructed.toString("utf8")), payload);
});

test("mid-stream append refusal stops further sends, drains in-flight chunks, and surfaces first failure", async () => {
  const harness = pipelinedWriter();
  const stream = new CaptureStream(harness.writer, "capture.pipe", 64, () => {});
  const payload = { body: "abcdefgh".repeat(250) };

  const recording = stream.record(captureJsonTokens(payload));
  const caught = recording.then(() => undefined, (error: unknown) => error);
  await flushMicrotasks();
  assert.equal(harness.pending.length, 8);

  // Acknowledge chunk 0 so chunk 8 enters flight, then refuse chunk 1 and chunk 2.
  const first = harness.pending.shift()!;
  first.resolve({ nextSequence: 1 });
  await flushMicrotasks();
  assert.equal(harness.received.length, 9);

  const second = harness.pending.shift()!;
  const third = harness.pending.shift()!;
  third.reject(new Error("capture.interrupted"));
  second.reject(new Error("capture.storage_failed"));
  await flushMicrotasks();

  // No new chunks are dispatched once a failure is observed.
  const sentBeforeDrain = harness.received.length;
  while (harness.pending.length > 0) {
    const remaining = harness.pending.shift()!;
    remaining.resolve({ nextSequence: remaining.chunk.sequence + 1 });
    await flushMicrotasks();
  }

  const error = await caught;
  assert.ok(error instanceof Error);
  assert.match(error.message, /capture\.storage_failed/u);
  assert.equal(harness.received.length, sentBeforeDrain);
  assert.ok(harness.received.length < 12, "stopped well before total payload chunks");
  assert.equal(harness.inFlight(), 0);
  assert.equal(harness.finishCalls(), 0);
});

test("invalid nextSequence acknowledgement aborts pipelined capture cleanly", async () => {
  const harness = pipelinedWriter();
  const stream = new CaptureStream(harness.writer, "capture.pipe", 64, () => {});
  const payload = { body: "z".repeat(1_600) };

  const recording = stream.record(captureJsonTokens(payload));
  const caught = recording.then(() => undefined, (error: unknown) => error);
  await flushMicrotasks();
  assert.equal(harness.pending.length, 8);

  const first = harness.pending.shift()!;
  first.resolve({ nextSequence: 99 });
  await flushMicrotasks();

  const sentAfterBadAck = harness.received.length;
  while (harness.pending.length > 0) {
    const remaining = harness.pending.shift()!;
    remaining.resolve({ nextSequence: remaining.chunk.sequence + 1 });
    await flushMicrotasks();
  }

  const error = await caught;
  assert.ok(error instanceof Error);
  assert.match(error.message, /source\.invalid_acknowledgement/u);
  assert.equal(harness.received.length, sentAfterBadAck);
  assert.equal(harness.inFlight(), 0);
});
