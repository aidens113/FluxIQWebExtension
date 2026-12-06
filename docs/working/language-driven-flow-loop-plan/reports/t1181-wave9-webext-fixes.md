# Wave 9 Web Extension & Domain Fixes (`t1181`)

## Outcome
Done. Implemented and verified root-cause fixes for all 5 Wave 9 issues across `domain/src/**`, `apps/extension/src/**`, and `scripts/lab/run-watch/**`, and cleared all owned `structure-audit.mjs` checks without adding symptom caps or editing protected baseline/Core files.

## What Changed and Why

1. **Fan-Out / Drill-Down P0 (`web-automation.read` multi-field, `navigate` revisit, `web-automation.back`)**
   - **Multi-field `web-automation.read`:**
     - `domain/src/environment/actions.ts`, `domain/src/environment/check/{check.ts,read.ts}`, `domain/src/client/environment/map-command.ts`, `domain/src/environment/guidance/{instructions.ts,rejection-next.ts,script-guidance.ts}`:
       - Extended `webEnvironment.actions.read` to accept optional `target` and `fields` (`z.array(z.object({ name, target?, fallback? })).optional()`, keeping compatibility with Core `input-schema.ts`, which forbids `z.record`, `z.union`, and `.superRefine()`, while `check/read.ts` validates non-empty/non-duplicate names and target/fallback requirements, and `map-command.ts` + content runtime accept both array and object-map forms).
       - Updated instructions and examples (`instructions + examples <= 1400` verified by `guidance.test.ts`).
     - `apps/extension/src/content/actions/extract/scalar.ts` (+ `tests/scalar.test.ts`):
       - Extracts all requested handles on the current page into one row (`columns` from declared field keys, `rows: [row]`, `list: { key: "record:" + sortedKeys.join(","), place: "url=..." }`, `coverage: { complete: true }`). Missing targets fall back to `fallback` when declared instead of aborting (`error instanceof Error && error.name === "TargetResolutionError"` without creating an import cycle into `action-runtime`).
       - `urlPlaceToken` emits `url=<slug>~<hash>` when valid against Core's `[A-Za-z0-9_.~-]{1,128}` wire pattern and `url=u~<32hex>` when a normalized URL exceeds the wire token pattern, with zero truncation bounds.
   - **Revisit visited URLs via `web-automation.navigate`:**
     - `apps/extension/src/shared/screen-context-url.ts` (shared leaf deduplicated with `content/environment-view/address.ts`), `apps/extension/src/runtime/navigation/visited-urls.ts` (+ `tests/visited-urls.test.ts`), `apps/extension/src/runtime/action-runner.ts`, `apps/extension/src/background/connection/active-page.ts`, `apps/extension/src/shared/tab-forget.ts`, `apps/extension/src/runtime/automation-tab.ts`:
       - Tracks screened `http:`/`https:` URLs per tab across the session and populates `view.context.visited` when prior URLs differ from the current page URL. Tab teardown cleans up state via `shared/tab-forget.ts` (`onTabForgotten` / `notifyTabForgotten`).
     - `domain/src/environment/check/navigate.ts` (+ `tests/check-and-scope.test.ts`):
       - Includes URLs from `view.context.visited` in `collectShownAddressKeys` so `web-automation.navigate` may revisit previously visited URLs in the same session.
   - **History `web-automation.back`:**
     - Added `"back"` in `domain/src/environment/action-names/index.ts`, `domain/src/environment/actions.ts`, `domain/src/environment/trace/view-move.ts` (`"relative"`), `domain/src/environment/guidance/{rejection-next.ts,script-guidance.ts}`, and tests.
     - Implemented `runBackAction` in `apps/extension/src/runtime/navigation/back.ts` (using `NAVIGATION_END_TIMEOUT_MS` exported from `runtime/click-landing.ts`), wired into `apps/extension/src/runtime/action-runner.ts`, `apps/extension/src/runtime/navigation/index.ts`, and `apps/extension/src/background/connection/runtime-status.ts`, with coverage in `apps/extension/src/runtime/tests/navigate-action.test.ts`. Calls `goBackInTab`, verifies navigation commit/history movement, settles readiness, checks for robot checks and HTTP errors, records visited URLs, and attaches the landed `EnvironmentView`.

