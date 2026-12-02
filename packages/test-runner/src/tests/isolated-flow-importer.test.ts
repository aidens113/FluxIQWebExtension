import assert from "node:assert/strict";
import test from "node:test";
import { RunnerFailure } from "../failure.js";
import { createRunOwnedCloneProject, importExportedFlowIntoIsolatedDestination, type ExportedFluxNodeFlow, type IsolatedDestinationControl, type IsolatedFlowImportSdk } from "../isolated-flow-importer.js";

const DIGEST = "d".repeat(64);
const SPEC = "e".repeat(64);
/** A FluxNode's learned Flow as `exportFlow` gives it on the source server. */
const exported = { format: "fluxiq.fluxnode-flow", formatVersion: 1, name: "earbud-prices", specHash: SPEC, flowId: "flow.source", flowPath: "fluxnodes/earbud-prices", flowVersion: 3, pinned: false, exportedAt: 1, stepsDigest: DIGEST, flow: { saved: { steps: [{ kind: "act" }] } } } as unknown as ExportedFluxNodeFlow;
const imported = { name: "earbud-prices", specHash: SPEC, projectId: "project.clone", flowId: "flow.clone", flowPath: "fluxnodes/earbud-prices", stepsDigest: DIGEST, created: true };

function sdkAnswering(answer: Record<string, unknown>) {
  const calls: unknown[][] = [];
  const sdk = { importFlow: async (...args: unknown[]) => { calls.push(args); return answer; } } as unknown as IsolatedFlowImportSdk;
  return { sdk, calls };
}

test("creates a deterministic, run-owned project using the public destination seam", async () => {
  const calls: unknown[] = [];
  const control = { createProject: async (...args: unknown[]) => { calls.push(args); return "project.created"; } } as unknown as IsolatedDestinationControl;
  const result = await createRunOwnedCloneProject(control, { runId: "run.one", sourceContentHash: "a".repeat(64), authorizationPin: "123456", domainId: "web-automation", timeoutMs: 5000 });
  assert.equal(result.projectId, "project.created");
  assert.match(result.name, /^Clone test [a-f0-9]{20}$/);
  const [request, bounds] = calls[0] as [{ name: string; authorizationPin: string; domainId: string }, { timeoutMs: number }];
  assert.equal(request.name, result.name);
  assert.equal(request.authorizationPin, "123456");
  assert.equal(request.domainId, "web-automation");
  assert.deepEqual(bounds, { timeoutMs: 5000 });
  await assert.rejects(() => createRunOwnedCloneProject(control, { runId: "run.one", sourceContentHash: "not-a-digest", authorizationPin: "123456" }), /SHA-256 digest/u);
});

test("imports an exported Flow into the run-owned project through the FluxNode API, never replacing, and attests its steps", async () => {
  const { sdk, calls } = sdkAnswering(imported);
  const result = await importExportedFlowIntoIsolatedDestination(sdk, { flow: exported, destinationProjectId: "project.clone" });
  assert.deepEqual(calls, [[exported, { home: "project.clone", replace: false }]]);
  assert.deepEqual(result, { projectId: "project.clone", flowId: "flow.clone", name: "earbud-prices", specHash: SPEC, flowPath: "fluxnodes/earbud-prices", stepsDigest: DIGEST, sourceFlowId: "flow.source", attested: true });
  const renamed = sdkAnswering({ ...imported, name: "earbud-prices-clone" });
  await importExportedFlowIntoIsolatedDestination(renamed.sdk, { flow: exported, destinationProjectId: "project.clone", name: "earbud-prices-clone" });
  assert.deepEqual(renamed.calls[0]?.[1], { home: "project.clone", replace: false, name: "earbud-prices-clone" });
});

test("an import that is not the source's Flow, or not isolated, is refused", async () => {
  const refusedWith = async (answer: Record<string, unknown>, pattern: RegExp, flow: ExportedFluxNodeFlow = exported) => {
    await assert.rejects(() => importExportedFlowIntoIsolatedDestination(sdkAnswering(answer).sdk, { flow, destinationProjectId: "project.clone" }), (error: unknown) => error instanceof RunnerFailure && pattern.test(error.message));
  };
  await refusedWith({ ...imported, projectId: "project.other" }, /escaped the run-owned destination/u);
  await refusedWith({ ...imported, created: false }, /already held this FluxNode/u);
  await refusedWith({ ...imported, flowId: "flow.source" }, /must differ from source/u);
  await refusedWith({ ...imported, stepsDigest: "f".repeat(64) }, /not the exported Flow's steps/u);
  const { stepsDigest: _none, ...unsaved } = exported as unknown as Record<string, unknown>;
  await refusedWith(imported, /no saved steps/u, unsaved as unknown as ExportedFluxNodeFlow);
});
