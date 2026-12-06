# Wave 5 WebExt & Domain Root-Cause Fixes (`t1173`)

**Outcome:** Done

## What changed and why

All changes stay within `C:\Users\osrs_\FluxStuff\fxwork\t1173\!FluxIQWebExtension` (`apps/extension/src/`, `domain/src/`, and this report). Zero symptom caps, retries, or site-specific shortcuts were introduced; each issue was fixed at its root cause with regression tests.

### 1. `analyzeLists` + `detectPagination` CPU explosion on Polymer/YouTube and nested-TOC/Wikipedia DOMs
- **Root cause:** `analyzeLists` ran unmemoized full-subtree DFS predicates inside nested sibling-run loops (`hasFacetFilterControls`, `hasContentLinkOrMedia`, `isDataRecord`), accepted generic Polymer/framework wrapper classes (`style-scope`) in `compatibleElementClass`, and ran BOTH `paginationControls` and `detectPagination` per candidate list—each calling `level.querySelectorAll("*")` + `getComputedStyle` across 6 ancestor levels (`hasTextBearingSensitiveDescendant` and `drawnKind` also executed `querySelectorAll("*")` / repeated full-document label scans).
- **Changes:**
  - `apps/extension/src/content/environment-view/lists.ts`: memoized `hasFacetFilterControls`, `hasContentLinkOrMedia`, `hasExplicitRecordAncestor`, bottom-up `subtreeRecordStats`/`isDataRecord`, `isChromeOrControlSlot`, `shapeSignature` (d0/d1 `WeakMap`s), `significantClasses`, precomputed `chromeFlags`, O(1)+bucketed clustering in `appendNonContiguousRuns`; excluded `FRAMEWORK_WRAPPER_CLASSES` (`style-scope`, `ng-star-inserted`, `ng-scope`, `ng-binding`, `ember-view`) from `significantClasses` and `classSignature`; replaced dual pagination scans with a single `analyzeListPagination` call sharing `createPaginationScanCache()`.
  - `apps/extension/src/content/extraction/detect-pagination.ts` & `apps/extension/src/content/extraction/index.ts`: added `createPaginationScanCache()`, `analyzeListPagination(run, container, cache)`, `outsideRunPredicate` (`Set` + `WeakMap` ancestor walk), `plainTextCached` (`cachedLevelQuery`, `numberedControlsCached`), and tag-level early skip in `namedKind`—using selector `a, button, [role="button"], [role="link"]` + `[aria-disabled="true"]` with zero `querySelectorAll("*")` and zero `getComputedStyle` calls inside `analyzeLists`.
  - `apps/extension/src/content/extraction/pager-reading/drawn-control.ts`: checked `!matchesSemantic(element)` before `says(element)` so semantic buttons/links skip redundant full text scans.
  - `apps/extension/src/content/sensitive-text.ts`: replaced `root.querySelectorAll("*")` in `hasTextBearingSensitiveDescendant` with an explicit child traversal stack and exported `hasReadableElementGap(element, view)`.
  - `apps/extension/src/content/environment-view/tests/lists.test.ts`: regression test on a 1,655-node synthetic Polymer (`style-scope`) + deep Wikipedia TOC DOM asserting `< 200 ms` execution, zero container `querySelectorAll("*")` calls, and exclusion of `style-scope` list clustering.

### 2. Auction Marketplace CSS-hidden single-char decoy spans (`19 cols`) and opaque mixed-currency price labeling
- **Root cause:** `infer-fields.ts`, `composed-value.ts`, `field/reader.ts`, and `badge-name.ts` walked CSS-hidden / zero-sized / `opacity: 0` / `font-size: 0` / `visibility: hidden` / unpaired `aria-hidden="true"` `<span>` decoys, split flush single-character inline phrasing spans (`"S","p","o","n","s","o","r","e","d"`) into per-character columns, and `pairedChildren` (`value-statement.ts`) accidentally paired a 1-character `aria-hidden="true"` decoy letter with a matching visible letter. Mixed-currency/ISO-prefixed/range columns (`£96.00`, `EUR 109,00`, `US $189.00`, `£45.00 to £79.99`) fell back to unlabeled numeric path keys (`2_3_1`).
- **Changes:**
  - `apps/extension/src/content/extraction/hidden-element.ts`: added `isSubtreeCssHidden`, `isOwnVisibilityHidden`, `isPairedAriaHidden`, `isExtractionHidden`, `hasHiddenDescendant`, and `visibleElementText` (preserving `.offscreen` `1px×1px` boxes and chosen paired `value-statement` copies while reading `textContent ?? nodeValue` across stubs and DOM nodes).
  - `apps/extension/src/content/extraction/value-statement.ts`: exported `isTighterPairedChild` and prevented single non-digit characters from falsely forming a `value-statement` pair.
  - `apps/extension/src/content/extraction/composed-value/composed-value.ts` & `index.ts`: added `isSingleCharInlineRun` and `isSingleCharInlinePiece` collapsing flush visible inline single-character phrasing spans into ONE joined field.
  - `apps/extension/src/content/extraction/field/reader.ts`: filtered CSS-hidden subtrees, `visibility: hidden` own text, and non-chosen `aria-hidden="true"` elements (`isPairedAriaHidden`) in `readPlainText`, `readLines`, `readableWithoutPairedDuplicates`, and `drawnText`.
  - `apps/extension/src/content/extraction/badge-name.ts`: read element text via `visibleElementText` from `./hidden-element` (avoiding module cycles).
  - `apps/extension/src/content/extraction/value-shape.ts` & `item-mark/word-mark.ts`: added optional 2-letter currency prefix support (`US $189.00`), exported `hasCurrencyPriceValues` (handling ISO prefixes `EUR`/`USD` and `"to"` ranges while leaving `valueShape(["USD 12.00"]) === undefined`), and guarded `namesWordMark` against pricing words.
  - `apps/extension/src/content/extraction/infer-fields.ts`: wired `isExtractionHidden`, `isSingleCharInlineRun`/`isSingleCharInlinePiece`, and `_price` semantic label suffix (`(price)`) in `describedLabel`.
  - Regression tests: `apps/extension/src/content/extraction/tests/hidden-element.test.ts`, `apps/extension/src/content/extraction/tests/value-shape.test.ts`, and `apps/extension/src/content/extraction/tests/word-marks.test.ts`.

