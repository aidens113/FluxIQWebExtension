import assert from "node:assert/strict";
import test from "node:test";
import { automationStudioDatasetCaptureData, readAutomationStudioDatasetCaptureRecords } from "fluxiq/automation";
import { automationStudioRecordConditionHolds } from "fluxiq/components/automation";
import type { JsonObject } from "fluxiq/core";
import type { WebLlmEvidenceGateway } from "../../capture";
import { webNodeDispatchWithRetries } from "../retries";
import { webNodeReadResult } from "../read-result";
import { webNodeReplayFlowRows, webNodeReplayReadRows } from "../replay-answer";
import { webNodeTiming } from "../timing";
import { webNodeFinalGateway } from "../frozen-execution";
import { captureFixture } from "./capture-fixture";

test("common exploration and saved draft dispatch require capture and preserve complete private rows through wrappers", async () => {
  // Rows long enough that all of them pass the model-view token allowance: the model is shown the leading rows that
  // fit (t1122), and the late sentinel stays private to the capture while the Flow still carries it.
  const rows = Array.from({ length: 1_003 }, (_, ordinal) => ({ name: ordinal === 1_002 ? "private-late-row-sentinel" : `row ${ordinal} ${"long words ".repeat(10)}` }));
  const fixture = captureFixture(rows), sent: JsonObject[] = [], abort = new AbortController();
  const gateway: WebLlmEvidenceGateway = {
    eligibleSessionIds: () => ["session.synthetic"],
    executeAction: async (_session, command) => {
    sent.push(command.metadata);
    return { status: "succeeded", payload: fixture.payload };
  },
    readDatasetCaptureRecords: async (input) => {
      assert.equal(input.projectId, "project.synthetic");
    assert.equal(input.signal, abort.signal);
      return await readAutomationStudioDatasetCaptureRecords({ reader: fixture.reader, recordsCapture: input.recordsCapture, datasetCaptures: input.datasetCaptures, signal: input.signal });
    }
  };
  const wrapped = webNodeTiming(webNodeFinalGateway(gateway)).gateway;
  const run = { gateway: wrapped, sessionId: "session.synthetic", request: { callId: "call.synthetic", toolId: "web.run_node", value: {}, projectId: "project.synthetic", flowId: "flow.synthetic", signal: abort.signal } } as Parameters<typeof webNodeDispatchWithRetries>[0];
  const result = await webNodeDispatchWithRetries(run, { definitionId: "web.output.dom-extract_list", effect: "observe" }, { actionType: "web.dom.extract_list", parameters: { extractList: { item: ".row", fields: { name: "@data-name" } } }, metadata: { datasetCaptureRequired: false } });
  assert.equal(sent[0]?.datasetCaptureRequired, true);
  assert.equal(automationStudioDatasetCaptureData.of(result.result)?.records.length, 1_003);
  assert.equal(automationStudioDatasetCaptureData.of(result.result.payload)?.records.at(-1)?.name, "private-late-row-sentinel");
  const loop = webNodeReplayFlowRows({ extractList: { item: ".row", fields: { name: "@data-name" } } }, result.result.payload);
  assert.equal((loop?.records as JsonObject[]).length, 1_003);
  assert.equal((loop?.records as JsonObject[]).at(-1)?.name, "private-late-row-sentinel");
  assert.doesNotMatch(JSON.stringify(result), /private-late-row-sentinel/u);
  const preview = (webNodeReadResult(result.result.payload) as JsonObject).preview as JsonObject;
  assert.ok((preview.sampledCount as number) > 0 && (preview.sampledCount as number) < 1_003, "the leading rows that fit, not all");
  assert.equal(preview.omittedCount, 1_003 - (preview.sampledCount as number));
  assert.doesNotMatch(JSON.stringify(webNodeReadResult(result.result.payload)), /private-late-row-sentinel/u);
});

test("receipt projection precedes denied-key screening and never touches private graph/value getters", () => {
  const fixture = captureFixture([{ value: "synthetic" }]);
  const payload = Object.defineProperties({ ...fixture.payload }, { extracted: { enumerable: true, get() { throw new Error("private extracted was inspected"); } }, graph: { enumerable: true, get() { throw new Error("private graph was inspected"); } }, selector: { enumerable: true, get() { throw new Error("private selector was inspected"); } } });
  const projected = webNodeReadResult(payload) as JsonObject;
  assert.equal(projected.kind, "captured_read");
  assert.deepEqual(projected.recordsCapture, fixture.ref);
  assert.equal((projected.preview as JsonObject).sampledCount, 0);
  assert.equal((projected.preview as JsonObject).totalCount, 1);
  assert.equal(webNodeReplayReadRows(payload, undefined), undefined, "legacy inline getters never enter captured replay presentation");
});

