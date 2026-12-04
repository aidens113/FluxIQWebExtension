// How long the host keeps what it keeps for a run: until Core says the run has ended, and a page only while its attempt lasts.

import assert from "node:assert/strict";
import test from "node:test";
import { createWebRunLives, createWebStateRefMemory, type WebAttemptScope, type WebStateRef } from "../index";
import { collect } from "./collect";

const ref = (name: string): WebStateRef => ({ stateRef: name });
const at = (attemptId: string, runId = "run.1", invocationId = "invocation-1"): WebAttemptScope => ({ runId, invocationId, attemptId });

function lives() {
  return createWebRunLives(() => createWebStateRefMemory<{ page: string }>(), (kept, page) => kept.drop(page));
}

/** One whole attempt: its two pages captured and kept, and its diff. */
function attempt(runs: ReturnType<typeof lives>, scope: WebAttemptScope, offered?: WebStateRef): { before: WebStateRef; after: WebStateRef } {
  runs.begun(scope, offered);
  const before = offered ?? ref(`${scope.runId}/${scope.invocationId}/${scope.attemptId}:before`);
  const after = ref(`${scope.runId}/${scope.invocationId}/${scope.attemptId}:after`);
  if (offered === undefined) runs.captured(scope, before)?.keep(before, { page: before.stateRef });
  runs.captured(scope, after)?.keep(after, { page: after.stateRef });
  runs.diffed(scope);
  return { before, after };
}

test("t1131 finding 21: a run's pages are its own, whatever another run begins or ends meanwhile", async () => {
  const runs = lives();
  const mine = attempt(runs, at("step.attempt.1"));
  for (let step = 1; step <= 500; step += 1) attempt(runs, at(`step.attempt.${step}`, "run.2"));
  runs.ended("run.2");
  await collect();
  assert.equal(runs.of(at(""))?.of(mine.before)?.page, mine.before.stateRef);
  assert.equal(runs.of(at(""))?.of({ stateRef: mine.after.stateRef })?.page, mine.after.stateRef);
  assert.deepEqual(runs.held(), { runs: 1, invocations: 1, pages: 2 });
  runs.ended("run.1");
  assert.deepEqual(runs.held(), { runs: 0, invocations: 0, pages: 0 });
  runs.ended("run.1");
});

test("t1131 finding 21: a run holds no more pages at its last step than at its second, however long it is", () => {
  const runs = lives();
  let last = attempt(runs, at("step.attempt.1"));
  let most = 0;
  for (let step = 2; step <= 5_000; step += 1) {
    // Every other step begins on the page the last one ended on, as Core offers it.
    const next = attempt(runs, at(`step.attempt.${step}`), step % 2 ? last.after : undefined);
    assert.equal(runs.of(at(""))?.of(last.before), undefined);
    last = next;
    most = Math.max(most, runs.held().pages);
  }
  assert.equal(most, 2);
});

test("t1131 finding 21: an attempt nothing ever diffed lets go when the next one of its invocation begins", () => {
  const runs = lives();
  for (let step = 1; step <= 1_000; step += 1) {
    const scope = at(`step.attempt.${step}`);
    runs.begun(scope);
    runs.captured(scope, ref(scope.attemptId));
    assert.equal(runs.held().pages, 1);
  }
});

test("a step keeps the page it began on however many attempts and invocations run inside it, and they go when it is over", () => {
  const runs = lives();
  const outer = at("call.attempt.1");
  const began = ref("call:before");
  runs.begun(outer);
  runs.captured(outer, began)?.keep(began, { page: "outer" });
  for (let inner = 0; inner < 300; inner += 1) {
    for (let step = 1; step <= 3; step += 1) attempt(runs, at(`inner.attempt.${step}`, "run.1", `invocation-${2 + inner}`));
    // An invocation that is not over keeps its place; its diffed pages do not outlive the next attempt of the run.
    assert.ok(runs.held().pages <= 3);
  }
  assert.equal(runs.of(outer)?.of(began)?.page, "outer");
  runs.diffed(outer);
  attempt(runs, at("next.attempt.2"));
  assert.deepEqual(runs.held(), { runs: 1, invocations: 1, pages: 2 });
  assert.equal(runs.of(at("", "run.1", "invocation-2")), undefined);
});

test("a capture that answers after its attempt, its invocation or its run is over keeps nothing", () => {
  const runs = lives();
  const late = at("step.attempt.1");
  runs.begun(late);
  runs.begun(at("step.attempt.2"));
  assert.equal(runs.captured(late, ref("late")), undefined);
  const inner = at("inner.attempt.1", "run.1", "invocation-2");
  runs.begun(inner);
  runs.begun(at("step.attempt.3"));
  assert.equal(runs.captured(inner, ref("inner")), undefined);
  runs.ended("run.1");
  assert.equal(runs.captured(at("step.attempt.3"), ref("after the end")), undefined);
  assert.deepEqual(runs.held(), { runs: 0, invocations: 0, pages: 0 });
});

test("the page the next attempt begins on is that attempt's own, and every other page of the last one goes", () => {
  const runs = lives();
  const first = attempt(runs, at("step.attempt.1"));
  runs.begun(at("step.attempt.2"), first.after);
  assert.equal(runs.of(at(""))?.of(first.before), undefined);
  assert.equal(runs.of(at(""))?.of(first.after)?.page, first.after.stateRef);
  runs.begun(at("step.attempt.3"));
  assert.equal(runs.of(at(""))?.of(first.after), undefined);
});
