# t1168 Wave 3 Core Fixes + t1169 Unsettled Wait Exemption

## Outcome

Done. All 5 Wave 3 Core root causes and the cross-repo `t1169` unsettled-wait exemption were fixed in `C:\Users\osrs_\FluxStuff\fxwork\t1168\!FluxIQ` (`packages/fluxiq/` bumped `0.89.2` -> `0.89.3`) with targeted regression tests, zero web-specific words in Core, and exit code `0` across all three acceptance checks.

## What Changed and Why

### 1. Judge Bloat, Retry `tool_choice` Spin Loop, and Contradictory Verdicts

- **Judge triple-view deduplication (1a):**
  - `packages/fluxiq/src/runtime/result-verification/judge-evidence/summary.ts`: Added `deduplicateEndWitness` so identical `witnesses.after.evidence` collapses to `{ sameAs: "endView" }` rather than duplicating the serialized `endView` view text.
  - `packages/fluxiq/src/runtime/models/providers/anthropic/continuation.ts`: Normalized and stripped redundant `endView`, `startView`, and `witnesses` view text already held in decider `prefix.blocks` (`core.current_view` / held calls), preserving only differing `additionalLines` and `{ sameAs: "endView" }`, and placed a judge user-block `cache_control` mark when `countMarks(prefix) < 4`.
- **Judge retry `tool_choice` forcing and prompt alignment (1b):**
  - Created `packages/fluxiq/src/runtime/models/providers/anthropic/tool-answer-note.ts` (exported via `packages/fluxiq/src/runtime/models/providers/anthropic/index.ts`) providing `automationStudioAnthropicToolAnswerNote`, rewriting raw-JSON re-ask wording so continuing judges are asked to call `core_check_answer`.
  - Updated `packages/fluxiq/src/runtime/models/providers/anthropic/judge-call-answered.ts` and `continuation.ts` to force `tool_choice: { type: "tool", name: "core_check_answer", disable_parallel_tool_use: true }` on re-ask when `thinking.type === "disabled"` (e.g., `claude-haiku-5-5`) unless `keepAutoToolChoice` is set, and updated `packages/fluxiq/src/runtime/llm/anthropic/provider.ts` (`forcedToolChoiceRefused` / `keepAutoToolChoice`) to fall back cleanly to `{ type: "auto", disable_parallel_tool_use: true }` if the provider rejects forced `tool_choice` with HTTP 400.
- **Contradictory verdict normalization (1c):**
  - `packages/fluxiq/src/runtime/result-verification/verdict/result-verdict.ts` & `packages/fluxiq/src/runtime/result-verification/flow-less/judge.ts`: Propagated `advisedChange` into `answeredReading` on `answersWithChangeAdvised` and normalized `answersRequest: "yes"` paired with `patchNeeded: true` (`answersWithChangeAdvised`) to `{ verdict: "unsure", ... }` with the screened change reason so contradictory verdicts never pass as `"yes"`.

### 2. `finish_with_best`, `change_approach` Recovery, Incompatible Pagination, and Attempt 2 Repeat Eviction

- **`finish_with_best` terminal exit (2a):**
  - `packages/fluxiq/src/runtime/llm/loop-configuration.ts`, `decision-handlers/completion.ts`, `decision-handlers/model-decision.ts`, `decision-handlers/loop-check.ts`, `evidence-loop.ts`, `evidence-loop/completion-attempt.ts`: Forwarded `finishWithBest: true` into completion checks, replaced `decided("change_approach")` with `decided("finish_with_best")` in `finished()`, and stopped `watch.decided("finish_with_best")` (`runtime/llm/repeat-guard/loop-detection/watch.ts`) from flipping `looksOnly`.
  - `packages/fluxiq/src/framework/automation-service/service/answer-first/completion/check.ts`: Allowed `finishWithBest: true` with available answer/rows/acts/statesHeld to clear pre-judge `missing-evidence` / `EMPTY_RESULT` / `NOT_ASKED_TABLE` deadlocks.
  - `packages/fluxiq/src/runtime/answer-first/keep-going/{round-end.ts, next-step.ts, next.ts}` and `framework/automation-service/service/answer-first/attempt/{state.ts, round.ts, rounds.ts, ending.ts}`: Added `{ kind: "finish_with_best", ... }` -> `{ kind: "budget_out", why: "finish_with_best" }` so `finish_with_best` terminates cleanly (`finishWithBestEnded` / `finishWithBestReason`) without spinning on `processing_binding_missing`.
