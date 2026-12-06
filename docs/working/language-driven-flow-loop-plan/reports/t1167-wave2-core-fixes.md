# Wave 2 Core Root-Cause Fixes (`t1167`)

- **Outcome:** Partial — all 5 requested Core root-cause fixes and regression tests are implemented in `C:\Users\osrs_\FluxStuff\fxwork\t1167\!FluxIQ` and pass `structure-audit.mjs` (0 violations), `typecheck-changed.mjs` (0 errors across all 30 changed files), `no-web-words.test.ts`, and 176 clean focused Vitest files (`1535` parallel + `22` real-sql tests = `1557` tests, 0 failures) plus `refused-completion.test.ts` (`5/5` real-sql passed). Two pre-existing `process.env.FLUXIQ_LLM_STEP_LOG_DIR` test helpers (`judge-own-request-pages.test.ts` 5/7 and `loop-decision.test.ts` 1/15) still fail on `dev` HEAD (`6ec98dc4e` moved step logs to `server.llmStepLogDir`), while all new/non-step-log assertions in both files pass. Live Chrome Web Extension runs were not run here.

## What Changed and Why

### 1. Continuation Judge Duplicate `pageViews` & Nested `found.evidence.state` Deduplication
- **Files:**
  - `packages/fluxiq/src/runtime/llm/anthropic/provider.ts`
  - `packages/fluxiq/src/runtime/result-verification/run-trail/repeats.ts`
  - `packages/fluxiq/src/runtime/models/providers/anthropic/continuation.ts`
  - Tests: `packages/fluxiq/src/runtime/llm/anthropic/tests/judge-own-request-pages.test.ts`, `packages/fluxiq/src/runtime/result-verification/run-trail/tests/repeats.test.ts`, `packages/fluxiq/src/runtime/models/providers/anthropic/tests/judge-trail-references.test.ts`
- **Root causes & fixes:**
  1. In `provider.ts`, the `continues_the_decider_again` branch (`again === true && !open`) passed `{ pages: again }` to `automationStudioAnthropicJudgeContinuation`, re-sending up to ~63 KB of `resultSummary.pageViews` even though `prefix.blocks` already holds the decider's conversation views. Removed `{ pages: again }` so all continuation judge calls omit `resultSummary.pageViews`, keeping standalone non-continuing fallbacks unchanged.
  2. In `run-trail/repeats.ts`, `automationStudioResultTrailRepeatsOnce` previously deduplicated only top-level `found` members by name, leaving repeated large nested objects such as `found.evidence.state` duplicated across steps. Added `deduplicateObject` to check whole members first and recursively deduplicate nested plain objects by dotted path (`>= 120` chars) to `{ sameAs: holder }`.
  3. In `continuation.ts`, `withLeftOutValuesRestored` now restores nested `{ sameAs }` references pointing at decider-omitted trail entries via `restoreObject` / `lookupAtPath` on the first surviving holder and points later occurrences at that holder.

### 2. Judge `unreadableReply` (`null` optional fields, `kind: "other"` defects without `column`, `llm_output.*` details)
- **Files:**
  - `packages/fluxiq/src/runtime/llm/anthropic/provider.ts`
  - `packages/fluxiq/src/runtime/llm/anthropic/task-answer.ts`
  - `packages/fluxiq/src/runtime/llm/verification-defects/well-formed.ts`
  - `packages/fluxiq/src/runtime/result-verification/unreadable-asks/reply-said.ts`
  - Tests: `packages/fluxiq/src/runtime/llm/anthropic/tests/reply-diagnosis-keys.test.ts`, `packages/fluxiq/src/runtime/llm/verification-defects/tests/blank-optional.test.ts`, `packages/fluxiq/src/runtime/result-verification/unreadable-asks/tests/asks.test.ts`
- **Root causes & fixes:**
  1. In `provider.ts` (`parseAnswer`), non-loop JSON-text/standalone replies bypassed `automationStudioAnthropicAnswerNullsAbsent`, rejecting valid judge replies like `"siteShows": null` (`0053-judge`). Updated `parseAnswer` (for `!request.context.evidenceLoop`) and `task-answer.ts` (for `!decisionTask && schema`, after key normalization) to strip `null` values from optional schema properties before validation.
  2. In `verification-defects/well-formed.ts`, `wellFormed` previously allowed `value` without `column` only for `ACT_KINDS` (`act_missing`, `act_wrong`), causing `kind: "other"` defects carrying `value` without `column` (as on HN `0051`/`0055`/`0057`) to be dropped and fail `llm_output.verification_defects_required`. Replaced `ACT_KINDS` with `NO_COLUMN_KINDS = new Set(["act_missing", "act_wrong", "other"])`.
  3. In `unreadable-asks/reply-said.ts`, `automationStudioResultUnreadableReplySaid` returned only `"it was JSON, but it did not fit the answer asked for"` when every error was in `llm_output.*`. Updated `provider.length === 0` to surface bounded `SAFE_PATH` paths and static diagnostic messages via `modelViewFirst` while preserving the plain baseline string when neither path nor message exists.

