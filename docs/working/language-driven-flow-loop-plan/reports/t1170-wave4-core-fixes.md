# Wave 4 Core Fixes Report (t1170)

## Outcome
**Done.** All 5 Wave 4 Core root causes were fixed inside the `C:\Users\osrs_\FluxStuff\fxwork\t1170\!FluxIQ` worktree (`packages/fluxiq/src/`), `packages/fluxiq/package.json` was bumped from `0.89.3` to `0.89.4`, targeted regression tests were added/updated, and all 3 acceptance checks exited `0`. Main `C:\Users\osrs_\FluxStuff\!FluxIQ`, WebExt source/README files, and git state were not modified.

---

## What Changed and Why

### 1. Anthropic `tail-cache.ts` / `provider.ts` prefix cache busting + large read-result payload deduplication
- **Root cause:** `t1168` moved `core.current_view` ahead of append-only settled history to `blocks[1]` and allowed `callId` churn on `"top"` view groups, invalidating the prompt cache prefix for all trailing history blocks on every `core.run_node` turn; repeated full read-result tables in history also compounded context size toward `>100k` token runs.
- **Changes:**
  - `packages/fluxiq/src/runtime/llm/anthropic/tail-cache.ts`: Removed `movedEntries` reordering and `pinView`/`recordPinned` shifting; `automationStudioAnthropicCacheTailView` now preserves strict append-only prefix order (`[head, ...settled, ...passing, core.current_view, tail]`) and places the spare 4th cache breakpoint on `core.current_view` in place when `markedBreakpoints(wire) < 4`.
  - `packages/fluxiq/src/runtime/llm/anthropic/provider.ts`: Removed `pinnedViews` state and `pinView`/`recordPinned` plumbing.
  - `packages/fluxiq/src/runtime/llm/decision-context/current-view.ts`:
    - Preserves `previous.entry.callId` on the `"top"` view group when `shown` JSON is identical so same-view turns do not churn `callId`.
    - Added backward-only `deduplicatedRowPayloads` / `compactRowContainer` to replace duplicate large (`>= 512` byte) `data.rows` / `columns` payloads in `core.run_node` and `core.show_more` history entries (`i > earlier`) with `{ rowsSameAs: earlierCallId, sameRowCount }`.
- **Tests:**
  - `packages/fluxiq/src/runtime/llm/anthropic/tests/wave3-cache-and-judge.test.ts`: Replaced the `t1168` `blocks[1]` pinning assertion with a 22-turn test covering both `same_view` and `changing_views` modes with realistic static `instructions` / `tools` / `system`, verifying `viewIndex > turn`, `breakpointCount(wire) <= 4`, and `> 85%` warm prefix cache hit ratio across both modes.
  - `packages/fluxiq/src/runtime/llm/decision-context/tests/current-view.test.ts`: Verified `callId` stability on unchanged views and `rowsSameAs` deduplication on repeated read payloads.

### 2. Prose-answer `citationsNotMatched` + scalar `read` `recordOutput` append
- **Root cause (2a):** On grounded prose answers where `processing.process` is `null` (`readiness.state === "not-applicable"`) and there is no tabular `columns` contract, tabular `citationsNotMatched` / `yesCitationRefuted` rejected the judge's `"yes"` when an incidental `read` left rows in `resultHolds`.
- **Root cause (2b):** Scalar `read` calls dropped caller-supplied `recordOutput` (`datasetId` + `writeMode: "append"`, `label`, `purpose`), preventing `writes-of.ts` / `output-group.ts` from tracking appended datasets across reads as advertised.
- **Changes:**
  - `packages/fluxiq/src/framework/automation-service/service/answer-first/completion/check.ts`, `packages/fluxiq/src/runtime/result-verification/flow-less/types.ts`, `packages/fluxiq/src/runtime/result-verification/flow-less/judge.ts`, `packages/fluxiq/src/runtime/result-verification/verdict/types.ts`, `packages/fluxiq/src/runtime/result-verification/verdict/result-verdict.ts`, `packages/fluxiq/src/runtime/result-verification/cited-yes/records-yes.ts`: Propagated `proseAnswer?: true` (`answerText !== undefined && readiness?.state === "not-applicable" && !answerContract?.columns?.length`) so prose answers are not refuted by tabular `citationsNotMatched` when `answerRecords` is `{ asked: true, siteShows: 0 }`, `{ asked: false }`, or lacks `checked`, while preserving refutation for explicit non-zero row mismatches (`siteShows > 0 && siteShows !== held`) and unjudged wording.
  - `packages/fluxiq/src/framework/environments/data/result/record-output/of-read.ts`, `packages/fluxiq/src/framework/environments/evidence/run-node/data-evidence.ts`, `packages/fluxiq/src/framework/environments/evidence/run-node/live-call.ts`: Preserved `callerRecordOutput` (`datasetId`, `writeMode`, `label`, `purpose`) alongside captured `schema` + `recordsPath`, validated and retained `recordOutput` in `shownParams` for `draft.input.parameters`, and stripped `recordOutput` from client `dispatch` via `environmentParametersWithoutRecordOutput`.