- **`change_approach` reset, `repeat_refused` clear, and row handle visibility (2b):**
  - `runtime/llm/repeat-guard/{outcomes.ts, loop-detection/detector.ts}` and `evidence-loop.ts`: Added `clearTool?(toolId)` and cleared `core.set_result_processing` repeat/loop history on `change_approach` and on `newRows`.
  - `framework/automation-service/service/answer-first/result-feed/{stage.ts, feed.ts}` and `attempt/rounds.ts`: Added `stage.clear()` / `clearProcessing()`, cleared stale processing bindings after resets/new rounds so fresh `core.set_result_processing` calls succeed cleanly, and wrapped rounds in `automationStudioLlmWithinRun` so `rows-1..N` remain reachable across rounds.
  - `framework/environments/data/more/{run-data.ts, rows-range.ts}` and `attempt/round-note.ts`: Added `EnvironmentRunData.handles(scope)` (listing valid handles or `"none"` in `unknown_rows`) and surfaced `rowsKept.handles` in round notes.
- **Incompatible pagination follow-up preservation (2c):**
  - `framework/automation-service/service/answer-first/result-feed/feed.ts`: Added `workingOnlySteps` and `isIncompatibleFollowUp` so follow-up reads with a mismatched `listKey` and zero matching active columns / kept rows remain working-only instead of overwriting prior accumulated dataset rows.
- **Attempt 2 carried-read vs live `read_list` preservation (2d):**
  - `packages/fluxiq/src/runtime/flow-authoring/draft/second-copy.ts` and `compose/compose.ts`: Updated `sameRead` to reject copies across intervening kept proposable `observe` reads with differing `reads`, and restricted `markRepeats` carried-copy detection to `automationStudioFlowDraftStepCarried` (`f<n>` / `standsFor`) so a carried single-column `read` never evicts a live multi-row `read_list` as `repeat` while keeping `compose.test.ts` caller-ruled steps intact.

### 3. Anthropic Prompt Cache Pinning on `core.current_view`

- `packages/fluxiq/src/runtime/llm/anthropic/tail-cache.ts` and `provider.ts`: Tracked `pinnedViews` per `attemptKey` and placed unchanged `core.current_view` immediately after the cached `head` block (`blocks[0]`) ahead of growing `settled` entries, keeping `[system, head, core.current_view, settled[-1]]` within Anthropic's 4-breakpoint limit across 25+ turns while preserving existing cold 20+ settled-entry behavior.

### 4. False `environment.node.changed` After Navigation and `person_needed` Checkpointing

- **`accepted_once` view change after dispatch (4a):**
  - `packages/fluxiq/src/framework/environments/evidence/run-node/live-call.ts`: Tracked `dispatched` across retries; when an earlier dispatched attempt actually changed the view (`!came.effectUnknown` via `lateAnswer(dispatched, sessionId, view)`), retries encountering `environment.node.changed` / `environment.node.gone` accept the completed transition instead of failing `"Nothing was done"`. Pre-dispatch target changes (`dispatched === undefined`) continue failing with `environment.node.changed`.
- **`person_needed` step folder checkpointing (4b):**
  - Created `packages/fluxiq/src/runtime/llm/step-log/checkpoint.ts`, exported via `step-log/index.ts`, wired through `step-log/tool-step.ts` and `runtime/automation-parking/person-needed-tool-calls.ts`, so `call.json`, `result.json`, `meta.json`, and `index.md` are written right before `await asked(call)` parks for human intervention.