2. **GitHub & Wikipedia P0 (`role="progressbar"`, `promoteQuietPaintedView`, settled-view watches)**
   - `apps/extension/src/content/evidence/loading.ts` (+ `tests/loading.test.ts`): ignores determinate `progress,[role='progressbar']` elements with finite numeric `aria-valuenow` or `value`; continues reporting indeterminate progressbars and `aria-busy="true"` as active loading.
   - `apps/extension/src/content/actions/execute.ts` (+ `tests/execute.test.ts`): `promoteQuietPaintedView` now inspects live `liveLoading.busyRegions.length > 0 || liveLoading.indicators.length > 0` instead of `loadingEvidence().busy`, so quiet painted documents with passive `pendingNavigation` promote `settled: true`.
   - `apps/extension/src/background/connection/active-page.ts` (+ `tests/active-page.test.ts`): preserves active `settledViewWatches` when `noteUnsettledView(tabId)` fires repeatedly, reschedules `checkSettledView` without spending `followUpUsed` when skipped due to an in-flight view capture, and promotes quiet painted `onLateView` views in `noteObservedEnvironmentView`.

3. **Bigbox P0 (`requested-state` check/select & ref target resolution)**
   - `apps/extension/src/runtime/requested-state/{read-requested-state.ts,ref-target-cache.ts,index.ts}` (+ `tests/read-requested-state.test.ts`, `runtime/tests/click-landing-state.test.ts`):
     - Supports `"web-automation.check"` and `"web-automation.select"` alongside `web.dom.*`, reads `action.target?.ref` and `action.parameters?.target` (enriched with cached selector hints from `rememberTabEnvironmentTargets` when available), `parameters.checked`, and `parameters.option` / `parameters.value`.
   - `domain/src/actions/fact-check/{request.ts,request-value.ts}` (+ `tests/values.test.ts`) and `apps/extension/src/content/facts/dom-page.ts`:
     - Added optional `ref?: string` on `WebAutomationFactTarget` with `dom-page.ts` resolving `target.ref` first and falling back to `target.selector` after reload.

4. **Company Website P0 (`read_list` active tab `place` + overlay coverage guard)**
   - `apps/extension/src/content/extraction/list-place/{active-filter-place.ts,index.ts}` (+ `tests/read-place.test.ts`) and `apps/extension/src/content/actions/extract/list.ts` (+ `tests/read-list.test.ts`):
     - `activeFilterPlaceValue` reads visible active `[role="tab"][aria-selected="true"]` and non-popup `[aria-pressed="true"]` controls outside list items, preserving readable ASCII tokens matching `[A-Za-z0-9_.~-]{1,128}` or hashing long/non-ASCII labels via `t~<32hex>` without truncation bounds; prepends `tab=...` onto `list.place`.
   - `apps/extension/src/content/document-layers/{scan.ts,index.ts}`, `apps/extension/src/content/environment-view/{layers.ts,index.ts}`, `apps/extension/src/content/extraction/read-coverage/{overlay-covered.ts,index.ts}`, `apps/extension/src/content/extraction/{index.ts,list-reader.ts}`, `apps/extension/src/content/extraction/tests/selector-page.ts`:
     - Extracted pure DOM layer hit-testing into `content/document-layers/` (preventing `environment-view` <-> `extraction` import cycles) and added `hasOverlayCoveringItems` so `list-reader.ts` / `list.ts` marks `coverage: { complete: false, reason: "covered_by_overlay" }` when overlays cover list items.

5. **Lab Watchdog P1 (`scripts/lab/run-watch/`)**
   - `scripts/lab/run-watch/is-act-node.mjs`: added `read_list` and `web-automation.read_list` to `READ_ONLY`.
   - `scripts/lab/run-watch/read-step.mjs`: reads `result.json` alongside `meta.json` and requires `resultOk && meta.effectApplied !== false` (`result?.ok !== false && result?.effectApplied !== false && meta.effectApplied !== false`) to count an `act`.
   - `scripts/lab/run-watch/tests/{create-watch-state.test.mjs,run-watcher.test.mjs}`: added unit tests covering `web-automation.read_list`, `web-automation.back`, `result.ok: false`, and `effectApplied: false`.

