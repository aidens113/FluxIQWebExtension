# t1144 Merge-Ready Report

## Outcome

Done. `C:/Users/osrs_/FluxStuff/fxwork/t1144` (`!FluxIQ` Core and `!FluxIQWebExtension` WebExt) is merge-ready under the narrow-checks scope: Core `typecheck-changed` passes with `0` errors, both Core and WebExt `structure-audit.mjs` checks pass with `0` violations, Core builds cleanly, narrow post-edit Vitest and the prior 11-directory Vitest pass succeeded, and all 4 targeted simulated harness checks (`records/owing-list`, `commands/find-take-copied`, `records/pause-owing-records`, `--situation client-gone-mid-run`) exited `0`.

## What changed and why

### 1. Verification of `dev` merge (`t1146` + `t1147`)
- Confirmed `dev` merges preserved both `t1144` and `t1147` changes cleanly in `packages/fluxiq/src/runtime/llm/node-tools/run/flow-part.ts`, `packages/fluxiq/src/runtime/llm/tests/evidence-loop.test.ts`, and `packages/fluxiq/src/runtime/llm/tests/evidence-loop-tool-failure.test.ts`.

### 2. Structure-audit fixes (`!FluxIQ`, 0 violations)
- **`[as-never]`**: Replaced the 2 `as never` casts in `packages/fluxiq/src/framework/automation-service/service/answer-first/chat-permission/tests/start-declined.test.ts` with typed helpers.
- **`[statement-packing]`**: Split packed statements onto separate lines in `packages/fluxiq/src/framework/automation-service/service/answer-first/completion/tests/rows-asked-by-declaration.test.ts`.
- **`[file-lines]` & `runtime/llm/tests/` `[directory-files]`**: Extracted `"the decision parse of a node call"` from `packages/fluxiq/src/runtime/llm/evidence-loop/tests/authored-draft.test.ts` (820 lines -> <=800 lines) to `packages/fluxiq/src/runtime/llm/tests/node-call-bindings/tests/decision-parse.test.ts`, moved `run-now-bindings-loop.test.ts` to `node-call-bindings/tests/loop.test.ts`, and moved `completion-processing.test.ts` to `packages/fluxiq/src/runtime/llm/tests/processing/tests/completion-processing.test.ts`.
- **`[directory-files]` (`service/answer-first/attempt/tests/`)**: Moved 5 call-chain test files (`begun-in-chain.test.ts`, `call-chain.test.ts`, `foreseen-in-chain.test.ts`, `looked.test.ts`, `press-words.test.ts`) into `packages/fluxiq/src/framework/automation-service/service/answer-first/attempt/tests/call-chain/tests/` (directory count 26 -> 21).
- **`[directory-files]` (`runtime/flow-authoring/draft/`)**: Moved `binding-forms.ts`, `binding-render.ts`, and `run-now-bindings.ts` (plus their tests) into `packages/fluxiq/src/runtime/flow-authoring/draft/bindings/{forms,render,run-now}.ts` with barrel `draft/bindings/index.ts` and `draft/bindings/tests/{forms,render,run-now}.test.ts` (directory count 26 -> 23); updated callers in `draft/index.ts`, `entry.ts`, `flow-inputs.ts`, `amendment/bind.ts`, and `bindable/paths.ts`.
- **`[bounds-register]` (`scripts/structure-audit/bounds-register.json`)**:
  - Removed stale `input-bound-steps.ts` entry.
  - Updated paths for moved `draft/bindings/{forms,render}.ts`.
  - Reviewed and registered legitimate recursion/schema guards: depth-16 guards in `bound-values-differ.ts` (`MOST_DEPTH`), `without-secret-defaults.ts` (`MOST_DEPTH`), `draft/bindings/run-now.ts` (`MAXIMUM_DEPTH`), `evidence-loop/bound-record.ts` (`MAXIMUM_DEPTH`), and schema text length guard in `runtime/llm/evidence-loop-decision.ts` (`COMPLETION_PROCESSING_SCHEMA.properties.why.maxLength`).

