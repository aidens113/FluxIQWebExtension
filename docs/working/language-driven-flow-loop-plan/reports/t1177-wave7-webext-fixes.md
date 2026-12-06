# Wave 7 WebExtension Root-Cause Fixes (`t1177`)

**Outcome:** Done

## What Changed and Why

All four Wave 7 root causes were fixed inside `apps/extension/src/` inside worktree `C:\Users\osrs_\FluxStuff\fxwork\t1177\!FluxIQWebExtension` with zero `domain/src` changes required and zero edits outside owned paths.

### 1. Eliminated `noteUnsettledView` capture-flood starvation & promoted quiet painted DOMs to `settled: true`
- **Quiet painted DOM detection ([counter.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1177/!FluxIQWebExtension/apps/extension/src/content/page-changes/counter.ts), [loading.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1177/!FluxIQWebExtension/apps/extension/src/content/evidence/loading.ts), [capture.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1177/!FluxIQWebExtension/apps/extension/src/content/environment-view/capture.ts), [execute.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1177/!FluxIQWebExtension/apps/extension/src/content/actions/execute.ts)):**
  - Added `lastChangeAt` and `pageChangeCounter.quietForMs(now?)` in `content/page-changes/counter.ts` to measure mutation quiescence cleanly.
  - Updated `loadingEvidence()` in `content/evidence/loading.ts` so a painted DOM (`hasPaintedDocumentContent()`) that is quiet (`QUIET_MUTATION_MS = 400`) and has no active spinners, progress indicators, or `aria-busy` regions clears `pendingNavigation` at `"interactive"` (and at `"loading"` when `pageChangeCounter` confirms >= 400 ms quiescence).
  - Updated `safeLoadingSummary` in `content/environment-view/capture.ts` to report `{ busy: false }` when `loadingEvidence()` is not busy/pending, and added `promoteQuietPaintedView` in `content/actions/execute.ts` for non-transitioning actions whose `EnvironmentView` holds nodes and passive loading state.
- **Non-overlapping background follow-up ([environment-view/capture.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1177/!FluxIQWebExtension/apps/extension/src/background/connection/environment-view/capture.ts), [active-page.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1177/!FluxIQWebExtension/apps/extension/src/background/connection/active-page.ts), [connection.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1177/!FluxIQWebExtension/apps/extension/src/background/connection.ts)):**
  - Added `hasPendingEnvironmentViewCapture` and `waitForPendingEnvironmentViewCaptures` tracking underlying `sendToTab` IPC promises past `FRAME_SNAPSHOT_WAIT_MS` until the content script actually responds.
  - Updated `ActivePage` (`DEFAULT_SETTLED_VIEW_POLL_MS = 2_000`) to hold `pendingViewCaptures` via `runExclusiveViewCapture` until both the capture promise and any timed-out content-script IPC drain, issue at most one timer follow-up check (`followUpUsed`), and handle `chrome.tabs.onUpdated` `status === "complete"` hints without overlapping renderer captures.
- **Regression tests:**
  - `apps/extension/src/content/evidence/tests/loading.test.ts` (`interactive quiet painted DOM clears pendingNavigation while empty DOM or active spinner stays busy`)
  - `apps/extension/src/content/actions/tests/execute.test.ts` (`web-automation actions promote quiet painted DOM views with passive loading summary to settled: true`)
  - `apps/extension/src/background/connection/environment-view/tests/environment-view.test.ts` (`hasPendingEnvironmentViewCapture stays true past waitMs timeout until sendToTab replies`)
  - `apps/extension/src/background/connection/tests/active-page.test.ts` (`noteUnsettledView promotes and pushes a quiet painted DOM when subresources keep readyState loading` and `noteUnsettledView waits >= 2000ms by default, issues at most one follow-up check, and never overlaps slow captures`)

### 2. Cut `web-automation.read_list` overhead (memoized style/DOM checks + removed redundant `captureSnapshot` passes)
- **Skipped legacy `captureSnapshot()` on `web-automation.*` actions ([execute-action.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1177/!FluxIQWebExtension/apps/extension/src/content/action-runtime/execute-action.ts), [results.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1177/!FluxIQWebExtension/apps/extension/src/content/action-runtime/results.ts), [list.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1177/!FluxIQWebExtension/apps/extension/src/content/actions/extract/list.ts), [scalar.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1177/!FluxIQWebExtension/apps/extension/src/content/actions/extract/scalar.ts)):**
  - `web-automation.*` actions no longer construct or run legacy `DomSnapshot` walks alongside `EnvironmentView` / `extractList` execution.