## Commands Run and Observed Results

- `pnpm.cmd --filter @fluxiq-web-extension/domain check` -> exited `0` (`domain:check` passed).
- `pnpm.cmd --filter @fluxiq-web-extension/domain test` -> exited `0` (gateway parameter & mapping tests + `490/490` subtests passed, `0` failed, `0` skipped).
- `node --test "scripts/lab/run-watch/tests/*.test.mjs"` -> exited `0` (`23/23` subtests passed, `0` failed, `0` skipped).
- `node ../../node_modules/typescript/bin/tsc -p tsconfig.json --noEmit` (in `apps/extension`) -> exited `0`.
- `pnpm.cmd --filter @fluxiq-web-extension/extension build` -> exited `0` (`chrome`, `firefox`, and `e2e-chromium` verified 26 files each).
- `node apps/extension/scripts/smoke-test.mjs` -> exited `0` (`Extension smoke test passed.`).
- Targeted `apps/extension` unit test run (`$env:EXTENSION_TEST_BUILD_LABEL='t1181-final'; node scripts/test-extension.mjs loading.test.ts execute.test.ts active-page.test.ts read-requested-state.test.ts click-landing-state.test.ts evaluate.test.ts read-place.test.ts list.test.ts read-list.test.ts scalar.test.ts visited-urls.test.ts navigate-action.test.ts action-runner.test.ts automation-tab.test.ts environment-view.test.ts layers-and-frames.test.ts list-continues.test.ts layer-over-control.test.ts`) -> exited `0` (`291/291` subtests passed, `0` failed, `0` skipped).
- Post-final-edit recheck on `apps/extension/src/content/actions/extract/tests/scalar.test.ts` (after removing an invalid `effect` property from `webAutomationFailureRecord` inside that test):
  - `node scripts/test-extension.mjs scalar.test.ts` (`EXTENSION_TEST_BUILD_LABEL=t1181-scalar-recheck`) -> exited `0` (`4/4` subtests passed).
  - `node ../../node_modules/typescript/bin/tsc -p tsconfig.test.json --noEmit | Select-String -Pattern '^src/'` -> `0` TS errors in any `t1181`-edited or added test file; remaining `src/` test errors are pre-existing in 3 untouched files (`with-trace-metadata.test.ts:41`, `scroll.test.ts:27`, `adapters.test.ts:257`).
- `node scripts/structure-audit.mjs` (final run after all code and test edits) -> `0` violations on owned/edited files; reports 1 pre-existing violation on untouched `docs/working/README.md` (`FAIL [working-docs] docs/working/README.md is out of date with the documents' header blocks`).

## Not Verified
- Full `pnpm.cmd --filter @fluxiq-web-extension/extension check` (`node scripts/check-extension.mjs`) fails on pre-existing items outside `t1181` ownership: `e2e/` obsolete domain imports, 3 untouched `src/` test files noted above, and Core's `packages/contracts/src/environment-nodes.ts` entry check in `../!FluxIQ/scripts/structure-audit/config.mjs` (`browserBundles.entries`).
- Full unfiltered `apps/extension` test run (`node scripts/test-extension.mjs` without file filters) was not executed; only the 18 targeted test files covering all changed modules and `smoke-test.mjs` were run.
- Live browser E2E / scenario lab runs (`pnpm test:e2e`, live Wave 9 runs on GitHub, arXiv, Wikipedia, Bigbox, Company Website, crates.io) were not run by this worker.

## Open Questions / Contradictions Found
- **Core schema constraint on `web-automation.read` `fields`:** Core `input-schema.ts` rejects `z.record(...)`, `z.union(...)`, and `.superRefine(...)`, so `webEnvironment.actions.read.params.fields` uses `z.array(z.object({ name, target?, fallback? })).optional()` in the declared schema (which Core's parameter ref checker supports cleanly via `fields.*.target`), while `domain/src/client/environment/map-command.ts` and `scalar.ts` accept both array entries and `Record<string, target | { target?, fallback? }>` inputs.
- **Pre-existing `[working-docs]` drift:** `docs/working/README.md` is flagged out-of-date by `node scripts/structure-audit.mjs`; left untouched per must-not-touch instructions (lead supervisor / `pnpm structure:baseline`).
