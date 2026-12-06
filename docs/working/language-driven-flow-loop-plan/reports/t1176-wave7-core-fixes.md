# Wave 7 Core Fixes Report (`t1176`)

## Outcome

**Done** — Implemented the Wave 7 Core root-cause fixes inside `C:\Users\osrs_\FluxStuff\fxwork\t1176\!FluxIQ\packages\fluxiq\src\`, added targeted regression tests, bumped `packages/fluxiq/package.json` (`0.89.6` -> `0.89.7`), preserved zero web-specific words across Core (`no-web-words.test.ts` passes), and passed all three acceptance checks after the final edit (`typecheck-changed.mjs`, `structure-audit.mjs`, and `vitest-groups.mjs --groups=parallel,real-sql` across 22 test files / 228 tests). Item 5 (`flow_not_proven` on MDN/HN Attempt 2) was audited and intentionally preserved because Attempt 1 (`path: "explore"`) never produced a judged live whole run (`provenWhole: false`), and MDN Attempt 2 actually regressed in live replay.

---

## What Changed and Why

### 1. Judge `resultEvidence.pages` Row Previews + Double-Screening Preservation + Post-Reset `resultProcessing` Continuity (Bigbox)

- **Preserve non-zero `sourcePreview` counts across double-screening and resolve aliased label columns (`readPages.keptRows` + `resultEvidence.pages[].rowPreviews`)**
  - [`packages/fluxiq/src/runtime/result-verification/result-evidence/screen.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/runtime/result-verification/result-evidence/screen.ts)
  - [`packages/fluxiq/src/runtime/result-verification/flow-less/read-pages-shown.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/runtime/result-verification/flow-less/read-pages-shown.ts)
  - [`packages/fluxiq/src/runtime/result-verification/flow-less/judged-summary.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/runtime/result-verification/flow-less/judged-summary.ts)
  - In `screen.ts`, re-screening an already-screened read page after JSON round-tripping (`automationStudioDatasetCaptureData` weak-map stage absent) previously saw `rows: []` with `length === 0`, overwriting `sourceStage` to `"unknown"` and dropping `sourcePreview.totalCount` / `omittedCount` from `15`/`8` down to `0`. Updated `automationStudioResultEvidenceScreen` (`alreadyScreenedRead`) to retain `"read"` stage and prefer `length > 0` before `kept` when computing `sourcePreview` counts.
  - In `read-pages-shown.ts`, `automationStudioFlowLessReadPagesShown` previously looked up `read.rows` using only `summary.rows.columns[0].id` (e.g., `"name"`), dropping `keptRows` when raw `read` rows used DOM/element column keys (`a_span`). Added `resolvedLabelColumn(read, labelColumn, evidencePage)` (checking `labelColumn`, mapped `evidencePage.fields[labelColumn]`, then first non-empty string key) and extended `keptLabelTest` with those fallback columns.
  - In `judged-summary.ts`, added `withScreenedPagePreviews` and `findMatchingReadPage` so when `screen()` withholds raw unscreened `page.rows` to `[]` under `sourcePreview.requiresInspection === true`, `resultEvidence.pages[]` receives ordered `rowPreviews: [{ index, label }, ...]` sourced strictly from the already-screened `readPages[].keptRows`, allowing judges to verify per-page row ordering without leaking raw capture strings (`RAW_ONE` screen invariant remains untouched).
- **Surface active `resultProcessing` declaration/revision across `change_approach` resets**
  - [`packages/fluxiq/src/framework/automation-service/service/answer-first/attempt/round-note.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/attempt/round-note.ts)
  - Updated `automationStudioAnswerFirstRoundNote` to include a domain-neutral `resultProcessing` block (`revision`, `declaration`/`process`, optional `bound`, `keptRows`, and an instruction note to keep/update via `core.set_result_processing` rather than passing `process: null`) whenever an active `processingDeclaration()` or `run.resultProcessing` stands across round resets.
- **Tests updated:**
  - [`screen.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/runtime/result-verification/result-evidence/tests/screen.test.ts) (`preserves non-zero sourcePreview count and read stage when screened again after JSON serialization`)
  - [`read-pages.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/runtime/result-verification/flow-less/tests/read-pages.test.ts) (`keeps readPages.keptRows, non-zero sourcePreview counts, and ordered rowPreviews when asked column names alias raw keys (Bigbox Wave 7)`)
  - [`round-note.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/attempt/tests/round-note.test.ts) (`carries active resultProcessing declaration summary across round resets without web words`)

---

### 2. Prevent Split `achieved` vs `failed` Verdict When Offline Proof Refuses Recording (`missing_artifact` — YouTube)

