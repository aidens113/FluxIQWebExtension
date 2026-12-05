/**
 * Whether a task's attempts together spent more than its one budget, and the sentence saying so. A task's
 * attempts share one budget (the user, 2026-12-04: "THE NEW LIMIT IS $0.25 per task"): Core holds a Flow to
 * the Lab's ceiling through the Flow's own record, which each later attempt on the Flow opens with
 * (`creation-purse.ts` in Core), so a later attempt is never given a fresh budget. This reads the spend each
 * attempt's own record reports and will not let a series that went past the budget pass: attempts that did not
 * share a Flow, or a purse that was not held, show here as a product defect and not as a quiet overspend.
 * Amounts compare to the millionth of a dollar so a sum of floating-point costs does not read as over.
 */
export function taskSpendOverBudget(budgetUsd: number, spentUsd: readonly number[]): string | undefined {
  const spent = spentUsd.reduce((sum, usd) => sum + (Number.isFinite(usd) && usd > 0 ? usd : 0), 0);
  if (Math.round((spent - budgetUsd) * 1e6) <= 0) return undefined;
  return `the task's ${spentUsd.length} attempt${spentUsd.length === 1 ? "" : "s"} spent $${spent.toFixed(4)} together against its one $${budgetUsd.toFixed(2)} budget, which they share`;
}
