# t1164 Extraction Root-Cause Fixes Report

## Outcome

Done — All 6 root causes (inline phrasing ` · ` splitting, sparse per-row diagonal column explosion, container targeting mismatch, multi-row sibling table strides, YouTube outer section wrapper `t536` selection, and Amazon `AdHolder` Sponsored/Organic splitting + split-span price duplication) were fixed under `apps/extension/src/content/extraction/` with regression unit tests added, `test-extension.mjs content/extraction` (`611/611` pass) and `typecheck-changed.mjs` (`0` errors) pass after the final code edit, and `structure-audit.mjs` passes on all owned files. Live Chrome / Playwright extraction E2E specs (`apps/extension/e2e/content/tests/extraction/tests/*.spec.ts`), full non-extraction extension tests, and `check-extension.mjs` bundling (blocked by an unowned pre-existing `domain/` type error) remain unverified.

## What Changed and Why

1. **Inline phrasing ` · ` splitting (`field/reader.ts`):**
   - **Cause:** `readLines` separated all element children indiscriminately, joining inline phrasing elements (`<em>`, `<strong>`, `<b>`, `<i>`, `<mark>`, `<code>`, `<abbr>`, `<small>`, `<sub>`, `<sup>`, inline `<span>`, `<a>`) with `WEB_AUTOMATION_EXTRACT_LINE_SEPARATOR` (`" · "`), splitting text like `"Playwright is a framework"` into `"Playwright · is a framework"`.
   - **Fix:** Updated `apps/extension/src/content/extraction/field/reader.ts` (`readLines`, `INLINE_PHRASING_TAGS`, CSS `display` check, `inlineSpacing`, `rawReadText`) so inline phrasing flow stays continuous while `<br>` and CSS block/line children still separate on `" · "`.
   - **Tests:** `apps/extension/src/content/extraction/field/tests/reader.test.ts` and `apps/extension/src/content/extraction/tests/infer-fields.test.ts`.

2. **Sparse per-row diagonal column explosion (`template-kind/same-kind.ts`, `template-kind/kind-conditions.ts`):**
   - **Cause:** `sameKind` split `KindGroup`s whenever `hrefFolder` differed (`left.href !== right.href`), and `kindConditions` emitted `[href^="..."]` folder conditions even when items in the group pointed to different external domains/paths, generating unique per-row columns (`link`..`link_27`, `url_2`..`url_28`).
   - **Fix:** Removed the `left.href !== right.href` split in `apps/extension/src/content/extraction/template-kind/same-kind.ts` and guarded `[href^="..."]` emission in `apps/extension/src/content/extraction/template-kind/kind-conditions.ts` with `own.every((kind) => kind.href === first.href)`.
   - **Tests:** HN 10-domain non-diagonal test in `apps/extension/src/content/extraction/tests/infer-fields.test.ts`.

3. **List container targeting mismatch (`infer-list.ts`, `detect-structure.ts`):**
   - **Cause:** Targeting a list container handle such as HN's `<tbody>` (`t781`) or YouTube's `#contents` (`t536`) walked outward to an enclosing layout ancestor (`#hnmain`) or published an outer `loneRecordAround` instead of finding the repeating records inside the container.
   - **Fix:** Added `inwardListProposal` in `apps/extension/src/content/extraction/infer-list.ts` to detect repeating records inside a targeted container before walking outward, and updated `apps/extension/src/content/extraction/detect-structure.ts` (`allContainersOf` in `detectAround` and starting `nearestRichRun` at `target`) so a targeted container suppresses outer `loneRecordAround`.