- [`packages/fluxiq/src/framework/automation-service/service/answer-first/offline-engine/after-draft.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/offline-engine/after-draft.ts)
- [`packages/fluxiq/src/framework/automation-service/service/answer-first/attempt/run-attempt.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/attempt/run-attempt.ts)
- **Cause of the verdict split:** When offline proof failed because the recording itself was refused (`report.notRun > 0`, e.g. `missing_artifact`), `after-draft.ts` returned `{ simulation: NOT_RUN, failure: "..." }` (`verdict: "not_run"`). `run-attempt.ts` previously treated only `offline.failure === undefined && offline.simulation?.verdict === "failed"` as `offlineProofFailed`, allowing `endingAfterOffline` to remain `"achieved"` (`attempt.json: achieved`) and promoting the recording as `way: "whole"` while chat/UI showed `offline.failure` (`kind: "failed"`).
- **Fix:** Added `refusedRecording?: true` on `AutomationStudioAnswerFirstOfflineStageResult` when `report.notRun > 0` in `after-draft.ts` (and ensured trailing punctuation before `"What I found so far is kept."`), and updated `offlineProofFailed` in `run-attempt.ts` to trigger `markOfflineProofFailed` whenever `offline.refusedRecording === true` (without breaking pre-existing `recordings.list` error fallback semantics in `engine-failure.test.ts`).
- **Root-cause trace audit (`missing_artifact`):** Inspected `ClientGatewayTraceRecorder`, `ClientGatewayTraceTap`, `ClientGatewayTraceMemoryStore`, `flushing-sink.ts`, `closed-copy.ts`, and `attempt/remember.ts`. Live Attempt recordings synchronously drain buffered trace writes via `flushing-sink.ts` before snapshot/copy, and `evaluate-completeness` only emits `missing_artifact: ... which this trace never captured` (with empty `losses`) when the client upload for a `referencedDigest` never arrived at the server before trace closure (`read-upload-body` / WebExtension capture side). `closed-copy.ts` intentionally leaves corrupt traces failing rather than masking `missing_artifact`.
- **Tests updated:**
  - [`after-draft.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/offline-engine/tests/after-draft.test.ts)
  - [`engine-failure.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/offline-engine/tests/engine-failure.test.ts) (`never leaves attempt.status as achieved or marks recording way: whole when offline proof fails with missing_artifact (Wave 7 YouTube)`)
  - [`recordings.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/runtime/recording/gateway-trace/attempt-recording/tests/recordings.test.ts) (`flushes uploaded trace artifacts into the open and closed trace snapshot so no missing_artifact arises`)

---

### 3. Eliminate `refresh-view.ts` 3x 35s `wait_for_text(".")` Timeout Storm (Wikipedia)

- [`packages/fluxiq/src/framework/environments/evidence/run-node/live-call.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/framework/environments/evidence/run-node/live-call.ts)
- [`packages/fluxiq/src/framework/environments/evidence/run-node/retries/refresh-view.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/framework/environments/evidence/run-node/retries/refresh-view.ts)
- In `live-call.ts`, added a per-call `refreshedUnsettled` flag so `refreshEnvironmentUnsettledView` executes at most ONCE per action call rather than re-probing on every subsequent retry (`attempts 2, 3, 4`).
- In `refresh-view.ts`, `refreshEnvironmentUnsettledView` now exits immediately when `store.latest(sessionId)?.settled` or `signal?.aborted`, passes an explicit bounded `timeoutMs` derived from Core's registered `AUTOMATION_STUDIO_DEFAULT_NODE_RETRY_POLICY.backoffMs.reduce((sum, ms) => sum + ms, 0)` (`3_250` ms) to `environmentActionCommand(...)`, and races `context.port.execute(...)` against `context.store.onKept` (resolving immediately if a settled view pushes in), `context.store.onLeft`, timer, and `AbortSignal` with complete cleanup in `finally`.
- **Test added:** [`call-retries.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/framework/environments/evidence/run-node/tests/call-retries.test.ts) (`fires refreshEnvironmentUnsettledView at most once per call with a bounded timeout and stops early if store settles (Wave 7 Wikipedia)`)

---

### 4. Preserve `listKey` / `where` Continuity Across `next_page` + Disambiguate Primary `_price` Columns (Auction Marketplace)

