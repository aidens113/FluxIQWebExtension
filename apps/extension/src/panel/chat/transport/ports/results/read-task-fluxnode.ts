import type { ChatResult } from "@fluxiq/ui-components";
import { AUTOMATION_PANEL_MESSAGES } from "../../../../../shared/protocol";
import type { PanelStore } from "../../../../state";
import { asRecord, payloadOf, refusalOf } from "../../reply";

const PAGE = 100;
const GONE = "That task is no longer here.";
const UNREADABLE = "FluxIQ's list of your tasks could not be read.";
const NO_NODE = "I cannot tell which FluxNode this task is, so I cannot run it again.";

/**
 * The name of the FluxNode a task is, as Core's `list-project-tasks` row for it says (`fluxNodeName`). Core has no read of one
 * task, so the list is read a page at a time, newest first, until the task is found. The name is Core's, never derived here:
 * a task's id is not it (a chat task's FluxNode is `chat.<hex>`).
 */
export async function readTaskFluxNode(request: PanelStore["request"], query: { projectId: string; taskId: string }): Promise<ChatResult<string>> {
  const seen = new Set<string>();
  let cursor: string | undefined;
  for (;;) {
    const reply = await request({ type: AUTOMATION_PANEL_MESSAGES.listTasks, projectId: query.projectId, limit: PAGE, cursor });
    const refused = refusalOf(reply);
    if (refused !== undefined) return refused;
    const payload = payloadOf(reply);
    if (!payload.ok) return payload;
    const rows = payload.value.tasks;
    if (!Array.isArray(rows)) return { ok: false, sentence: UNREADABLE };
    const row = rows.map(asRecord).find((candidate) => candidate?.taskId === query.taskId);
    if (row !== undefined) return typeof row.fluxNodeName === "string" && row.fluxNodeName !== "" ? { ok: true, value: row.fluxNodeName } : { ok: false, sentence: NO_NODE };
    const next = payload.value.nextCursor;
    if (typeof next !== "string" || next === "" || seen.has(next)) return { ok: false, sentence: GONE };
    seen.add(next);
    cursor = next;
  }
}
