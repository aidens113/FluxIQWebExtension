import type { EnvironmentActionCall, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { checkNavigateAction } from "./navigate";
import { checkNextPageAction } from "./next-page";
import { checkReadAction } from "./read";
import { checkSelectAction } from "./select";

/** Environment-specific permission check before running `call` against `view`. */
export function webEnvironmentCheck(call: EnvironmentActionCall, view: EnvironmentView): true | string {
  if (call.action === "navigate") return checkNavigateAction(call, view);
  if (call.action === "read") return checkReadAction(call);
  if (call.action === "select") return checkSelectAction(call, view);
  if (call.action === "next_page") return checkNextPageAction(call, view);
  return true;
}
