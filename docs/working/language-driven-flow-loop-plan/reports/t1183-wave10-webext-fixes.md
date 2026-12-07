# t1183 — Wave 10 Web Extension P0 Fixes

## Outcome
Done (all 5 Wave 10 root causes fixed and verified; `node scripts/structure-audit.mjs` reports 0 code violations and only the pre-existing must-not-touch `docs/working/README.md` sync violation).

## What Changed and Why

### 1. Wikipedia P0 — CSS string escaping, `label[for]` O(N*M) scan, IPC `try/catch`, and quiet-painted promotion
- **`apps/extension/src/content/identity/label.ts`**:
  - Fixed `cssString(value)` to escape quoted CSS strings cleanly (`value.replace(/\\/gu, "\\\\").replace(/"/gu, '\\"')`) instead of running `CSS.escape(value).replace(/"/gu, '\\"')` which double-escaped literal quotes (e.g. `"1201"_and_"1202"_program_errors`) and threw `SyntaxError`.
  - Pre-indexed `label[for]` once per `Document | ShadowRoot` per capture scope via `scopedMemo` (`indexedLabelsByFor`), replacing repeated O(N*M) `document.querySelectorAll('label[for=...]')` scans during captures while preserving single-selector fallback outside `withSelectorMemo`.
- **`apps/extension/src/content/element-finder.ts`**:
  - Fixed `cssString(value)` identically (`value.replace(/\\/gu, "\\\\").replace(/"/gu, '\\"')`) to prevent double-escaping quotes in `[data-testid="..."]`, `[aria-label="..."]`, and `[name="..."]`.
- **`apps/extension/src/content/message-handler.ts`**:
  - Wrapped `captureEnvironmentView(options)` in `try/catch` inside `routeMessage` so revoked documents reply with `contentRevokedRefusal("interrupted")` and unexpected capture errors reply `{ ok: false, error }` cleanly rather than dropping the Chrome IPC callback.
- **`apps/extension/src/background/connection/active-page.ts`**:
  - Updated `noteObservedEnvironmentView` (`promotedQuiet = !view.settled && isQuietPaintedViewCandidate(view)`) so quiet-painted views promote and publish `client.state_update` even when `wasUnsettled === false`, while still deduplicating already `settled: true` views.
- **Tests**: `apps/extension/src/content/identity/tests/label.test.ts`, `apps/extension/src/content/tests/element-finder.test.ts`, `apps/extension/src/content/action-runtime/tests/message-handler-view.test.ts`, `apps/extension/src/background/connection/tests/active-page.test.ts`.

### 2. All Drill-Downs P0 — `web-automation.back` reliability and `about:blank` recovery
- **`apps/extension/src/runtime/navigation/visited-urls.ts`**:
  - Added an ordered per-tab automatable `http:` / `https:` navigation trail (`trailByTab`) alongside `visitedByTab`, exporting `priorAutomatableUrl(tabId, currentUrl)` and `rewindTabTrailUrl(tabId, landedUrl, departedUrl?)` (cleared by `forgetTabVisitedUrls` / `onTabForgotten`).
- **`apps/extension/src/runtime/navigation/back.ts`**:
  - Updated `runBackAction` to recover cleanly via `navigateTab(tabId, priorUrl)` whenever `beforeUrl` is non-automatable, `goBackInTab` throws (other than `OwnPageRefusal`), `goBackInTab` fails to move, or browser history lands on `about:blank` / an unsupported browser page when an earlier automatable URL is recorded.
  - When no prior automatable URL exists and `goBackInTab` moves onto an unsupported page like `about:blank`, restores `beforeUrl` before returning failure so the tab is never stranded on `about:blank`.
  - Rewinds `trailByTab` on success without putting the departed URL behind the landed page.
- **`apps/extension/src/runtime/navigation/target.ts` & `apps/extension/src/runtime/action-runner.ts`**:
  - Added `backTargetTab` so unleased `web-automation.back` falls back from the panel/browser tab to `latestOpenAutomationTab()`.
  - Routed `web-automation.back` before `unsupportedPageReasonFor` so stale `activeTabId` `unsupportedPageReason` or recoverable `about:blank` tabs are handled cleanly; removed the broken `unsupportedPageReasonFor(..., true)` check and recorded click-navigated `result.url` values in `recordTabVisitedUrl`.
- **Tests**: `apps/extension/src/runtime/navigation/tests/back.test.ts`.

### 3. crates.io SPA P0 — Wait cleanly for unhydrated SPA shells
- **`apps/extension/src/content/evidence/loading.ts` & `index.ts`**:
  - Added `isUnhydratedSpaShell(doc)` (complete documents carrying `<script src>`, `<script type="module">`, or `link[rel="modulepreload"]` whose rendered body outside `script/style/noscript/template` has sparse text and fewer than 3 rendered content/interactive elements) and included it in `loadingEvidence().pendingNavigation` / `busy` so empty SPA shells report `settled: false` instead of `settled: true`.
- **`apps/extension/src/runtime/navigation/settle-view.ts`, `index.ts`, & `apps/extension/src/runtime/action-runner.ts`**:
  - Added `attachSettledNavigationView` (used by both `web-automation.navigate` and `web-automation.back`) which detects unsettled or sparse hydrating shells and waits cleanly via an in-page `MutationObserver` + settle window (`executeInTab` via `tab-gate`) before re-capturing and finalizing `EnvironmentView`.
- **Tests**: `apps/extension/src/content/evidence/tests/loading.test.ts`, `apps/extension/src/runtime/navigation/tests/settle-view.test.ts`.

