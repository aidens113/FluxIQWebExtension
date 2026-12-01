import type { ChatAddBudgetQuery, ChatResult, ChatRunAgainQuery, FluxNodeRunPort } from "@fluxiq/ui-components";
import type { PanelStore } from "../../../../state";
import { readOneAttempt } from "./read-core-outcomes";

/**
 * A person's press of Run again on an attempt's answer: the task's FluxNode, run by its name (a task's id is its
 * FluxNode's name). The chat re-reads the thread and tells the new attempt as it tells any.
 */
export async function runAttemptAgain(fluxNodes: FluxNodeRunPort, query: ChatRunAgainQuery): Promise<ChatResult<{ attemptId: string }>> {
  const started = await fluxNodes.start({ name: query.taskId });
  return started.ok ? { ok: true, value: { attemptId: started.value.runId } } : started;
}

/**
 * Carries an attempt on: reads the attempt's run for its resume handle, and starts a run from it with the budget to add
 * (none when the attempt was cut off rather than out of budget). An attempt with no run, or a run with nothing to go on
 * from, says so in words, never a guess.
 */
export async function carryOnAttempt(request: PanelStore["request"], fluxNodes: FluxNodeRunPort, query: ChatAddBudgetQuery): Promise<ChatResult<{ attemptId: string; budgetUsd: number }>> {
  const read = await readOneAttempt(request, { projectId: query.projectId, attemptId: query.attemptId });
  if (!read.ok) {
    return read;
  }
  const { runId, budget } = read.value.attempt;
  if (runId === undefined) {
    return { ok: false, sentence: "There is no run to carry this on from." };
  }
  const run = await fluxNodes.read(runId);
  if (!run.ok) {
    return run;
  }
  const resumeHandle = run.value.result?.resumeHandle;
  if (resumeHandle === undefined) {
    return { ok: false, sentence: "There is nothing to carry on from." };
  }
  const started = await fluxNodes.start({ resumeHandle, ...(query.addUsd > 0 ? { addBudgetUsd: query.addUsd } : {}) });
  return started.ok ? { ok: true, value: { attemptId: started.value.runId, budgetUsd: budget.usd + query.addUsd } } : started;
}