- **Tests / Snapshots:**
  - `packages/fluxiq/src/framework/automation-service/service/answer-first/completion/tests/processing-readiness.test.ts`
  - `packages/fluxiq/src/runtime/result-verification/cited-yes/tests/records-yes.test.ts`
  - `packages/fluxiq/src/runtime/result-verification/flow-less/tests/records-yes.test.ts` + `__snapshots__/judged-summary.json`
  - `packages/fluxiq/src/runtime/result-verification/verdict/tests/cited-yes.test.ts`
  - `packages/fluxiq/src/framework/environments/evidence/run-node/tests/call-data.test.ts`

### 3. Bounded-scope / first-slice pagination stopping (environment-agnostic, zero web words)
- **Root cause:** When a request explicitly scopes to the first slice/current view or a bounded top-N item limit already satisfied on the current slice, `listGoesOn` coverage headers and judge notes still demanded exhausting pagination to the end of an unbounded list.
- **Changes:**
  - `packages/fluxiq/src/framework/automation-service/service/answer-first/result/types.ts`, `packages/fluxiq/src/framework/automation-service/service/answer-first/result/answer-contract.ts`: Added `scope?: AutomationStudioAnswerFirstBoundedScope` (`first_slice` / `item_limit`), excluding explicit multi-slice wording.
  - `packages/fluxiq/src/framework/automation-service/service/answer-first/result/coverage.ts`: Fixed false `"the first place is not among them"` when an unplaced initial slice precedes `page=2`.
  - `packages/fluxiq/src/framework/automation-service/service/answer-first/result/header.ts`: Suppressed trailing continuation warnings (`"paging after ... not yet checked"` / `"a part follows ..., not read yet"`) when a satisfied bounded scope starts at the first place.
  - `packages/fluxiq/src/runtime/result-verification/read-account/list-continues.ts`, `packages/fluxiq/src/runtime/result-verification/run-trail/note.ts`, `packages/fluxiq/src/runtime/result-verification/flow-less/question.ts`, `packages/fluxiq/src/runtime/llm/diagnosis-instructions.ts`: Added environment-neutral bounded-scope stopping guidance inside `AUTOMATION_STUDIO_RESULT_TRAIL_CALIBRATION_INSTRUCTION` without modifying `structure-audit.mjs`-baselined wording snippets or `no-web-words.test.ts` constraints.
- **Tests / Pins:**
  - `packages/fluxiq/src/framework/automation-service/service/answer-first/result/tests/header-declared.test.ts`
  - `packages/fluxiq/src/runtime/llm/tests/flow-less-diagnosis.test.ts`
  - `packages/fluxiq/src/runtime/llm/deepseek/tests/system-prompt-pins.json`

