import assert from "node:assert/strict";
import test from "node:test";
import type { FluxIQ } from "fluxiq";
import { runAutomationStudioGraph, runWithAutomationStudioEvidenceBuildScope, automationStudioDatasetCaptureData, type AutomationStudioFlowDocument, type AutomationStudioNativeNodeContext } from "fluxiq/automation";
import type { JsonObject } from "fluxiq/core";
import { dispatchWebAutomationOutput } from "../gateway-output-dispatcher";
import { webAutomationOutputNodeDefinitions, webAutomationOutputNodeId } from "../../output-nodes";
import { createWebAutomationOutputNodeImplementationBundle } from "../../output-nodes";
import { captureFixture } from "../../runtime/llm-evidence/node-run/tests/capture-fixture";

test("saved dispatch lifts only settled top-level canonical capture receipts and always requires capture", async () => {
  const current = captureFixture([{ name: "current" }], "capture.current"), prior = captureFixture([{ name: "prior" }], "capture.prior");
  const commands: JsonObject[] = [];
  const fluxiq = { programs: { automationStudio: { runDatasets: { datasetCaptureReader: () => current.reader } }, clientGateway: { snapshot: () => ({ sessions: [{ sessionId: "session", status: "ready", clientType: "extension", capabilities: [{ id: "web.actions", metadata: { domainId: "web-automation" } }] }] }) }, automationStudioClientGateway: { executeAction: async (_session: string, command: JsonObject) => { 
    commands.push(command); 
    return { commandId: "command", status: "succeeded", payload: { ...current.payload, extracted: ["legacy-inline-sentinel"], result: { recordsCapture: prior.ref, datasetCaptures: [prior.receipt], extracted: ["legacy-inline-sentinel"] } } }; 
  } } } } as unknown as FluxIQ;
  for (const outputId of ["web.dom.extract", "web.dom.extract_list", "web.dom.extract_hierarchy"]) {
    const result = await runWithAutomationStudioEvidenceBuildScope({ projectId: "project", flowId: "flow", buildId: "build" }, () => dispatchWebAutomationOutput(fluxiq, { domainId: "web-automation", outputId, payload: outputId === "web.dom.extract_list" ? { extractList: { item: ".row", fields: { name: "@data-name" } } } : {} }));
    assert.equal(result.ok, true, result.error);
    assert.deepEqual(result.payload?.recordsCapture, current.ref); 
    assert.deepEqual(result.payload?.datasetCaptures, [current.receipt]);
    const nested = (result.payload?.result as JsonObject).result as JsonObject;
    assert.deepEqual(nested, {});
    assert.doesNotMatch(JSON.stringify(result), /legacy-inline-sentinel/u);
  }
  assert.ok(commands.every((command) => (command.metadata as JsonObject).datasetCaptureRequired === true));
});

