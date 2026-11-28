// The page's half of a command's progress (t1099): what the command this page
// runs is waiting on, told to the worker by the command's own id, which the
// worker forwards to Core while that command is still running
// (`background/connection/action-progress/`). The debounce runs here, so only a
// noticeable wait, and the `acting` after one, ever leaves the page.

import { ACTION_PROGRESS_MESSAGE, ActionProgressWaits, type ActionProgressMessage, type ActionProgressTimers } from "../../../shared/action-progress";

/** The one call this needs of the extension runtime; tests pass their own. */
export type ProgressRuntime = { sendMessage(message: unknown): unknown };

/**
 * The waits of the command `commandId`, told to the worker. Where the page has
 * no extension runtime (a unit test, the content harness without one) nothing
 * is sent and every wait runs as before. The caller closes it when the command
 * has its result.
 */
export function workerProgress(commandId: string, runtime: ProgressRuntime | undefined = pageRuntime(), timers?: ActionProgressTimers): ActionProgressWaits {
  return new ActionProgressWaits(commandId, (progress) => {
    if (runtime === undefined) return;
    const message: ActionProgressMessage = { type: ACTION_PROGRESS_MESSAGE, commandId: progress.commandId, kind: progress.kind };
    if (progress.reason !== undefined) message.reason = progress.reason;
    if (progress.seconds !== undefined) message.seconds = progress.seconds;
    const sent = runtime.sendMessage(message);
    if (sent instanceof Promise) void sent.catch(/* best-effort: a worker that is not listening only means the wait goes untold */ () => undefined);
  }, timers);
}

/** The extension runtime this page can message, where it has one. */
function pageRuntime(): ProgressRuntime | undefined {
  const runtime = (globalThis as { chrome?: { runtime?: { sendMessage?: unknown } } }).chrome?.runtime;
  return runtime !== undefined && typeof runtime.sendMessage === "function" ? runtime as ProgressRuntime : undefined;
}