### 3. `listKey` collision across filter/query changes & Auction Marketplace page-2 `place=offset=0`
- **Root cause:** `inferredListPlan` (`inferred-list.ts`) and `resolveListRequest` (`list.ts`) emitted `${container}::${item}` / `item` without scoping by URL origin, pathname, or non-pagination query parameters, causing unfiltered (`All listings`) and filtered (`LH_Auction=1`) pages to merge under the same `listKey`. On Auction Marketplace's last page (`_pgn=2`, Next disabled), `isPagerBack` (`detect-pagination.ts`) missed `"Go to previous search page"` (`\bprev(?:ious)?\s+page\b` rejected `"previous search page"`), so `hasPagerOnPage` returned `false` and `readPlace` misreported `offset=0` instead of `page=2`.
- **Changes:**
  - `apps/extension/src/content/actions/extract/inferred-list.ts`, `list.ts`, & `index.ts`: added `scopedListKey(baseKey, documentUrl)` using `parsedUrl` (normalizing HTTP/HTTPS origin + pathname + sorted non-pagination query parameters while stripping `page`, `pg`, `pgn`, `_pgn`, `pagenum`, `pagenumber`, `paged`, `p`, `offset`, `start`, `skip`, `cursor`, `after`, `page_token`, `pagetoken`) and applied it in both `inferredListPlan` and `resolveListRequest`.
  - `apps/extension/src/content/extraction/detect-pagination.ts`: exported `backControlOnPage(run)` (shared by `hasPagerOnPage`) and broadened `isPagerBack` to `\bprev(?:ious)?\s+(?:(?:\p{L}+\s+){0,2})?page\b`.
  - `apps/extension/src/content/extraction/page-advance/shown-page.ts`: fell back to `backControlOnPage(items)` -> `readPager(back)?.current` when no live Next control exists (resolving `page=2` on numbered final pages while leaving unnumbered `Earlier` pages `undefined`).
  - Regression test added in `apps/extension/src/content/actions/extract/tests/read-list.test.ts`.

### 4. Plain prose block disambiguation in offline simulation (MDN `<p>` `[nfpvj]`)
- **Root cause:** Readable non-interactive prose elements (`<p>`, `<pre>`, `<code>`, `<blockquote>`) without explicit accessible names had no `label` in `environment-view`, so Core's offline node matcher (with `text`/`value` stripped) tied sibling paragraphs as `environment.target_ambiguous`.
- **Changes:**
  - `apps/extension/src/content/environment-view/identity-readers.ts`: added `proseStructuralLabel`, `proseStructuralTokens`, `nearestProseHeadingToken`, `headingTextFromBranch`, and `compactHeadingToken` emitting structural ancestor/sibling-index + enclosing heading + initial words as `label` on non-interactive prose blocks while excluding interactive roles (`role="button"`, etc.).
  - Regression tests: `apps/extension/src/content/environment-view/tests/identity-readers.test.ts` (with `matchEnvironmentNode`) and `domain/src/environment/tests/core-identity-equivalence.test.ts`.

