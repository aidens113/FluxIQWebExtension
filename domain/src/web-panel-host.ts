import type { FluxIQ } from "fluxiq";
import { registerEnvironment } from "fluxiq/automation";
import { webEnvironment } from "./environment";
import { readHostBuildIdentity } from "./host-build-identity";

/**
 * Entry point loaded by the FluxIQ web process. Registers `webEnvironment`
 * with Core and binds the built host module's provenance onto its native
 * node runtime before or across any retained host reload.
 */
export function registerFluxIQHost(fluxiq: FluxIQ): FluxIQ {
  // Capture provenance before any domain, recording, or host IO mutation.
  const hostBuildIdentity = readHostBuildIdentity();
  if (!fluxiq.domains.maybeGet(webEnvironment.id)) {
    registerEnvironment(fluxiq, webEnvironment);
  }
  const bundle = fluxiq.runtimeBundles?.forDomain(webEnvironment.id);
  const nodes = bundle && bundle !== fluxiq.runtimeBundles?.fallback
    ? bundle.nodes
    : undefined;
  if (nodes) {
    fluxiq.programs.automationStudio.bindNativeNodeRuntime(nodes, hostBuildIdentity);
  }
  return fluxiq;
}

export default registerFluxIQHost;