### 4. `replay-call.ts` `accepted_once` parity + `amend_draft` sibling read preservation
- **Root cause:** `replay-call.ts` lacked `live-call.ts`'s `accepted_once` post-navigation view-change acceptance and failed Flow replay with `environment.target_not_found` / `environment.action_not_offered` when a dispatched filter/checkbox transitioned the view; additionally, `amend_draft({ step, change: "result" })` dropped non-loop sibling reads of the same dataset as `out=not_the_result`.
- **Changes:**
  - `packages/fluxiq/src/framework/environments/evidence/run-node/replay-call.ts`: Mirrored `live-call.ts`'s `dispatched` tracking and `lateAnswer(dispatched, sessionId, view)` acceptance on post-navigation `environment.target_not_found` / `environment.action_not_offered` as well as non-data non-lasting retries where the prior attempt's `effect !== "unacted"` and the view changed.
  - `packages/fluxiq/src/runtime/flow-authoring/draft/compose/compose.ts`, `packages/fluxiq/src/runtime/flow-authoring/draft/compose/result-reads.ts`: Preserved non-loop sibling reads (`anchor.routing === undefined`) sharing `anchor.reads` or explicit `recordOutput.datasetId` when `amend_draft({ step, change: "result" })` marks a read, while keeping loop behavior unchanged (`carried-result.test.ts` step 6 with `routing`).
- **Tests:**
  - `packages/fluxiq/src/framework/environments/evidence/run-node/tests/accepted-once-nav.test.ts`
  - `packages/fluxiq/src/runtime/flow-authoring/draft/compose/tests/compose.test.ts`

### 5. Attempt 2 / non-continuation judge view deduplication + verbatim source units + version bump
- **Root cause:** Judge requests with multiple overlapping view snapshots across turns duplicated nearly identical view text (`LINE_NODE_ID` / locator / `coveredBy` noise preventing deduplication); judge prompts also risked rejecting valid verbatim source unit formats.
- **Changes:**
  - `packages/fluxiq/src/runtime/result-verification/judge-evidence/page-views.ts`: Normalized `LINE_NODE_ID`, `COVERED_BY_NODE` (`coveredBy [n...]`), and `automationStudioWithoutLocators(...)` in `comparedText` / `normalizedLine`; added high-overlap line compaction emitting `{ sameAs, text }` delta lines when a view has `>= 8` lines and `>= 50%` line overlap with an earlier view.
  - `packages/fluxiq/src/runtime/llm/diagnosis-instructions.ts`, `packages/fluxiq/src/runtime/result-verification/flow-less/question.ts`: Clarified that differing verbatim unit/rate formats present in the source are valid verbatim values unless normalization was requested.
  - `packages/fluxiq/package.json`: Bumped `"version"` from `"0.89.3"` to `"0.89.4"`.
- **Tests:**
  - `packages/fluxiq/src/runtime/result-verification/judge-evidence/tests/page-views.test.ts`

---

## Commands Run and Observed Results
All commands ran inside `C:\Users\osrs_\FluxStuff\fxwork\t1170\!FluxIQ` after the final edit:

1. **Changed TypeScript typecheck:**
   `Set-Location 'C:\Users\osrs_\FluxStuff\fxwork\t1170\!FluxIQ'; node scripts/typecheck-changed.mjs --cwd 'C:\Users\osrs_\FluxStuff\fxwork\t1170\!FluxIQ'`
   - **Result:** Exit `0` — `typecheck-changed: 36 file(s) in 1 project(s), 0 error(s), 11.8 s`

2. **Structure & domain-boundary audit (including `web-domain-wording`):**
   `Set-Location 'C:\Users\osrs_\FluxStuff\fxwork\t1170\!FluxIQ'; node scripts/structure-audit.mjs`
   - **Result:** Exit `0` — `structure-audit: passed (477 warning(s), 1134 baselined).`