### 3. Vitest stabilization across `t1144` + `t1146` + `t1147`
- **Anthropic prompt-cache prefix invariance (`t1144` + `t1147`)**: Updated `packages/fluxiq/src/framework/automation-service/service/answer-first/result-processing/completion.ts` so `automationStudioAnswerFirstCompletionProcessing` stays `"optional"` throughout a round rather than mutating `complete`'s `input_schema.required` ahead of cached `system` prefix when `core.set_result_processing` runs; undeclared completions remain enforced by `result-feed/stage.ts` (`answer_first.processing_declaration_missing`).
- **Default purse `$0.25` (`t1146`)**: Updated `budgetUsd` in `packages/fluxiq/src/framework/automation-service/service/fluxnode/tests/one-door.test.ts` (`7` -> `2.25`), and lowered synthetic explorer pricing in `model-routing.test.ts` and `repair-routing.test.ts` (`0.000_01` -> `0.000_001`) so default-purse runs stay within `$0.25` without collapsing model distinctness.
- **Answer-first wording & WF-3 gate spend**: Updated `same-words.test.ts` (`"do not press them again"` -> `"do not do them again"`) and `second-attempt-proof.test.ts` Attempt 2 expected spend to `{ calls: 1, usd: expect.closeTo(0.0005, 8) }` where WF-3 skips the extra `instructionAuthority` call.
- **WD-3 provenance bindings & secret screening**: Widened `findLoans` / `findLoansAsked` in `fluxnode/tests/library-lane.ts` and updated replay-exploring fixture calls to `{ $input: "title" }` in `fluxnode-runs.test.ts`, `fluxnode-registry.test.ts`, `evidence-import-bind.test.ts`, `pinning.test.ts`, `harness/fluxnode-harness.ts`, `homes/tests/two-members.ts`, `failing-model/tests/replaying.test.ts`, `phase-c/tests/replay-without-model.test.ts`, `pipeline/tests/pipeline-runs.test.ts`, `server/fluxnode-api/tests/sdk-acceptance.test.ts`, `server/fluxnode-api/tests/client-event-order.test.ts`, `secret-inputs.test.ts`, and `secret-invariant.test.ts`.

### 4. Root-cause fix uncovered by `--situation client-gone-mid-run`
- **Root cause (`packages/fluxiq/src/framework/environments/dispatch/dispatcher.ts`)**: When a client left right as the next step of a replay ran (`Run 2` of `client-gone-mid-run`), `environmentClientSession` returned `{ ok: false, code: "environment.no_client" }`. `dispatcher.ts` previously called `unacted("blocked_by_capability_or_policy", session.code === "environment.no_client")`, which emitted `category: "blocked_by_capability_or_policy"` with `retryable: true` and `certainNoEffect: true`. `parseRuntimeFailureRecord` (`packages/contracts/src/failure/parse-record.ts`) treats `"blocked_by_capability_or_policy"` as strictly non-retryable (`NEVER_RETRYABLE`) and rejects any `retryable: true` record whole as `null`, so `io-policy.ts` (`dispatchFailure`) dropped `attempt.failure` to `null` (`undefined` on trace). `assess.ts` then fell back to `executor.action_effect.outcome_unknown` (`"Outcome uncertain"`), poisoning `kitchen.brightness` as `may_have_landed` and blocking execution even though no command ever left Core.
- **Fix**: Updated `packages/fluxiq/src/framework/environments/dispatch/dispatcher.ts` to emit `{ ...unacted("unexpected_state", true), transient: true }` for `environment.no_client` while preserving `unacted("blocked_by_capability_or_policy", false)` for `environment.client_ambiguous`. Added `parseAutomationStudioFailureRecord` round-trip validation in `packages/fluxiq/src/framework/environments/dispatch/tests/dispatcher.test.ts`.

## Commands run and observed results

### Post-final-edit checks (current tree after `dispatcher.ts` + `dispatcher.test.ts`)
- Narrow Vitest (`t1144-disp-vitest`):
  `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/framework/environments/dispatch/tests/dispatcher.test.ts src/framework/environments/offline/tests/start-view.test.ts src/framework/automation-service/service/answer-first/client-wait/tests/client-wait.test.ts` (and `no-client.test.ts` separately in `t1144-no-client-vitest`) -> `parallel: 3 files, 34 passed (34)`; `real-sql` (`src/framework/automation-service/service/fluxnode/tests/no-client/tests/no-client.test.ts`): `1 file, 5 passed (5)` (both exit `0`).
- Core build (`t1144-build2`):
  `node scripts/build-cache/cli.mjs contracts:build sdk:build client-gateway-websocket:build fluxiq:build` -> exit `0` (`contracts:build`, `sdk:build`, `client-gateway-websocket:build` reused from stamp; `fluxiq:build` built cleanly in `144487ms` and stored in cache).
