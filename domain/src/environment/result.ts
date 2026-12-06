import type { EnvironmentActionReply, EnvironmentActionResult } from "@fluxiq/contracts/environment-nodes";
import { WEB_AUTOMATION_FAILURE_CODES } from "../runtime/failure";

const CLOSED_FAILURE_CODE = /^[a-z][a-z0-9_.-]{1,127}$/u;
const TIMEOUT_PROSE = /\btimed\s*out\b/iu;

/**
 * Normalizes a client gateway reply for Core: closed failure codes travel as
 * `error` (so Core never treats `"Timed out waiting for text: ..."` prose as a
 * result code), while human explanations stay on `message`.
 */
export function webEnvironmentResult(reply: EnvironmentActionReply): EnvironmentActionResult {
  const result: EnvironmentActionResult = { status: reply.status };
  if (reply.payload.view !== undefined) result.view = reply.payload.view;
  if (reply.payload.data !== undefined) result.data = reply.payload.data;
  if (reply.message !== undefined) result.message = reply.message;
  if (reply.personNeeded === true) result.personNeeded = true;
  if (reply.error !== undefined) {
    if (CLOSED_FAILURE_CODE.test(reply.error)) {
      result.error = reply.error;
    } else if (reply.status === "timed_out" || TIMEOUT_PROSE.test(reply.error)) {
      result.error = WEB_AUTOMATION_FAILURE_CODES.TIMEOUT;
    } else {
      result.error = WEB_AUTOMATION_FAILURE_CODES.ACTION_FAILED;
    }
  } else if (reply.status === "timed_out") {
    result.error = WEB_AUTOMATION_FAILURE_CODES.TIMEOUT;
  }
  return result;
}
