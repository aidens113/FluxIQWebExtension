# Report: t1148, the Lab holds a task to the one $0.25 budget

## Outcome

Partial (all owned requirements and every named acceptance check pass in both trees; one Core test inside the `Must not touch` path `runtime/answer-first/**` still asserts the deleted `$0.10` test default and needs a 1-line update by the supervisor or `runtime/answer-first` owner).

## What changed and why

### Review of WIP commits (`a9b988b4e` in `!FluxIQ`, `6fe0910a2` in `!FluxIQWebExtension`)

1. **One per-task budget imported, never copied (Requirement 1).**
   - `packages/test-contracts/src/llm.ts` imports `FLUXNODE_DEFAULT_BUDGET_USD` from `@fluxiq/contracts/fluxnode` and sets `DEFAULT_LLM_LAB_BUDGET.maxEstimatedCostUsd = FLUXNODE_DEFAULT_BUDGET_USD`.
   - `packages/test-runner/src/live-llm/cost-ceiling-env.ts` derives `LAB_TASK_BUDGET_USD = DEFAULT_LLM_LAB_BUDGET.maxEstimatedCostUsd` (imported, never copied).
   - Configured values above `$0.25` from `FLUXIQ_LLM_RUN_COST_CEILING_USD` (process env, `.env`, `.env.local`), `--llm-max-cost-usd`, and `--llm-cost-ceiling-usd` are refused at launch naming the user's rule (`"THE NEW LIMIT IS $0.25 per task"`).
   - **Follow-up fix made:** updated `packages/test-runner/src/live-llm/cost-ceiling-env.ts` line 110 so `--llm-cost-ceiling-usd` refusals also include `(the user, 2026-12-04: "THE NEW LIMIT IS $0.25 per task")`, added `.env.local` and `--llm-cost-ceiling-usd` rule assertions in `packages/test-runner/src/live-llm/tests/cost-ceiling-env.test.ts`, updated the stale regex in `packages/test-runner/src/tests/cli-llm.test.ts` line 159 (`cannot raise the Lab ceiling of $0.04` + rule text), and added default `$0.25` + `> $0.25` refusal assertions in `packages/test-runner/src/tests/coordinator-existing.test.ts`.

2. **Attempts share the task's budget (Requirement 2).**
   - Where an attempt's budget is set in `packages/test-runner/src/attempt-lane/**`:
     - `openLiveAttemptSession` -> `startTopology` -> `buildFluxIQEnvironment` spawns one isolated Core with `FLUXIQ_LLM_RUN_COST_CEILING_SCOPE=test` and `FLUXIQ_LLM_RUN_COST_CEILING_USD=<taskBudgetUsd>` (`<= $0.25`).
     - Each attempt is started through the real sidepanel chat (`sendChatMessage` / `pressPanelRunAgain`), which carries no per-attempt budget parameter.
     - Inside Core, `automationStudioFlowBootstrapCreationPurse` (`creation-purse.ts`) wraps every Lab-scoped attempt in `this.creationSpends.withFlowPurse(projectId, flowId, labCeilingUsd, ...)`, which persists cumulative spend per `(projectId, flowId)` in `creation-spend.json` (surviving `--restart-between`) and gives every later attempt on the same Flow only `labCeilingUsd - spentOnFlowUsd` rather than a fresh `$0.25`.
   - **Follow-up fixes made in `attempt-lane/live/**`:**
     - `packages/test-runner/src/attempt-lane/live/run-attempt-command.ts`: changed `taskSpendOverBudget` to check cumulative recorded `attempt.spend.usd` against `side.live.describe().authorized.maxTotalEstimatedCostUsd` (the task's actual resolved ceiling, not hardcoded `LAB_TASK_BUDGET_USD`, so lower flags like `--llm-max-cost-usd 0.10` are enforced across attempts too).
     - `packages/test-runner/src/attempt-lane/live/can-go-on.ts` and `tests/can-go-on.test.ts`: added optional shared-budget check so `mayGoOn` stops the series before launching a later attempt when cumulative recorded spend has exhausted the task's budget (`remaining <= 0`) and no Flow was saved (`!outcome.saved?.flowId`) to replay deterministically without a model.
     - `packages/test-runner/src/attempt-lane/live/run-real-attempt-command.ts`: applied the same cumulative-spend `mayGoOn` stop guard and post-series `taskSpendOverBudget` verdict failure.
     - `packages/test-runner/src/attempt-lane/live/tests/paid-attempt-bundle.test.ts`: replaced stale `$5` / `$1.25` test literals with `$0.25` / `$0.12`.
   - **Exact remaining architectural gap:** if Attempt 1 spends part of the budget (e.g. `$0.18`, leaving `$0.07 > $0`) and Attempt 2 does **not** continue on Attempt 1's `flowId` (opens a brand-new Flow `F2` instead), Core's `withFlowPurse` is keyed by `(projectId, flowId)` rather than by task/thread/project, the sidepanel chat composer has no per-attempt `budgetUsd` field, and the running Core child process's `FLUXIQ_LLM_RUN_COST_CEILING_USD` is fixed at spawn (and `coordinator.ts` / Core `creation-spend.ts` are outside this brief's owned paths). In that cross-Flow case, Core would not deduct Attempt 1's `$0.18` from `F2`'s live purse; the Lab still stops any later attempt once `$0` remains without a saved Flow and fails any series whose combined recorded `attempt.spend.usd` exceeds the task budget (`taskSpendOverBudget`).

