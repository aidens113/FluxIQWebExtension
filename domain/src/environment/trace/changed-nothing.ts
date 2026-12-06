import type { EnvironmentActionReply } from "@fluxiq/contracts/environment-nodes";

/** Whether `reply` indicates the runtime skipped acting because the control already held the requested state. */
export function webEnvironmentChangedNothing(reply: EnvironmentActionReply): boolean {
  const data = reply.payload.data;
  if (typeof data !== "object" || data === null || Array.isArray(data)) return false;
  return (data as Record<string, unknown>).skipped === "already_in_state";
}