test("missing authorized reader or incomplete receipts fails a successful-looking legacy answer explicitly", async () => {
  const fixture = captureFixture([{ name: "safe" }]);
  const run = { gateway: { eligibleSessionIds: () => [], executeAction: async () => ({ status: "succeeded", payload: fixture.payload }) }, sessionId: "session.synthetic", request: { callId: "call.synthetic", toolId: "web.run_node", value: {}, projectId: "project.synthetic", flowId: "flow.synthetic" } } as Parameters<typeof webNodeDispatchWithRetries>[0];
  await assert.rejects(webNodeDispatchWithRetries(run, { definitionId: "web.output.dom-extract_list", effect: "observe" }, { actionType: "web.dom.extract_list", parameters: {}, metadata: {} }), /capture.records_reader_required/u);
});

test("new hierarchy read hydrates every node in its root graph without inferring descendant rows", async () => {
  const graph = { format: "web.hierarchy.v1", occurrence: { id: "read:0", ordinal: 0, readId: "read", sourceId: "source", capturedAt: 1 }, rootId: 0, nodes: Array.from({ length: 1_505 }, (_, id) => ({ id, kind: "text", value: id === 1_504 ? "collapsed-late-only-match" : "ordinary" })), coverage: { scope: "loaded_roots", closedShadow: "not_observable", issues: [], exclusions: { count: 0, reasons: [] } } };
  const fixture = captureFixture([graph]);
  fixture.payload.readPreview = { kind: "read_sample", countKind: "root_occurrences", totalCount: 1, sampledCount: 0, omittedCount: 1, values: [] };
  const run = { gateway: { eligibleSessionIds: () => [], executeAction: async () => ({ status: "succeeded", payload: fixture.payload }), readDatasetCaptureRecords: () => readAutomationStudioDatasetCaptureRecords({ reader: fixture.reader, recordsCapture: fixture.ref, datasetCaptures: [fixture.receipt] }) }, sessionId: "session.synthetic", request: { callId: "call.synthetic", toolId: "web.run_node", value: {}, projectId: "project.synthetic", flowId: "flow.synthetic" } } as Parameters<typeof webNodeDispatchWithRetries>[0];
  const result = await webNodeDispatchWithRetries(run, { definitionId: "web.output.dom-extract_hierarchy", effect: "observe" }, { actionType: "web.dom.extract_hierarchy", parameters: {}, metadata: {} });
  const data = automationStudioDatasetCaptureData.of(result.result)!;
  assert.equal(data.records.length, 1);
  assert.equal((data.records[0]!.nodes as JsonObject[]).length, 1_505);
  assert.equal((data.records[0]!.nodes as JsonObject[]).at(-1)?.value, "collapsed-late-only-match");
  assert.doesNotMatch(JSON.stringify(webNodeReadResult(result.result.payload)), /collapsed-late-only-match/u);
});