### 5. Social Network Feed `incomplete_text` disclosure hint, FNV class hashes, and full `aria-label` / `<time datetime>` timestamps
- **Root cause:**
  1. `clean-class-label.ts` stripped `css-*` / hyphenated hashes but kept Circleway's generated atomic FNV classes (`x08wcgyj`, `x1a2b3c4`), polluting column keys/labels (`div_x08wcgyj_...`).
  2. `assertTextDisclosed` (`text-disclosure.ts`) named only the column key on `incomplete_text` failures without surfacing the disclosure button's accessible label or enclosing item position/heading.
  3. `infer-fields.ts` skipped `tag === "time"` in `statedAttributes` (`datetime`), and `inferred-list.ts` / `list.ts` / `scalar.ts` passed raw HTML attribute names (`"aria-label"`, `"datetime"`, `"alt"`, `"href"`) in `EnvironmentDataColumn.attribute`; Core's `environmentDataAttributeShown(webEnvironment, col.attribute)` therefore treated `"aria-label"` and `"datetime"` as unshown (`kind: "kept"`), hiding full posted timestamps (`"Monday 21 September 2026 at ..."`) from model evidence.
- **Changes:**
  - `apps/extension/src/content/extraction/clean-class-label.ts`: added `ATOMIC_X_HASH = /^x(?=[a-z0-9]*\d)[a-z0-9]{5,}$/iu` hash stripping in column labels/keys.
  - `apps/extension/src/content/extraction/infer-fields.ts`: allowed `tag === "time"` in `statedAttributes` (`datetime`) while preserving `" aria-label"` field label suffixes.
  - `apps/extension/src/content/actions/extract/{inferred-list.ts,list.ts,scalar.ts}`: added and applied `environmentAttributeForRead` (`aria-label -> name`, `title -> title`, `datetime -> text`, `alt -> description`, `href -> link`) so Core surfaces extracted timestamp columns as shown.
  - `apps/extension/src/content/extraction/text-disclosure/text-disclosure.ts`: added `disclosureTargetHint(control, element)` surfacing the disclosure role/caption plus enclosing item index and heading outside the field element (without quoting partial prose) in both `explicitActions` branches.
  - Regression tests added in `apps/extension/src/content/extraction/text-disclosure/tests/text-disclosure.test.ts` and `apps/extension/src/content/actions/extract/tests/read-list.test.ts`.

## Commands run and observed results

All 5 acceptance commands were run inside `C:\Users\osrs_\FluxStuff\fxwork\t1173\!FluxIQWebExtension` after the final code/test edit:

1. `Set-Location C:\Users\osrs_\FluxStuff\fxwork\t1173\!FluxIQWebExtension\apps\extension; node scripts/test-extension.mjs content/extraction/ content/actions/ content/environment-view/ content/evidence/ content/page-changes/ runtime/look-reuse/ runtime/tests/action-runner.test runtime/tests/click-landing.test runtime/tests/navigate-action.test`
   - Observed: **Command exited with code 0** — `# tests 1117`, `# pass 1117`, `# fail 0`, `# skipped 0`, `duration_ms 312753.3041`.
2. `Set-Location C:\Users\osrs_\FluxStuff\fxwork\t1173\!FluxIQWebExtension\domain; node scripts/test-domain.mjs src/environment/ src/extraction/`
   - Observed: **Command exited with code 0** — `# tests 93`, `# pass 93`, `# fail 0`, `# skipped 0`, `duration_ms 64011.2064`.
3. `Set-Location C:\Users\osrs_\FluxStuff\fxwork\t1173\!FluxIQWebExtension; pnpm.cmd --filter @fluxiq-web-extension/extension build`
   - Observed: **Command exited with code 0** — `core-build: FluxIQ Core's build at C:\Users\osrs_\FluxStuff\fxwork\t1173\!FluxIQ is current with its source.`; `tsc -p tsconfig.json --noEmit` + `build-extension.mjs` verified 26 files each for `chrome`, `firefox`, and `e2e-chromium`.
4. `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:\Users\osrs_\FluxStuff\fxwork\t1173\!FluxIQWebExtension`
   - Observed: **Command exited with code 0** — `typecheck-changed: 30 file(s) in 2 project(s), 0 error(s), 37.9 s`.
5. `Set-Location C:\Users\osrs_\FluxStuff\fxwork\t1173\!FluxIQWebExtension; node scripts/structure-audit.mjs`
   - Observed: **0 code violations** (`structure-audit: 1 violation(s) across 1 rule(s)` — only the pre-existing `FAIL [working-docs] docs/working/README.md is out of date with the documents' header blocks.`).

## Not verified

- Live Chromium / Scenario Lab end-to-end runs against YouTube, Wikipedia, Auction Marketplace, MDN, and Social Network Feed (unit/contract coverage ran in Node harnesses against synthetic/transcribed DOM fixtures matching the debug reports).
- Extension test directories outside the requested acceptance command (e.g., `e2e/`, `background/`, `panel/`).

## Open questions or contradictions found

- None in owned paths (`!FluxIQ` was inspected read-only to confirm `environmentDataAttributeShown` expects `webEnvironment` shown attribute keys `"name"`/`"text"`, which `environmentAttributeForRead` now emits cleanly without Core edits).
