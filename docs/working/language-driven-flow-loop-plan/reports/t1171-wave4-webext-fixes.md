# Wave 4 WebExt / Domain Root-Cause Fixes (`t1171`)

## Outcome
Done — all 5 Wave 4 root causes are resolved inside `C:\Users\osrs_\FluxStuff\fxwork\t1171\!FluxIQWebExtension` (`apps/extension/src/` and `domain/src/`) with targeted regression tests, clean `typecheck-changed`, clean `extension build`, and zero code violations on `structure-audit`.

## What Changed and Why

### 1. Sticky `loading: loading` Deadlock & Wait Action Dispatch (Wikipedia)
- **Cause:**
  1. `keptLooks` (`apps/extension/src/runtime/look-reuse/kept-look.ts`) cached `web.dom.capture_snapshot` results even when `view.settled === false` or `snapshot.evidence.loading` reported `busy`, `pendingNavigation`, `documentState !== "complete"`, or active `busyRegions`/`indicators`. Because `READS` includes read/wait verbs, subsequent `wait_for_text` calls did not invalidate the cached unsettled capture.
  2. `content/page-changes/counter.ts` tracked `MutationObserver` and scroll/input/navigation listeners, but did not listen to `readystatechange`, `DOMContentLoaded`, or `window` `load`, so a document finishing load without a trailing DOM mutation left `changes` unchanged.
  3. `runtime/action-runner.ts` gated `wait_for_text` / `wait_for_selector` behind `waitForTabReady(tabId)` and recorded snapshot readiness even on unsettled captures.
- **Fix:**
  - `apps/extension/src/runtime/look-reuse/kept-look.ts`: added `isSettledLook(result)` rejecting unsettled views (`view.settled === false`) or busy/non-complete loading evidence so `keptLooks.look` never caches or reuses mid-load captures.
  - `apps/extension/src/content/page-changes/counter.ts`: added `readystatechange` and `DOMContentLoaded` to `DOCUMENT_EVENTS` and `load` to `WINDOW_EVENTS`.
  - `apps/extension/src/runtime/action-runner.ts`: bypassed `waitForTabReady(tabId)` for `isWaitAction` (`web.dom.wait_for_text`, `web-automation.wait_for_text`, `web.dom.wait_for_selector`) and gated `noteSnapshotReadiness` on `isSettledSnapshot(run.result)`.
- **Tests:** `runtime/look-reuse/tests/kept-look.test.ts`, `content/page-changes/tests/counter.test.ts`, `runtime/tests/action-runner.test.ts`, and `runtime/look-reuse/tests/wait-action-readiness.test.ts` (using `tabStatus` on `runtime/tests/runner-chrome-stub.ts`).

### 2. YouTube `[n5ofs]` Ad-Only Extraction + Auction `[nk2x4]` Inner-Card Descent + Spurious View Lists
- **Cause:**
  1. **Auction Marketplace `[nk2x4]`:** Each `li.css-card > div.css-cardInfo` contains `a.css-cardTitle`, `div.css-cardSubtitle`, and 6–7 `div.css-cardLine` `<span>` rows (`card.ts`). `group-records.ts` checked `onlyHeadingAndControlsOutside(item, new Set([holder]))` — skipping `div.css-cardSubtitle` prose inside `div.css-cardInfo` — and never verified record substructure, causing `groupRecordsAt` to extract Card #1's 6 `div.css-cardLine` rows instead of the 26 direct `<li>` cards.
  2. **Spurious `aside "Filters"` and inner card `div.css-cardInfo` `list · read_list, next_page`:** In `environment-view/lists.ts`, `detectSiblingRuns` only scanned direct children for inputs/forms during `!sameShape` matches, letting `aside.css-rail` (`<section>` facets with `[role="checkbox"]`, `[aria-expanded]`, `<form>`) pass as a list; `isDataRecord` accepted bare `div.css-cardLine` `<span>` rows inside `<li>`; and `detect-pagination.ts` climbed past `<aside>` and `<li>` boundaries into `nav.css-pagination`.
  3. **YouTube `[n5ofs]`:** `detectSiblingRuns` in `lists.ts` only wrapped contiguous runs (`>= 3`), leaving Videos #1–4 between `ytd-ad-slot-renderer` slots unwrapped in the view while wrapping Videos #5–20; and `infer-list.ts` (`sameBaseClassTemplate`) + `item-selector.ts` (`generalizedItemSelector`) dropped heterogeneous video runs when variant modifier classes were not strict subsets or when hidden same-template siblings (`[hidden]` / `!isRenderedItem`) made `querySelectorAll` exceed `visibleRun`.
