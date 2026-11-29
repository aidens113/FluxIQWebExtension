import assert from "node:assert/strict";
import test from "node:test";
import { automationStudioDatasetCaptureData, readAutomationStudioDatasetCaptureRecords } from "fluxiq/automation";
import { webAutomationCanonicalCapturePayload } from "../canonical-payload";
import { captureFixture } from "../../../../runtime/llm-evidence/node-run/tests/capture-fixture";

test("captured canonicalization drops obsolete inline getters while preserving private records and read authority", async () => {
  const fixture = captureFixture([{ name: "private retained source" }]);
  const data = await readAutomationStudioDatasetCaptureRecords({ reader: fixture.reader, recordsCapture: fixture.ref, datasetCaptures: [fixture.receipt] });
  const stale = () => { throw new Error("obsolete inline data was inspected"); };
  const payload = automationStudioDatasetCaptureData.attach(Object.defineProperties({ ...fixture.payload, result: Object.defineProperty({}, "extracted", { enumerable: true, get: stale }) }, { extracted: { enumerable: true, get: stale } }), data, { records: data.records }, "read");
  const canonical = webAutomationCanonicalCapturePayload(payload);
  assert.equal(Object.hasOwn(canonical, "extracted"), false);
  assert.deepEqual(canonical.result, {});
  assert.deepEqual(automationStudioDatasetCaptureData.of(canonical)?.records, [{ name: "private retained source" }]);
  assert.equal(automationStudioDatasetCaptureData.stageOf(canonical), "read");
  assert.doesNotMatch(JSON.stringify(canonical), /private retained source/u);
});
