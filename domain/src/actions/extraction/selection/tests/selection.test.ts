import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import {
  readAutomationStudioDatasetCaptureRecords,
  type AutomationStudioDatasetCaptureChunk,
  type AutomationStudioDatasetCaptureReceipt,
  type AutomationStudioDatasetCaptureReader,
  type AutomationStudioDatasetCaptureRef
} from "fluxiq/automation";
import type { JsonObject } from "fluxiq/core";
import { webAutomationExtractListRequestValue } from "../../read-request";
import { webAutomationAuthoredReadSelection } from "../authored";
import { webAutomationExtractListSelectionIssue } from "../issue";
import { webAutomationExtractListReadSelection } from "../read";
import { webAutomationSelectCapturedRead } from "../select-captured";

const schema = { schemaVersion: "0.1" as const, fields: [{ id: "name", label: "Name", valueType: "string" as const }] };
const base = { item: ".row", fields: { name: "@data-name" } };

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
  return { ref, receipt, reader };
}

test("omitted runtime limits stay absent; only fresh authoring gives an explicit versioned selection", () => {
  assert.equal(webAutomationExtractListRequestValue(base)?.maxItems, undefined);
  assert.equal(webAutomationExtractListReadSelection(webAutomationExtractListRequestValue(base)!), undefined);
  const legacy = webAutomationExtractListRequestValue({ ...base, maxItems: 1_000 })!;
  assert.match(webAutomationExtractListSelectionIssue(legacy)!, /selection_rebuild_required/u);
  assert.deepEqual(webAutomationAuthoredReadSelection(legacy), { ...base, selection: { version: 1, limit: 1_000 } });
  assert.equal(legacy.maxItems, 1_000, "fresh conversion never rewrites the persisted object");
  for (const maxItems of [1, 25, 1_001, 50_000]) {
    const read = webAutomationExtractListRequestValue({ ...base, maxItems })!;
    assert.equal(read.maxItems, maxItems);
    assert.equal(webAutomationExtractListSelectionIssue(read), undefined);
    assert.deepEqual(webAutomationExtractListReadSelection(read), { limit: maxItems });
  }
});

test("complete captured rows precede explicit dedupe/sort/limit and safe omitted columns remain private", async () => {
  const fixture = captureFixture([
    { name: "b", extra: "private b" },
    { name: "a", extra: "private a" },
    { name: "a", extra: "second a" },
    { name: "c", extra: "private c" }
  ]);
  const data = await readAutomationStudioDatasetCaptureRecords({ reader: fixture.reader, recordsCapture: fixture.ref, datasetCaptures: [fixture.receipt] });
  const read = webAutomationExtractListRequestValue({ ...base, selection: { version: 1, limit: 2 }, dedupe: { by: ["name"] }, sort: [{ field: "name", order: "asc", as: "text" }] })!;
  const selected = webAutomationSelectCapturedRead(data, read, { ...schema, fields: [...schema.fields, { id: "extra", label: "Extra", valueType: "string" }] });
  assert.equal(selected.data.records.length, 4);
  assert.equal(data.records.length, 4);
  assert.deepEqual(selected.rows, [{ name: "a", extra: "private a" }, { name: "b", extra: "private b" }]);
  assert.deepEqual(selected.data.selection, { limit: 2, dedupe: { by: ["name"] }, sort: [{ field: "name", order: "asc", as: "text" }] });
});
