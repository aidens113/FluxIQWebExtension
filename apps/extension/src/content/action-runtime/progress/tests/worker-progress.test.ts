// The page's half of a command's progress (t1099): what it tells is sent to the
// worker as one runtime message carrying the command id it was sent and Core's
// closed words; a worker that is not listening costs the command nothing; a
// page with no extension runtime sends nothing.

import assert from "node:assert/strict";
import test from "node:test";
import { ACTION_PROGRESS_MESSAGE } from "../../../../shared/action-progress";
import { workerProgress } from "..";

const NO_TIMERS = { set: () => 0, clear: () => undefined };

test("a told wait and the acting after it reach the worker by the command's id", () => {
  const sent: unknown[] = [];
  const sendMessage = (message: unknown): Promise<void> => {
    sent.push(message);
    return Promise.resolve();
  };
  const progress = workerProgress("cmd-page", { sendMessage }, NO_TIMERS);
  progress.wait("retrying", "ignored_press", 1_200)();
  assert.deepEqual(sent, [
    { type: ACTION_PROGRESS_MESSAGE, commandId: "cmd-page", kind: "retrying", reason: "ignored_press", seconds: 1 },
    { type: ACTION_PROGRESS_MESSAGE, commandId: "cmd-page", kind: "acting" }
  ]);
});

test("a worker that refuses the message, or a page with no runtime, leaves the wait running as before", async () => {
  const refusing = workerProgress("cmd-page", { sendMessage: () => Promise.reject(new Error("Receiving end does not exist.")) }, NO_TIMERS);
  refusing.wait("page_loading", "page_busy", 2_000)();
  const alone = workerProgress("cmd-page", undefined, NO_TIMERS);
  alone.wait("page_loading", "page_busy", 2_000)();
  await new Promise((resolve) => setImmediate(resolve));
});

test("after the command's result the page tells nothing more", () => {
  const sent: unknown[] = [];
  const progress = workerProgress("cmd-page", { sendMessage: (message) => sent.push(message) }, NO_TIMERS);
  const end = progress.wait("site_pace", "rate_limited", 3_000);
  progress.close();
  end();
  assert.equal(sent.length, 1);
});
