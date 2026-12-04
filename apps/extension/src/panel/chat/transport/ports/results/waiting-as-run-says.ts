import type { ChatTaskOutcome } from "@fluxiq/ui-components";
import type { PanelStore } from "../../../../state";
import { runsOfAttempts } from "./runs-of-attempts";

const CARRIED_ON_FROM: ReadonlySet<string> = new Set(["waiting_for_person", "budget_out", "stopped_by_person"]);

/**
 * `outcomes` with what Core's attempt records do not say of the ones that can be carried on: the secret inputs the run
 * needs given again since Core restarted, and the client it waits for, in Core's words. Only a task's newest attempt is
 * asked about, since an earlier one cannot be carried on. A run that cannot be read adds nothing: the answer still shows,
 * and carrying it on says why it was refused.
 */
export async function waitingAsRunSays(request: PanelStore["request"], outcomes: readonly ChatTaskOutcome[]): Promise<ChatTaskOutcome[]> {
  const newest = new Map<string, ChatTaskOutcome>();
  for (const outcome of outcomes) newest.set(`${outcome.attempt.projectId}\u0000${outcome.attempt.taskId}`, outcome);
  const asked = [...newest.values()].filter(({ attempt }) => CARRIED_ON_FROM.has(attempt.status));
  if (asked.length === 0) return [...outcomes];
  const runs = await runsOfAttempts(request, asked.map(({ attempt }) => attempt));
  if (!runs.ok) return [...outcomes];
  return outcomes.map((outcome) => {
    const result = asked.includes(outcome) ? runs.value.get(outcome.attempt.attemptId) : undefined;
    if (result === undefined || (result.secretInputsNeeded === undefined && result.waitingReason !== "client")) return outcome;
    return {
      ...outcome,
      ...(result.secretInputsNeeded === undefined ? {} : { secretInputsNeeded: result.secretInputsNeeded }),
      ...(result.waitingReason === undefined ? {} : { waitingReason: result.waitingReason }),
      ...(result.waitingFor === undefined ? {} : { waitingWords: result.waitingFor })
    };
  });
}
