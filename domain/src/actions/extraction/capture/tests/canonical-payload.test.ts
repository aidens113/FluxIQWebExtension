import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import {
  automationStudioDatasetCaptureData,
  readAutomationStudioDatasetCaptureRecords,
  type AutomationStudioDatasetCaptureChunk,
  type AutomationStudioDatasetCaptureReceipt,
  type AutomationStudioDatasetCaptureReader,
  type AutomationStudioDatasetCaptureRef
} from "fluxiq/automation";
import type { JsonObject } from "fluxiq/core";
import { webAutomationCanonicalCapturePayload } from "../canonical-payload";

function captureFixture(records: JsonObject[], captureId = "capture.synthetic") {
  const ref: AutomationStudioDatasetCaptureRef = { version: 1, captureId, datasetId: "dataset.synthetic" };
  const chunks: AutomationStudioDatasetCaptureChunk[] = [];
  const all = createHash("sha256");
  let byteCount = 0;
  for (const [recordIndex, record] of records.entries()) {
    const bytes = Buffer.from(JSON.stringify(record));
    all.update(bytes);
    byteCount += bytes.length;
    let partIndex = 0;
    for (let offset = 0; offset < bytes.length; offset += 4_096) {
      const part = bytes.subarray(offset, Math.min(bytes.length, offset + 4_096));
      chunks.push({
        captureId: ref.captureId,
        sequence: chunks.length,
        recordIndex,
        partIndex: partIndex++,
        finalPart: offset + part.length === bytes.length,
        bytesBase64: part.toString("base64"),
        digest: createHash("sha256").update(part).digest("hex")
      });
    }
  }
  const receipt: AutomationStudioDatasetCaptureReceipt = {
    ...ref,
    state: "complete",
    recordCount: records.length,
    byteCount,
    chunkCount: chunks.length,
    digest: all.digest("hex"),
    exclusions: { count: 0, reasons: [] },
    issues: []
  };
  const reader: AutomationStudioDatasetCaptureReader = {
    getReceipt: async (id) => {
      if (id !== ref.captureId) throw new Error("capture.not_authorized");
      return receipt;
    },
    chunks: async function* (input) {
      if (input.captureId !== ref.captureId) throw new Error("capture.not_authorized");
      for (const chunk of chunks) if (chunk.sequence > (input.afterSequence ?? -1)) yield chunk;
    }
  };
  return { ref, receipt, reader, payload: { recordsCapture: ref, datasetCaptures: [receipt] } as unknown as JsonObject };
}

test("captured canonicalization drops obsolete inline getters while preserving private records and read authority", async () => {
  const fixture = captureFixture([{ name: "private retained source" }]);
  const data = await readAutomationStudioDatasetCaptureRecords({ reader: fixture.reader, recordsCapture: fixture.ref, datasetCaptures: [fixture.receipt] });
  const stale = () => { throw new Error("obsolete inline data was inspected"); };
  const payload = automationStudioDatasetCaptureData.attach(
    Object.defineProperties(
      { ...fixture.payload, result: Object.defineProperty({}, "extracted", { enumerable: true, get: stale }) },
      { extracted: { enumerable: true, get: stale } }
    ),
    data,
    { records: data.records },
    "read"
  );
  const canonical = webAutomationCanonicalCapturePayload(payload);
  assert.equal(Object.hasOwn(canonical, "extracted"), false);
  assert.deepEqual(canonical.result, {});
  assert.deepEqual(automationStudioDatasetCaptureData.of(canonical)?.records, [{ name: "private retained source" }]);
  assert.equal(automationStudioDatasetCaptureData.stageOf(canonical), "read");
  assert.doesNotMatch(JSON.stringify(canonical), /private retained source/u);
});
