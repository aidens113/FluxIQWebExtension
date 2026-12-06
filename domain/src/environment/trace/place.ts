import type { EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { normalizeAddressKey, parseHttpAddress } from "../address";

/** Normalized web address for `view` without fragment or volatile node/context state. */
export function webEnvironmentTracePlace(view: EnvironmentView): string {
  const rawUrl = typeof view.context?.url === "string" ? view.context.url : "";
  const parsed = parseHttpAddress(rawUrl);
  return parsed ? normalizeAddressKey(parsed) : "";
}
