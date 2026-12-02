import assert from "node:assert/strict";
import test from "node:test";
import type { CloneJsonObject } from "@fluxiq-web-extension/test-contracts";
import { hashCanonicalJson } from "../clone-policy.js";
import { exportClonePackage, type ReadOnlyCloneSourceClient } from "../clone-source-exporter.js";
import { createRunOwnedCloneProject, importExportedFlowIntoIsolatedDestination, type ExportedFluxNodeFlow, type IsolatedDestinationControl, type IsolatedFlowImportSdk } from "../isolated-flow-importer.js";
import type { CloneTargetConfiguration } from "../target-config.js";

test("exports and classifies a source Flow without mutating it, and imports the source FluxNode's Flow into a run-owned project", async () => {
  const sourceCalls: string[] = [];
  const destinationCalls: string[] = [];
  const sourceDocument: CloneJsonObject = {
    schemaVersion: "0.1", projectId: "project.source", flowId: "flow.source", name: "Synthetic pipeline",
    description: "Source remains immutable", scope: { kind: "domain", domainId: "web-automation" }, visibility: "private",
    origin: "manual", source: { mode: "visual" }, interface: { inputs: [], outputs: [] }, errors: [], variables: [],
    nodes: [{ id: "start", definitionId: "builtin.control.start" }, { id: "type", definitionId: "web.dom.type" }],
    edges: [{ id: "start-type", sourceNodeId: "start", sourcePortId: "success", targetNodeId: "type", targetPortId: "in" }],
    publication: { status: "draft" }, createdAt: 10, updatedAt: 20,
  };
  const sourceHashBefore = hashCanonicalJson(sourceDocument);
  const sourceBytesBefore = JSON.stringify(sourceDocument);
  const source: ReadOnlyCloneSourceClient = {
    async login() { sourceCalls.push("auth.login"); return "login"; },
    async validateCurrentSession() { sourceCalls.push("auth.session"); return { identityEndpointAvailable: true, username: "runner" }; },
    async requireProject() { sourceCalls.push("projects"); return { id: "project.source", name: "Source", description: "", domainId: "web-automation", createdAt: 1, updatedAt: 2 }; },
    async listFlowSummaries() { sourceCalls.push("list-flow-summaries"); return [{ flowId: "flow.source", name: "Synthetic pipeline", sourceMode: "visual", nodeCount: 2, edgeCount: 1, updatedAt: 20 }]; },
    async getExactFlow() { sourceCalls.push("get-flow"); return { flowId: "flow.source", projectId: "project.source", name: "Synthetic pipeline", updatedAt: 20, contentHash: sourceHashBefore, document: sourceDocument as Record<string, unknown> }; },
    async inspectFlowDependencies() { sourceCalls.push("inspect-flow-dependencies"); return { dependencies: [], usedBy: [], availableUpgrades: [] }; },
    async listNativeNodeDefinitions() { sourceCalls.push("list-native-node-definitions"); return [
      { id: "builtin.control.start", version: "1.0.0", sourceKind: "builtin", executable: true, externalSideEffect: false },
      { id: "web.dom.type", version: "1.0.0", sourceKind: "importer", sourceDomainId: "web-automation", executable: true, externalSideEffect: false },
    ]; },
  };

  const destination: IsolatedDestinationControl = {
    async createProject() { destinationCalls.push("create-project"); return "project.destination"; },
  };
  // The clone the destination imports is the source FluxNode's exported Flow (`exportFlow`), not the package.
  const stepsDigest = "d".repeat(64);
  const fluxNodeExport = { format: "fluxiq.fluxnode-flow", formatVersion: 1, name: "synthetic-pipeline", specHash: "e".repeat(64), flowId: "flow.source", flowPath: "fluxnodes/synthetic-pipeline", flowVersion: 1, pinned: false, exportedAt: 1, stepsDigest, flow: {} } as unknown as ExportedFluxNodeFlow;
  const sdk = { importFlow: async (_flow: unknown, options: { home?: string }) => { destinationCalls.push(`import:${options.home}`); return { name: "synthetic-pipeline", specHash: "e".repeat(64), projectId: options.home, flowId: "flow.clone", flowPath: "fluxnodes/synthetic-pipeline", stepsDigest, created: true }; } } as unknown as IsolatedFlowImportSdk;
  const project = await createRunOwnedCloneProject(destination, { runId: "run.synthetic", sourceContentHash: sourceHashBefore, authorizationPin: "123456" });
  const target: CloneTargetConfiguration = { mode: "clone", source: { baseUrl: "https://source.example.test", projectId: "project.source", flowId: "flow.source", credentials: { username: "runner", password: "source-password" } } };
  const clonePackage = await exportClonePackage(target, { destination: { projectId: project.projectId, flowId: "flow.pending" }, createClient: () => source });
  const imported = await importExportedFlowIntoIsolatedDestination(sdk, { flow: fluxNodeExport, destinationProjectId: project.projectId });

  assert.deepEqual(sourceCalls, ["auth.login", "auth.session", "projects", "list-flow-summaries", "get-flow", "inspect-flow-dependencies", "list-native-node-definitions"]);
  assert.deepEqual(destinationCalls, ["create-project", "import:project.destination"]);
  assert.equal(hashCanonicalJson(sourceDocument), sourceHashBefore);
  assert.equal(JSON.stringify(sourceDocument), sourceBytesBefore);
  assert.equal(clonePackage.source.contentHash, sourceHashBefore);
  assert.notEqual(imported.projectId, "project.source");
  assert.notEqual(imported.flowId, "flow.source");
  assert.equal(imported.stepsDigest, stepsDigest);
  assert.equal(imported.attested, true);
});