### 4. GitHub Repo #3 P0 — Eliminate prose/topic false-positive `person_only_check` while keeping real CAPTCHAs
- **`apps/extension/src/content/action-runtime/challenge-evidence.ts`**:
  - Split `CAPTCHA_WIDGET_SELECTOR` (vendor iframes for reCAPTCHA/hCaptcha/Turnstile/Cloudflare/AWS WAF/CAPTCHA excluding `size=invisible`, `aws-waf-captcha`, `.g-recaptcha`, `.h-captcha`, `.cf-turnstile`, challenge checkboxes, and captcha inputs) from `NON_WIDGET_CAPTCHA_SELECTOR` (`[aria-label*="captcha" i]:not(a)` and `img[alt*="captcha" i]`), excluding `<a>` links such as GitHub topic links (`/topics/recaptcha`).
  - Added `isContentRichPage(root)` (beyond `INTERSTITIAL_TEXT_LIMIT` with 10+ rendered `a[href]` links or 4+ headings with >1,500 chars) so normal content-rich pages only trigger `robotCheckIn(root, "page")` from genuine visible blocking overlays/dialogs (`visibleRegionElements`, excluding `.sr-only` / `visually-hidden` / <=2px live announcers) or real `CAPTCHA_WIDGET_SELECTOR` widgets, never from README/article headings, topic tags, or prose.
  - Preserved real Turnstile, AWS WAF, reCAPTCHA v2, hCaptcha, Amazon checkpoint, and Fastly interstitial detection.
- **Tests**: `apps/extension/src/content/action-runtime/tests/challenge-evidence.test.ts`.

### 5. Company Website P0 — CSS-`marked` filter chips in `activeFilterPlaceValue`
- **`apps/extension/src/content/extraction/list-place/active-filter-place.ts`**:
  - Extended `activeFilterPlaceValue` beyond `[role="tab"][aria-selected="true"]` and `[aria-pressed="true"]` to detect `[aria-current="true"]` and CSS-`marked` active filter chips (`setApartFromLikeSiblings(control)`) outside `<nav>` / `<header>` / `<footer>` / `[role="navigation"]`, excluding `<a href>` page navigation links, `[aria-current="page"|"step"]`, dropdowns/accordions, disabled controls, and block-structured elements.
- **`apps/extension/src/content/evidence/like-options.ts` & `set-apart.ts`**:
  - Switched `classList.contains(...)` checks to `Set` membership (`new Set(element.classList)`) so sibling class-set detection works uniformly on browser `DOMTokenList` and array-backed test elements (`PageElement`).
- **Tests**: `apps/extension/src/content/extraction/list-place/tests/read-place.test.ts`.

## Commands Run and Observed Results
- `pnpm.cmd --filter @fluxiq-web-extension/domain check` -> passed (`tsc` check succeeded cleanly; `domain/src` unchanged).
- `pnpm.cmd --filter @fluxiq-web-extension/domain test` -> passed (`490` TAP tests passed, `0` failed; gateway command parameter and mapping scripts passed).
- `pnpm.cmd --filter @fluxiq-web-extension/extension build` -> passed (`tsc -p tsconfig.json --noEmit` + Vite/esbuild bundle cleanly verified 26 files for `chrome`, `firefox`, and `e2e-chromium` after final edits).
- `node scripts/test-extension.mjs identity/tests/label.test.ts tests/element-finder.test.ts action-runtime/tests/message-handler-view.test.ts connection/tests/active-page.test.ts environment-view/tests/environment-view.test.ts action-runtime/tests/challenge-evidence.test.ts evidence/tests/loading.test.ts list-place/tests/read-place.test.ts navigation/tests/visited-urls.test.ts navigation/tests/back.test.ts navigation/tests/settle-view.test.ts runtime/tests/navigate-action.test.ts runtime/tests/action-runner.test.ts runtime/tests/click-landing.test.ts` -> `233` passed, `0` failed (`duration_ms 76829.2997`).
- `node scripts/smoke-test.mjs` -> passed (`Extension smoke test passed.`).
- `pnpm.cmd --filter @fluxiq-web-extension/extension check` -> failed on pre-existing TypeScript errors only in untouched `e2e/content/tests/...` specs and 3 untouched `src/` tests (`with-trace-metadata.test.ts`, `scroll.test.ts`, `adapters.test.ts`); `0` errors in any modified or created file.
- `node scripts/structure-audit.mjs` -> `1` pre-existing violation (`FAIL [working-docs] docs/working/README.md is out of date with the documents' header blocks`); `0` code-structure, bounds, swallowed-failure, or restricted-reference violations in owned paths after final edits.

## Not Verified
- Full `pnpm.cmd --filter @fluxiq-web-extension/extension test` (all unrelated test suites outside the 14 targeted suites) was not run.
- Live Scenario Lab / real-site Chromium browser runs against live Wikipedia, GitHub (`oss-invisible/playwright`), `crates.io`, `arXiv`, and Company Website `/team` were not executed from this Node worker.

## Open Questions or Contradictions Found
- `docs/working/README.md` is flagged out of date by `structure-audit.mjs`'s `working-docs` rule prior to these edits and remains untouched per the brief's must-not-touch constraint.
- Untouched `apps/extension/e2e/content/tests/*.spec.ts` plus `scroll.test.ts`, `with-trace-metadata.test.ts`, and `adapters.test.ts` currently fail `extension check` due to pre-existing Core/domain export drift.
