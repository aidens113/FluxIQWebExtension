import { createHash } from "node:crypto";
import type { FluxIQ } from "@fluxiq/sdk";
import { RunnerFailure } from "./failure.js";
import type { FluxIQControlClient, FluxIQHttpOptions } from "./http-control/index.js";

export type IsolatedDestinationControl = Pick<FluxIQControlClient, "createProject">;
export type RunOwnedCloneProject = { projectId: string; name: string };

/** A FluxNode's learned Flow as `exportFlow` gives it, on the source server; what a clone carries. */
export type ExportedFluxNodeFlow = Awaited<ReturnType<FluxIQ["exportFlow"]>>;

/** The part of the SDK client an import needs, on the destination server; a test hands in a stand-in. */
export type IsolatedFlowImportSdk = Pick<FluxIQ, "importFlow">;

/**
 * The clone in its run-owned project: the FluxNode it is filed under (`name`, `specHash`), the Flow Core made for it,
 * and the steps it will replay, whose digest is the source's own (`stepsDigest`), so a later run that replays them is
 * provably running the cloned Flow.
 */
export type IsolatedCloneImportResult = { projectId: string; flowId: string; name: string; specHash: string; flowPath: string; stepsDigest: string; sourceFlowId: string; attested: true };

/** Creates only a disposable destination project, through Core's public API: the project an import is filed in. */
export async function createRunOwnedCloneProject(
  control: IsolatedDestinationControl,
  input: { runId: string; sourceContentHash: string; authorizationPin: string; domainId?: string | null } & FluxIQHttpOptions,
): Promise<RunOwnedCloneProject> {
  requiredText(input.runId, "runId"); requiredDigest(input.sourceContentHash, "sourceContentHash"); requiredText(input.authorizationPin, "authorizationPin");
  const suffix = createHash("sha256").update(`${input.runId}\0${input.sourceContentHash}`).digest("hex").slice(0, 20);
  const name = `Clone test ${suffix}`;
  const projectId = await control.createProject({ name, description: `Run-owned isolated clone destination ${suffix}`, domainId: input.domainId ?? "web-automation", authorizationPin: input.authorizationPin }, requestBounds(input));
  requiredText(projectId, "destination projectId");
  return { projectId, name };
}

/**
 * Takes a FluxNode's exported Flow into a run-owned project through the FluxNode API (`importFlow`), so that FluxNode's
 * next run there (by name, `context.home`) replays it. Core checks the export (its spec hash, its steps against its
 * digest) and registers it; this refuses anything that would make the clone not the source's Flow or not isolated:
 * an export with no saved steps, an import filed outside the destination, one that found the name already there (the
 * destination is the run's own, so it must be new), and one whose steps digest is not the export's.
 */
export async function importExportedFlowIntoIsolatedDestination(
  sdk: IsolatedFlowImportSdk,
  input: { flow: ExportedFluxNodeFlow; destinationProjectId: string; name?: string },
): Promise<IsolatedCloneImportResult> {
  requiredText(input.destinationProjectId, "destinationProjectId");
  const stepsDigest = input.flow.stepsDigest;
  if (stepsDigest === undefined) fail("The exported Flow has no saved steps, so there is nothing a clone could replay");
  const imported = await sdk.importFlow(input.flow, { home: input.destinationProjectId, replace: false, ...(input.name === undefined ? {} : { name: input.name }) });
  if (imported.projectId !== input.destinationProjectId) fail("The imported Flow escaped the run-owned destination project");
  if (!imported.created) fail("The run-owned destination already held this FluxNode, so the clone is not isolated");
  if (imported.flowId === input.flow.flowId) fail("Clone destination identifiers must differ from source identifiers");
  if (imported.stepsDigest !== stepsDigest) fail("The imported Flow's steps are not the exported Flow's steps", { exported: stepsDigest, imported: imported.stepsDigest });
  return { projectId: imported.projectId, flowId: imported.flowId, name: imported.name, specHash: imported.specHash, flowPath: imported.flowPath, stepsDigest: imported.stepsDigest, sourceFlowId: input.flow.flowId, attested: true };
}

function requestBounds(input: FluxIQHttpOptions): FluxIQHttpOptions { return { ...(input.signal ? { signal: input.signal } : {}), ...(input.timeoutMs === undefined ? {} : { timeoutMs: input.timeoutMs }) }; }
function requiredText(value: unknown, at: string): string { if (typeof value !== "string" || !value.trim()) fail(`${at} must be a non-empty string`); return value; }
function requiredDigest(value: unknown, at: string): string { const text = requiredText(value, at); if (!/^[a-f0-9]{64}$/.test(text)) fail(`${at} must be a SHA-256 digest`); return text; }
function fail(message: string, details?: Readonly<Record<string, unknown>>): never { throw new RunnerFailure("recording.persistence", message, details ? { details } : {}); }
