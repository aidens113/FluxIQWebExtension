import type { EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { normalizeAddressKey, parseHttpAddress } from "../address";

/** Whether `view` sits at the starting web address by origin, normalized pathname, and query parameters. */
export function webEnvironmentScopeAtStart(view: EnvironmentView, start: string): boolean {
  const startUrl = parseHttpAddress(start);
  if (!startUrl) return false;
  const rawViewUrl = typeof view.context?.url === "string" ? view.context.url : "";
  const viewUrl = parseHttpAddress(rawViewUrl);
  if (!viewUrl) return false;
  return normalizeAddressKey(viewUrl) === normalizeAddressKey(startUrl);
}