test("actual Core attempt holder hydrates complete saved scalar and hierarchy data before their registered ports bind", async () => {
  const long = "complete-scalar-sentinel ".repeat(6_000);
  const graph: JsonObject = { format: "web.hierarchy.v1", occurrence: { id: "source:0", ordinal: 0, readId: "source", sourceId: "source", capturedAt: 1 }, rootId: 0, nodes: Array.from({ length: 1_503 }, (_, id) => ({ id, kind: "text", value: id === 1_502 ? "late-graph-sentinel" : "ordinary" })), coverage: { scope: "loaded_roots", closedShadow: "not_observable", issues: [], exclusions: { count: 0, reasons: [] } } };
  const bundle = createWebAutomationOutputNodeImplementationBundle();
  for (const kind of ["scalar", "hierarchy"] as const) {
    const outputId = kind === "scalar" ? "web.dom.extract" : "web.dom.extract_hierarchy";
    const fixture = captureFixture(kind === "scalar" ? [{ value: long }] : [graph]);
    const definition = webAutomationOutputNodeDefinitions.find((node) => node.id === webAutomationOutputNodeId(outputId))!;
    const fluxiq = { programs: { automationStudio: { runDatasets: { datasetCaptureReader: () => fixture.reader } }, clientGateway: { snapshot: () => ({ sessions: [{ sessionId: "session", status: "ready", clientType: "extension", capabilities: [{ id: "web.actions", metadata: { domainId: "web-automation" } }] }] }) }, automationStudioClientGateway: { executeAction: async () => ({ commandId: "command", status: "succeeded", payload: { ...fixture.payload, extracted: ["legacy-inline-sentinel"], result: { extracted: ["legacy-inline-sentinel"] } } }) } } } as unknown as FluxIQ;
    const flow: AutomationStudioFlowDocument = { schemaVersion: "0.1", flowId: `flow.${kind}`, ownerKind: "task", ownerId: "task.synthetic", name: "Synthetic capture", createdAt: 1, updatedAt: 1, nodes: [{ id: "read", definitionId: definition.id, metadata: { bootstrapSymbolicKey: "read" }, parameterValues: { selector: ".synthetic" } }, { id: "consume", definitionId: "synthetic.consume", parameterValues: { value: { $state: { path: kind === "scalar" ? "$node.read.value" : "$node.read.records" } } } }], edges: [{ id: "next", sourceNodeId: "read", sourcePortId: "success", targetNodeId: "consume", targetPortId: "in" }] };
    let consumed = false, holder = false;
    const trace = await runWithAutomationStudioEvidenceBuildScope({ projectId: "project", flowId: "flow", buildId: "build" }, () => runAutomationStudioGraph(flow, {
      datasetCaptureReader: fixture.reader,
      nativeNodeExecutor: async ({ node, inputs }) => {
        if (node.id === "consume") {
          if (kind === "scalar") assert.equal(node.parameterValues?.value, long);
          else { 
          const rows = node.parameterValues?.value as JsonObject[]; 
          assert.equal(rows.length, 1); 
          assert.equal((rows[0]!.nodes as JsonObject[]).length, 1_503); 
          assert.equal((rows[0]!.nodes as JsonObject[]).at(-1)?.value, "late-graph-sentinel"); 
        }
          consumed = true; 
        return { result: { status: "success", route: "success", outputs: {} } };
        }
        const implementation = bundle.implementations[outputId]!;
        return { result: await implementation({ inputs, parameters: node.parameterValues ?? {}, log: () => undefined } as unknown as AutomationStudioNativeNodeContext), declaredOutputs: definition.outputs };
      },
      effectDispatcher: async (effect) => {
        const payload = effect.payload as JsonObject;
        const dispatched = await dispatchWebAutomationOutput(fluxiq, { domainId: "web-automation", outputId: payload.outputId as string, payload: payload.parameters as JsonObject });
        return { status: dispatched.ok ? "success" : "failed", route: dispatched.ok ? "success" : "failed", outputs: { result: dispatched.payload! } };
      }
    }, (executed) => { 
      const result = executed.attempts[0]?.outputs.result as JsonObject; 
      holder = (result.recordsCapture as JsonObject)?.captureId === fixture.ref.captureId; 
    }));
    assert.equal(trace.status, "succeeded", trace.message); 
    assert.equal(consumed, true); 
    assert.equal(holder, true);
    assert.doesNotMatch(JSON.stringify(trace), /complete-scalar-sentinel|late-graph-sentinel|legacy-inline-sentinel/u);
  }
});

test("missing/foreign trusted scope is refused and client-selected project fields grant nothing", async () => {
  const fixture = captureFixture([{ name: "project-owned" }]);
  const projects: string[] = [];
  const fluxiq = { programs: { automationStudio: { runDatasets: { datasetCaptureReader: (projectId: string) => { 
    projects.push(projectId); 
    return projectId === "project.owner" ? fixture.reader : { getReceipt: async () => { throw new Error("capture.not_authorized"); }, chunks: async function* () { throw new Error("capture.not_authorized"); } }; 
  } } }, clientGateway: { snapshot: () => ({ sessions: [{ sessionId: "session", status: "ready", clientType: "extension", capabilities: [{ id: "web.actions", metadata: { domainId: "web-automation" } }] }] }) }, automationStudioClientGateway: { executeAction: async () => ({ commandId: "command", status: "succeeded", payload: fixture.payload }) } } } as unknown as FluxIQ;
  const request = { domainId: "web-automation", outputId: "web.dom.extract_hierarchy", payload: { projectId: "project.owner" }, metadata: { projectId: "project.owner" } };
  const missing = await dispatchWebAutomationOutput(fluxiq, request); 
  assert.equal(missing.ok, false); 
  assert.match(missing.error!, /capture.trusted_scope_required/u); 
  assert.deepEqual(projects, []);
  const foreign = await runWithAutomationStudioEvidenceBuildScope({ projectId: "project.foreign", flowId: "flow", buildId: "build" }, () => dispatchWebAutomationOutput(fluxiq, request));
  assert.equal(foreign.ok, false); 
  assert.equal(foreign.error, "capture.storage_failed"); 
  assert.deepEqual(projects, ["project.foreign"]);
});

