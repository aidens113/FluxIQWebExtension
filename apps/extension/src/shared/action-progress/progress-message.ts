// The page's word to the worker that the command it runs is waiting on
// something a person should be told about (t1099). The content script decides
// what is worth telling (`action-progress-waits.ts`) and the worker forwards it
// to Core as `client.action_progress`, while that command is still running
// (`background/connection/action-progress/`). It carries the command id the page
// was sent and Core's closed words, never anything read off the page.

/** The message a content script sends for each wait it tells, and each `acting` after one. */
export const ACTION_PROGRESS_MESSAGE = "fluxiq.action.progress";

export type ActionProgressMessage = {
  type: typeof ACTION_PROGRESS_MESSAGE;
  commandId: string;
  kind: string;
  reason?: string;
  seconds?: number;
};
