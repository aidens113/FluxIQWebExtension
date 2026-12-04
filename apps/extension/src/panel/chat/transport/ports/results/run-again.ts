import type { ChatAddBudgetQuery, ChatResult, ChatRunAgainQuery, FluxNodeRunPort } from "@fluxiq/ui-components";
import type { PanelStore } from "../../../../state";
import { readOneAttempt } from "./read-core-outcomes";
import { readTaskFluxNode } from "./read-task-fluxnode";
import { runsOfAttempts } from "./runs-of-attempts";

/** The run a Run again started, and the FluxNode Core named for it (the tasks screen follows the run under that name). */
export type RunAgainStarted = { attemptId: string; fluxNodeName: string };

/**
 * A person's press of Run again on an attempt's answer: the task's FluxNode, run by the name Core's task row for it carries
 * (`fluxNodeName`). A task's id is not that name (a chat task's FluxNode is `chat.<hex>`, a task a FluxNode drove is that
 * FluxNode), so it is read from Core, never derived here. The chat re-reads the thread and tells the new attempt as it tells any.
 */
export async function runAttemptAgain(request: PanelStore["request"], fluxNodes: FluxNodeRunPort, query: ChatRunAgainQuery): Promise<ChatResult<RunAgainStarted>> {
  const name = await readTaskFluxNode(request, query);
  if (!name.ok) return name;
  const started = await fluxNodes.start({ name: name.value });
  return started.ok ? { ok: true, value: { attemptId: started.value.runId, fluxNodeName: started.value.name ?? name.value } } : started;
}

/**
 * Carries an attempt on: finds the FluxNode run the attempt ended in (`runsOfAttempts`) and starts a run from its resume
 * handle with the budget to add (none when the attempt was cut off rather than out of budget) and the secret inputs the
 * person gave, which go to that start and nowhere else. An attempt with no run to go on from says so in words.
 */
export async function carryOnAttempt(request: PanelStore["request"], fluxNodes: FluxNodeRunPort, query: ChatAddBudgetQuery): Promise<ChatResult<{ attemptId: string; budgetUsd: number }>> {
  const read = await readOneAttempt(request, { projectId: query.projectId, attemptId: query.attemptId });
  if (!read.ok) {
    return read;
  }
  const { attempt } = read.value;
  const runs = await runsOfAttempts(request, [attempt]);
  if (!runs.ok) {
    return runs;
  }
  const resumeHandle = runs.value.get(attempt.attemptId)?.resumeHandle;
  if (resumeHandle === undefined) {
    return { ok: false, sentence: "There is nothing to carry on from." };
  }
  const started = await fluxNodes.start({ resumeHandle, ...(query.addUsd > 0 ? { addBudgetUsd: query.addUsd } : {}), ...(query.secretInputs === undefined ? {} : { secretInputs: query.secretInputs }) });
  return started.ok ? { ok: true, value: { attemptId: started.value.runId, budgetUsd: attempt.budget.usd + query.addUsd } } : started;
}
