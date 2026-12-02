import { sha256 } from "@fluxiq-web-extension/test-evidence";
import { canonicalClonePackageJson, type ClonePackage } from "@fluxiq-web-extension/test-contracts";
import { WebPanelAuthSessionCache } from "../../auth-session.js";
import { ClonePackageCache } from "../../clone-cache.js";
import { exportClonePackage } from "../../clone-source-exporter.js";
import { ExistingFluxIQControlClient } from "../../existing-fluxiq-control.js";
import { RunnerFailure } from "../../failure.js";
import { connectPanelSessionSdk } from "../../flow-lane/index.js";
import type { ExportedFluxNodeFlow } from "../../isolated-flow-importer.js";
import type { CloneTargetConfiguration } from "../../target-config.js";
import { pendingCloneDestination } from "./pending-clone-destination.js";

/**
 * The source Flow this run will replay in isolation: the clone package (the source as read, its dependencies and the hash
 * the run manifest attests it by, which also proves the source unchanged after the run) and the FluxNode export the
 * destination imports (`importFlow`), which is what the clone replays.
 */
export type ExportedRunClonePackage = { clonePackage: ClonePackage; clonePackageHash: string; fluxNodeExport: ExportedFluxNodeFlow };

/** How the source Flow is exported as its FluxNode, by its id from the project it lives in; a test hands in a stand-in. */
export type CloneSourceFlowExporter = (flow: { flowId: string; home: string }) => Promise<ExportedFluxNodeFlow>;

/**
 * Exports the configured source Flow into a clone package addressed at a *pending* destination, before the isolated Core
 * that will host it exists, then exports the same Flow as its FluxNode (`exportFlow({ flowId, home })`, Core's export by
 * Flow, B13 wave 4). Any Flow exports this way: one that is a FluxNode's exports as that FluxNode, and one that is not
 * names the FluxNode a run of it would be, without registering it. An export of any other Flow is refused.
 *
 * It does not refuse an incompatible source. The caller records the package and its hash first and refuses afterwards, so
 * a run stopped by an unsafe dependency still carries the package it read into its evidence and still has its source
 * verified unchanged during cleanup.
 */
export async function exportRunClonePackage(target: CloneTargetConfiguration, run: { runId: string; runsDirectory: string }, exportFlow?: CloneSourceFlowExporter): Promise<ExportedRunClonePackage> {
  const clonePackage = await exportClonePackage(target, {
    destination: pendingCloneDestination(run.runId, target.source),
    cache: new ClonePackageCache(run.runsDirectory),
    sessionCache: new WebPanelAuthSessionCache(run.runsDirectory),
  });
  const source = { flowId: clonePackage.source.flowId, home: clonePackage.source.projectId };
  const fluxNodeExport = await (exportFlow ?? await sourceExporter(target, run.runsDirectory))(source);
  if (fluxNodeExport.flowId !== target.source.flowId) throw new RunnerFailure("recording.persistence", `The source Flow's export (FluxNode "${fluxNodeExport.name}") names Flow ${fluxNodeExport.flowId}, not the configured source Flow ${target.source.flowId}`);
  return { clonePackage, clonePackageHash: sha256(canonicalClonePackageJson(clonePackage)), fluxNodeExport };
}

/** `exportFlow({ flowId, home })` on the source server, over a panel session of the source's own credentials, cached under the runs directory. */
async function sourceExporter(target: CloneTargetConfiguration, runsDirectory: string): Promise<CloneSourceFlowExporter> {
  const control = new ExistingFluxIQControlClient(target.source.baseUrl);
  const credentials = target.source.credentials;
  await control.login({ username: credentials.username, password: credentials.password, ...(credentials.authorizationPin ? { pin: credentials.authorizationPin } : {}), ...(credentials.totp ? { totp: credentials.totp } : {}) }, { sessionCache: new WebPanelAuthSessionCache(runsDirectory), ...(target.freshLogin ? { freshLogin: true } : {}) });
  const sdk = await connectPanelSessionSdk(control);
  return (flow) => sdk.exportFlow(flow);
}