- **Fix:**
  - `apps/extension/src/content/extraction/record-group/group-records.ts`: required `records` in `groupRecords` to carry record substructure (`LI`/`TR`/`ARTICLE`/explicit record role or `a[href], img, article, li, tr, h1..h6`) and replaced blind `holder` exemption with `records` plus peer record/heading/control elements only (preserving YouTube `#contents` unwrapping across ad slots while rejecting `div.css-cardSubtitle` prose).
  - `apps/extension/src/content/extraction/infer-list.ts`: extended `sameBaseClassTemplate` to merge same-tag/same-role siblings sharing non-empty base classes with link/image substructure and `sharesRecordStructure` (keeping header/plain rows unmerged).
  - `apps/extension/src/content/extraction/item-selector.ts`: added `:not([hidden])` and rendered-element fallback (`selectsVisible`) in `generalizedItemSelector` when exact `querySelectorAll` only differs by hidden/unrendered template siblings.
  - `apps/extension/src/content/environment-view/lists.ts`: suppressed filter/facet slots (`[role="checkbox"|"radio"|"switch"|"search"|"searchbox"]`, `form`, `input`, `[aria-expanded]` without non-facet links/images) in `isChromeOrControlSlot` across both `sameShape` and `sameClass` runs; rejected bare metadata `div`/`p` rows inside explicit `li`/`tr`/`article` records in `isDataRecord`; and added `appendNonContiguousRuns` so interleaved video cards (`#1`–`#20`) all emit `item` nodes.
  - `apps/extension/src/content/extraction/detect-pagination.ts`: added ancestor containment boundaries (`aside`, `complementary`, `li`, `tr`, `article`, `listitem`, `row`) so inner-card and sidebar walks never borrow outer page pagination.
