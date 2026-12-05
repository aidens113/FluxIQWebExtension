# Report: t1150 Live Haiku `records/owing-list` Root-Cause Fixes

**Target worktree:** `C:/Users/osrs_/FluxStuff/fxwork/t1150` (`!FluxIQ` Core changes + this report in `!FluxIQWebExtension`)  
**Evidence inspected:** `C:/Users/osrs_/FluxStuff/fxwork/!FluxIQ/scripts/any-environment/runs/live-owing-haiku-1/records.owing-list/run-1/steps/` (`index.md`, `0002-decide`, `0003`, `0005`, `0006-decide`, `0007`, `0009`, `0010-decide`, `0011`, `0028-decide`, `0029-answer-unusable`)

## Outcome

Done. All 6 root causes exposed by the live Haiku audit of `records/owing-list` are fixed with unit tests that fail without each fix, zero TypeScript errors (`typecheck-changed.mjs`), zero structure-audit violations across both Core and WebExt trees, Anthropic prompt-cache prefix invariance preserved, and 4/4 simulated `records/owing-list` passes.

## What Changed and Why

### 1. Compact Model Previews (100% Data Retained in Datasets)
- **Root cause:** `environmentDataPreview` filled up to `MODEL_VIEW_ALLOWANCE_TOKENS` (`20_000` tokens, returning 240 rows / ~59 KB / 34,770 estimated tokens per `records.read` call, without column types), while `core.set_result_processing` (`amend.ts` and `node-tools/result/answer.ts`) returned every kept row and every `leftOutOnlyByThis` label (78 rows + 203 strings / ~20 KB / 878 lines in step `0009`).
- **Fix:**
  - Added `MODEL_VIEW_PREVIEW_ROWS = 5` and `MODEL_VIEW_PREVIEW_LEFT_OUT = 5` in `packages/fluxiq/src/runtime/model-presentation/view-allowance.ts` (re-exported via `index.ts`).
  - Added shared `modelViewResultPreview` helper in `packages/fluxiq/src/runtime/model-presentation/result-preview.ts` (re-exported via `index.ts`) formatting counts, `columnTypes` (`{ name, label?, type }`), up to `MODEL_VIEW_PREVIEW_ROWS` sample `rows` (`shown`, `rowsNotShown`), and up to `MODEL_VIEW_PREVIEW_LEFT_OUT` sample `leftOutOnlyByThis` strings (`leftOutOnlyByThisNotShown`).
  - Updated `packages/fluxiq/src/framework/environments/data/model/preview.ts` to limit `environmentDataPreview` to `MODEL_VIEW_PREVIEW_ROWS`, attach column `type` on every entry in `columns` as array object values (never client keys), and preserve 100% of captured rows in `data.rows` / `EnvironmentRunData` (`core.show_more`).
  - Updated `packages/fluxiq/src/framework/automation-service/service/answer-first/result-processing/amend.ts` and `packages/fluxiq/src/runtime/llm/node-tools/result/answer.ts` (plus compact note wording within 2,000 chars in `tool.ts`) to return `modelViewResultPreview` while leaving `result.rows()`, `result.evidence().processing` (judge evidence), and `processAutomationStudioRecordRows` outputs 100% intact.
  - Observed in simulated `records/owing-list` run-1 (`scripts/any-environment/runs/t1150-owing`): step `0004` (`records.read`) `data` estimate dropped to `777` tokens (`5` of `82` rows shown, typed columns); step `0005` (`core.set_result_processing`) dropped to `2,459` bytes (`5` of `78` rows shown, `rowsNotShown: 73`).

### 2. Clear Complete-Coverage Signal (`coverage.complete === true`)
- **Root cause:** `records.read` returned `coverage: { complete: true }` (no `more: true`), yet `result-feed/read-of.ts` ignored `coverage`, causing `result/coverage.ts` and `result/header.ts` to treat the read as an unplaced partial read and emit `"paging after unplaced read 1 not yet checked"` in `0010-decide`, triggering 15+ wasted paging steps.
- **Fix:**
  - In `packages/fluxiq/src/framework/environments/data/model/preview.ts`: when `coverage.complete === true && coverage.more !== true`, emit `coverage: { complete: true, allPartsCaptured: true }` and explicit `note` (`"All <total> rows across all parts were captured (coverage.complete: true); no paging call is needed."`).
  - In `packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/read-of.ts`: detect complete coverage (`coverage.complete === true && coverage.listGoesOn !== true && coverage.more !== true`) and record `completeCoverage: true` plus `paging: { verdict: "ended", reason: "all rows across all parts captured; no paging needed" }`.
  - Propagated `completeCoverage` through `result/types.ts`, `result/page-set.ts`, `result/coverage.ts` (`first: "read"`), `result/statement-words.ts` (included in `resultNote`), `result/look-line.ts`, `result-feed/feed.ts` (`collected()`), `result-processing/amend.ts`, and `node-tools/result/answer.ts`. Header now states `"the list ended after unplaced read 1 (all rows across all parts captured; no paging needed)"` and never emits `"not yet checked"`.