- Targeted simulated harness checks (sequential via `heavy-slot.mjs`):
  - `node scripts/any-environment/run.mjs --situation client-gone-mid-run --model simulated --out scripts/any-environment/runs/t1144-client-gone` -> `12 row(s): 11 passed, 0 failed, 1 pending.` (`defect WF-11`), exit `0`.
  - `node scripts/any-environment/run.mjs --world records --task owing-list --model simulated --out scripts/any-environment/runs/t1144-owing` -> `4 row(s): 4 passed, 0 failed, 0 pending.`, exit `0`.
  - `node scripts/any-environment/run.mjs --world commands --task find-take-copied --model simulated --out scripts/any-environment/runs/t1144-find-take` -> `4 row(s): 4 passed, 0 failed, 0 pending.`, exit `0`.
  - `node scripts/any-environment/run.mjs --world records --task pause-owing-records --model simulated --out scripts/any-environment/runs/t1144-pause-owing` -> `4 row(s): 4 passed, 0 failed, 0 pending.`, exit `0`.
- Typecheck changed:
  `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1144/!FluxIQ` -> `typecheck-changed: 249 file(s) in 1 project(s), 0 error(s), 18.5 s` (exit `0`).
- Structure audit (`!FluxIQ`):
  `node scripts/structure-audit.mjs` -> `structure-audit: passed (473 warning(s), 1138 baselined).` (exit `0`; notes 1 baseline entry can be lowered).

### Pre-`dispatcher.ts`-edit checks (no WebExt files modified; Core changed only in `dispatcher.ts` + `dispatcher.test.ts` afterwards)
- Broader 11-directory Vitest sweep (`t1144-vitest-all` via `heavy-slot.mjs`, run prior to the `dispatcher.ts` edit):
  Covered `src/components/automation`, `src/engine/automation/node-execution`, `src/framework/automation-service/service/answer-first`, `src/framework/automation-service/service/flow-bootstrap-commands`, `src/framework/automation-service/service/fluxnode`, `src/framework/automation-service/tests`, `src/runtime/action-permission-requests`, `src/runtime/answer-first`, `src/runtime/flow-authoring`, `src/runtime/llm`, `src/server/fluxnode-api` -> `parallel`: `Test Files 821 passed | 1 skipped (822)` (`process-restart.test.ts` 2 skipped), `Tests 7543 passed | 2 skipped (7545)`; `real-sql`: `Test Files 186 passed (186)`, `Tests 1027 passed (1027)`.
- Structure audit (`!FluxIQWebExtension`):
  `node scripts/structure-audit.mjs` -> `structure-audit: passed (243 warning(s), 524 baselined).` (exit `0`; no WebExt source files changed afterwards).

## Not verified

- Full simulated harness suite (`node scripts/any-environment/run.mjs --all --model simulated`): intentionally skipped per Supervisor instruction.
- Live model runs (e.g., Haiku) and live browser / WebExt extension E2E checks: not run (explicitly out of scope for this worker).
- Re-running the full 11-directory Vitest sweep (`t1144-vitest-all`) after the final 2-file `dispatcher.ts` / `dispatcher.test.ts` fix: skipped per Supervisor instruction to avoid another broad Vitest pass; post-edit Vitest ran on the affected files (`dispatcher.test.ts`, `start-view.test.ts`, `client-wait.test.ts`, `no-client.test.ts`).

## Open questions or contradictions found

- Core's `structure-audit.mjs` prints `structure-audit: 1 baseline entries can be lowered. Run "pnpm structure:baseline" to record the improvement.` (seen earlier on `flow-bootstrap-commands/tests/evidence-trace.test.ts` `as-never`: baseline 4, current 3). `.structure-baseline.json` was left untouched per the must-not-touch rule.
- In `scripts/any-environment/situations/client-gone-mid-run.mjs`, Run 2 (`2 replay, client away after an act`) passed all 3 rows because Core's normal retry backoff (`3.25 s`) rides out `AWAY_MS = 3_000` once `environment.no_client` is properly `unexpected_state` / `unacted`. Note that if a future test disconnects longer than `3.25 s` after an act has already run (`actsMadeBefore`), Core (`flow-stage.ts` / `not-begun.ts` / `no-client.test.ts`) carries on into rounds (`path: "explored"`) rather than replaying via `flow-stage`, while `client-gone-mid-run.mjs` only gates `it achieves` (not `it stays a replay with no model call`) on `actsMadeBefore`.
- Untracked run outputs exist under gitignored `scripts/any-environment/runs/t1144-{client-gone,owing,find-take,pause-owing}` inside `!FluxIQ`.