- **Multi-page `listKey` + `where` continuity across `next_page` when optional query params change**
  - [`packages/fluxiq/src/framework/automation-service/service/answer-first/result/types.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/result/types.ts)
  - [`packages/fluxiq/src/framework/automation-service/service/answer-first/result/ledger.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/result/ledger.ts)
  - [`packages/fluxiq/src/framework/automation-service/service/answer-first/result/output-group.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/result/output-group.ts)
  - [`packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/list-move.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/list-move.ts)
  - [`packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/list-pager.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/list-pager.ts)
  - [`packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/feed.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/feed.ts)
  - Added `{ kind: "where_link", from, to }` in `result/` (`ledger.ts` + bidirectional BFS `sameGroupWhere` in `output-group.ts`) so pages read across pagination moves whose URL/slice address dropped default query flags (`?_sacat=0` -> `&_pgn=2`) stay grouped instead of overwriting Page 1.
  - Added `automationStudioAnswerFirstListContinuation()` in `list-move.ts` and wired it into `feed.ts` across `called()` (`moved`, `pager` events, and follow-up `read`). When a `moved` list advance leads to a non-empty follow-up dataset read with matching/high-overlap columns (and no missing required columns, cleared if any non-paging mutation happens in between), the incoming `listKey` aliases to the active paginated dataset's canonical `listKey` and emits `where_link` while unrelated incompatible schemas remain isolated. Typed `AutomationStudioAnswerFirstListPagerEvent` in `list-pager.ts` cleanly.
