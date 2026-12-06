# Wave 6 Core Fixes Report (`t1174`)

## Outcome

**Done** — Implemented all 5 Wave 6 Core root-cause fixes inside `C:\Users\osrs_\FluxStuff\fxwork\t1174\!FluxIQ\packages\fluxiq\src\`, bumped `packages/fluxiq/package.json` (`0.89.5` -> `0.89.6`), preserved zero web-specific words across Core (`no-web-words.test.ts` passes), and passed all three acceptance checks cleanly after the final edit (`typecheck-changed.mjs`, `structure-audit.mjs`, and `vitest-groups.mjs --groups=parallel,real-sql` across 28 test suites / 312 tests).

---

## What Changed and Why

### 1. Constant Judge `tool_choice` + `citationsNotMatched` (Substring, Column Slugs, `siteShows`, Append-Only Retry) + `trail.entries` Deduplication

- **Constant `tool_choice` with disabled thinking + persistent HTTP 400 fallback**
  - [`packages/fluxiq/src/runtime/models/providers/anthropic/continuation.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/runtime/models/providers/anthropic/continuation.ts)
  - [`packages/fluxiq/src/runtime/models/providers/anthropic/judge-call-answered.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/runtime/models/providers/anthropic/judge-call-answered.ts)
  - [`packages/fluxiq/src/runtime/llm/anthropic/provider.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/runtime/llm/anthropic/provider.ts)
  - Removed the `options.again === true` gate so continuing judges with `thinking.type === "disabled"` send `tool_choice: { type: "tool", name: "core_check_answer", disable_parallel_tool_use: true }` from the very first judge call instead of switching `auto -> tool` on retry and invalidating ~127k cached prefix tokens.
  - Updated `judge-call-answered.ts` and `continuation.ts` to explicitly override `tool_choice` back to `{ type: "auto", disable_parallel_tool_use: true }` when `keepAutoToolChoice === true` (since `open.wire` now carries the forced tool choice), and stored `forcedToolChoiceUnsupported` on the provider instance so HTTP 400 fallback persists across follow-up calls.
