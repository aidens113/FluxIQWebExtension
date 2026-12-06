import type { EnvironmentActionCall } from "@fluxiq/contracts/environment-nodes";

const RELATIVE_VIEW_MOVE_ACTIONS = new Set(["scroll", "tab", "next_page", "back"]);

/** Classifies calls that relocate or page the view rather than acting only within the current place. */
export function webEnvironmentViewMove(call: EnvironmentActionCall): "absolute" | "relative" | undefined {
  if (call.action === "navigate") return "absolute";
  if (RELATIVE_VIEW_MOVE_ACTIONS.has(call.action)) return "relative";
  return undefined;
}
