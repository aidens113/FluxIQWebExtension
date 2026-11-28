import assert from "node:assert/strict";
import test from "node:test";
import { readAutomationStudioDatasetCaptureRecords } from "fluxiq/automation";
import { webAutomationExtractListRequestValue } from "../../read-request";
import { webAutomationAuthoredReadSelection } from "../authored";
import { webAutomationExtractListSelectionIssue } from "../issue";
import { webAutomationExtractListReadSelection } from "../read";
import { webAutomationSelectCapturedRead } from "../select-captured";
import { webAutomationExtractListDispatch } from "../../../../output-nodes/extract-list";
import { webAutomationCompleteRecordOutput } from "../../../../output-nodes/extract-list";
import { captureFixture } from "../../../../runtime/llm-evidence/node-run/tests/capture-fixture";
import { createWebLlmExtractionHandles } from "../../../../runtime/llm-evidence/structure";
import { resolveWebExtractionSlot, webPlanWithExtractionBinding } from "../../../../runtime/llm-evidence/plan-resolution/extraction";

const schema = { schemaVersion: "0.1" as const, fields: [{ id: "name", label: "Name", valueType: "string" as const }] };
const base = { item: ".row", fields: { name: "@data-name" } };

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

test("all deprecated maxRecords values disappear without inventing a semantic limit", () => {
  for (const maxRecords of [0, 1, 1_000, 10_000, 100_002, "all", null]) {
    assert.deepEqual(webAutomationCompleteRecordOutput({ datasetId: "rows", schema, maxRecords, process: { limit: 7 } }), { datasetId: "rows", schema, process: { limit: 7 } });
  }
});

test("saved host bindings never fresh-convert ambiguous1000, while fresh and already-versioned limits stay explicit", () => {
  const handles = createWebLlmExtractionHandles(), scope = { projectId: "project", flowId: "flow" };
  const binding = { handle: "extraction.1", location: "https://example.test", extractList: base, itemCount: 1_002 };
  handles.retain(scope, binding);
  const fresh = resolveWebExtractionSlot({ handle: binding.handle, maxItems: 1_000 }, scope, handles);
  assert.equal(fresh.status, "resolved"); 
  if (fresh.status !== "resolved") return;
  assert.deepEqual(fresh.request.selection, { version: 1, limit: 1_000 });
  const saved = webPlanWithExtractionBinding({ extractList: { handle: binding.handle, maxItems: 1_000 } }, scope, handles);
  const legacy = resolveWebExtractionSlot(saved.extractList, scope, handles, true);
  assert.equal(legacy.status, "resolved"); 
  if (legacy.status !== "resolved") return;
  assert.equal(legacy.request.selection, undefined); 
  assert.equal(legacy.request.maxItems, 1_000);
  assert.match(webAutomationExtractListSelectionIssue(webAutomationExtractListRequestValue(legacy.request)!)!, /selection_rebuild_required/u);
  const versioned = webPlanWithExtractionBinding({ extractList: { handle: binding.handle, selection: { version: 1, limit: 1_000 } } }, scope, handles);
  const current = resolveWebExtractionSlot(versioned.extractList, scope, handles, true);
  assert.equal(current.status, "resolved"); 
  if (current.status === "resolved") assert.deepEqual(current.request.selection, { version: 1, limit: 1_000 });
  for (const selection of [null, {}, { version: 1, limit: 0 }, { version: 1, limit: 2, extra: true }]) {
    const rejected = resolveWebExtractionSlot({ handle: binding.handle, selection }, scope, handles);
    assert.equal(rejected.status, "refused");
    if (rejected.status === "refused") assert.deepEqual(rejected.path, ["selection"]);
  }
  assert.equal(resolveWebExtractionSlot({ handle: binding.handle, maxItems: 2, selection: { version: 1, limit: 3 } }, scope, handles).status, "refused");
});

test("host read selection and authored answer limit occupy separate effect fields", () => {
  const dispatch = webAutomationExtractListDispatch({ extractList: { ...base, selection: { version: 1, limit: 2 }, dedupe: { by: ["name"] }, sort: [{ field: "name", order: "asc", as: "text" }] }, recordOutput: { datasetId: "rows", schema, writeMode: "append", process: { limit: 1 }, maxRecords: 1 } });
  assert.equal(dispatch.ok, true, JSON.stringify(dispatch)); 
  if (!dispatch.ok) return;
  assert.deepEqual(dispatch.payload.recordSelection, { limit: 2, dedupe: { by: ["name"] }, sort: [{ field: "name", order: "asc", as: "text" }] });
  assert.deepEqual((dispatch.payload.recordOutput as { process: unknown }).process, { limit: 1 });
  assert.equal(Object.hasOwn(dispatch.payload.recordOutput as object, "maxRecords"), false);
  const withoutMode = webAutomationExtractListReadSelection({ ...base, sort: [{ field: "name", order: "asc", as: undefined }] });
  assert.deepEqual(withoutMode, { sort: [{ field: "name", order: "asc" }] });
});

test("complete captured rows precede explicit dedupe/sort/limit and safe omitted columns remain private", async () => {
  const fixture = captureFixture([{ name: "b", extra: "private b" }, { name: "a", extra: "private a" }, { name: "a", extra: "second a" }, { name: "c", extra: "private c" }]);
  const data = await readAutomationStudioDatasetCaptureRecords({ reader: fixture.reader, recordsCapture: fixture.ref, datasetCaptures: [fixture.receipt] });
  const read = webAutomationExtractListRequestValue({ ...base, selection: { version: 1, limit: 2 }, dedupe: { by: ["name"] }, sort: [{ field: "name", order: "asc", as: "text" }] })!;
  const selected = webAutomationSelectCapturedRead(data, read, { ...schema, fields: [...schema.fields, { id: "extra", label: "Extra", valueType: "string" }] });
  assert.equal(selected.data.records.length, 4); 
  assert.equal(data.records.length, 4);
  assert.deepEqual(selected.rows, [{ name: "a", extra: "private a" }, { name: "b", extra: "private b" }]);
  assert.deepEqual(selected.data.selection, { limit: 2, dedupe: { by: ["name"] }, sort: [{ field: "name", order: "asc", as: "text" }] });
});