### 3. Attach Fresh `view` and `settled` on `environment.node.gone` and `environment.view_not_settled`
- **Files:**
  - `packages/fluxiq/src/framework/environments/evidence/run-node/resolve-targets.ts`
  - `packages/fluxiq/src/framework/environments/evidence/run-node/live-call.ts`
  - `packages/fluxiq/src/framework/environments/evidence/run-node/replay-call.ts`
  - Tests: `packages/fluxiq/src/framework/environments/evidence/run-node/tests/targets.test.ts`, `packages/fluxiq/src/framework/environments/evidence/run-node/tests/call-retries.test.ts`
- **Root causes & fixes:**
  1. In `resolve-targets.ts`, `!named.ok` refusals (other than `environment.node.changed`, which already used `environmentChangedRefusal`) omitted the current `view` and `settled` fields, leaving `core.current_view` on the stale pre-navigation page after `environment.node.gone`. Attached `context.views.present(scope, view)` (`view` text and `settled`) to those refusals.
  2. In `live-call.ts`, added `refusedLazy` so `environment.view_not_settled` (`!view.settled`) and target-resolution refusals (`!targets.ok`) build their returned `view` and `settled` lazily from `store.latest(sessionId) ?? view` when retries finish.
  3. In `replay-call.ts`, attached `view` and `settled` from `views.present(..., store.latest(sessionId) ?? view)` on `!view.settled` and `!resolved.ok` refusals.

### 4. `core.loop_decision` Invalid-Loop Spin Break & `answer-first` Repeat-Judge Bypass
- **Files:**
  - `packages/fluxiq/src/runtime/llm/loop-decision/tool.ts`
  - `packages/fluxiq/src/runtime/llm/loop-decision/ask.ts`
  - `packages/fluxiq/src/runtime/llm/decision-handlers/model-decision.ts`
  - `packages/fluxiq/src/runtime/llm/evidence-loop.ts`
  - `packages/fluxiq/src/framework/automation-service/service/answer-first/completion/check.ts`
  - `packages/fluxiq/src/framework/automation-service/service/answer-first/attempt/round.ts`
  - Tests: `packages/fluxiq/src/runtime/llm/decision-handlers/tests/loop-decision.test.ts`, `packages/fluxiq/src/framework/automation-service/service/answer-first/completion/tests/refused-again.test.ts`, `packages/fluxiq/src/framework/automation-service/service/answer-first/attempt/tests/processing-repeat.test.ts`
- **Root causes & fixes:**
  1. In `loop-decision/tool.ts` and `ask.ts`, added per-property schema `description`s on `decision`, `why`, `approach`, and `question` (keeping `properties.result` untouched so strict `resultSchema` equality in `tool-schema.test.ts` remains intact) and clarified `why` + `question` wording for `ask_person` (`CHOICES`) using zero web words.
  2. In `decision-handlers/model-decision.ts` and `evidence-loop.ts`, passed `refusedOfAKind` on `AutomationStudioLlmEvidenceModelDecisionSteps` and routed `CODES.invalid`, `CODES.notRequested`, and `CODES.notYet` through `steps.refusedOfAKind?.("core.loop_decision refused", code)` so repeated invalid or unoffered loop decisions warn and climb to `change_approach` instead of spinning forever.
  3. In `completion/check.ts`, tracked `answeredRefusals` keyed by evidence-only digest (`answerText` omitted) so oscillating reworded `answerText` over identical evidence triggers `same_evidence` without a fresh judge call (preserving unjudged->answered transition semantics), and tracked `unreadyRefusals` via `unreadyRefuse` so repeated pre-judge readiness refusals increment `state.refusedAgain` and emit `[SAME, code]`.
  4. In `attempt/round.ts`, tracked `declaredRefusals` (`WeakMap` per run keyed on `{ datasetId, totalRows, acts, steps }`) in `checked` so oscillating invalid `complete.processing` declarations (`result_processing.invalid` / `result_processing.missing`) against unchanged refused evidence increment `state.refusedAgain` and climb `automationStudioAnswerFirstCompletionRefusedAgain` cleanly instead of resetting `same_evidence` / `completionRefusedAgain`.