4. **Multi-row sibling table records (`table-stride/stride.ts`, `infer-list.ts`, `infer-fields.ts`, `item-selector.ts`):**
   - **Cause:** Tables representing one logical record across consecutive sibling `<tr>` elements (HN `<tr class="athing">` + companion subtext `<tr>` + empty `<tr class="spacer">`) treated each primary row as isolated or failed to include companion-row fields while leaving unclassed sibling subtext rows untargeted.
   - **Fix:**
     - Added `apps/extension/src/content/extraction/table-stride/stride.ts` and `index.ts` (`isEmptySpacerRow`, `detectTableRowStride`, `companionRowAt`, `prefixCompanionSelector`, `collectCompanionFieldSources`).
     - Wired `strideProposal` / `strideAt` in `apps/extension/src/content/extraction/infer-list.ts`, `detectTableRowStride` in `apps/extension/src/content/extraction/largest-runs.ts`, and `companionOffsets` / `collectCompanionFieldSources` in `apps/extension/src/content/extraction/infer-fields.ts` so primary-row, companion-row, or container targets extract all fields of one stride into a single row (`:scope + tr ...`), while zebra-striped peer tables remain separate.
     - Added `:not([class])` unclassed fallback in `apps/extension/src/content/extraction/item-selector.ts`.
     - Extended test DOM stubs in `apps/extension/src/content/extraction/tests/fake-shadow-dom.ts` and `apps/extension/src/content/extraction/tests/selector-page.ts` (`:scope + ...`, `nextElementSibling`, `:not([attr])`, `[attr~="val"]`, `PageText`/`childNodes`, `childElementCount`, `getClientRects`, `shadowRoot`, `baseURI`, iterative `descendants`, and `parseList` cache).
   - **Tests:** `apps/extension/src/content/extraction/table-stride/tests/stride.test.ts` and `apps/extension/src/content/extraction/tests/infer-list.test.ts`.

5. **YouTube outer section wrapper unwrapping (`record-group/group-records.ts`, `largest-runs.ts`):**
   - **Cause:** `<ytd-section-list-renderer> > #contents` held empty `<ytd-item-section-renderer>` shells alongside a populated wrapper containing repeating `<ytd-video-renderer>` cards and ad slots, while `largest-runs.ts` burned its scanned-element budget inside decorative `<svg>`/`<path>` subtrees and missed `shadowRoot` contents.
   - **Fix:**
     - Updated `apps/extension/src/content/extraction/record-group/group-records.ts` with `hasOwnOrChildContent` filtering so empty placeholder wrappers unwrap to populated inner card runs (even when targeting an empty sibling), allowed `#contents` wrappers with ad siblings beside `>=3` cards covering >50% of `#contents` when outer elements are headings/controls, and traversed `shadowRoot` in `widestRunInside`.
     - Updated `apps/extension/src/content/extraction/largest-runs.ts` to filter queued descendants by `holdsData` before counting against `MAX_SCANNED_ELEMENTS` and to descend into open `shadowRoot`s.
   - **Tests:** `apps/extension/src/content/extraction/record-group/tests/group-records.test.ts` and YouTube-structure + `5,500`-icon test in `apps/extension/src/content/extraction/tests/infer-list.test.ts`.

6. **Amazon Sponsored vs Organic `AdHolder` splitting & split-span price duplication (`infer-list.ts`, `item-selector.ts`, `value-statement.ts`, `field/reader.ts`, `infer-fields.ts`):**
   - **Cause:** Sponsored cards (`div.s-result-item.AdHolder`) formed a separate class-signature run from organic `div.s-result-item` siblings, `distinctRunClasses` dropped shared item classes when >3 classes existed, and split-span prices containing both `.a-offscreen` and `aria-hidden` digit spans were read twice or preferred the spaced decorative string over the clean offscreen price.
   - **Fix:**
     - Added `compatibleTemplateRuns`, `sameBaseClassTemplate`, and `sharesRecordStructure` singleton guard in `apps/extension/src/content/extraction/infer-list.ts` and `largest-runs.ts`, and narrowed `distinctRunClasses` in `apps/extension/src/content/extraction/item-selector.ts`.
     - Exported `pairedRedundantChild` and `hasPairedValue` in `apps/extension/src/content/extraction/value-statement.ts`, updated `statedMoreTightly` to match `aria-hidden` copies whitespace-insensitively and prefer `!decorative` on equal compact strings (`CAD 66.42` over `CAD66 . 42`).
     - Added `readableWithoutPairedDuplicates` in `apps/extension/src/content/extraction/field/reader.ts` to skip `pairedRedundantChild` copies inside ancestor reads, and `hasPairedValue(element)` source selection in `apps/extension/src/content/extraction/infer-fields.ts`.
   - **Tests:** `apps/extension/src/content/extraction/tests/infer-list.test.ts`, `apps/extension/src/content/extraction/tests/value-statement.test.ts`, and `apps/extension/src/content/extraction/field/tests/reader.test.ts`.

### Files Changed / Added