### 3. Boolean Support in `core.set_result_processing` `where`
- **Root cause:** Step `0007` (`{ field: "paused", equals: false }`) failed `record_output.process_invalid_condition` because `AutomationStudioRecordConditionValue` and `comparedRefusal` in `parse-condition.ts` only accepted `string | number`, and `notEquals` was not supported.
- **Fix:**
  - Extended `AutomationStudioRecordConditionValue` in `packages/contracts/src/record-sets/process/types.ts` to `string | number | boolean` and added `notEquals` alongside `equals`.
  - Updated `parse-condition.ts` (`CONDITION_KEYS`, `comparedRefusal`, `oneOrMany`, `equals`/`notEquals` validation), `condition/holds.ts` (`equalsHolds` and `notEquals` evaluation against booleans and case-folded boolean text without matching `0` or empty cells), `condition/text.ts`, and `readiness/condition.ts`.
  - Updated result-verification readers (`settled-rows.ts`, `condition-readings.ts`, `left-out-stating-a-kept-number.ts`, `applied-exclusions.ts`, `settled-column.ts`) and key summaries (`result/tool.ts`, `conversations/instructions/prompt.ts`).

### 4. `complete` `result.summary` Normalization
- **Root cause:** In step `0028`, Haiku invoked the `complete` tool with top-level `summary` and omitted `result.summary`, which `automationStudioAnthropicTaskAnswer` rejected as `content_off_shape` (`response.decision.result.summary is missing`) before completion checking could run.
- **Fix:**
  - Added `automationStudioLlmNormalizedCompleteDecision` in `packages/fluxiq/src/runtime/llm/decision-reading/complete-summary.ts` (exported via `decision-reading/index.ts`) and invoked it from `automationStudioLlmEvidenceNormalizedDecisionResponse` in `packages/fluxiq/src/runtime/llm/evidence-loop-decision.ts`, passing `request.context?.evidenceLoop?.completionSchema` from both `packages/fluxiq/src/runtime/llm/anthropic/task-answer.ts` and `packages/fluxiq/src/runtime/llm/deepseek/response-envelope.ts`.
  - When a `complete` decision has a nonblank top-level `summary`, omits or leaves blank `result.summary`, and `completionSchema` declares or requires `summary`, `result.summary` is defaulted cleanly from the top-level summary (while missing both top-level and inner `result.summary`, or bad value types, still fails `content_off_shape`).

### 5. Concise Declared Parameter Names in `nodeCatalog`
- **Root cause:** `automationStudioFlowBootstrapCatalogNames` rendered `<id>: <description>` without parameter names, leading Haiku in `0002` and `0006` to guess `{}` / `{ control: ... }` and hit refusal rounds.
- **Fix:**
  - Updated `automationStudioFlowBootstrapCatalogNames` in `packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/catalog-names.ts` (and contract doc in `contracts.ts`) to append deterministic declared parameter lists sorted by entry id (`<id>(<params>): <description>` when parameters exist, marking optional params with `?`, e.g. `records.read(target): ...`, `web.extract(target, limit?): ...`, preserving `<id>: <description>` when no parameters are declared).
  - Updated `node-tools/describe-nodes.ts` (`before "(" or ":"`) and `provider-task/request-messages.ts` (`AUTOMATION_STUDIO_NODE_CATALOG_NOTE`, 253 chars <= 300). Kept `nodeCatalog` byte-identical across decisions (`environment-run-cache-prefix.test.ts` green).

### 6. Live Harness Default Model & Fail-Fast on Run 1
- **Root cause:** `LIVE_DEFAULT_MODEL` defaulted to `"claude-sonnet-5-5"` and `runTask` kept launching runs 2..N even when a `--model live` Run 1 failed (`status !== "achieved"`).
- **Fix:**
  - Changed `LIVE_DEFAULT_MODEL` to `"claude-haiku-5-5"` in `scripts/any-environment/lib/live-guard.mjs`.
  - Updated `runTask` in `scripts/any-environment/lib/task-run.mjs` to break after Run 1 when `stage.model === "live"` and `row.status !== "achieved"`, logging how many remaining runs are skipped. Added `scripts/any-environment/lib/tests/task-run.test.mjs`.