- **Per-pass `WeakMap` style/selector/DOM cache ([style-memo.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1177/!FluxIQWebExtension/apps/extension/src/content/style-memo/style-memo.ts), [index.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1177/!FluxIQWebExtension/apps/extension/src/content/style-memo/index.ts)):**
  - Added `styleMemo.run()` / `styleMemo.invalidate()` caching `getComputedStyle`, `getClientRects` / `zeroSized`, `isSubtreeCssHidden`, `isOwnVisibilityHidden`, `hasHiddenDescendant`, `hasAriaHiddenDescendant`, `hostsOpenShadowRoot`, `isWithinSensitiveControl`, `extractionHidden`, `selectorCount`, `fieldElement`, and `pathStep` within one extraction pass.
  - Wired `styleMemo` across `sensitive-text.ts`, `extraction/hidden-element.ts`, `extraction/field/reader.ts`, `extraction/field-element/field-element.ts`, `extraction/infer-fields.ts`, `extraction/infer-list.ts`, `extraction/list-reader.ts`, `extraction/definition-field/association.ts`, and `actions/extract/inferred-list.ts`.
  - Extracted `selectorWithinItem` / `pathWithinItem` into `apps/extension/src/content/extraction/field-naming/naming.ts` + `index.ts` while retaining `MAX_PATH_STEPS` and `MAX_STEP_CLASSES` in `infer-fields.ts` (`FieldNamingBounds`) to keep `infer-fields.ts` modular and aligned with `bounds-register.json`.
- **Regression tests:**
  - `apps/extension/src/content/style-memo/tests/style-memo.test.ts` (`styleMemo caches computedStyle, selectorCount, and cachedFieldElement within run and clears on invalidate/exit`)
  - `apps/extension/src/content/actions/extract/tests/read-list-perf-and-dl.test.ts` (`web-automation.read_list on 20 rich YouTube-scale ytd-video-renderer cards skips captureSnapshot, memoizes styles, and completes under 500ms` — observed `193.2 ms`, 0 `captureSnapshot` calls, `getComputedStyle` bounded to `<= 1x` element count)

### 3. Fixed Auction Marketplace `listKey` pagination split across Page 1 and Page 2+
- **Normalized default filter params in `scopedListKey` ([inferred-list.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1177/!FluxIQWebExtension/apps/extension/src/content/actions/extract/inferred-list.ts)):**
  - Updated `scopedListKey` (`isDefaultOrPaginationParam`) to strip pagination parameters, empty query values (`""`), and default `"0"` category/filter query params (`ZERO_DEFAULT_QUERY_PARAMS` such as `_sacat`, plus `lh_*` params) while preserving active non-default filter values (`_sacat=58058`).
- **Explicit `next_page` continuation ([list-key-continuation.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1177/!FluxIQWebExtension/apps/extension/src/runtime/list-continuation/list-key-continuation.ts), [action-runner.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1177/!FluxIQWebExtension/apps/extension/src/runtime/action-runner.ts), [runtime/index.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1177/!FluxIQWebExtension/apps/extension/src/runtime/index.ts)):**
  - Preserved the prior `listKey` across an explicit `web-automation.next_page` (`outcome: "moved"`) onto the next `web-automation.read_list` on the same origin, pathname, and base list selector whenever destination params remain consistent with the Page 1 query (even when pagination omits hidden/form-only params like `_from=R40`), while clearing continuation on filter changes or non-pagination actions (`click`, etc.).
- **Regression tests:**
  - `apps/extension/src/content/actions/extract/tests/read-list.test.ts` (`web-automation.read_list scopes listKey by non-pagination query parameters and reports page=2 on Auction Marketplace last page`)
  - `apps/extension/src/runtime/list-continuation/tests/list-key-continuation.test.ts` (Page 1 -> `next_page` -> Page 2 `listKey` preservation + query-change/click clearing)

### 4. Extracted MDN-style `<dl><dt><dd>` definition lists (including nested `<dl>`) in `read_list`
- **Section & composite `<dl>` detection ([inference.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1177/!FluxIQWebExtension/apps/extension/src/content/extraction/definition-field/inference.ts), [infer-fields.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1177/!FluxIQWebExtension/apps/extension/src/content/extraction/infer-fields.ts), [reader.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1177/!FluxIQWebExtension/apps/extension/src/content/extraction/field/reader.ts)):**
  - Updated `definitionFieldSources(item, peers)` to detect composite/section `<dl>` elements (those containing nested `<dl>` or appearing in mixed-section articles alongside non-`<dl>` peer items), emit them as `lines: true` `<dl>` columns in `infer-fields.ts` while continuing to emit homogeneous `<dl>` spec-table rows as semantic `definition` term/value fields.
  - Updated `readLines` in `content/extraction/field/reader.ts` to recurse cleanly into `<dd>` / `<div>` wrappers inside `<dl>` when they contain nested block/definition structure (`hasNestedDefinitionStructure`).
