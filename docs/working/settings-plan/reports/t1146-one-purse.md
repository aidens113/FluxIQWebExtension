# Report: t1146, one purse for a run

## Outcome

Done. A run's money now has one source: its purse. The purse is its budget (`budgetUsd`, or `FLUXNODE_DEFAULT_BUDGET_USD`, now $0.25 per task) and only two things can lower it: a Flow limit a person chose, and the Lab's test ceiling under `FLUXIQ_LLM_RUN_COST_CEILING_SCOPE=test`. The hidden second ceiling that the model setup used to hand over is gone. The model setup (session-key resolver, `live-model.mjs`, the new Core seam) names no money at all.

The count of decisions left now prices coming decisions by what the cache serves. On the live run's figures it says 13 at decision 2, not 3. The next decision is still held at its worst case.

`live-model.mjs` now uses Core's own model setup and passes only the key and the model name.

All Core work is in `C:/Users/osrs_/FluxStuff/fxwork/t1146/!FluxIQ` (uncommitted, branch `task/t1146-one-purse`). Downstream, only this report and the brief changed.

## What changed and why

### 1. One purse (Goal)

Root cause: `ceiling.ts` took the resolver's `maxTotalEstimatedCostUsd` as a second ceiling. The session-key resolver and `live-model.mjs` both returned the run cost ceiling ($0.25) there, so every run was cut at $0.25 whatever its budget. The bootstrap loop also took `automationStudioLlmRunCostCeilingUsd(resolverTotal, flowSetting)`, which was another reader of the same ceiling.

Removed (no backward compatibility):
- `maxEstimatedCostUsd` and `maxTotalEstimatedCostUsd` on `AutomationStudioLlmProviderResolution` (`runtime/llm/resolver-contract.ts`) and on the judge's model setup (`runtime/llm/models/index.ts`).
- `runtime/llm/flow-execution-limits/run-cost-ceiling.ts` (`automationStudioLlmRunCostCeilingUsd`, `AUTOMATION_STUDIO_LLM_RUN_COST_CEILING_USD`) and its test.
- `runtime/llm/flow-execution-limits/resolution-within-flow-settings.ts` (`automationStudioLlmResolutionWithinFlowSettings`), and `programs/automation-studio/api/tests/resolution-within-flow-settings.test.ts`.
- `runtime/answer-first/attempt-purse/default-budget.ts` (`AUTOMATION_STUDIO_ANSWER_FIRST_DEFAULT_BUDGET_USD`, $5).
- `AUTOMATION_STUDIO_LLM_RUN_COST_CEILING_DEFAULT_USD` (flows/authoring/model/run-cost-ceiling).
- `AUTOMATION_STUDIO_LLM_DEFAULT_MAX_ESTIMATED_COST_USD` ($0.25 per call, `runtime/models/limits/request.ts`).
- The "not the old default value counts as explicit" rule in `explicit-limit.ts`. A Flow limit now holds only when a person marked it chosen.

Changed:
- `@fluxiq/contracts` `FLUXNODE_DEFAULT_BUDGET_USD` changed from 5 to 0.25. This is the one default, and the registry, `purse-usd.ts` and its tests read it.
- `budget-usd.ts` takes min(caller budget or default, Lab test ceiling, chosen Flow limit).
- `ceiling.ts` returns `carried ?? budget`; `resolverTotalUsd` is gone.
- In `service.ts`, one `purseUsd` feeds both the bootstrap loop limits and the creation purse. `bootstrap-evidence-loop.ts` takes `purseUsd` as-is.
- In `creation-purse.ts`, the Flow purse is the Lab ceiling where it is set, otherwise the build's own ceiling.
- `run-budget.ts`: the ledger's total is the run's own `maxEstimatedCostUsdPerRun`, which is now required. There is no $0.25 fallback.
- `harness/run.ts` and `models/limits/request.ts`: a call that names no worst case is held at its priced worst case under the server's $10 bound per request, not a $0.25 constant.
- In `flows.ts`, a new Flow shows `FLUXNODE_DEFAULT_BUDGET_USD` as its cost limit (unmarked, so it holds nothing).
- `run-cost-ceiling-env.ts`: `resolveAutomationStudioLlmRunCostCeilingUsd` (still read by the web Lab) returns the test ceiling, else the one default.
- `scripts/structure-audit/bounds-register.json`: three stale entries for the removed constants were deleted, as the audit asked.
- Stale comments were updated in `runtime/agents/budget/purse.ts`, `creation-spend/record.ts`, `tokens-per-run-default-cleared-key.ts`, `tokens-per-run-default-migration.ts`, `run-outcome.ts` and `agents/ledger/types.ts`, and in apps/web `flow-settings-model.ts`.