test("actual generic saved action seals read selection for loop ports while answer limits stay separate", async () => {
  const fixture = captureFixture([{ name: "private c" }, { name: "private a" }, { name: "private a" }, { name: "private b" }]);
  const schema = { schemaVersion: "0.1", fields: [{ id: "name", label: "Name", valueType: "string" }] };
  const recordOutput = { datasetId: "answer", schema, writeMode: "append", recordsPath: "result.extracted", maxRecords: 1, process: { limit: 1 } };
  const fluxiq = { programs: { automationStudio: { runDatasets: { datasetCaptureReader: () => fixture.reader } }, clientGateway: { snapshot: () => ({ sessions: [{ sessionId: "session", status: "ready", clientType: "extension", capabilities: [{ id: "web.actions", metadata: { domainId: "web-automation" } }] }] }) }, automationStudioClientGateway: { executeAction: async () => ({ commandId: "command", status: "succeeded", payload: { ...fixture.payload, recordSelection: { limit: 1 } } }) } } } as unknown as FluxIQ;
  for (const selection of [undefined, { version: 1, limit: 2 }] as const) {
    const parameters = { extractList: { item: ".row", fields: { name: "@data-name" }, ...(selection === undefined ? {} : { selection, dedupe: { by: ["name"] }, sort: [{ field: "name", order: "asc", as: "text" }] }) } };
    const flow: AutomationStudioFlowDocument = { schemaVersion: "0.1", flowId: "flow.saved", ownerKind: "task", ownerId: "task.synthetic", name: "Generic saved read", createdAt: 1, updatedAt: 1, nodes: [
      { id: "read", definitionId: "builtin.policy.action", metadata: { bootstrapSymbolicKey: "read" }, parameterValues: { outputId: "web.dom.extract_list", parameters, recordOutput } },
      { id: "consume", definitionId: "synthetic.consume", parameterValues: { records: { $state: { path: "$node.read.records" } } } }
    ], edges: [{ id: "next", sourceNodeId: "read", sourcePortId: "success", targetNodeId: "consume", targetPortId: "in" }] };
    let consumed = false, capturedCount = 0;
    const trace = await runWithAutomationStudioEvidenceBuildScope({ projectId: "project", flowId: "flow.saved", buildId: "build" }, () => runAutomationStudioGraph(flow, {
      datasetCaptureReader: fixture.reader,
      nativeNodeExecutor: async ({ node }) => {
        assert.equal(node.id, "consume", "the saved read must execute Core's real builtin.policy.action");
        assert.deepEqual(node.parameterValues?.records, selection === undefined ? [{ name: "private c" }, { name: "private a" }, { name: "private a" }, { name: "private b" }] : [{ name: "private a" }, { name: "private b" }]);
        consumed = true; 
      return { result: { status: "success", route: "success", outputs: {} } };
      },
      effectDispatcher: async (effect) => {
        const effectPayload = effect.payload as JsonObject;
        const result = await dispatchWebAutomationOutput(fluxiq, { domainId: "web-automation", outputId: effectPayload.outputId as string, payload: effectPayload.parameters as JsonObject });
        assert.equal(result.ok, true, result.error);
        assert.equal(automationStudioDatasetCaptureData.of(result.payload)?.records.length, 4);
        assert.equal(Object.hasOwn(result.payload!, "recordSelection"), false);
        return { status: "success", route: "success", outputs: { result: result.payload! } };
      },
      onRecordBatch: (batch) => {
        capturedCount = batch.rows.length;
        assert.equal(batch.process?.limit, 1, "answer-only limit is retained for answer processing");
        assert.equal(batch.source?.datasetCaptures[0]?.recordCount, 4);
        return { runId: "run.synthetic", datasetId: batch.datasetId, nodeIds: [batch.nodeId], schemaDigest: "fixture", recordCount: batch.rows.length, truncated: false, invalidCount: 0, updatedAt: 1 };
      }
    }));
    assert.equal(trace.status, "succeeded", JSON.stringify(trace)); 
    assert.equal(consumed, true);
    assert.equal(capturedCount, selection === undefined ? 4 : 2);
    assert.doesNotMatch(JSON.stringify(trace), /private [abc]/u);
  }
});

test("failed reads preserve authoritative complete-original/failed-derived receipts after wrapping", async () => {
  const fixture = captureFixture([{ name: "before mutation" }]);
  const failed = { ...fixture.receipt, captureId: "capture.failed", state: "failed", issues: ["source.changed"] };
  const canonical = [fixture.receipt, failed];
  const fluxiq = { programs: { clientGateway: { snapshot: () => ({ sessions: [{ sessionId: "session", status: "ready", clientType: "extension", capabilities: [{ id: "web.actions", metadata: { domainId: "web-automation" } }] }] }) }, automationStudioClientGateway: { executeAction: async () => ({ commandId: "command", status: "failed", message: "source.changed", payload: { datasetCaptures: canonical, result: { datasetCaptures: [fixture.receipt], recordsCapture: fixture.ref } } }) } } } as unknown as FluxIQ;
  const result = await dispatchWebAutomationOutput(fluxiq, { domainId: "web-automation", outputId: "web.dom.extract_list", payload: { extractList: { item: ".row", fields: { name: "@data-name" } } } });
  assert.equal(result.ok, false); 
  assert.deepEqual(result.payload?.datasetCaptures, canonical);
  assert.deepEqual(((result.payload?.result as JsonObject).result as JsonObject), {});
  assert.equal(automationStudioDatasetCaptureData.of(result.payload), undefined);
});