- **Regression tests:**
  - `apps/extension/src/content/extraction/definition-field/tests/section-definition.test.ts` (nested `<dl>` section items emit `lines: true` `<dl>` column while homogeneous spec-table `<dl>` rows stay semantic definition fields)
  - `apps/extension/src/content/actions/extract/tests/read-list-perf-and-dl.test.ts` (`web-automation.read_list extracts MDN <dl><dt><dd> Parameters (including nested <dl>) and Exceptions sections`)

### Modified & Added Files
- **Modified (30):**
  - `apps/extension/src/background/connection.ts`
  - `apps/extension/src/background/connection/active-page.ts`
  - `apps/extension/src/background/connection/environment-view/capture.ts`
  - `apps/extension/src/background/connection/environment-view/index.ts`
  - `apps/extension/src/background/connection/environment-view/tests/environment-view.test.ts`
  - `apps/extension/src/background/connection/index.ts`
  - `apps/extension/src/background/connection/tests/active-page.test.ts`
  - `apps/extension/src/content/action-runtime/execute-action.ts`
  - `apps/extension/src/content/action-runtime/results.ts`
  - `apps/extension/src/content/actions/execute.ts`
  - `apps/extension/src/content/actions/extract/inferred-list.ts`
  - `apps/extension/src/content/actions/extract/list.ts`
  - `apps/extension/src/content/actions/extract/scalar.ts`
  - `apps/extension/src/content/actions/extract/tests/read-list.test.ts`
  - `apps/extension/src/content/actions/tests/execute.test.ts`
  - `apps/extension/src/content/environment-view/capture.ts`
  - `apps/extension/src/content/evidence/loading.ts`
  - `apps/extension/src/content/evidence/tests/loading.test.ts`
  - `apps/extension/src/content/extraction/definition-field/association.ts`
  - `apps/extension/src/content/extraction/definition-field/inference.ts`
  - `apps/extension/src/content/extraction/field-element/field-element.ts`
  - `apps/extension/src/content/extraction/field/reader.ts`
  - `apps/extension/src/content/extraction/hidden-element.ts`
  - `apps/extension/src/content/extraction/infer-fields.ts`
  - `apps/extension/src/content/extraction/infer-list.ts`
  - `apps/extension/src/content/extraction/list-reader.ts`
  - `apps/extension/src/content/page-changes/counter.ts`
  - `apps/extension/src/content/sensitive-text.ts`
  - `apps/extension/src/runtime/action-runner.ts`
  - `apps/extension/src/runtime/index.ts`
- **Added (10):**
  - `apps/extension/src/content/actions/extract/tests/read-list-perf-and-dl.test.ts`
  - `apps/extension/src/content/extraction/definition-field/tests/section-definition.test.ts`
  - `apps/extension/src/content/extraction/field-naming/index.ts`
  - `apps/extension/src/content/extraction/field-naming/naming.ts`
  - `apps/extension/src/content/style-memo/index.ts`
  - `apps/extension/src/content/style-memo/style-memo.ts`
  - `apps/extension/src/content/style-memo/tests/style-memo.test.ts`
  - `apps/extension/src/runtime/list-continuation/index.ts`
  - `apps/extension/src/runtime/list-continuation/list-key-continuation.ts`
  - `apps/extension/src/runtime/list-continuation/tests/list-key-continuation.test.ts`

## Commands Run and Observed Results

All commands below were executed in `C:\Users\osrs_\FluxStuff\fxwork\t1177\!FluxIQWebExtension` after the final edits affecting each target:

1. `Set-Location 'C:\Users\osrs_\FluxStuff\fxwork\t1177\!FluxIQWebExtension\domain'; node scripts/test-domain.mjs src/environment/ src/extraction/ src/runtime/failure/`
   - **Observed:** exit `0`; `tests 133`, `pass 133`, `fail 0`, `skipped 0`, `duration_ms 33836.9493`.
2. `Set-Location 'C:\Users\osrs_\FluxStuff\fxwork\t1177\!FluxIQWebExtension'; node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:\Users\osrs_\FluxStuff\fxwork\t1177\!FluxIQWebExtension`
   - **Observed:** exit `0`; `typecheck-changed: 40 file(s) in 1 project(s), 0 error(s), 8.3 s`.