### 5. Persist User-Visible Chat Turn on FluxNode `waiting_for_person` / `person_needed`
- **Files:**
  - `packages/fluxiq/src/framework/automation-service/service/fluxnode/run-fluxnode.ts`
  - `packages/fluxiq/src/framework/automation-service/service/fluxnode/events/person-sink.ts`
  - Tests: `packages/fluxiq/src/framework/automation-service/service/fluxnode/events/tests/person-sink.test.ts`, `packages/fluxiq/src/framework/automation-service/service/fluxnode/tests/phase-c/tests/chat-turn-runs.test.ts`
- **Root causes & fixes:**
  1. In `run-fluxnode.ts`, passed `{ conversations: context.service.conversations, projectId: on.projectId, flowId: on.flowId, conversationId: asked.conversationId }` into `fluxNodePersonSink` whenever `asked?.conversationId !== undefined && context.service.conversations.available`.
  2. In `events/person-sink.ts`, `openConversationAsk` posts a conversation ask turn via `conversations.appendAutomationTurn(...)` directly on `conversation.conversationId` (avoiding `writerFor`/`openConversation` `mutationId` idempotency conflicts when `conversationId` was opened on a `{ kind: "project" }` chat thread), subscribes to `conversations.onAskSettled` with serialized `checkAgain` re-checking so synchronous settlement during initial `getAsk` is never missed, translates chat `choice`/`grant`/`deny`/`text` answers to `run.answer({ type: "person_answer", ... }, true)`, and expires stale asks in `finally` on timeout or external resolution.

## Commands Run and Observed Results

All commands ran in `C:\Users\osrs_\FluxStuff\fxwork\t1167\!FluxIQ` (and `packages\fluxiq` for Vitest via `heavy-slot.mjs`):

1. **Structure Audit:**
   - Command: `node scripts/structure-audit.mjs`
   - Observed result: `structure-audit: passed (476 warning(s), 1134 baselined).` (exit `0`)

2. **Typecheck Changed Files:**
   - Command: `node scripts/typecheck-changed.mjs --cwd C:\Users\osrs_\FluxStuff\fxwork\t1167\!FluxIQ`
   - Observed result: `typecheck-changed: 30 file(s) in 1 project(s), 0 error(s), 11.7 s` (exit `0`)

3. **Focused Clean Vitest Verification Suite (`--groups=parallel,real-sql`, `task-801`):**
   - Command (from `packages/fluxiq`):
     `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1167 -- node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/runtime/models/providers/anthropic/tests src/runtime/result-verification/run-trail src/runtime/result-verification/unreadable-asks src/runtime/result-verification/verdict/tests src/runtime/result-verification/judge-evidence/tests src/runtime/result-verification/flow-less/tests/judge.test.ts src/runtime/result-verification/flow-less/tests/named-contradiction.test.ts src/runtime/llm/anthropic/tests/reply-diagnosis-keys.test.ts src/runtime/llm/anthropic/tests/off-shape-reply.test.ts src/runtime/llm/anthropic/tests/provider.test.ts src/runtime/llm/anthropic/tests/decision-check.test.ts src/runtime/llm/anthropic/tests/native-judge-schema.test.ts src/runtime/llm/anthropic/tests/unreadable-reply.test.ts src/runtime/llm/anthropic/tests/asked-table-replies.test.ts src/runtime/llm/verification-defects/tests src/runtime/llm/loop-decision src/runtime/llm/decision-handlers/tests/refusals-of-one-kind.test.ts src/runtime/llm/decision-handlers/tests/completion.test.ts src/runtime/llm/decision-handlers/tests/refusal-way-out.test.ts src/runtime/llm/decision-handlers/tests/model-decision.test.ts src/runtime/llm/repeat-guard/tests src/runtime/llm/repeat-guard/loop-detection/tests/detector.test.ts src/runtime/llm/tests src/runtime/llm/provider-task/tests/no-web-words.test.ts src/framework/environments/evidence src/framework/automation-service/service/answer-first/completion/tests/refused-again.test.ts src/framework/automation-service/service/answer-first/completion/tests/deciding-unchanged.test.ts src/framework/automation-service/service/answer-first/completion/tests/processing-readiness.test.ts src/framework/automation-service/service/answer-first/completion/tests/undeclared-action-only.test.ts src/framework/automation-service/service/answer-first/completion/tests/caller-confirm.test.ts src/framework/automation-service/service/answer-first/attempt/tests/processing-repeat.test.ts src/framework/automation-service/service/answer-first/attempt/tests/keep.test.ts src/framework/automation-service/service/fluxnode/events/tests src/framework/automation-service/service/fluxnode/tests/phase-c/tests src/runtime/conversations/commands/tests`
   - Observed result: `[vitest-groups] all groups passed: parallel, real-sql` (exit `0`):
     - `parallel`: **168 passed (168)** test files, **1535 passed (1535)** tests (including `no-web-words.test.ts` 2/2).
     - `real-sql`: **8 passed (8)** test files, **22 passed (22)** tests (including `processing-repeat.test.ts` and `chat-turn-runs.test.ts`).