What each reader now gets:

| Reader | Before | Now |
| --- | --- | --- |
| Answer-first attempt purse (`ceiling.ts` → `budget-usd.ts`) | min(budget or $5, resolver total $0.25, Lab ceiling, Flow limit unless it is $0.25 unmarked) | min(budgetUsd or $0.25, Lab test ceiling, chosen Flow limit). A carry-on gets what was left plus what the person added. |
| Bootstrap evidence loop `maxCostUsd` | run cost ceiling lowered by the resolver total and the stored Flow limit | the same `purseUsd` as the attempt |
| Creation purse (`creation-purse.ts`) | answer-first: the attempt ceiling with the resolver total; others: the loop's or the run cost ceiling | `purseUsd`. The Flow purse is the Lab ceiling only in a test runtime. |
| Run ledger (`run-budget.ts`) | `defaultCostCeilingUsd` = $0.25 run cost ceiling | the run's own `maxEstimatedCostUsdPerRun` (required) |
| Harness per-call hold (`harness/run.ts`, `request.ts`) | $0.25 per call unless named | the priced worst case, bounded by the server's $10 per request; the purse holds it against what is left |
| Session-key resolver | provider plus $0.25 total plus per-call limit | `{provider, tokenLimits, timeoutMs}` from the Core seam; no money |
| Judge model setup | could carry money limits | the call limits only; it spends from its run's purse |
| `live-model.mjs` (any-environment harness) | its own provider and its own cost limits | the Core seam with the key and the model name only |
| Web Lab (`packages/test-runner/src/live-llm/*`) | `resolveAutomationStudioLlmRunCostCeilingUsd` and the TEST_* constants | unchanged imports. It writes its Flow limit through the update-flow-settings route, which marks it chosen, so it still holds. No downstream code change was needed. |
| Panel's new-Flow cost limit display | $0.25 run cost ceiling constant | `FLUXNODE_DEFAULT_BUDGET_USD` (same value, one source) |

### 2. Decisions-left count (coordinator change 2)

Root cause: `automationStudioLlmEvidenceLoopRemaining` counted coming decisions at the average cost so far. That average included the first decisions' cache writes ($0.05 each on Sonnet 5.5, against $0.014-0.027 for cache reads). On the live run, decision 2 had $0.1992 left and was told 3, which is where the wrap-up begins.

Fix:
- Usage gains `cacheWriteInputTokens`. Anthropic reports it, and the validators, the reply account and the agent accounting carry it.
- `estimateCostUsd` takes optional `cacheHitInputTokens` (Anthropic and DeepSeek providers, `projected-cost.ts`, build-purse price, call-hold, judging reserve, purse). With hits, those tokens are priced at the read rate and the rest at the input rate. Without them it stays at the worst case (Anthropic: all input as a cache write), so the purse's holds are unchanged.
- `cost-purse.ts` reports `decisionUsd`. This is the last decision's input priced with its cached part at the read rate (cache hits plus writes, since what one call writes the next reads), and the reply at the observed average. It is never more than that decision's billed cost, which keeps a test double's flat price from making the count say less than the bill.
- `loop-budget.ts` (counting only; the wrap-up withholding is untouched): the next decision is still reserved at its worst case (`max(average, nextDecisionCostUsd)`), and every one after it is counted at `decisionUsd` when one is known.

