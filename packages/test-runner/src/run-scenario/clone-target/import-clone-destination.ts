import type { ClonePackage } from "@fluxiq-web-extension/test-contracts";
import type { ExistingFluxIQControlClient } from "../../existing-fluxiq-control.js";
import { RunnerFailure } from "../../failure.js";
import { connectPanelSessionSdk } from "../../flow-lane/index.js";
import { createRunOwnedCloneProject, importExportedFlowIntoIsolatedDestination, type ExportedFluxNodeFlow, type IsolatedDestinationControl, type IsolatedFlowImportSdk } from "../../isolated-flow-importer.js";
import type { CloneRunState } from "../../run-manifest/index.js";
import { cloneDestinationAssessment } from "./clone-destination-assessment.js";

/** The destination Core's control, as much of it as the import uses: its panel session opens the SDK the import goes through. */
export type CloneDestinationControl = IsolatedDestinationControl & Pick<ExistingFluxIQControlClient, "listNativeNodeDefinitions" | "selectExistingContext" | "origin" | "sessionCookieValue">;

export type CloneDestinationImport = {
  control: CloneDestinationControl;
  /** The isolated Core's own project, whose node definitions the clone must find. */
  projectId: string | undefined;
  authorizationPin: string;
  runId: string;
  /** The run's clone record: the destination is stored here. */
  cloneState: CloneRunState;
  /** The package as the source export made it: what the destination's node definitions are checked against. */
  clonePackage: ClonePackage;
  /** The source FluxNode's exported Flow: what the destination imports and the clone replays. */
  fluxNodeExport: ExportedFluxNodeFlow;
  /** Replaces the SDK opened over the destination's panel session; a test hands in a stand-in. */
  sdk?: IsolatedFlowImportSdk;
  bundle: { writeStructured(relativePath: string, value: unknown): Promise<unknown> };
  /** Called with the destination project as soon as the import holds and before it is selected, so the run's cleanup reads the destination even when what follows fails. */
  useDestinationProject(projectId: string): void;
};

/**
 * Brings the exported source Flow into this run's isolated Core: refuses a destination that lacks a safe node definition
 * the Flow needs, creates the run-owned project, imports the source FluxNode's Flow into it through the FluxNode API
 * (`importFlow`, never replacing), hands the run the destination project, selects it, and records the package and the
 * import in the bundle. Core assigns the destination Flow's id; the clone is the source's Flow by its steps digest.
 */
export async function importCloneDestination(input: CloneDestinationImport): Promise<void> {
  const { control, authorizationPin, runId, cloneState, clonePackage } = input;
  const destinationDefinitions = await control.listNativeNodeDefinitions(input.projectId ?? "");
  const destinationAssessment = cloneDestinationAssessment(clonePackage, destinationDefinitions);
  if (destinationAssessment.compatibility.verdict !== "compatible") {
    throw new RunnerFailure("environment.missing", "Isolated Core does not provide every safe node definition required by the cloned Flow");
  }
  const destinationProject = await createRunOwnedCloneProject(control, { runId, sourceContentHash: clonePackage.source.contentHash, authorizationPin });
  const sdk = input.sdk ?? await connectPanelSessionSdk(control);
  const destination = await importExportedFlowIntoIsolatedDestination(sdk, { flow: input.fluxNodeExport, destinationProjectId: destinationProject.projectId });
  cloneState.destination = destination;
  input.useDestinationProject(destination.projectId);
  await control.selectExistingContext(destination.projectId);
  await input.bundle.writeStructured("snapshots/clone-package.json", clonePackage);
  await input.bundle.writeStructured("snapshots/clone-import.json", { projectId: destination.projectId, flowId: destination.flowId, name: destination.name, specHash: destination.specHash, stepsDigest: destination.stepsDigest, sourceFlowId: destination.sourceFlowId, clonePackageHash: cloneState.clonePackageHash, attested: destination.attested });
}
