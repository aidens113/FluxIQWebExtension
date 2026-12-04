import type { EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { fluxNodeScopeAllowsSite, type FluxNodeScope } from "@fluxiq/contracts/fluxnode";
import { httpAddress } from "./http-address";

/**
 * Whether a page is inside a FluxNode's scope: its sites, read from the view's
 * `url`. A view with no readable address is outside every scope that names
 * sites, and a scope that names apps is for another environment: both refuse.
 */
export function webEnvironmentScopeAllows(view: EnvironmentView, scope: FluxNodeScope): boolean {
  if (scope.apps !== undefined) return false;
  if (scope.sites === undefined) return true;
  const url = httpAddress(view.context?.url ?? "");
  return url !== undefined && fluxNodeScopeAllowsSite(scope, url.host);
}