4. **Remaining Edited & Cross-Cutting Repeat-Completion Files (`task-806`):**
   - Command (from `packages/fluxiq`):
     `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1167 -- node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/framework/automation-service/service/answer-first/tests/endings/tests/refused-completion.test.ts src/runtime/llm/anthropic/tests/judge-own-request-pages.test.ts src/runtime/llm/decision-handlers/tests/loop-decision.test.ts`
   - Observed result (exit `1` due solely to pre-existing `process.env.FLUXIQ_LLM_STEP_LOG_DIR` failures):
     - `refused-completion.test.ts` (`real-sql`): **5/5 passed**.
     - `judge-own-request-pages.test.ts` (`parallel`): **2/7 passed** (`is held to the window by what is sent` and the new `drops pageViews when asked again in the decider's conversation without needing a held reply`); the **5** failing tests call `continuations()` which writes via `process.env.FLUXIQ_LLM_STEP_LOG_DIR`.
     - `loop-decision.test.ts` (`parallel`): **14/15 passed**; the **1** failing test (`what the Lab sees of a decision > is a step folder with the decision and the repeat it was about`, line 232) also reads `process.env.FLUXIQ_LLM_STEP_LOG_DIR`.

5. **Earlier Full-Directory Sweep (pre-final test adjustments, `task-555`):**
   - Across all 324 `parallel` and 21 `real-sql` files in the broader directories (`runtime/result-verification`, `runtime/llm/anthropic/tests`, `runtime/llm/decision-handlers/tests`, `runtime/llm/repeat-guard`, `answer-first/completion/tests`, `answer-first/attempt/tests`), all 25 remaining `parallel` failures and 1 `real-sql` failure (`judge-continues-decider.test.ts`) were pre-existing `process.env.FLUXIQ_LLM_STEP_LOG_DIR` assertions broken on base `dev` commit `6ec98dc4e`. Note: that broader sweep was not re-run verbatim after fixing the final test files because `task-801` + `task-806` re-verified all clean files and touched suites afterward.

## Not Verified
- Live Chrome Web Extension end-to-end Lab runs (Hacker News, YouTube, Amazon, PyPI, IMDb) against these Core changes.
- Full-package `pnpm test` across untouched directories or updating pre-existing `FLUXIQ_LLM_STEP_LOG_DIR` test helpers outside this task's fix scope (`6ec98dc4e` migration).

## Open Questions / Contradictions Found
1. **Pre-existing `FLUXIQ_LLM_STEP_LOG_DIR` test incompatibility on `dev` HEAD:** Commit `6ec98dc4e` (`Settings E8: move server-only settings to file/server layer and delete legacy env reads`) made `step-log/directory.ts` ignore `FLUXIQ_LLM_STEP_LOG_DIR` in favor of `server.llmStepLogDir` (`bindAutomationStudioServerSettings`), leaving pre-existing tests across 13 files in the swept Core test directories failing when run unfiltered. Left those unrelated E8 test helpers untouched rather than making out-of-scope edits across unowned suites.
2. **0-row CAPTCHA `finish_with_best` readiness (Wave 2 Defect 1b follow-up note):** Repeated `core.loop_decision` invalid/not-offered calls now cleanly climb `refusedOfAKind` -> `change_approach` -> eventually `ask_person` instead of spinning forever, and `ask_person` / `why` schema wording is aligned. However, if an environment call fails to signal `personNeeded` on a CAPTCHA and the model tries `finish_with_best` over 0 rows before changing approach, completion readiness still refuses 0-row outputs on Round 1 until approach changes unlock `ask_person`.