3. **Removed `$5` and `$0.10` defaults, readers, tests, and docs (Requirement 3 & 4).**
   - `CLAUDE_LIVE_BUILD_COST_USD`, `LIVE_LLM_DEFAULT_COST_USD`, and Core's `AUTOMATION_STUDIO_LLM_TEST_RUN_COST_CEILING_DEFAULT_USD` are deleted (`resolveAutomationStudioLlmTestRunCostCeilingUsd` returns `undefined` under `test` scope with no value set, so `FLUXNODE_DEFAULT_BUDGET_USD` applies).
   - Verified `liveLlmBuildCostCeilingUsd`, `planLiveLlmExecution`, `assertLiveLlmBudgetHeld`, `liveLlmRunSpend`, `writePaidAttemptBundle`, `scripts/lab/live-campaign/row/build-spend.mjs`, and `scripts/lab/live-guards/run-outcomes.mjs` all resolve/record the same number Core's purse uses (`authorized.maxTotalEstimatedCostUsd` / `perBuild.ceilingUsd`).
   - **Core reader tests updated in `!FluxIQ`:**
     - `packages/fluxiq/src/framework/automation-service/tests/service-flows/tests/creation-budget.test.ts`: updated the `undefined` test-scope case from `0.1` to `0.25` and checked `wholeFlow` only when `resolveAutomationStudioLlmTestRunCostCeilingUsd() !== undefined`.
     - `packages/fluxiq/src/framework/automation-service/tests/refuted-result/tests/flow-purse-chain.test.ts`: stubbed `FLUXIQ_LLM_RUN_COST_CEILING_USD = "0.25"` alongside `FLUXIQ_LLM_RUN_COST_CEILING_SCOPE = "test"` (matching what the Lab passes to Core, since `SCOPE=test` without `USD` no longer creates a test ceiling).

### Version bumps needed (not edited, per Must not touch)

- `!FluxIQ/packages/fluxiq/package.json` (`fluxiq`, currently `0.76.0`, has `publishConfig` and is not `private`): removed exported `AUTOMATION_STUDIO_LLM_TEST_RUN_COST_CEILING_DEFAULT_USD` and changed `resolveAutomationStudioLlmTestRunCostCeilingUsd` when `FLUXIQ_LLM_RUN_COST_CEILING_USD` is unset -> needs a minor bump (`0.76.0` -> `0.77.0`) per breaking-change-below-1.0 policy (or folded into the unreleased version if `0.76.0` is not yet published).
- Downstream `@fluxiq-web-extension/test-contracts` and `@fluxiq-web-extension/test-runner` are `private: true` (no npm version bump needed).

## Commands run and observed results

1. **Typecheck (Core, direct):**
   `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1148/!FluxIQ`
   -> `typecheck-changed: 4 file(s) in 1 project(s), 0 error(s), 23.5 s` (exit 0).

2. **Typecheck (Downstream, direct):**
   `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1148/!FluxIQWebExtension`
   -> `typecheck-changed: 26 file(s) in 2 project(s), 0 error(s), 12.5 s` (exit 0).

3. **Core library dist rebuild required by `core-build.mjs` (via `heavy-slot.mjs`):**
   `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1148-core-lib-build --need-gb 2 -- pnpm --filter fluxiq --filter @fluxiq/ui-components build` (in `fxwork/t1148/!FluxIQ`)
   -> `fluxiq:build` and `ui-components:build` succeeded and stored in shared build cache (exit 0).

