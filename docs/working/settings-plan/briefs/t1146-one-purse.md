# Brief (worker-heavy): t1146, one purse for a run

**Goal.** A run's money limit has one source: its resolved budget (`budgetUsd`, $0.25 per task by default from the
settings registry: user, 2026-12-04, "THE NEW LIMIT IS $0.25 per task"), lowered only by what the settings plan's
`budgetCeilingUsd` rule names (a Flow's limit when the person chose it, and the Lab's test ceiling only under
`FLUXIQ_LLM_RUN_COST_CEILING_SCOPE=test`). A FluxNode or run that sets its own `budgetUsd` gets it. Today a second, hidden
ceiling cuts every run at $0.25 whatever its budget: `runtime/llm/session-key-provider.ts` (the real engine's model
setup) and `scripts/any-environment/lib/live-model.mjs` hand the provider `AUTOMATION_STUDIO_LLM_RUN_COST_CEILING_USD`
(default $0.25) as `maxTotalEstimatedCostUsd` and `maxEstimatedCostUsd`. Live evidence (read-only, never copy it into a
repo): `C:/Users/osrs_/AppData/Local/Temp/claude/s/563693504118/scratchpad/live-records-1/records.owing-list/run-1/steps/0004-decide/request.txt`
shows `costLeftUsd 0.1992` after one $0.05 decision of a FluxNode whose budget was $5; the wrap-up began at decision 2
and the run ended `budget_out` with nothing. Read `docs/working/settings-plan.md` (Current State, and the purse rows of
its Findings table) in the downstream tree first. `FLUXNODE_DEFAULT_BUDGET_USD` and
`AUTOMATION_STUDIO_ANSWER_FIRST_DEFAULT_BUDGET_USD` collapse into one $0.25 default in the registry; the old run-ceiling
constant goes. Added by the lead the same day: the decisions-left count in `runtime/llm/loop-budget.ts` (its counting,
not its wrap-up withholding) prices coming decisions from what a decision now costs given what is cached, while the
purse still refuses a decision it cannot pay at its true worst case; test on the live run's token figures.

**Fix the cause, not the number.** Setting the $0.25 default to 5 is not the fix. Trace every reader of the run cost
ceiling and of `maxTotalEstimatedCostUsd` / `maxEstimatedCostUsd` (start from the list:
`grep -rln "AUTOMATION_STUDIO_LLM_RUN_COST_CEILING" packages/fluxiq/src`), and make the purse the run's one cost
authority: a provider's total comes from the run's purse, and one call's worst case is held against what that purse
has left, never a constant. Every other caller of the model setup (the judge, a repair, the panel, a check) spends
from the run it serves. The $5 that `FLUXNODE_DEFAULT_BUDGET_USD` and `AUTOMATION_STUDIO_ANSWER_FIRST_DEFAULT_BUDGET_USD`
both say comes from one place. No backward compatibility: delete what is left with no legitimate reader (the $0.25
default included) and change its callers and tests in the same unit. Say in the report what each reader now gets.

**Owned (Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1146/!FluxIQ`, branch `task/t1146-one-purse`):** the files the
trace finds among `runtime/llm/session-key-provider.ts`, `runtime/llm/flow-execution-limits/**`, `runtime/llm/run-budget.ts`,
`runtime/llm/build-purse/**`, `runtime/llm/evidence-loop/cost-purse.ts`, `runtime/llm/models/index.ts`,
`runtime/models/limits/request.ts`, `runtime/answer-first/attempt-purse/**`, `flows/authoring/model/**`,
`framework/automation-service/service/flow-settings/**`, `flow-bootstrap-commands/creation-purse.ts`,
`framework/automation-service/service.ts` (its purse lines only), `runtime/agents/ledger/types.ts`, contracts
`settings/**` and `fluxnode/spec/options.ts` (budget only), `scripts/any-environment/lib/live-model.mjs`, tests beside
each, and the Core docs that describe the purse. Downstream (`fxwork/t1146/!FluxIQWebExtension`): your report only; if
the Lab's purse reading must change, stop and say exactly where.

**Must not touch** (other teams are editing them): `runtime/llm/loop-budget.ts` and the wrap-up, `answer-first/result-feed/**`,
`answer-first/completion/**`, `runtime/answer-first/guidance/**`, `runtime/llm/provider-task/**` (Team A, t1144); the
files the briefs in `fxwork/t114{2,4,5}/!FluxIQWebExtension/docs/working/environment-definition-plan/briefs/` name;
`docs/fluxnodes/`. Not yours: `.structure-baseline.json`, versions (say which bumps are needed). If the fix needs one of
these, stop and report which file and why.

**Rules.** Root cause, never a cap, wait, retry count or special case; one exported thing per file; tests in `tests/`
beside their source; each fix has a test that fails with it taken out. No live model, no paid call, no browser; ports
4000, 3000 and 4777 stay free. Never commit, push or merge. No Fable.

**Heavy steps**, one at a time, each through `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run
<label> --need-gb <n> -- <command>`; wait for the gate however long it queues (run it in the background and wait for
its end), and keep each step's whole output.

**Acceptance.** A test through the real session-key model setup: a run with no budget gets $0.25 from the one default;
a run with `budgetUsd` 1 gets $1 and is not cut at $0.25 (fails on today's code); a chosen Flow limit of $0.10 lowers it.
A loop-budget test on the live run's token figures that fails on today's code. fluxiq `tsc`
(`--max-old-space-size=8192`) 0 errors, contracts `tsc` if touched; `node ../../scripts/vitest-groups.mjs
--groups=parallel,real-sql <changed dirs>` in `packages/fluxiq` all passing; `node scripts/any-environment/run.mjs --all
--model simulated` 0 failed; Core and downstream structure audits last.

**Report:** `docs/working/settings-plan/reports/t1146-one-purse.md` in the downstream tree, with each command and its
observed result. End with the return contract.
