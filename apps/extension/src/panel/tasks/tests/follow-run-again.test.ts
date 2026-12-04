import assert from "node:assert/strict";
import test from "node:test";
import type { ChatResultsPort } from "@fluxiq/ui-components";
import { followRunAgain } from "../follow-run-again";

test("a started Run again is followed by the run Core named and the task's name; a refused one is not", async () => {
  const followed: Array<{ runId: string; name: string }> = [];
  let answer: Awaited<ReturnType<ChatResultsPort["runAgain"]>> = { ok: true, value: { attemptId: "run-7", fluxNodeName: "chat.abc" } as { attemptId: string } };
  const results = { runAgain: async () => answer } as unknown as ChatResultsPort;
  const wrapped = followRunAgain(results, (run) => followed.push(run));
  assert.equal((await wrapped.runAgain({ projectId: "p1", taskId: "task.1" })).ok, true);
  // The FluxNode's name Core gave the run, never the task's id.
  assert.deepEqual(followed, [{ runId: "run-7", name: "chat.abc" }]);
  answer = { ok: false, sentence: "No." };
  assert.deepEqual(await wrapped.runAgain({ projectId: "p1", taskId: "task.1" }), { ok: false, sentence: "No." });
  assert.equal(followed.length, 1);
  assert.equal(followRunAgain(results, undefined), results);
});
