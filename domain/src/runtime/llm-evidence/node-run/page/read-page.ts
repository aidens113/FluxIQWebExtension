import type { WebTargetScope } from "../../../target-reacquire/identity";
import { captureEvidence, type WebLlmEvidenceToolRequest } from "../../capture";
import type { WebLlmSnapshotBinding } from "../../sanitize";
import { RecoverableToolRejection } from "../../tool-rejection";
import type { WebNodeRun } from "../context";

/** A look at one scope, to find a stale target again where it stood (`../retries/scoped-look.ts`). */
export type WebNodePageOptions = { includeHidden?: true; scope: WebTargetScope };

/** One look: the page it read, or the refusal that said the page could not be read (the host's failure rides on it). */
export type WebNodePageRead =
  | { kind: "read"; page: WebLlmSnapshotBinding }
  | { kind: "unreadable"; rejection: RecoverableToolRejection };

/** One look, with an unreadable page kept apart from a readable one; any other fault is thrown as it always was. */
export async function webNodeReadPage(run: WebNodeRun, request: WebLlmEvidenceToolRequest, options?: WebNodePageOptions): Promise<WebNodePageRead> {
  try {
    return { kind: "read", page: run.restamp(await captureEvidence(run.gateway, run.sessionId, request, run.request.signal, undefined, options)) };
  } catch (error) {
    if (error instanceof RecoverableToolRejection && error.code === "page_unreadable") return { kind: "unreadable", rejection: error };
    throw error;
  }
}
