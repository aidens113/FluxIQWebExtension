import assert from "node:assert/strict";
import test from "node:test";
import { taskSpendOverBudget } from "../task-spend-over-budget.js";

test("attempts that together stay within the one budget are fine, to the cent and to the last speck", () => {
  assert.equal(taskSpendOverBudget(0.25, []), undefined);
  assert.equal(taskSpendOverBudget(0.25, [0.1, 0.15]), undefined, "exactly the budget");
  assert.equal(taskSpendOverBudget(0.25, [0.1, 0.05, 0.1]), undefined, "floating-point sums do not read as over");
  assert.equal(taskSpendOverBudget(0.25, [0.12, 0, Number.NaN, -1]), undefined, "an unreadable or negative figure adds nothing");
});

test("attempts that together spent past the budget are named, each attempt having been within it alone", () => {
  const said = taskSpendOverBudget(0.25, [0.2, 0.2]);
  assert.match(said ?? "", /2 attempts spent \$0\.4000 together against its one \$0\.25 budget/u);
  assert.match(taskSpendOverBudget(0.25, [0.2501]) ?? "", /1 attempt spent/u);
});