- **Disambiguate primary `_price` against `approx.` conversions and postage/shipping `_price` columns**
  - [`packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/column-names.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/column-names.ts)
  - Added `disambiguateTagMatches` and `compareCoordinates` for `matches.length > 1` on suffix/parenthesized tag matches: deprioritizes columns matching secondary qualifiers (`shipping`, `postage`, `delivery`, `approx`, `estimate`, etc., both in field name/label and row text values unless requested), then for positional structural IDs (`^\d+(?:[_-]\d+)*[_-]`, e.g., `2_3_1_price` vs `2_3_2_price` / `2_6_2_price`) breaks ties by highest non-empty coverage then lowest coordinate tuple, while still leaving genuinely ambiguous semantic names (`min_price` vs `max_price`) unheld.
- **Tests added:**
  - [`list-move.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/tests/list-move.test.ts) (`keeps paginated rows together when next_page changes listKey/where flags with matching column schema, while isolating incompatible schemas`)
  - [`column-names.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/tests/run-mwyn25dg/tests/column-names.test.ts) (`disambiguates primary _price against approx. conversion and postage _price columns (Wave 7 Auction)` and `keeps genuinely ambiguous semantic price columns unheld`)

---

### 5. Audited `flow_not_proven` (MDN/HN Attempt 2) + Bumped `fluxiq@0.89.7`

- **`flow_not_proven` intentionally preserved ([`replay-stands.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/completion/replay-stands.ts#L67), [`whole-run.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/completion/whole-run.ts#L13-L18), [`remember.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/attempt/remember.ts#L58)):**
  - Attempt 1 runs `path: "explore"` + post-draft offline proof (`run.flowRun` is undefined), so `automationStudioAnswerFirstWholeRunYes(run)` returns `false` and saves `provenWhole: false`. Attempt 2 (`path: "run_flow"`) is intentionally the Flow's first live whole run (`"no judged whole run of this exact Flow is behind it: this run is that run"`, matching [`second-attempt-proof.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/src/framework/automation-service/service/answer-first/tests/second-attempt-proof.test.ts#L58-L86)).
  - In MDN `run-mxc708fz-faf2cfaa`, Attempt 1 rendered a prose `plain_answer`, whereas Attempt 2's live replay regressed to `kind: "rows", text: null` — confirming that bypassing Attempt 2 judging when only exploration + offline proof ran would silently skip catching live replay regressions. Kept `replay-stands.ts` unchanged.
- **Version bump:** Updated [`packages/fluxiq/package.json`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1176/!FluxIQ/packages/fluxiq/package.json#L3) `"version"` from `"0.89.6"` to `"0.89.7"`.

---

## Commands Run and Observed Results

All acceptance checks ran in `C:\Users\osrs_\FluxStuff\fxwork\t1176\!FluxIQ` after the final edit:

1. **Typecheck changed:**
   ```powershell
   node scripts/typecheck-changed.mjs --cwd C:\Users\osrs_\FluxStuff\fxwork\t1176\!FluxIQ
   ```
   -> Exit `0`: `typecheck-changed: 24 file(s) in 1 project(s), 0 error(s), 16.7 s`.
2. **Structure audit:**
   ```powershell
   node scripts/structure-audit.mjs
   ```
   -> Exit `0`: `structure-audit: passed (478 warning(s), 1134 baselined).`
3. **Vitest targeted + `no-web-words` suite (`parallel` and `real-sql`):**
   ```powershell
   node scripts/vitest-groups.mjs --groups=parallel,real-sql -- `
     packages/fluxiq/src/runtime/result-verification/result-evidence/tests/screen.test.ts `
     packages/fluxiq/src/runtime/result-verification/flow-less/tests/read-pages.test.ts `
     packages/fluxiq/src/runtime/result-verification/flow-less/tests/read-left-out.test.ts `
     packages/fluxiq/src/runtime/result-verification/flow-less/tests/judge.test.ts `
     packages/fluxiq/src/runtime/result-verification/judge-evidence/tests/summary.test.ts `
     packages/fluxiq/src/runtime/result-verification/judge-evidence/tests/replacement.test.ts `
     packages/fluxiq/src/framework/automation-service/service/answer-first/attempt/tests/round-note.test.ts `
     packages/fluxiq/src/framework/automation-service/service/answer-first/offline-engine/tests/after-draft.test.ts `
     packages/fluxiq/src/framework/automation-service/service/answer-first/offline-engine/tests/engine-failure.test.ts `
     packages/fluxiq/src/runtime/recording/gateway-trace/attempt-recording/tests/recordings.test.ts `
     packages/fluxiq/src/framework/environments/evidence/run-node/tests/call-retries.test.ts `
     packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/tests/list-move.test.ts `
     packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/tests/incompatible-follow-up.test.ts `
     packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/tests/automatic.test.ts `
     packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/tests/left-out.test.ts `
     packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/tests/run-mwyn25dg/tests/column-names.test.ts `
     packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/tests/run-mwyfoz8o/tests/kept-key-rows.test.ts `
     packages/fluxiq/src/framework/automation-service/service/answer-first/completion/tests/read-pages-evidence.test.ts `
     packages/fluxiq/src/framework/automation-service/service/answer-first/result/tests/output-group.test.ts `
     packages/fluxiq/src/framework/automation-service/service/answer-first/result/tests/ledger.test.ts `
     packages/fluxiq/src/framework/automation-service/service/fluxnode/tests/phase-c/tests/offline-in-runs.test.ts `
     packages/fluxiq/src/runtime/llm/provider-task/tests/no-web-words.test.ts
   ```
   -> Exit `0`:
   - `parallel`: `Test Files  22 passed (22)`, `Tests  228 passed (228)`, `Duration  84.14s`
   - `real-sql`: `Test Files  22 passed (22)`, `Tests  228 passed (228)`, `Duration  117.91s`
   - `[vitest-groups] all groups passed: parallel, real-sql`
4. **Workspace boundary checks (`git status --short`):**
   - `C:\Users\osrs_\FluxStuff\!FluxIQ` (main): clean (no changes).
   - `C:\Users\osrs_\FluxStuff\fxwork\t1176\!FluxIQ`: 25 modified files strictly under `packages/fluxiq/package.json` and `packages/fluxiq/src/`.
   - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension`: only this new report plus the pre-existing untouched `M docs/working/data-first-simplification-plan.md`.

---

## Not Verified

- Live Chrome/WebExtension Lab end-to-end re-runs (`bigbox-retail`, `youtube`, `wikipedia`, `auction-marketplace`, `mdn`, `hn`) against the updated Core fixes were not run (outside Core-only owned scope and require live browser + WebExtension + LLM runs).
- Full monorepo `pnpm test` across unrelated packages and `fluxiq:build` (`packages/fluxiq/dist/`) were not run.
- Because `.lab-instances/real-yt-r7` was already removed prior to this session, live SQLite inspection of `trace.b12c3720-1d0a-4038-b0e2-9492ce24c2ce#7` could not be performed post-hoc to confirm whether the WebExtension uploaded `sha256:31901245...` late or never initiated the HTTP upload.

---

## Open Questions or Contradictions Found

- **Client/WebExtension trace artifact upload timing for YouTube (`missing_artifact`):** Core's `ClientGatewayTraceTap` and `flushing-sink.ts` flush all received events and artifacts synchronously, yet YouTube `run-mxc708gb-7006b616` event `#7` referenced `sha256:31901245...` which never reached the trace store before `closedCopy`. Any missing client upload on repaired Attempt 2 steps or heavy `read_list` captures (>30s YouTube timeout / `read_list` latency) remains on the WebExtension client side outside Core's owned files.
- **Downstream WebExtension items seen in Wave 7 debug reports (not in Core scope):** Wikipedia's root `settled: false` / `loading: loading` flag emission, YouTube's `28.5–38s` `read_list` Polymer traversal & 44 DOM-path column names, MDN `<dl><dt><dd>` extraction + raw `s4` `read_list` prose-Flow replay regression, and Judge `0020` evaluating `endView` over empty `answerText` / empty `Parameters` rows remain for separate WebExt / judge-contract follow-up.