- Added: `apps/extension/src/content/extraction/table-stride/index.ts`, `apps/extension/src/content/extraction/table-stride/stride.ts`, `apps/extension/src/content/extraction/table-stride/tests/stride.test.ts`.
- Modified: `apps/extension/src/content/extraction/detect-structure.ts`, `apps/extension/src/content/extraction/field/reader.ts`, `apps/extension/src/content/extraction/field/tests/reader.test.ts`, `apps/extension/src/content/extraction/infer-fields.ts`, `apps/extension/src/content/extraction/infer-list.ts`, `apps/extension/src/content/extraction/item-selector.ts`, `apps/extension/src/content/extraction/largest-runs.ts`, `apps/extension/src/content/extraction/record-group/group-records.ts`, `apps/extension/src/content/extraction/record-group/tests/group-records.test.ts`, `apps/extension/src/content/extraction/template-kind/kind-conditions.ts`, `apps/extension/src/content/extraction/template-kind/same-kind.ts`, `apps/extension/src/content/extraction/tests/fake-shadow-dom.ts`, `apps/extension/src/content/extraction/tests/infer-fields.test.ts`, `apps/extension/src/content/extraction/tests/infer-list.test.ts`, `apps/extension/src/content/extraction/tests/selector-page.ts`, `apps/extension/src/content/extraction/tests/value-statement.test.ts`, `apps/extension/src/content/extraction/value-statement.ts`.
- Verified untouched (`git diff` / `git status` empty): `apps/extension/src/content/extraction/tests/list-reader/tests/retained-selection.test.ts`, `apps/extension/src/content/evidence/`, `domain/`.

## Commands Run and Observed Results

1. `$env:EXTENSION_TEST_BUILD_LABEL="t1164"; node apps/extension/scripts/test-extension.mjs content/extraction` (run in `C:\Users\osrs_\FluxStuff\fxwork\t1164\!FluxIQWebExtension` after final code edit):
   - Exited with code `0` (`Duration: 3m42s`).
   - `# tests 611`, `# pass 611`, `# fail 0`, `# cancelled 0`, `# skipped 0`, `# todo 0`, `# duration_ms 219735.4046`.
2. `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:\Users\osrs_\FluxStuff\fxwork\t1164\!FluxIQWebExtension` (after final code edit):
   - Exited with code `0`.
   - `typecheck-changed: 20 file(s) in 1 project(s), 0 error(s), 9.2 s`.
3. `node scripts/structure-audit.mjs` (after final code edit and report write):
   - `0` violations in `apps/extension/src/content/extraction/**` or this report.
   - `1` pre-existing repo-wide violation outside owned paths: `FAIL  [working-docs] docs/working/README.md is out of date with the documents' header blocks. Run "pnpm structure:baseline" to regenerate it.` (`structure-audit: 1 violation(s) across 1 rule(s).`).
4. `apps/extension/scripts/check-extension.mjs` probe (earlier probe, stopped):
   - Failed on pre-existing unowned `domain/src/runtime/llm-evidence/runtime-contract/runtime.ts(3,3): error TS2724: '"fluxiq/automation"' has no exported member named 'AutomationStudioLlmPageChannelDeclaration'.`

## Not Verified

- Playwright / live Chromium E2E specs under `apps/extension/e2e/content/tests/extraction/tests/*.spec.ts` (including `extract-list-table.spec.ts`, `extract-list-catalog.spec.ts`, `structure-detection.spec.ts`, `inference.spec.ts`) were not run.
- Live browser / Lab replay runs against GitHub, Hacker News, YouTube, and Amazon were not run (unit coverage uses `fake-shadow-dom.ts` and `selector-page.ts` DOM reconstructions matching real-browser behavior).
- Non-extraction `apps/extension` unit test suites and full extension bundling via `check-extension.mjs` (blocked by pre-existing unowned `domain/` error) were not run.

## Open Questions or Contradictions Found

- **Pre-existing `working-docs` audit failure:** `node scripts/structure-audit.mjs` exits non-zero because `docs/working/README.md` is out of date with document header blocks (`pnpm structure:baseline` needed in the shared repo outside `t1164`'s owned paths).
- **Pre-existing `domain/` type error in `check-extension.mjs`:** `domain/src/runtime/llm-evidence/runtime-contract/runtime.ts` imports `AutomationStudioLlmPageChannelDeclaration` from `fluxiq/automation` which fails full project build/typecheck outside `t1164`'s owned paths.