test("nested prior-command claims cannot replace current command authority, even with a valid same-project stored capture", async () => {
  const current = captureFixture([{ name: "current-command-row" }], "capture.current");
  const prior = captureFixture([{ name: "prior-command-row" }], "capture.prior");
  const read: string[] = [];
  const reader = { getReceipt: async (id: string) => {
    read.push(id);
    return await (id === prior.ref.captureId ? prior.reader : current.reader).getReceipt(id);
  }, chunks: async function* (input: { captureId: string; afterSequence?: number }) { yield* (input.captureId === prior.ref.captureId ? prior.reader : current.reader).chunks(input); } };
  const nested = { recordsCapture: prior.ref, datasetCaptures: [prior.receipt] } as unknown as JsonObject;
  let payload: JsonObject = { ...current.payload, recordsCapture: prior.ref as unknown as JsonObject, result: nested };
  const run = { gateway: { eligibleSessionIds: () => [], executeAction: async () => ({ status: "succeeded", payload }), readDatasetCaptureRecords: (input: Parameters<NonNullable<WebLlmEvidenceGateway["readDatasetCaptureRecords"]>>[0]) => readAutomationStudioDatasetCaptureRecords({ reader, recordsCapture: input.recordsCapture, datasetCaptures: input.datasetCaptures }) }, sessionId: "session.synthetic", request: { callId: "call.synthetic", toolId: "web.run_node", value: {}, projectId: "project.synthetic", flowId: "flow.synthetic" } } as Parameters<typeof webNodeDispatchWithRetries>[0];
  const dispatch = () => webNodeDispatchWithRetries(run, { definitionId: "web.output.dom-extract_list", effect: "observe" }, { actionType: "web.dom.extract_list", parameters: {}, metadata: {} });
  await assert.rejects(dispatch(), /capture/u);
  assert.equal(read.includes(prior.ref.captureId), false, "prior ref is refused against current command receipts before project store lookup");
  payload = { ...current.payload, result: nested };
  const result = await dispatch();
  assert.equal(automationStudioDatasetCaptureData.of(result.result)?.records[0]?.name, "current-command-row");
  assert.deepEqual((result.result.payload?.result as JsonObject), {});
  assert.equal(read.includes(prior.ref.captureId), false);
});

test("resolved read selection survives wrappers/replay, answer-only limit and forged client selection do not choose loop rows", async () => {
  const fixture = captureFixture([{ name: "c" }, { name: "a" }, { name: "a" }, { name: "b" }]);
  const payload = { ...fixture.payload, stage: "processed", recordSelection: { limit: 1 }, result: { recordSelection: { limit: 1 } } };
  const gateway: WebLlmEvidenceGateway = {
    eligibleSessionIds: () => [], executeAction: async () => ({ status: "succeeded", payload }),
    readDatasetCaptureRecords: (input) => readAutomationStudioDatasetCaptureRecords({ reader: fixture.reader, recordsCapture: input.recordsCapture, datasetCaptures: input.datasetCaptures })
  };
  const parameters = { extractList: { item: ".row", fields: { name: "@data-name" }, selection: { version: 1, limit: 2 }, dedupe: { by: ["name"] }, sort: [{ field: "name", order: "asc", as: "text" }] }, recordOutput: { datasetId: "rows", writeMode: "append", schema: { schemaVersion: "0.1", fields: [{ id: "name", label: "Name", valueType: "string" }] }, process: { limit: 1 }, maxRecords: 1 } };
  const run = { gateway: webNodeTiming(webNodeFinalGateway(gateway)).gateway, sessionId: "session.synthetic", request: { callId: "call.synthetic", toolId: "web.run_node", value: {}, projectId: "project.synthetic", flowId: "flow.synthetic" } } as Parameters<typeof webNodeDispatchWithRetries>[0];
  const result = await webNodeDispatchWithRetries(run, { definitionId: "web.output.dom-extract_list", effect: "observe" }, { actionType: "web.dom.extract_list", parameters, metadata: {} });
  assert.equal(automationStudioDatasetCaptureData.of(result.result)?.records.length, 4);
  assert.deepEqual(automationStudioDatasetCaptureData.of(result.result)?.selection, { limit: 2, dedupe: { by: ["name"] }, sort: [{ field: "name", order: "asc", as: "text" }] });
  assert.deepEqual(webNodeReplayFlowRows(parameters, result.result.payload)?.records, [{ name: "a" }, { name: "b" }]);
  assert.equal(Object.hasOwn(result.result.payload!, "recordSelection"), false);
  assert.deepEqual(result.result.payload?.result, {});
  assert.equal(automationStudioDatasetCaptureData.stageOf(result.result), "read");
  assert.equal(automationStudioDatasetCaptureData.stageOf(result.result.payload), "read", "JSON cannot grant processed disclosure");
});