- **Append-only retry feedback (keep cached `judgeBlock` byte-identical)**
  - [`packages/fluxiq/src/runtime/models/providers/anthropic/continuation.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/runtime/models/providers/anthropic/continuation.ts)
  - Extracted `citationsNotMatched`, `askedMissingNotVerified`, and `unreadableReply` from `payload.context.resultSummary` via `extractRetryFeedback` prior to serializing the cache-marked `judgeBlock`, and appended `{ retryFeedback }` in a trailing uncached `TextBlock` so citation/schema retries preserve the cached `judgeBlock` byte for byte.
- **Clean value/label substring matching & composite column slug resolution**
  - [`packages/fluxiq/src/runtime/result-verification/cited-yes/citation-refuted.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/runtime/result-verification/cited-yes/citation-refuted.ts)
  - [`packages/fluxiq/src/runtime/result-verification/cited-yes/column-aliases.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/runtime/result-verification/cited-yes/column-aliases.ts)
  - Added Unicode word-boundary clean non-numeric substring matching (`containsCleanPhrase` / `byCleanSubstring` in `citation-refuted.ts`, `cleanSubstringMatches` / `cellValueMatches` in `column-aliases.ts`) so clean title/value citations match longer stored labels/cells (e.g., `"TypeScript Tutorial for Beginners"` inside `"TypeScript Tutorial for Beginners 1 hour, 4 minutes"`) while preserving exact numeric matching and shared-label `#1`/`#2` handle rules.
  - Added `compositeSlugContainsColumn` in `column-aliases.ts` so contiguous word sequences in multi-segment generated column slugs (`>= 3` segments, e.g., `channel` inside `2_ytd-channel-name_long-byline_...`) resolve cleanly.
- **`answerRecords.siteShows` source capture acceptance (HN `30` vs `21`)**
  - [`packages/fluxiq/src/runtime/result-verification/cited-yes/records-yes.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/runtime/result-verification/cited-yes/records-yes.ts)
  - Added `matchesSourceCaptureWithValidCitations`, accepting `answerRecords.siteShows` equal to the verified pre-filter source capture total (`processing.collected` or non-working `reads.itemsSeen`) when `held > 0`, `cited > 0`, and every citation in `checked` verifies cleanly.
- **`trail.entries` repeated large output deduplication (Social Feed 51 KB bloat)**
  - [`packages/fluxiq/src/runtime/result-verification/run-trail/semantic/trail.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/runtime/result-verification/run-trail/semantic/trail.ts)
  - [`packages/fluxiq/src/runtime/result-verification/run-trail/repeats.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/runtime/result-verification/run-trail/repeats.ts)
  - Applied `automationStudioResultTrailRepeatsOnce(entries)` in `semantic/trail.ts` so repeated identical large `found` members across trail entries collapse to `{ sameAs }` references; switched `repeats.ts`'s import of `AutomationStudioJudgeEvidenceRetry` directly to `../judge-evidence/retry.ts` to keep module dependency graphs acyclic.
- **Tests updated/added:**
  - [`native-decision.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/runtime/llm/anthropic/tests/native-decision.test.ts), [`wave3-cache-and-judge.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/runtime/llm/anthropic/tests/wave3-cache-and-judge.test.ts), [`yes-citations.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/runtime/result-verification/cited-yes/tests/yes-citations.test.ts), [`records-yes.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/runtime/result-verification/cited-yes/tests/records-yes.test.ts), [`semantic-sources.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/runtime/result-verification/run-trail/tests/semantic-sources.test.ts).

---

### 2. Core↔Extension `view_not_settled` Deadlock (`live-call.ts` — Wikipedia)

- [`packages/fluxiq/src/framework/environments/evidence/run-node/retries/refresh-view.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/framework/environments/evidence/run-node/retries/refresh-view.ts) (new cohesive helper, exported via `retries/index.ts`)
- [`packages/fluxiq/src/framework/environments/evidence/run-node/live-call.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/framework/environments/evidence/run-node/live-call.ts)
- When `attempt()` sees `!view.settled` for an ordinary action, Attempt 1 still returns `refusedLazy("environment.view_not_settled", ...)` so `runEnvironmentCallWithRetries` waits via `store.onKept(...)` for any natural push. If no settled push arrives and the retry still observes `!view.settled` (`waitedUnsettled === true`), `refreshEnvironmentUnsettledView` selects a non-mutating, unsettled-allowed, non-node action from `environment.actions`, dispatches valid probe parameters through `port.execute`, and feeds the returned `view` into `store.accept` so live calls unblock immediately once the client view has settled instead of locally refusing 10 consecutive calls without contacting the client.
- **Test added:** [`call-retries.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/framework/environments/evidence/run-node/tests/call-retries.test.ts).

---

### 3. Protect Multi-Row Datasets + Emit `result.answer` Prose + Block False `achieved` on Failed Offline Proof

- **Guard multi-row/multi-column datasets against incidental 1-row scalar `read` overwrites (Bigbox / Social Feed)**
  - [`packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/feed.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/feed.ts)
  - Updated `isIncompatibleFollowUp` so an incoming read without `listKey` (`read_list`) and without explicit `recordOutput` (`writes === undefined`) that yields `kept.length <= 1` and `<= 1` column cannot overwrite an active dataset with `priorRowsCount > 1 || priorCols.size > 1`; the read is preserved as working-only (`intermediate: true`).
  - **Test added:** [`working-rows.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/tests/working-rows.test.ts).
- **Emit `result.answer` prose into FluxNode/chat outputs for approved prose answers (MDN `answer-turn.json`)**
  - [`packages/fluxiq/src/framework/automation-service/service/answer-first/completion/check.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/completion/check.ts)
  - [`packages/fluxiq/src/framework/automation-service/service/answer-first/attempt/keep.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/attempt/keep.ts)
  - [`packages/fluxiq/src/runtime/answer-first/result/result.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/runtime/answer-first/result/result.ts)
  - [`packages/fluxiq/src/framework/automation-service/service/fluxnode/outputs/shaped-outputs.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/fluxnode/outputs/shaped-outputs.ts)
  - [`packages/fluxiq/src/framework/automation-service/service/fluxnode/events/check-bridge.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/fluxnode/events/check-bridge.ts)
  - [`packages/fluxiq/src/framework/automation-service/service/fluxnode/result-of.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/fluxnode/result-of.ts)
  - Propagated `proseAnswer` across completion state -> task result (`chosenKind` selects `"plain_answer"` when `proseAnswer && label === "confirmed" && answerGiven && !landedActs`) -> FluxNode `shaped-outputs` (`undeclared()` returns `answerText` string when `proseAnswer && answerText && !stood.length`, matching `ui-components/src/chat/fluxnode/outcome.ts`'s `plain_answer` branch so incidental 1-row scalar read tables do not drop `answerText`).
  - **Tests added:** [`result.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/runtime/answer-first/result/tests/result.test.ts), [`stood-acts.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/fluxnode/outputs/tests/stood-acts.test.ts).
- **Prevent false `achieved` when final offline proof failed (MDN Attempt 2)**
  - [`packages/fluxiq/src/framework/automation-service/service/answer-first/attempt/run-attempt.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/attempt/run-attempt.ts)
  - In `workedOn`, when `offline.failure === undefined && offline.simulation?.verdict === "failed"` (without a user Stop) and `ending` is `"achieved"` or `"taken_unverified"`, `markOfflineProofFailed` clears `state.achieved`, `confirmedBy`, and `takenUnverified`, sets a failure reason, and closes as `"budget_out"` instead of `"achieved"` so failed offline proofs (`0 passed, 1 failed`, etc.) never complete as `achieved`.
  - **Tests updated/added:** [`last-decisions.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/fluxnode/tests/failing-model/tests/last-decisions.test.ts) (updated `t1131` repair-failure-over-failed-offline expectations from `achieved` to `budget_out`), [`engine-in-fluxnode-runs.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/framework/environments/offline/tests/engine-in-fluxnode-runs.test.ts).

---

### 4. Live `run_flow` Interruption Excusal + `replay-call.ts` Post-Dispatch `target_not_found` + `_price` Auto-Binder

- **Sibling modal/overlay interruption detection for live `run_flow` excusal (Bigbox)**
  - [`packages/fluxiq/src/framework/environments/evidence/run-node/draft-facts/interruption.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/framework/environments/evidence/run-node/draft-facts/interruption.ts)
  - Extended `isCoveringNode` to recognize modal/dialog containers (`attributes.modal === true || role === "dialog" || role === "alertdialog"`), and checked whether explicit covering backdrop layers in `beforeShown` disappeared even when a secondary unrelated overlay (`context.covering` like `"Chat with us"`) stayed behind — ensuring `interruption: true` propagates into drafted steps so `flow-run` skips absent one-time consent modals cleanly.
  - **Test added:** [`draft-facts.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/framework/environments/evidence/run-node/draft-facts/tests/draft-facts.test.ts).
- **`replay-call.ts` post-dispatch `target_not_found` / `target_ambiguous` on view transition (Auction `next_page` last page)**
  - [`packages/fluxiq/src/framework/environments/evidence/run-node/replay-call.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/framework/environments/evidence/run-node/replay-call.ts)
  - [`packages/fluxiq/src/framework/environments/evidence/run-node/draft-facts/index.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/framework/environments/evidence/run-node/draft-facts/index.ts) (re-export `moved.ts`)
  - Handled post-dispatch `target_not_found` and `target_ambiguous` failures both synchronously in `answered(sent)` and across retries (lines 139–156) via `lateAnswer` whenever a real view transition occurred (`environmentMovedView` or `environmentViewsDiffer === "changed"`), while still rejecting genuine unmoved `target_not_found` failures.
  - **Test added:** [`accepted-once-nav.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/framework/environments/evidence/run-node/tests/accepted-once-nav.test.ts).
- **`_price` / `(price)` auto-binder support inside Core**
  - [`packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/column-names.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/column-names.ts)
  - [`packages/fluxiq/src/runtime/result-verification/cited-yes/summary-context.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/runtime/result-verification/cited-yes/summary-context.ts)
  - Added unique fallback resolution for `_<asked>` / `-<asked>` id suffixes (e.g., `2_3_1_price`) and `(<asked>)` parenthesized label tags (e.g., `"div:2 > div:3 > span:1 (price)"`) on any columns left `unheld` by exact id/label/value matching.
  - **Test added:** [`column-names.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/tests/run-mwyn25dg/tests/column-names.test.ts).

---

### 5. Version Bump

- Updated [`packages/fluxiq/package.json`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1174/!FluxIQ/packages/fluxiq/package.json) `"version"` from `"0.89.5"` to `"0.89.6"`.

---

## Commands Run and Observed Results

All acceptance checks ran in `C:\Users\osrs_\FluxStuff\fxwork\t1174\!FluxIQ` after the final edit (`@fluxiq/contracts`, `@fluxiq/sdk`, and `@fluxiq/client-gateway-websocket` dist artifacts were built via `node scripts/build-cache/cli.mjs` so Vitest resolved workspace exports in the fresh worktree):

1. **Typecheck changed:**
   `node scripts/typecheck-changed.mjs --cwd C:\Users\osrs_\FluxStuff\fxwork\t1174\!FluxIQ`
   -> `typecheck-changed: 38 file(s) in 1 project(s), 0 error(s), 17.9 s` (`TYPECHECK_EXIT=0`).
2. **Structure audit:**
   `node scripts/structure-audit.mjs`
   -> `structure-audit: passed (478 warning(s), 1134 baselined).` (`AUDIT_EXIT=0`).
3. **Vitest targeted + `no-web-words` suite (parallel + real-sql):**
   `node scripts/vitest-groups.mjs --groups=parallel,real-sql -- <28 files including all touched/added test files + packages/fluxiq/src/runtime/llm/provider-task/tests/no-web-words.test.ts>`
   ->
   - `parallel`: `Test Files  28 passed (28)`, `Tests  312 passed (312)`
   - `real-sql`: `Test Files  28 passed (28)`, `Tests  312 passed (312)`
   - `[vitest-groups] all groups passed: parallel, real-sql` (`VITEST_EXIT=0`).
4. **Workspace boundary checks (`git status --short`):**
   - `C:\Users\osrs_\FluxStuff\fxwork\t1174\!FluxIQ`: ONLY `packages/fluxiq/package.json` and files under `packages/fluxiq/src/`.
   - `C:\Users\osrs_\FluxStuff\!FluxIQ`: clean (zero changes).
   - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension`: untouched aside from this report (pre-existing `M docs/working/data-first-simplification-plan.md` untouched).

---

## Not Verified

- Full repository `pnpm test` across all unrelated workspace packages and full live Chrome WebExtension end-to-end re-runs (`youtube`, `wikipedia`, `bigbox`, `mdn`, `auction`, `social-feed`, `hn`) were not run here (live Chrome runs cross into WebExtension + paid LLM execution).
- Building `fluxiq:build` (`packages/fluxiq/dist/`) was not run because the downstream consumer/publish build check runs separately on integration.
- In `native-decision.test.ts:140-154`, a pre-existing step-log test used legacy `process.env.FLUXIQ_LLM_STEP_LOG_DIR` (removed in earlier commit `6ec98dc4e`), so we updated that one block in `native-decision.test.ts` to use `bindServerSettings` to keep all tests in that touched file green; untouched sibling tests (`judge-continuation.test.ts`, `judge-unreadable.test.ts`) still exhibit that pre-existing `6ec98dc4e` failure when run manually.

---

## Open Questions or Contradictions Found

- **Historical `t1131` vs Wave 6 policy on failed post-draft offline proofs (`last-decisions.test.ts`):** `after-draft.ts` comments and `last-decisions.test.ts:197-249` originally asserted that once a round achieved a judge-confirmed result (`achieved`), later offline repair failures still closed the attempt as `status: "achieved"` ("the result stands"). Per Wave 6 (MDN Attempt 2), closing with `achieved` when the final offline proof failed (`verdict: "failed"`) is a bug; `run-attempt.ts` now closes as `"budget_out"` (`unverified`) and `last-decisions.test.ts` was updated to match for non-stopped repair endings.