- **Tests:** Realistic Auction Marketplace (`26` `<li>` cards, `aside "Filters"`, Card #3 `css-cardInfo`, `css-pagination`), YouTube `[n5ofs]` (`20` videos with variant classes + hidden sibling across `ytd-ad-slot-renderer` ads), and HN tests added to `read-list.test.ts`, `infer-list.test.ts`, and `environment-view.test.ts` (keeping `group-records.test.ts` green).

### 3. `next_page` Offered on Pagination Controls (`control` Parameter Offer Check)
- **Cause:** Core's `webEnvironment.actions.next_page` declares `params: z.object({ list: environmentNodeId(), control: environmentNodeId().optional() })` and checks `"next_page"` in `node.actions` for both `list` and `control`, whereas `environment-view` only emitted `"next_page"` on `list` nodes (`facts.list && facts.hasNextPage`). Calling `next_page({ list, control })` on Auction `[nvjvr]` (`Go to next search page`) and HN `[nvowd]` (`More`) failed with `environment.action_not_offered` on `parameter: "control"`.
- **Fix:**
  - `apps/extension/src/content/extraction/detect-pagination.ts` & `index.ts`: exported `paginationControls(run, container)` returning enabled pagination forward controls (`kindOf` `"next"`/`"loadMore"`, `isPagerNext`, `isPaginationArrowNext`, `isMorePageLink` for `"More"` links with pagination params, or numbered successor) within ancestor containment bounds, without changing `detectPagination` priority for `numbered` proposals.
  - `apps/extension/src/content/environment-view/{lists.ts, capture.ts, roles.ts, snapshot-attributes.ts}`: tracked `nextPageControls` in `analyzeLists`, added `"next_page"` via `nextPageControl` in `elementActions` alongside `"click"`, and added `"next_page"` for `listWayOn === "next_page" | "load_more"` in `actionsForDescriptor`.
- **Tests:** `content/environment-view/tests/environment-view.test.ts` (Auction `[nvjvr]` & HN `More` offer `["click", "next_page"]`) and `domain/src/environment/tests/web-environment.test.ts` (Core `checkEnvironmentView` + `environmentActionNodeParams` + offer verification on both `list` and `control`).

### 4. Hacker News Page 1 Unplaced Pagination Place Detection
- **Cause:** On `https://news.ycombinator.com/`, Page 1 carries no `?p=` query parameter while its `More` link targets `news?p=2`, so `placeFromAddress` returned `undefined` (`"unplaced read 1"`).
- **Fix:** `apps/extension/src/content/extraction/list-place/address-place.ts` infers `{ kind: "page", value: 1 }` when `control` links same-origin with a clean `page` query parameter equal to `2` and the current URL omits that parameter (never overriding invalid explicit `?p=0`, skipped `?p=3`, or cross-origin links).
- **Tests:** Added regression coverage in `apps/extension/src/content/extraction/list-place/tests/read-place.test.ts`.

### 5. Semantic Column Naming (Bigbox Badges & GitHub Wrapper Paths)
- **Cause:**
  1. Bigbox tiles render `"Sponsored"` (`div`), `"Best seller"` (`span`), and `"Rollback"` (`span`) with generated Emotion/CSS hashes, stripping labels down to opaque positional keys `div_1` and `span_1`.
  2. `clean-class-label.ts` missed hyphenated Primer hash suffixes (e.g. `prc-Button-ButtonBase-9n-Xk`), and deep 5+ step GitHub wrapper paths preserved redundant `div.resultRow > div.resultContent > h3.header > div.headerRow` prefixes across both `infer-fields.ts` and `domain/src/extraction/label-key.ts`.
- **Fix:**
  - `apps/extension/src/content/extraction/clean-class-label.ts`: allowed `-` in `PRIMER_COMPONENT_CLASS` hash capture (`([a-z0-9-]{4,})`).
  - Created `apps/extension/src/content/extraction/field-label/{index.ts, field-label.ts}` (`compactPathLabel`, `wordMarkBadgeLabel`) and wired them into `apps/extension/src/content/extraction/infer-fields.ts`: collapses leading structural wrapper steps on `>= 5`-step paths (preserving `1..4`-step paths and `>= 2` trailing steps), and promotes short standalone word-mark chrome text (`Sponsored`, `Best seller`, `Rollback`) only when hashed/unclassed markup left an opaque positional leaf step (`div:1`, `span:1`, avoiding D3 collisions on authored classes like `span.flag` or inline prefixes ending with `:`).
  - `domain/src/extraction/label-key.ts`: trimmed leading/middle generic layout wrapper tokens on CSS `" > "` path labels (`>= 6` tokens) even below the 100-char ceiling.
- **Tests:** `content/extraction/field-label/tests/field-label.test.ts`, `content/extraction/tests/infer-fields.test.ts` (preserving `content/extraction/tests/word-marks.test.ts`), and `domain/src/extraction/tests/label-key.test.ts`.

## Commands Run and Observed Results
All checks below ran inside `C:\Users\osrs_\FluxStuff\fxwork\t1171\!FluxIQWebExtension` after the final edit:

1. Extension targeted acceptance suite (`apps/extension`):
   `node scripts/test-extension.mjs content/extraction/ content/actions/ content/environment-view/ content/evidence/ content/page-changes/ runtime/look-reuse/ runtime/tests/action-runner.test runtime/tests/click-landing.test runtime/tests/navigate-action.test`
   -> **Exit 0 (`1108 / 1108` passed, `0` failed, `0` skipped, `312305.9832 ms`)**
2. Domain acceptance suite (`domain`):
   `node scripts/test-domain.mjs src/environment/ src/extraction/`
   -> **Exit 0 (`92 / 92` passed, `0` failed, `47879.2541 ms`)**
3. Extension build & typecheck:
   `pnpm.cmd --filter @fluxiq-web-extension/extension build`
   -> **Exit 0** (`tsc -p tsconfig.json --noEmit` + `chrome`, `firefox`, and `e2e-chromium` each `verified 26 files`)
4. Structure audit:
   `node scripts/structure-audit.mjs`
   -> **`0` code violations**; exit 1 solely on pre-existing `[working-docs] docs/working/README.md` (ignored per brief)
5. Additional typecheck verification:
   - `node C:\Users\osrs_\FluxStuff\!FluxIQ\scripts\typecheck-changed.mjs --cwd C:\Users\osrs_\FluxStuff\fxwork\t1171\!FluxIQWebExtension` -> **Exit 0 (`31 file(s) in 2 project(s), 0 error(s)`)**
   - `pnpm.cmd --filter @fluxiq-web-extension/domain check` -> **Exit 0**

## Not Verified
- Live browser runs (Scenario Lab / Wikipedia / YouTube / Auction Marketplace / Hacker News / Bigbox Retail / GitHub) and Playwright `e2e/` browser specs were not executed here; all verification above is unit/contract/bundle validation with stubbed DOM and Core identity/environment checks.
- Full `apps/extension` `check-extension.mjs` (which walks pre-existing out-of-scope `e2e/` and `packages/test-runner` build dependencies) and non-requested test directories were not run; changed files across `apps/extension/src` and `domain/src` were typechecked via `typecheck-changed.mjs`, `extension build`, and `domain check`.

## Open Questions / Notes
- Note on Core `web-automation.wait_for_text`: this work resolves extension-side sticky unsettled snapshot caching (`kept-look.ts`), lifecycle page-change counting (`counter.ts`), and background `waitForTabReady` gating (`action-runner.ts`); Core (`!FluxIQ`, outside owned paths) still governs whether `core.run_node` gates `wait_for_text` on `view.settled` before dispatching to the extension.