4. **Core `run-cost-ceiling` and updated reader tests (via `heavy-slot.mjs`):**
   `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1148-core-tests --need-gb 2 -- node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/flows/authoring/model/run-cost-ceiling src/framework/automation-service/tests/service-flows/tests/creation-budget.test.ts src/framework/automation-service/tests/refuted-result/tests/flow-purse-chain.test.ts` (in `fxwork/t1148/!FluxIQ/packages/fluxiq`)
   -> `parallel`: 1 file, 13 passed (13); `real-sql`: 2 files (`flow-purse-chain.test.ts` 2/2, `creation-budget.test.ts` 7/7), 9 passed (9); `[vitest-groups] all groups passed: parallel, real-sql` (exit 0).

5. **Diagnostic check on Must-not-touch Core reader test (earlier run before edits):**
   `src/runtime/answer-first/attempt-purse/tests/attempt-purse.test.ts`
   -> 10 passed, 1 failed at line 24 (`budget > holds a Lab-scoped ceiling, and its default of $0.10`: `expected 0.25 to be 0.1`). File was NOT edited because `runtime/answer-first/**` is in `Must not touch`.

6. **Downstream builds + all 20 changed/related test files (via `heavy-slot.mjs`):**
   - `t1148-ext-build`: `pnpm --filter @fluxiq-web-extension/test-contracts --filter @fluxiq-web-extension/test-runner build` -> exit 0.
   - `t1148-ext-tests` (after `test-evidence:build` + `scenario-lab:build` and final `test-runner:build` in `t1148-ext-final`):
     `node --test` over `packages/test-contracts/src/tests/llm-provider-defaults.test.mjs`, 8 `packages/test-runner/dist/live-llm/tests/*.test.js`, 5 `attempt-lane` tests (`task-spend-over-budget`, `can-go-on`, `paid-attempt-bundle`, `lab-attempt-command`, `attempt-series`), `cli-llm.test.js`, `coordinator-existing.test.js`, `commands.test.js`, and 3 `scripts/lab` tests (`build-spend`, `admit-live-run`, `killed-run`)
     -> `# tests 206, # pass 206, # fail 0, # duration_ms 45912.627` (exit 0).

7. **Structure audit (both trees, direct):**
   - `node scripts/structure-audit.mjs` in `fxwork/t1148/!FluxIQ`: `structure-audit: passed (474 warning(s), 1278 baselined).` (exit 0).
   - `node scripts/structure-audit.mjs` in `fxwork/t1148/!FluxIQWebExtension`: `structure-audit: passed (243 warning(s), 524 baselined).` (exit 0).

## Not verified

- Full Core vitest suite and full downstream `test-runner` suite (only changed/affected test files were run, per brief).
- Live model runs and live browser sessions (forbidden by brief).
- `packages/fluxiq/src/runtime/answer-first/attempt-purse/tests/attempt-purse.test.ts` remains failing on line 24 (`expected 0.25 to be 0.1`) because `runtime/answer-first/**` is in `Must not touch`.

## Open questions or contradictions found

1. **Must-not-touch test broken by removing Core's `$0.10` test default:**
   `C:/Users/osrs_/FluxStuff/fxwork/t1148/!FluxIQ/packages/fluxiq/src/runtime/answer-first/attempt-purse/tests/attempt-purse.test.ts` line 22-25 (`"holds a Lab-scoped ceiling, and its default of $0.10"`) asserts `expect(automationStudioAnswerFirstBudgetUsd({ env: lab() })).toBe(0.1)` and now receives `0.25` (`FLUXNODE_DEFAULT_BUDGET_USD`). Please have the supervisor or the `runtime/answer-first/**` owner update that assertion to `0.25` (`FLUXNODE_DEFAULT_BUDGET_USD`) before merging.
2. **Cross-Flow budget sharing across `lab attempt --attempts N`:**
   As detailed above, Core's `withFlowPurse` already carries spend across attempts on the same `(projectId, flowId)`, and the Lab now stops a series at `$0` left when no saved Flow exists and fails any series that overspends its task budget. Enforcing partial remaining budget across attempts that create *different* `flowId`s on one live Core requires either a task/thread-scoped purse in Core (`creation-spend.ts`) or passing updated env to `restartCore` (`coordinator.ts`), both outside this brief's owned paths.
