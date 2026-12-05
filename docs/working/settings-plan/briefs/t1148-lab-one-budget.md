# Brief (worker): t1148, the Lab holds a task to the one $0.25 budget

**Goal.** The user, 2026-12-04: "THE NEW LIMIT IS $0.25 per task" (exploration, repairs and judging together). Since
t1146, Core's purse for a run is min(its `budgetUsd` or `FLUXNODE_DEFAULT_BUDGET_USD` = 0.25, the Lab's test ceiling, a
Flow limit a person chose). The Lab still carries two other numbers: `CLAUDE_LIVE_BUILD_COST_USD` ($5,
`packages/test-contracts/src/llm.ts`), its default ceiling for Claude runs in `labCostCeilingValue`
(`packages/test-runner/src/live-llm/cost-ceiling-env.ts`), and Core's `AUTOMATION_STUDIO_LLM_TEST_RUN_COST_CEILING_DEFAULT_USD`
($0.10, `packages/fluxiq/src/flows/authoring/model/run-cost-ceiling/run-cost-ceiling-env.ts`), used under the test scope
when no value is set. The Lab's plan, post-run check and spend reports print these, and a `lab attempt` budget can stand
as the ceiling. Make the Lab hold a live task to the one number, mechanically.

**Wanted.**
- The Lab's per-task limit is `FLUXNODE_DEFAULT_BUDGET_USD`, imported (from `@fluxiq/contracts` or `fluxiq/automation`,
  whichever the test-runner already resolves), never copied. The environment, `.env`/`.env.local`,
  `--llm-cost-ceiling-usd` and `--llm-max-cost-usd` may only lower it. A configured value above it is refused at launch,
  with a plain message that names the user's $0.25 per task rule. Never a way to raise it.
- A task's attempts share it: `lab attempt --attempts N` gives each later attempt what the earlier attempts left (from
  the spend the Lab already records), not a fresh $0.25. Find where an attempt's budget is set
  (`packages/test-runner/src/attempt-lane/**`); if the existing spend record cannot give this, say exactly why.
- Delete `CLAUDE_LIVE_BUILD_COST_USD`, Core's $0.10 test default (under the test scope with no value there is no test
  ceiling; the budget applies), and every reader. Update tests and comments that say $5 or $0.10: start from
  `grep -rn "CLAUDE_LIVE_BUILD_COST_USD\|TEST_RUN_COST_CEILING_DEFAULT\|0\.10\|\$5" packages/test-runner/src packages/test-contracts/src scripts/lab`
  and Core's `run-cost-ceiling/**`. `docs/architecture/testing-facility.md`: its cost lines, if they name these.
- The plan, the post-run check and the spend report read the same number Core's purse uses.

**Owned.** Downstream tree `C:/Users/osrs_/FluxStuff/fxwork/t1148/!FluxIQWebExtension` (branch `task/t1148-lab-one-budget`):
`packages/test-runner/src/live-llm/**`, `packages/test-runner/src/attempt-lane/**` (budget lines only),
`packages/test-runner/src/tests/{cli-llm,coordinator-existing}.test.ts` (their ceiling cases), `packages/test-contracts/src/llm.ts`,
`scripts/lab/**` (cost lines only), `docs/architecture/testing-facility.md`. Core tree `.../fxwork/t1148/!FluxIQ`:
`packages/fluxiq/src/flows/authoring/model/run-cost-ceiling/**` and its readers' tests.
**Must not touch:** `packages/test-runner/src/real-site-task/**` beyond a budget line, `apps/web/**` (t1149),
`scripts/any-environment/**`, `runtime/answer-first/**`, `runtime/llm/**` (other teams), `.structure-baseline.json`, versions
(say which bumps are needed). If the fix needs one of these, stop and say which file and why.

**Rules.** Root cause, never a cap or special case; one exported thing per file; tests in `tests/` beside their source;
each change has a test that fails without it. No live model, no paid call, no browser; ports 4000, 3000, 4777 stay free.
Never commit, push or merge. No Fable.

**Checks.** `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd <tree>` in each tree, run directly (no
package `tsc`, no full build). The downstream tests you changed, built and run through
`node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1148-<step> --need-gb 2 -- <command>` (wait however
long it queues); Core's `run-cost-ceiling` tests through the gate with `node ../../scripts/vitest-groups.mjs
--groups=parallel,real-sql <dir>` in `packages/fluxiq`. Then `node scripts/structure-audit.mjs` in both trees.

**Report:** `docs/working/settings-plan/reports/t1148-lab-one-budget.md` in the downstream tree, each command and its
observed result. End with the return contract.