### 5. Cross-Repo `t1169`: Environment-Agnostic Unsettled Wait Exemption & Version Bump

- Created `packages/fluxiq/src/framework/environments/targets/allows-unsettled.ts` (re-exported from `targets/index.ts`) defining `environmentAllowsUnsettled(actionName, action)`: exempts actions carrying explicit `allowUnsettled` / `category: "wait"` capabilities or non-lasting, view-returning `wait` / `wait_*` actions (`action.allowUnsettled !== false`) without using any web-specific vocabulary.
- Wired `environmentAllowsUnsettled` into `framework/environments/dispatch/dispatcher.ts`, `framework/environments/evidence/run-node/live-call.ts`, and `replay-call.ts` so wait actions are not refused with `environment.view_not_settled` when `!view.settled` (and non-lasting waits that succeed are not falsely failed as `no_effect` if the view already matched).
- Bumped `packages/fluxiq/package.json` `"version": "0.89.2"` -> `"0.89.3"`.

### Added / Updated Regression Test Files

- `packages/fluxiq/src/runtime/result-verification/judge-evidence/tests/witness-dedupe.test.ts`
- `packages/fluxiq/src/runtime/result-verification/flow-less/tests/contradictory-yes.test.ts`
- `packages/fluxiq/src/runtime/llm/anthropic/tests/wave3-cache-and-judge.test.ts`
- `packages/fluxiq/src/runtime/llm/decision-handlers/tests/finish-with-best-refused.test.ts` (extended)
- `packages/fluxiq/src/framework/automation-service/service/answer-first/attempt/tests/wave3-loop-recovery.test.ts`
- `packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/tests/incompatible-follow-up.test.ts`
- `packages/fluxiq/src/runtime/flow-authoring/draft/compose/tests/carried-intervening-read.test.ts`
- `packages/fluxiq/src/framework/environments/evidence/run-node/tests/accepted-once-nav.test.ts`
- `packages/fluxiq/src/framework/environments/evidence/run-node/tests/unsettled-wait.test.ts`
- `packages/fluxiq/src/runtime/llm/step-log/tests/person-needed-checkpoint.test.ts`

## Commands Run and Observed Results

All acceptance commands ran in `C:\Users\osrs_\FluxStuff\fxwork\t1168\!FluxIQ` after the final edit and exited `0`:

1. `node scripts/typecheck-changed.mjs --cwd C:\Users\osrs_\FluxStuff\fxwork\t1168\!FluxIQ`
   - Observed: `typecheck-changed: 52 file(s) in 1 project(s), 0 error(s), 12.4 s` (exit `0`).
