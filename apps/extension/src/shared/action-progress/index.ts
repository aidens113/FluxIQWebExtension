// What a running command waits on, told to a person through Core (t1099,
// `client.action_progress`): the port the waiting code speaks to, the debounce
// that decides what is worth telling, and the page's message to the worker.

export { ActionProgressWaits, type ActionProgressTimers } from "./action-progress-waits";
export { ACTION_PROGRESS_MESSAGE, type ActionProgressMessage } from "./progress-message";
export { NOTICEABLE_WAIT_MS, type ActionProgressPort, type ActionProgressWaitKind } from "./progress-port";
export { readActionProgressMessage } from "./read-progress-message";
export { reportedWait } from "./reported-wait";