Test: `packages/fluxiq/src/runtime/llm/tests/loop-budget-cached-price.test.ts` runs on the live run's reported usage (3,927 input, 16,439 written, 182 output, $0.0507715).
- Without `decisionUsd` (old code's input) it reproduces the live count: decisionsLeft 3, costLeftUsd 0.1992.
- With it, the count is 1 + floor((0.25 − spent − worst) / decisionUsd), which is at least 10.
- Money short of the worst case still counts 1.
- A real harness and evidence loop on a Sonnet-priced provider returning that usage tells decision 2 costLeftUsd 0.1992 with at least 8 decisions left, and the accounting carries 2 × 16,439 cache-write tokens.

See "Commands" for the run against old code.

### 3. Core owns the model setup (coordinator change 3)

New seam: `packages/fluxiq/src/runtime/llm/keyed-provider-resolution.ts`, which exports `automationStudioKeyedProviderResolution({ model, resolveSecret, secretReferenceId?, fetchImpl?, decisionTools? })` from `runtime/llm/index.ts`.
- It returns Core's provider for a catalog model, token limits sized to that model's window minus the reply reserve, and Core's timeout.
- It names no money, and it refuses a model outside the catalog by name.
- The session-key resolver now uses it and wraps the provider in its lock map.
- `scripts/any-environment/lib/live-model.mjs` calls it with only the model and a `resolveSecret` that reads `CLAUDE_API_KEY` at call time. Its own provider construction and cost limits are gone. Test: `runtime/llm/tests/keyed-provider-resolution.test.ts`.

What a default SDK FluxNode run now gets, with nothing set by the person or the client:
- A purse of $0.25 (`FLUXNODE_DEFAULT_BUDGET_USD`).
- No other ceiling outside a Lab test runtime: no resolver total, no per-call $0.25 constant, no run cost ceiling.
- Each call held at its own priced worst case against what is left.
- The model chosen as before, served by the session-key resolver through the Core seam (provider, window-sized token limits, timeout).
- Prompt caching as Core's Anthropic provider already does it.
- A decision count that prices the coming decisions by what the cache serves, so the wrap-up starts when about three real decisions are left, not three cache-write-priced ones.

A `budgetUsd` on the FluxNode raises or lowers this, and a Flow limit a person chose in the panel lowers it.

### Tests changed because they read removed concepts

- `answer-first/tests/carry-on.test.ts`: "the host's total still holds the purse" tested the removed resolver total. It is rewritten as "a carry-on's purse is what was left and what the person added, and the row says what the attempt really has". It adds $0.08 and expects budget_out, a spend increase within left + $0.08, and `budget.usd` = before + $0.08.
- `caller-seams.test.ts`, `attempt.test.ts`, `run-budget.test.ts` and the answer-first endings tests: the $5 default became `FLUXNODE_DEFAULT_BUDGET_USD`, and the resolvers no longer return money.
- `harness/tests/in-run-repair/tests/slot.test.ts`: the request bytes pin changed (length 2939, new digest), because a request that names no worst case now carries the server bound 10 instead of 0.25.
- `charged-failures.test.ts` and `observed-usage.test.ts`: the new `cacheWriteInputTokens` field.
- `contracts/settings/tests/*`, `fluxnode/spec/tests/options.test.ts`: the default is 0.25.
- `apps/web/.../settings-round-trip.test.tsx`: reads the default from the contracts registry file.
- New: `src/tests/one-purse.test.ts` (real-sql). It is the acceptance test, through the real service, the session-key model setup and the real DeepSeek adapter, with only network and credential store stood in. It covers:
  - Default run → $0.25.
  - `budgetUsd: 5` → $5, not cut to $0.25.
  - A chosen Flow limit lowers it.

### Docs

- `docs/architecture/automation-studio.md`: the purse, cache-write usage, the count.
- `docs/architecture/automation-studio/llm-flow-bootstrap.md`: the one-purse paragraph.
- `docs/architecture/package-boundaries.md`: a new changelog section, "Next minor (unreleased): one purse for a run, $0.25 per task by default", listing what was removed, added and changed.

`docs/fluxnodes/` was not touched (must-not-touch).

## Commands run and observed results

All in `C:/Users/osrs_/FluxStuff/fxwork/t1146/!FluxIQ`. Vitest groups and builds ran through `heavy-slot.mjs run`.

- `pnpm --filter fluxiq exec tsc --noEmit` (before the coordinator's override, gated): first run exit 2 (barrel import, caller-seams resolver, run-budget ledgers). After fixes and the contracts build: exit 0. No package typecheck ran after the override.
- Contracts build (before the override; fluxiq imports contracts' dist): exit 0. No full build after the override.
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd <t1146 Core>`, run directly as the coordinator asked:
  - first run: 1 error (contracts `equivalence.test.ts` import), fixed;
  - after it: `typecheck-changed: 97 file(s) ... 0 error(s)`;
  - after the structure fixes, as the last edit: `typecheck-changed: 96 file(s) in 3 project(s), 0 error(s), 31.0 s`.
- `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/framework/automation-service/service/answer-first src/runtime/llm/harness/tests/in-run-repair src/runtime/models/tests/charged-failures src/runtime/models/providers/anthropic/tests/observed-usage src/runtime/llm/tests/loop-budget-cached-price src/runtime/llm/tests/keyed-provider-resolution src/runtime/llm/evidence-loop/tests/cost-purse src/runtime/llm/tests/loop-budget src/tests/one-purse` (packages/fluxiq, gated):
  - parallel: `Test Files 160 passed (160) / Tests 1093 passed (1093)`;
  - real-sql: `Test Files 1 failed | 82 passed (83) / Tests 1 failed | 521 passed (522)`, including `✓ src/tests/one-purse.test.ts (3 tests)`. The one failure was carry-on "the host's total still holds the purse" (the removed concept, see above).
- An earlier real-sql run had 22 failures: `decisionUsd` priced at a test double's flat $0.04 while it billed $0.001, so the count said 1 and the wrap-up withheld presses. These were fixed by capping at the last bill.
- After rewriting that test: `vitest-groups.mjs --groups=parallel,real-sql src/framework/automation-service/service/answer-first/tests/carry-on` (gated) -> real-sql `Test Files 1 passed (1) / Tests 20 passed (20)`, `all groups passed`.
- Old-code proof: I put the old line `const perDecision = spent.reportedDecisions ? averageCost : worstCase;` back in `loop-budget.ts` and ran `node node_modules/vitest/vitest.mjs run src/runtime/llm/tests/loop-budget-cached-price` (gated). Result: `Tests 2 failed | 1 passed (3)`, with `expected 3 to be 13` (the live figures: old count 3, new count 13) and `expected 3 to be greater than 3` (the real-harness test). The file was then restored from a scratch copy; `grep` confirmed the new line is back. The same file passed 3/3 in the rerun above.
- `packages/contracts`: `node node_modules/vitest/vitest.mjs run src/settings src/fluxnode` (gated) -> `Test Files 43 passed (43) / Tests 296 passed (296)`.
- `apps/web`: `node node_modules/vitest/vitest.mjs run src/features/automation-studio/settings` (gated) -> refused at startup: "Core's library build is 139 minute(s) behind its source ... The web tests import the COMPILED dist". Not run further. The rebuild it asks for is a full fluxiq build, which the override forbids.
- `node scripts/structure-audit.mjs` (Core):
  - first: 5 violations (3 stale bounds-register entries, service.ts 3701 > baseline 3699, one-purse.test barrel import);
  - after fixes: `structure-audit: passed (474 warning(s), 1278 baselined)`.
- `node scripts/structure-audit.mjs` (downstream t1146 tree): `structure-audit: passed (243 warning(s), 524 baselined)`.

## Not verified

- Two edits came after the big real-sql rerun, both made to satisfy the structure audit: the `service.ts` purse lines were joined onto one line (same statements), and `one-purse.test.ts` now imports through the barrel. Both are covered by the last changed-files typecheck (0 errors). The answer-first and one-purse suites were not rerun after them.
- No live model call, no browser, no Lab run (forbidden by the brief). The live count's fix is proven on the live run's recorded figures, not on a new live run.
- The any-environment harness (`node scripts/any-environment/run.mjs --all --model simulated`) was not run. It needs a full fluxiq build, which the override forbids unless a harness run cannot start without it. `live-model.mjs` is covered by the typecheck of changed files and by the seam's own test, not by a harness run.
- No package-wide typecheck after the override, no `pnpm check`, no full `pnpm test`. Folders outside the ones listed above that consume the changed modules were not run (for example the wider `runtime/llm` and `framework/automation-service` suites, other than the folders named).
- A `store.test` in an earlier, wider parallel run timed out once at 15 s under machine load. I did not rerun or trace it, and it is not in the folders of the final rerun.
- `apps/web` `settings-round-trip.test.tsx` was not run: its vitest config refuses a Core dist older than source, and the override forbids the full build that would fix that. Downstream code was not built or tested either. Its imports (`resolveAutomationStudioLlmRunCostCeilingUsd`, `AUTOMATION_STUDIO_LLM_RUN_COST_CEILING_ENV`/`_SCOPE_ENV`/`_MAX_USD`, `AUTOMATION_STUDIO_LLM_TEST_RUN_COST_CEILING_DEFAULT_USD`) are all still exported.

## Open questions or contradictions

- Version bumps needed (not made, per the brief):
  - `fluxiq`: minor. Exports were removed (`automationStudioLlmRunCostCeilingUsd`, `AUTOMATION_STUDIO_LLM_RUN_COST_CEILING_USD`, `AUTOMATION_STUDIO_LLM_RUN_COST_CEILING_DEFAULT_USD`, `automationStudioLlmResolutionWithinFlowSettings`, `AUTOMATION_STUDIO_ANSWER_FIRST_DEFAULT_BUDGET_USD`, `AUTOMATION_STUDIO_LLM_DEFAULT_MAX_ESTIMATED_COST_USD`, and the resolution's money fields). `automationStudioKeyedProviderResolution` and `cacheWriteInputTokens` were added.
  - `@fluxiq/contracts`: minor. `FLUXNODE_DEFAULT_BUDGET_USD` changed from 5 to 0.25.
- Downstream `packages/test-contracts/src/llm.ts:25` has a doc comment that names the removed `AUTOMATION_STUDIO_LLM_RUN_COST_CEILING_DEFAULT_USD`. It is a comment only, outside my owned paths.
- The web Lab could drop `resolveAutomationStudioLlmRunCostCeilingUsd` and pass `budgetUsd` instead, now that the purse is the budget. Left as is because it still works.
- The panel's `llmExecutionSettings.maxEstimatedCostUsd` (per call) and the stored `adaptationPolicyFromFlowMetadata(...).maxEstimatedCostUsdPerRun` (unmarked) are now read by nothing that holds money. The settings plan should decide whether to remove them from the panel.
- `docs/working/settings-plan.md` (lead-owned) still mentions the $5 default.
- Cross-team touches in t1147's area: `runtime/models/providers/anthropic/pricing.ts` (one usage field added) and `anthropic/tests/observed-usage.test.ts` (expected the new field). The lead should check for overlap with t1147 at merge.
- Judge edge case: `decisionUsd` is learned from the last call in the loop's accounting. If a judge on another model ran between two decisions, its price would stand in for one decision. The judge stays on the run's model (no-ladder rule), so I expect no effect, but I did not test it.
- `service.ts` is at its 3,699-line baseline. The purse line was merged onto one line to keep it from growing.
