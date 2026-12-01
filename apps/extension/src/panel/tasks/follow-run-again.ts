// Run again on the tasks screen starts a FluxNode run; the chat follows it, as it follows one it started itself.

import type { ChatResultsPort } from "@fluxiq/ui-components";

/** The results port with each started Run again handed to `follow` (the run Core named, and the task's FluxNode name). A refused one is not followed. */
export function followRunAgain(results: ChatResultsPort, follow: ((run: { runId: string; name: string }) => void) | undefined): ChatResultsPort {
  if (follow === undefined) return results;
  return {
    ...results,
    runAgain: async (query) => {
      const answer = await results.runAgain(query);
      if (answer.ok) follow({ runId: answer.value.attemptId, name: query.taskId });
      return answer;
    }
  };
}
