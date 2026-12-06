# t1179 Wave 8 Web Extension & Lab Watchdog Fixes

## Outcome

Done — all four Wave 8 root causes (including Task 2's four sub-items 2a–2d and the supervisor-approved Task 4 path expansion to `scripts/lab/run-watch/**`) are fixed in `C:\Users\osrs_\FluxStuff\fxwork\t1179\!FluxIQWebExtension` with unit tests covering each fix.

---

## What Changed and Why

### 1. Bigbox `<select>` Selected Option in `environment-view`
- **Root cause (`run-mxcbdz0d-85aa356c`):** Closed `<select>` dropdown `<option>` children return `false` from Chromium `checkVisibility()`, so `childrenOf()` skipped them inside `applyHeldValue()`. Both `value` and `options` were omitted on `<select>` nodes (e.g., `[n7fma] select "Sort by"` never showed `"Best match"`).
- **Changes:**
  - `apps/extension/src/content/environment-view/state.ts`: Added `collectSelectOptions` (walking `select.children` and `<optgroup>` direct children while skipping `hidden`, `aria-hidden="true"`, and `display: none` via `isHiddenSelectChild`), added `isSingleSelectDefaultingToFirst` plus `selectedIndex` handling in `isOptionSelected`, and updated `applyHeldValue` so single- and multi-select controls emit active selected label/value and listed options reliably even when closed.
  - `apps/extension/src/content/environment-view/tests/environment-view.test.ts`: Added regression test `"closed <select> options whose checkVisibility() returns false still populate selected value and options list"`.

### 2. Wikipedia 0-Node `view_not_settled` Deadlock (2a–2d)
- **2a — Shared transport `WeakMap` key:**
  - **Root cause (`run-mxcbduwa-5be0965f`):** `ServerCommandChannel.runtimeRouter()` created a fresh `{ sendToTab, allTabFrames: observedTabFrames }` literal on every `captureEnvironmentView` / snapshot call, so `pendingFrameCapturesByTransport` (`WeakMap`) never matched `ActivePage`'s `this.transport` key.
  - **Changes:** Added optional `transport?: TabSnapshotTransport | undefined` to `ServerCommandChannelDeps` in `apps/extension/src/background/connection/server-command-channel.ts`, passed `transport: this.transport` from `apps/extension/src/background/connection.ts`, and reused `this.transport` inside `runtimeRouter()` for `captureEnvironmentView`, `captureMergedTabSnapshot`, and `prepareMergedTabSnapshot`. Added test in `apps/extension/src/background/connection/tests/server-command-channel.test.ts`.
- **2b — Arm `onUnsettledView` on unsettled OR timed-out (`result.view === undefined`) view-returning actions:**
  - **Root cause:** When post-action `captureMergedEnvironmentView` timed out (`FRAME_SNAPSHOT_WAIT_MS = 10,000 ms`) and left `result.view === undefined`, `onUnsettledView` never armed, leaving Core with a stale pre-paint view.
  - **Changes:** Exported `shouldArmUnsettledView(action, result)` from `apps/extension/src/runtime/action-runner.ts` and invoked it in both `action-runner.ts` and `apps/extension/src/runtime/command-router.ts` (`executeAction`) so `onUnsettledView(tabId, view)` arms when `result.view?.settled === false` OR when any view-returning `web-automation.*` action (`isWebAutomationEnvironmentActionType`, excluding `web-automation.read` and `web-automation.read_list`) finishes with `result.view === undefined`. Added unit coverage in `apps/extension/src/runtime/tests/action-results.test.ts` (keeping `apps/extension/src/runtime/tests/action-runner.test.ts` at 797/800 lines and `runtime/tests/` at 25 files).
- **2c — Suppress 0-node mid-navigation stubs, arm `noteUnsettledView`, and push late settled views:**
  - **Root cause:** Early `tabs.onUpdated` pushes before `document.body` painted sent 0-node `settled: false` (`loading: "loading"`) stubs to Core's store without arming follow-up polling, and timed-out top-frame captures later dropped their resolved views.
  - **Changes:**
    - `apps/extension/src/background/connection/environment-view/capture.ts`: Added `onLateView?: ((view: EnvironmentView) => void) | undefined` to `EnvironmentViewCaptureOptions`, separated `TIMED_OUT` sentinel handling in `startFrameCapture`, and added `settleLateMergedView` to invoke `onLateView` once a timed-out top-frame capture completes.
    - `apps/extension/src/background/connection/active-page.ts`: Tracked `unsettledTabs` (cleared on `dispose` and `handleTabRemoved`), suppressed sending 0-node `!promoted.settled` stubs in `sendBrowserState` while still arming `noteUnsettledView(tabId)` when `view === undefined` or `!promoted.settled`, and added `noteObservedEnvironmentView(tabId, view)` so late settled views push `client.state_update` on previously unsettled tabs. Wired `onLateView` in `apps/extension/src/background/connection.ts` and `ServerCommandChannel.runtimeRouter()` (`onLateView` + `sendActionResult`).
    - Added tests in `apps/extension/src/background/connection/environment-view/tests/environment-view.test.ts` and `apps/extension/src/background/connection/tests/active-page.test.ts`.
- **2d — Drop redundant legacy `captureSnapshot()` from `web-automation.wait_for_text` & memoize `getComputedStyle` during view capture:**
  - **Changes:**
    - `apps/extension/src/content/actions/wait-for-text.ts`: Skipped `deps.captureSnapshot()` on both timeout and satisfaction when `action.actionType === "web-automation.wait_for_text"` (while keeping it intact for `web.dom.wait_for_text` and returning `"failed"` with `WEB_AUTOMATION_FAILURE_CODES.TIMEOUT` on 0-match timeout). Added tests in `apps/extension/src/content/actions/tests/wait-for-text.test.ts`.
    - `apps/extension/src/content/environment-view/style-memo.ts` (new), `capture.ts`, and `layers.ts`: Added `withEnvironmentViewStyleMemo(doc, fn)` running `styleMemo.run(...)` plus a per-capture `WeakMap<Element, CSSStyleDeclaration>` over `globalThis.getComputedStyle` and `doc.defaultView.getComputedStyle` (forwarding `pseudoElt != null` lookups uncached and restoring property descriptors in `finally`), wrapped `captureEnvironmentView` and `describeElementAsEnvironmentNode` in `capture.ts`, and hoisted `createFrontLayerPredicate()` once per capture in `layers.ts` + `capture.ts`. Added unit test in `apps/extension/src/content/environment-view/tests/environment-view.test.ts`.

### 3. Company Website `20s` `next_page.no_effect` Stall
- **Root cause (`run-mxcb6acw-20a9e027` steps `0038` / `0071`):** Filtered views with hidden/disabled pagination controls could still advertise pagination or trigger full `next_page` actuation retries (~20s of `no_effect`).
- **Changes:**
  - `apps/extension/src/content/extraction/detect-pagination.ts`: Added `isHiddenControl(control)` (`[hidden]`, `aria-hidden="true"`, computed `display: none`, or `visibility: hidden`/`collapse` on control or ancestors) and excluded hidden controls in `analyzeListPagination`, `detectPagination`, `paginationControls`, `lastPageNext`, `nextControlOnPage`, and `backControlOnPage`. `analyzeListPagination` now returns `{ paginated: false, controls: [] }` when only disabled/ended or no enabled controls exist.
  - `apps/extension/src/content/actions/next-page.ts`: Added `NextPageEnded` (`WEB_AUTOMATION_FAILURE_CODES.REFUSED_BY_PAGE`, `retryable: false`, `effect: "unacted"`) and `endedEnvironmentMove` so `web-automation.next_page` returns immediately as non-retryable unacted refusal on ended lists or disabled controls (`disabled` / `aria-disabled="true"`), while preserving `web.dom.next_page` `status: "succeeded", route: "ended"`.
  - `domain/src/environment/check/next-page.ts` (new), `domain/src/environment/check/check.ts`, and `domain/src/environment/guidance/rejection-next.ts`: Added `checkNextPageAction` refusing `next_page` immediately when `call.nodes.control?.disabled === true` or when a settled view (`view.settled === true`) has a `list` node whose `actions` omits `"next_page"`; added `web-automation.next_page` recovery sentence in `webEnvironmentRejectionNext`.
  - Added tests in `apps/extension/src/content/extraction/tests/detect-pagination.test.ts`, `apps/extension/src/content/environment-view/tests/environment-view.test.ts`, `apps/extension/src/content/actions/tests/next-page.test.ts`, and `domain/src/environment/tests/check-and-scope.test.ts`.

### 4. Lab Watchdog (`scripts/lab/run-watch/`)
- **Path clarification:** Watchdog implementation lives under `scripts/lab/run-watch/`, not `packages/test-runner/src/`; supervisor approved expanding owned paths to `scripts/lab/run-watch/**`.
- **Changes:**
  - `scripts/lab/run-watch/config.mjs`: Added `judgedNoUnchangedRows: 3` and `identicalOfflineFailures: 2` to `WATCH_THRESHOLDS`.
  - `scripts/lab/run-watch/read-step.mjs`: Extended `readFacts` with `nodeId`, `status`, `judgedRowsHash` (SHA-1 of `resultHolds.rowsInOrder ?? resultHolds` for `answer_first.judged_no`), `draftRevision`, and `draftRevisionChanged` across `answer` and `core.amend_draft` step folders.
  - `scripts/lab/run-watch/create-watch-state.mjs`: Added `judged_no_unchanged` alert (`>= 3` consecutive `answer_first.judged_no` rejections with unchanged `judgedRowsHash`, resetting on row changes or accepted answers) and `identical_offline_failure` alert (`>= 2` consecutive identical `kind === "flow"` failure cycles with unchanged `draftRevision`, resetting on draft edits or passing flow runs).
  - Added unit and real-folder replay tests in `scripts/lab/run-watch/tests/create-watch-state.test.mjs` and `scripts/lab/run-watch/tests/run-watcher.test.mjs`.

---

## Commands Run and Observed Results

All commands were executed inside `C:\Users\osrs_\FluxStuff\fxwork\t1179\!FluxIQWebExtension` after the final code/test edits:

1. `node --test "scripts/lab/run-watch/tests/*.test.mjs"` -> **exit 0** (`# tests 22`, `# pass 22`, `# fail 0`, `# skipped 0`).
2. `pnpm.cmd --filter @fluxiq-web-extension/domain check` -> **exit 0** (`core-build` current, `domain:check` stamp reuse).
3. `pnpm.cmd --filter @fluxiq-web-extension/domain build` -> **exit 0** (`domain:build` stamp reuse).
4. `pnpm.cmd --filter @fluxiq-web-extension/domain test` -> **exit 0** (`# tests 33`, `# pass 33`, `# fail 0`, `# skipped 0`).
5. `pnpm.cmd --filter @fluxiq-web-extension/extension build` -> **exit 0** (`tsc -p tsconfig.json --noEmit` + `build-extension.mjs`; `chrome`, `firefox`, and `e2e-chromium` verified 26 files each).
6. `node scripts/test-extension.mjs` (in `apps/extension`) -> **exit 0** (`# tests 212`, `# pass 212`, `# fail 0`, `# skipped 0`) and `node scripts/smoke-test.mjs` (in `apps/extension`) -> **exit 0** (`Extension smoke test passed.`).
7. `node scripts/check/core-mirror.mjs` -> **exit 0** (`core-mirror: 1 mirror set(s) match FluxIQ Core at C:\Users\osrs_\FluxStuff\fxwork\t1179\!FluxIQ: structure-audit (96 files).`).
8. `node scripts/check/model-text.mjs` -> **exit 0** (`model-text: ok (208 scenario tokens, 549 model-facing Core files, 12720 string literals)`).
9. `node scripts/structure-audit.mjs` -> **exit 1** (`structure-audit: 1 violation(s) across 1 rule(s)`): **0** violations in any modified/added code, test, or directory/line budget; only pre-existing `FAIL [working-docs] docs/working/README.md is out of date with the documents' header blocks. Run "pnpm structure:baseline" to regenerate it.` (both `docs/working/README.md` and `.structure-baseline.json` are in Must-not-touch).
10. `pnpm.cmd --filter @fluxiq-web-extension/extension check` -> **exit 1** (`extension:check`):
    - `tsc -p tsconfig.json`: **0 errors**; in-memory esbuild bundles succeeded.
    - `tsc -p tsconfig.test.json`: **0 errors** in all modified/added files under `apps/extension/src/**`; failed only on pre-existing errors in legacy `e2e/content/tests/**/*.spec.ts` plus 4 unrelated untouched test files (`src/background/trace-capture/tests/with-trace-metadata.test.ts`, `src/content/actions/tests/scroll.test.ts`, `src/content/extraction/page-advance/covered-press/tests/layer-over-control.test.ts`, `src/content/extraction/read-capture/tests/adapters.test.ts`).
    - Pre-existing Core manifest drift note: `extension check: the extension bundle enters FluxIQ Core through packages/contracts/src/environment-nodes.ts (imported by domain/src/environment/actions.ts), which Core's scripts/structure-audit/config.mjs browserBundles.entries does not list`.

---

## Not Verified

- **Live Wave 8 Lab / Playwright browser reruns** against real Wikipedia (`/wiki/Apollo_11`), `bigbox-retail`, and `company-website` were not run (requires live browser/E2E/LLM run outside unit/build scope).
- **Clean full-repo `pnpm check`:** Blocked by pre-existing `docs/working/README.md` (`[working-docs]`) drift and pre-existing `extension:check` (`e2e/` + 4 untouched `src/` tests + Core `browserBundles.entries`) failures listed above.

---

## Open Questions or Contradictions Found

1. **Command name in brief (`pnpm.cmd typecheck-changed`):** Root `package.json` defines no `typecheck-changed` script (`Command "typecheck-changed" not found`); verified typechecking via `domain check`, `extension build` (`tsc -p tsconfig.json`), and `extension check` (`tsc -p tsconfig.test.json`).
2. **Test runner in brief (`vitest`):** This workspace uses `node:test` (`node --test`, `domain test`, `extension test`), not Vitest.
3. **File path in Task 2b (`background/connection/command-router.ts:77`):** `apps/extension/src/background/connection/command-router.ts` does not exist in this worktree; the router and action runner live at `apps/extension/src/runtime/command-router.ts` and `apps/extension/src/runtime/action-runner.ts` (`shouldArmUnsettledView` updated in both).
4. **Owned path in Task 4 (`packages/test-runner/src/**`):** Watchdog logic and tests reside in `scripts/lab/run-watch/` (expanded with supervisor approval).