3. `Set-Location 'C:\Users\osrs_\FluxStuff\fxwork\t1177\!FluxIQWebExtension\apps\extension'; node scripts/test-extension.mjs content/style-memo/ content/extraction/ content/actions/ content/environment-view/ content/evidence/ content/page-changes/ runtime/look-reuse/ runtime/list-continuation/ runtime/tests/action-runner.test runtime/tests/click-landing.test runtime/tests/navigate-action.test background/connection/environment-view/ background/connection/tests/active-page.test`
   - **Observed:** exit `0`; `tests 1148`, `pass 1148`, `fail 0`, `skipped 0`, `duration_ms 288167.2559`.
   - Subtest highlights:
     - `noteUnsettledView waits >= 2000ms by default, issues at most one follow-up check, and never overlaps slow captures`: `ok` (`4.2771 ms`)
     - `web-automation.read_list on 20 rich YouTube-scale ytd-video-renderer cards skips captureSnapshot, memoizes styles, and completes under 500ms`: `ok` (`193.2428 ms`)
     - `web-automation.read_list extracts MDN <dl><dt><dd> Parameters (including nested <dl>) and Exceptions sections`: `ok` (`27.6676 ms`)
     - `web-automation.read_list scopes listKey by non-pagination query parameters and reports page=2 on Auction Marketplace last page`: `ok` (`15.2419 ms`)
     - `interactive quiet painted DOM clears pendingNavigation while empty DOM or active spinner stays busy`: `ok` (`0.5062 ms`)
     - `section items carrying <dl><dt><dd> with nested <dl> emit a lines column instead of leaving definition sections empty`: `ok` (`11.0456 ms`)
     - `styleMemo caches computedStyle, selectorCount, and cachedFieldElement within run and clears on invalidate/exit`: `ok` (`0.3439 ms`)
     - `next_page continuation preserves Page 1 listKey onto Page 2 when pagination omits search-form params`: `ok` (`0.5664 ms`)
4. `Set-Location 'C:\Users\osrs_\FluxStuff\fxwork\t1177\!FluxIQWebExtension\apps\extension'; node scripts/test-extension.mjs content/extraction/ content/actions/ content/environment-view/ content/evidence/ content/page-changes/ runtime/look-reuse/ runtime/tests/action-runner.test runtime/tests/click-landing.test runtime/tests/navigate-action.test background/connection/tests/active-page.test`
   - **Observed:** exit `0`; `tests 1139`, `pass 1139`, `fail 0`, `skipped 0`, `duration_ms 285844.3341`.
5. `Set-Location 'C:\Users\osrs_\FluxStuff\fxwork\t1177\!FluxIQWebExtension'; node scripts/structure-audit.mjs`
   - **Observed:** exit `1` solely for pre-existing `FAIL  [working-docs] docs/working/README.md is out of date with the documents' header blocks. Run "pnpm structure:baseline" to regenerate it.` (`structure-audit: 1 violation(s) across 1 rule(s).`, **0 code violations**). `README.md` was left untouched per brief constraints.
6. `Set-Location 'C:\Users\osrs_\FluxStuff\fxwork\t1177\!FluxIQWebExtension'; pnpm.cmd --filter @fluxiq-web-extension/extension build`
   - **Observed:** exit `0`; `core-build` current, Vite/tsc bundles built cleanly across `chrome`, `firefox`, and `e2e-chromium` (`verified 26 files` each, build cache stored).

## Not Verified

- Live Chromium/Scenario Lab browser bench runs against live `/wiki/Apollo_11`, YouTube search results, Auction Marketplace 2-page pagination, and MDN `Array.prototype.reduce()` (verified in headless unit/DOM suites with synthetic fixtures, `MockTimers`, and `selector-page`/`stub-dom`).
- Full repository `pnpm check` or extension E2E/Playwright suites outside the named acceptance checks.
- End-to-end `runBrowserActionCommand` Chrome `tabs.sendMessage` callback wiring for `listKeyContinuation` (tested directly through `listKeyContinuation` unit suite; `action-runner.ts` integration verified by inspection and `typecheck-changed`, with Chrome stub restrictions keeping `.tabs` access out of extra unit test files).

## Open Questions or Contradictions Found

- `node scripts/structure-audit.mjs` exits `1` strictly due to pre-existing `[working-docs] docs/working/README.md`, which is in `Must NOT touch`; regenerating `README.md` is left to the lead/parent integration step if desired.
- Fix #2 eliminates redundant legacy `captureSnapshot` walks and memoizes DOM style/selector traversals on 20-card Polymer trees (`193.2 ms` vs `< 500 ms` target), while full live YouTube column pruning behavior across 44 long columns from `run-mxc708gb-7006b616.md` was not benchmarked live in Chrome here.