3. **Targeted Vitest suite (`parallel` and `real-sql` groups, 29 files, 270 tests):**
   `Set-Location 'C:\Users\osrs_\FluxStuff\fxwork\t1170\!FluxIQ'; node scripts/vitest-groups.mjs --groups=parallel,real-sql -- packages/fluxiq/src/runtime/llm/anthropic/tests/tail-cache.test.ts packages/fluxiq/src/runtime/llm/anthropic/tests/cache-content.test.ts packages/fluxiq/src/runtime/llm/anthropic/tests/wave3-cache-and-judge.test.ts packages/fluxiq/src/runtime/llm/decision-context/tests/current-view.test.ts packages/fluxiq/src/runtime/llm/evidence-loop/tests/request-prefix.test.ts packages/fluxiq/src/runtime/llm/tests/provider-cache-prefix.test.ts packages/fluxiq/src/runtime/llm/tests/flow-less-diagnosis.test.ts packages/fluxiq/src/runtime/llm/deepseek/tests/system-prompt.test.ts packages/fluxiq/src/runtime/llm/provider-task/tests/no-web-words.test.ts packages/fluxiq/src/runtime/result-verification/cited-yes/tests/records-yes.test.ts packages/fluxiq/src/runtime/result-verification/flow-less/tests/records-yes.test.ts packages/fluxiq/src/runtime/result-verification/flow-less/tests/default-question.test.ts packages/fluxiq/src/runtime/result-verification/verdict/tests/cited-yes.test.ts packages/fluxiq/src/runtime/result-verification/read-account/tests/list-continues.test.ts packages/fluxiq/src/runtime/result-verification/run-trail/tests/run-mwo3dp11-trail.test.ts packages/fluxiq/src/runtime/result-verification/judge-evidence/tests/page-views.test.ts packages/fluxiq/src/runtime/result-verification/judge-evidence/tests/text-views.test.ts packages/fluxiq/src/runtime/result-verification/judge-evidence/tests/replay-judge-pages.test.ts packages/fluxiq/src/runtime/result-verification/judge-evidence/tests/witness-dedupe.test.ts packages/fluxiq/src/framework/automation-service/service/answer-first/completion/tests/processing-readiness.test.ts packages/fluxiq/src/framework/automation-service/service/answer-first/result/tests/header-declared.test.ts packages/fluxiq/src/framework/automation-service/service/answer-first/result/tests/coverage.test.ts packages/fluxiq/src/framework/environments/evidence/run-node/tests/call-data.test.ts packages/fluxiq/src/framework/environments/evidence/run-node/tests/accepted-once-nav.test.ts packages/fluxiq/src/framework/environments/evidence/run-node/tests/settled-dispatch.test.ts packages/fluxiq/src/framework/environments/evidence/run-node/tests/replay.test.ts packages/fluxiq/src/framework/environments/evidence/run-node/tests/call-retries.test.ts packages/fluxiq/src/runtime/flow-authoring/draft/compose/tests/compose.test.ts packages/fluxiq/src/runtime/flow-authoring/draft/compose/tests/carried-result.test.ts`
   - **Result:** Exit `0` — `[vitest-groups] all groups passed: parallel, real-sql`
     - `parallel`: `29 passed (29)`, `270 passed (270)` (`Duration 77.84s`)
     - `real-sql`: `29 passed (29)`, `270 passed (270)` (`Duration 79.04s`)

4. **Modified file inventory (`git status --short` in worktree):**
   39 modified files total: 38 files under `packages/fluxiq/src/` plus `packages/fluxiq/package.json`.

---

## Not Verified
- Full repository-wide `pnpm test` / `pnpm check` across unrelated packages/tests outside the 29-file Wave 4 suite above.
- Live WebExt Lab re-runs against the failing Wave 4 scenarios (MDN, Hacker News, Bigbox, YouTube, GitHub, Wikipedia, Auction) using the updated `@fluxiq/fluxiq` (`0.89.4`) worktree package.
- Pre-existing untouched finding noted during prior exploration: `packages/fluxiq/src/framework/automation-service/service/answer-first/result/tests/output-group.test.ts:119` had a prior assertion mismatch against untouched `t1169` hint prose in `change-line.ts`; both files were left untouched.

## Open Questions / Notes
- Inside `C:\Users\osrs_\FluxStuff\fxwork\t1170\!FluxIQ`, `contracts:build` and `sdk:build` (`node scripts/build-cache/cli.mjs`) were run beforehand so the fresh worktree has built `dist/` outputs for `@fluxiq/contracts` and `@fluxiq/sdk` module resolution in Vitest.
- `settled-dispatch.ts` behavior leaving answered failures untouched remains preserved (`settled-dispatch.test.ts` 7/7 passed), alongside full `accepted_once` post-navigation parity in `replay-call.ts`.
