import type { ChatAddBudgetQuery, ChatResult, ChatRunAgainQuery, FluxNodeRunPort } from "@fluxiq/ui-components";
import type { PanelStore } from "../../../../state";
import { readOneAttempt } from "./read-core-outcomes";
import { runsOfAttempts } from "./runs-of-attempts";

/**
 * A person's press of Run again on an attempt's answer: the task's FluxNode, run by its name (a task's id is its
 * FluxNode's name). The chat re-reads the thread and tells the new attempt as it tells any.
 */
export async function runAttemptAgain(fluxNodes: FluxNodeRunPort, query: ChatRunAgainQuery): Promise<ChatResult<{ attemptId: string }>> {
  const started = await fluxNodes.start({ name: query.taskId });
  return started.ok ? { ok: true, value: { attemptId: started.value.runId } } : started;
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