## Commands Run and Observed Results

All heavy commands in `!FluxIQ` were gated through `C:/Users/osrs_/MeritClaude/tools/heavy-slot.mjs --need-gb 4`.

1. **Typecheck (`typecheck-changed.mjs`)**:
   - `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1150/!FluxIQ` -> `typecheck-changed: 49 file(s) in 2 project(s), 0 error(s), 11.8 s`
2. **Contracts Vitest & Build (`@fluxiq/contracts`)**:
   - `pnpm --filter @fluxiq/contracts exec vitest run src/record-sets/process` -> `Test Files  21 passed (21)`, `Tests  355 passed (355)`
   - `node scripts/build-cache/cli.mjs contracts:build` -> succeeded (`40412 ms`)
3. **FluxIQ Narrow Vitest (`parallel` + `real-sql` over changed directories + `environment-run-cache-prefix.test.ts`)**:
   - `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql -- src/framework/environments/data src/framework/environments/evidence/hooks/judge src/framework/automation-service/service/answer-first/result src/framework/automation-service/service/answer-first/result-feed src/framework/automation-service/service/answer-first/result-processing src/runtime/flow-authoring/bootstrap/plan src/runtime/llm/anthropic/tests/decision-check.test.ts src/runtime/llm/anthropic/tests/native-decision.test.ts src/runtime/llm/anthropic/tests/environment-run-cache-prefix.test.ts src/runtime/llm/deepseek/tests src/runtime/llm/harness/tests src/runtime/llm/node-tools/result src/runtime/llm/node-tools/tests src/runtime/llm/provider-task/tests src/runtime/llm/tests/provider-cache-prefix.test.ts src/runtime/llm/decision-reading/tests src/runtime/model-presentation src/runtime/result-verification/value-readings src/runtime/result-verification/request-rows`
   - Observed: `parallel`: `Test Files  169 passed (169)`, `Tests  1421 passed (1421)`; `real-sql`: `Test Files  4 passed (4)`, `Tests  11 passed (11)` (`[vitest-groups] all groups passed: parallel, real-sql`)
4. **Live Harness Lib Unit Tests**:
   - `node --test scripts/any-environment/lib/tests/*.test.mjs` -> `6/6` passed (`0` failed)
5. **Builds & Simulated `records/owing-list` Verification**:
   - `node scripts/build-cache/cli.mjs fluxiq:build` -> succeeded (`154888 ms`)
   - `node scripts/build-cache/cli.mjs client-gateway-websocket:build sdk:build` -> succeeded (`9191 ms` + `8671 ms`; required after `@fluxiq/contracts` changes because `any-environment/run.mjs` checks built workspace package hashes)
   - `node scripts/any-environment/run.mjs --world records --task owing-list --model simulated --out scripts/any-environment/runs/t1150-owing` -> `4 row(s): 4 passed, 0 failed, 0 pending` (run 1 `achieved`/`explored`, 5 decision calls, `$0.0050`, oracle `ok`; runs 2–4 `achieved`/`replayed`, 0 model calls, oracle `ok`)
6. **Structure Audit**:
   - `t1150/!FluxIQ`: `node scripts/structure-audit.mjs` -> `structure-audit: passed (473 warning(s), 1138 baselined).` (0 violations)
   - `t1150/!FluxIQWebExtension`: `node scripts/structure-audit.mjs` -> `structure-audit: passed (243 warning(s), 524 baselined).` (0 violations)

## Not Verified

- Live `--model live` Haiku API execution (`records/owing-list` against real Anthropic API) was intentionally not run per task constraints (no live model calls or browser runs).
- Full unnarrowed repository test suites outside the changed directories and `records/owing-list` task (`other worlds` / `apps/web`) were not run; `ui-components:build`, `cloud:build`, `web:build` were not run.
- Note: `scripts/any-environment/runs/t1150-owing` output directory was generated locally under git-ignored `scripts/any-environment/runs/`.

## Open Questions / Contradictions Found

- None. Note: `any-environment/run.mjs` validates that all packages depended upon by the harness (`client-gateway-websocket` and `sdk` in addition to `contracts` and `fluxiq`) match current `@fluxiq/contracts` sources, so `client-gateway-websocket:build` and `sdk:build` were executed alongside `fluxiq:build`.