2. `node scripts/vitest-groups.mjs --groups=parallel,real-sql -- packages/fluxiq/src/runtime/llm/provider-task/tests/no-web-words.test.ts packages/fluxiq/src/runtime/result-verification/judge-evidence/tests/witness-dedupe.test.ts packages/fluxiq/src/runtime/result-verification/judge-evidence/tests/summary.test.ts packages/fluxiq/src/runtime/result-verification/judge-evidence/tests/text-views.test.ts packages/fluxiq/src/runtime/result-verification/flow-less/tests/contradictory-yes.test.ts packages/fluxiq/src/runtime/result-verification/flow-less/tests/judge.test.ts packages/fluxiq/src/runtime/result-verification/flow-less/tests/named-contradiction.test.ts packages/fluxiq/src/runtime/llm/anthropic/tests/wave3-cache-and-judge.test.ts packages/fluxiq/src/runtime/llm/anthropic/tests/tail-cache.test.ts packages/fluxiq/src/runtime/llm/anthropic/tests/cache-content.test.ts packages/fluxiq/src/runtime/llm/anthropic/tests/environment-run-cache-prefix.test.ts packages/fluxiq/src/runtime/llm/decision-handlers/tests/finish-with-best-refused.test.ts packages/fluxiq/src/runtime/flow-authoring/draft/compose/tests/compose.test.ts packages/fluxiq/src/runtime/flow-authoring/draft/compose/tests/carried-intervening-read.test.ts packages/fluxiq/src/runtime/flow-authoring/draft/compose/tests/carried-result.test.ts packages/fluxiq/src/runtime/flow-authoring/draft/tests/second-copy.test.ts packages/fluxiq/src/framework/automation-service/service/answer-first/attempt/tests/wave3-loop-recovery.test.ts packages/fluxiq/src/framework/automation-service/service/answer-first/attempt/tests/round-note.test.ts packages/fluxiq/src/framework/automation-service/service/answer-first/attempt/tests/processing-repeat.test.ts packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/tests/incompatible-follow-up.test.ts packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/tests/automatic.test.ts packages/fluxiq/src/framework/automation-service/service/answer-first/completion/tests/undeclared-action-only.test.ts packages/fluxiq/src/framework/environments/data/tests/preview.test.ts packages/fluxiq/src/framework/environments/dispatch/tests/dispatcher.test.ts packages/fluxiq/src/framework/environments/evidence/run-node/tests/accepted-once-nav.test.ts packages/fluxiq/src/framework/environments/evidence/run-node/tests/unsettled-wait.test.ts packages/fluxiq/src/framework/environments/evidence/run-node/tests/call-retries.test.ts packages/fluxiq/src/framework/environments/evidence/run-node/tests/start-gate.test.ts packages/fluxiq/src/runtime/llm/step-log/tests/person-needed-checkpoint.test.ts packages/fluxiq/src/runtime/llm/step-log/tests/tool-step.test.ts`
   - Observed:
     - `parallel`: `Test Files  30 passed (30)`, `Tests  239 passed (239)` (`81.05s`)
     - `real-sql`: `Test Files  30 passed (30)`, `Tests  239 passed (239)` (`80.63s`)
     - `[vitest-groups] all groups passed: parallel, real-sql` (exit `0`).
3. `node scripts/structure-audit.mjs`
   - Observed: `structure-audit: passed (477 warning(s), 1134 baselined).` (exit `0`).

## Not Verified

- Live Wave 3 WebExt/browser end-to-end runs (MDN, Bigbox, Hacker News, GitHub, YouTube, Auction, Wikipedia, npm) against the updated Core package.
- Full repository Vitest sweep outside the 30 targeted suites listed above.
- Note on pre-existing branch failures observed during earlier broad run (`task-1064`, unrelated to our changes):
  - `judge-continuation.test.ts` and `judge-own-request-pages.test.ts` use `process.env.FLUXIQ_LLM_STEP_LOG_DIR`, which `step-log/directory.ts` ignores in favor of `FLUXIQ_SETTINGS_FILE`.
  - `output-group.test.ts:119` (`answer-first/result/change-line.ts:50`, untouched by this task) fails an existing `recordOutput ... writeMode "append"` assertion mismatch on `fxwork/t1168`.

## Open Questions or Contradictions Found

- **No arbitrary judge retry cap added (Fix 1b):** Adding an unregistered retry-count cap in `judge` would violate `bounds-register` (`cuts` rule in `structure-audit.mjs`) and contradict existing behavior pinned by `asks.ts:29`, `judge-tool-call-answered.test.ts`, and `judge-unreadable.test.ts`. Instead, the root cause of the Haiku spin loop is fixed directly via forced `core_check_answer` `tool_choice` + `automationStudioAnthropicToolAnswerNote` prompt alignment + HTTP 400 `auto` fallback.
- **Advisory file-line warnings:** `continuation.ts` (414 lines) and `judge.ts` (510 lines) carry advisory `[file-lines]` warnings (>400 lines) while passing `structure-audit` with exit `0`.