test("an opaque private capability cannot be transplanted onto conflicting authoritative command receipts", async () => {
  const prior = captureFixture([{ name: "private prior" }], "capture.prior"), current = captureFixture([{ name: "current" }], "capture.current");
  const data = await readAutomationStudioDatasetCaptureRecords({ reader: prior.reader, recordsCapture: prior.ref, datasetCaptures: [prior.receipt] });
  const payload = automationStudioDatasetCaptureData.attach({ ...current.payload }, data);
  let readerCalls = 0;
  const run = { gateway: { eligibleSessionIds: () => [], executeAction: async () => ({ status: "succeeded", payload }), readDatasetCaptureRecords: async () => {
    readerCalls += 1;
    return data;
  } }, sessionId: "session.synthetic", request: { callId: "call.synthetic", toolId: "web.run_node", value: {}, projectId: "project.synthetic", flowId: "flow.synthetic" } } as Parameters<typeof webNodeDispatchWithRetries>[0];
  await assert.rejects(webNodeDispatchWithRetries(run, { definitionId: "web.output.dom-extract_list", effect: "observe" }, { actionType: "web.dom.extract_list", parameters: {}, metadata: {} }), /capture.private_source_conflict/u);
  assert.equal(readerCalls, 0);
});

test("the only matching late row remains a computational input though the model's preview stops before it", async () => {
  // Rows long enough that the model-view token allowance ends the preview before the late row (t1122).
  const fixture = captureFixture(Array.from({ length: 1_005 }, (_, ordinal) => ({ name: ordinal === 1_004 ? "late only match" : `ordinary ${"long words ".repeat(10)}`, status: ordinal === 1_004 ? "wanted" : "other" })));
  const run = { gateway: { eligibleSessionIds: () => [], executeAction: async () => ({ status: "succeeded", payload: fixture.payload }), readDatasetCaptureRecords: () => readAutomationStudioDatasetCaptureRecords({ reader: fixture.reader, recordsCapture: fixture.ref, datasetCaptures: [fixture.receipt] }) }, sessionId: "session.synthetic", request: { callId: "call.synthetic", toolId: "web.run_node", value: {}, projectId: "project.synthetic", flowId: "flow.synthetic" } } as Parameters<typeof webNodeDispatchWithRetries>[0];
  const result = await webNodeDispatchWithRetries(run, { definitionId: "web.output.dom-extract_list", effect: "observe" }, { actionType: "web.dom.extract_list", parameters: { extractList: { item: ".row", fields: { name: "@data-name", status: "@data-status" } } }, metadata: {} });
  const data = automationStudioDatasetCaptureData.of(result.result)!;
  const matched = data.records.filter((record) => automationStudioRecordConditionHolds({ field: "status", equals: ["wanted"] }, record.status as string, 1));
  assert.deepEqual(matched, [{ name: "late only match", status: "wanted" }]);
  assert.equal(data.records.length, 1_005);
  assert.equal((webNodeReadResult(result.result.payload) as JsonObject).kind, "captured_read");
  const preview = (webNodeReadResult(result.result.payload) as JsonObject).preview as JsonObject;
  assert.ok((preview.sampledCount as number) < 1_005);
  assert.equal(preview.omittedCount, 1_005 - (preview.sampledCount as number));
  assert.doesNotMatch(JSON.stringify(webNodeReadResult(result.result.payload)), /late only match/u);
  assert.doesNotMatch(JSON.stringify(result), /late only match/u);
});

test("a complete legacy list value over64KiB survives the deliberately selected private replay alias", async () => {
  const value = `complete-list-value-${"x".repeat(96 * 1_024)}`, fixture = captureFixture([{ text: value }, { text: "other" }]);
  const parameters = { extractList: { item: ".row", fields: { text: ":scope" }, selection: { version: 1, limit: 1 } } };
  const run = { gateway: { eligibleSessionIds: () => [], executeAction: async () => ({ status: "succeeded", payload: fixture.payload }), readDatasetCaptureRecords: () => readAutomationStudioDatasetCaptureRecords({ reader: fixture.reader, recordsCapture: fixture.ref, datasetCaptures: [fixture.receipt] }) }, sessionId: "session.synthetic", request: { callId: "call.synthetic", toolId: "web.run_node", value: {}, projectId: "project.synthetic", flowId: "flow.synthetic" } } as Parameters<typeof webNodeDispatchWithRetries>[0];
  const result = await webNodeDispatchWithRetries(run, { definitionId: "web.output.dom-extract_list", effect: "observe" }, { actionType: "web.dom.extract_list", parameters, metadata: {} });
  assert.equal(automationStudioDatasetCaptureData.of(result.result)?.records.length, 2);
  assert.deepEqual(webNodeReplayFlowRows(parameters, result.result.payload)?.records, [{ text: value }]);
  assert.doesNotMatch(JSON.stringify(result), /complete-list-value/u);
});
