import assert from "node:assert/strict";
import test from "node:test";
import type { AttemptOutcome } from "../../driver.js";
import { attemptCanGoOn } from "../can-go-on.js";

function outcome(verdict: AttemptOutcome["answer"]["verdict"], status: AttemptOutcome["record"]["status"] = "achieved", saved: AttemptOutcome["saved"] = null): AttemptOutcome {
  const held: unknown = { record: { status }, answer: { verdict }, saved };
  return held as AttemptOutcome;
}

test("a right answer and a budget that ran out both leave something to go on from", () => {
  assert.equal(attemptCanGoOn(outcome("right"), false), undefined);
  assert.equal(attemptCanGoOn(outcome("budget_out", "budget_out"), false), undefined);
});

test("when the task's shared budget is spent, a later attempt runs only if a Flow was saved to replay without a model", () => {
  const spent = { budgetUsd: 0.25, spentUsd: 0.25, attempts: 1 };
  assert.match(attemptCanGoOn(outcome("budget_out", "budget_out", null), false, spent) ?? "", /\$0\.25 budget is spent \(\$0\.2500 across 1 attempt\) and no saved Flow/u);
  assert.equal(attemptCanGoOn(outcome("right", "achieved", { state: "ready", flowId: "flow.1", draftDigest: "d" }), false, spent), undefined, "a saved Flow can still replay deterministically with zero model spend");
  assert.equal(attemptCanGoOn(outcome("right", "achieved", null), false, { budgetUsd: 0.25, spentUsd: 0.15, attempts: 1 }), undefined, "budget remains");
});

test("it stops, saying why, on a wrong answer, a person's Stop, a wait with nobody coming and an empty balance", () => {
  assert.match(attemptCanGoOn(outcome("wrong"), false) ?? "", /no known state/u);
  assert.match(attemptCanGoOn(outcome("stopped_by_person", "stopped_by_person"), false) ?? "", /person stopped/u);
  assert.match(attemptCanGoOn(outcome("right", "waiting_for_person"), false) ?? "", /waiting for a person/u);
  assert.match(attemptCanGoOn(outcome("budget_out", "budget_out"), true) ?? "", /balance/u);
});
