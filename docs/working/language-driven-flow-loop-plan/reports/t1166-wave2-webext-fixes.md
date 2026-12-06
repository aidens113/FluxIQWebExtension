# t1166 — Wave 2 WebExt & Domain Bug Fixes

**Outcome:** Partial (all 6 Wave 2 root causes fixed and verified in unit suites and `typecheck-changed`; `structure-audit` reports 0 code violations and 1 pre-existing `[working-docs]` item on read-only `docs/working/README.md`; live browser e2e runs not run here)

## What Changed and Why

1. **YouTube `read_list` locking onto leading `<ytd-ad-slot-renderer>` items**
   - **Cause:** `findProposalForList` in `apps/extension/src/content/actions/extract/inferred-list.ts` checked `childSeedCandidates` starting at child #0 and returned on the first valid proposal, never consulting `inwardListProposal` (`apps/extension/src/content/extraction/infer-list.ts`) or comparing remaining child templates. It also used `listElement.ownerDocument` without falling back to `document` on light DOM test stubs.
   - **Fix:** Exported `inwardListProposal`, `outranksProposal`, and `itemTemplateSignature` from `apps/extension/src/content/extraction/infer-list.ts` (`index.ts`). Updated `findProposalForList` to search inward first across all distinct repeating runs via `outranksProposal`, only falling back to `listElement` itself when no descendant run matches.
   - **Tests:** Added heterogeneous YouTube container tests in `apps/extension/src/content/extraction/tests/infer-list.test.ts` and `apps/extension/src/content/actions/extract/tests/read-list.test.ts` proving 20 organic videos are selected and 5 leading/interleaved ads are dropped.

2. **Hacker News 2-row table-stride VALUE extraction returning `null` for subtext columns**
   - **Cause:** `prefixCompanionSelector` produces `:scope + tr ...` selectors for companion table-stride rows. Direct `element.querySelector` / `querySelectorAll` calls in real Chromium never resolve `:scope + ...` across sibling elements (previously masked by `:scope +` sibling workarounds in `fake-shadow-dom.ts` and `selector-page.ts`).
   - **Fix:** Added `apps/extension/src/content/extraction/field-element/companion-scope.ts` and `field-elements.ts`; updated `field-element.ts` and `field-element/index.ts` so `:scope +` queries walk `[primaryRow, ...nextElementSiblings]` via `elementSiblingOffsetSelector`; updated `badge-name.ts`, `item-mark/word-mark.ts`, `field/source.ts`, `definition-field/association.ts`, and `template-kind/kind-columns.ts` to use `fieldElement` / `fieldElements`; removed the fake `:scope +` sibling hacks from `fake-shadow-dom.ts` and `selector-page.ts`.
   - **Tests:** Added `apps/extension/src/content/extraction/field-element/tests/field-element.test.ts` and an end-to-end HN 2-row stride test in `apps/extension/src/content/actions/extract/tests/read-list.test.ts` asserting non-null `title`, `points`, and `comments` on every row.

3. **Pre-navigation / SPA `settled: true` race on `click` and `type(submit: true)`**
   - **Cause:**
     - `runtime/click-landing.ts` `landingKind` only matched legacy `web.dom.*` actions and ignored all `web-automation.*` actions (`click`, `type`, `keypress`, `check`, `select`), so `web-automation.click` / `web-automation.type(submit: true)` bypassed `judgeLanding`, never settled cross-document landings or detected landed CAPTCHAs/errors, and returned pre-navigation `reply.view` with `settled: true`.
     - Even when `judgeLanding` ran, `click-landing.ts` returned `reply` with its stale `reply.view`, did not listen for `chrome.webNavigation.onHistoryStateUpdated` SPA moves, and `needsMergedEnvironmentView` in `runtime/action-runner.ts` refused to attach fresh `EnvironmentView`s when `status !== "succeeded"` (e.g., failed robot checks) or when `reply.view` was stale.
     - Content-script `execute.ts` did not await same-document SPA transitions (`askPageQuiet`) or pass `{ settled: false }` to `captureView` when leaving or transitioning.
   - **Fix:**
     - Added `apps/extension/src/content/actions/transition-settle.ts` (`watchActionTransition`) and wired it in `apps/extension/src/content/actions/execute.ts` so `click`, `type`, and `keypress` await SPA `askPageQuiet` redraws (bounded by remaining action deadline or `ADDRESS_SETTLE_DEADLINE_MS`) and pass `{ settled: false }` to `deps.captureView` whenever `navigation.began`, `navigation.opened`, `leaving`, `!settled`, or `initiatedLinkNavigation` holds.
     - Added `apps/extension/src/runtime/navigation-events/top-frame-watch.ts` (exported via `navigation-events/index.ts`) tracking both cross-document navigations and `onHistoryStateUpdated`; updated `runtime/click-landing.ts` to cover all `web-automation.*` equivalents, await `access.settle(tabId)` and strip stale `reply.view` via `withoutStaleView` after commits/SPA moves/opened tabs/failed check landings, and guard fallback uncommitted navigation replies as `settled: false`.
     - Updated `needsMergedEnvironmentView` in `runtime/action-runner.ts` to refresh missing `result.view` regardless of `status` so failed landings attach the landed page's `EnvironmentView`.
   - **Tests:** Added regression coverage in `apps/extension/src/content/actions/tests/execute.test.ts` and `apps/extension/src/runtime/tests/click-landing.test.ts`.

4. **`web-automation.wait_for_text` false-positive `.done` on lost reply + prose error code**
   - **Cause:** `waitForTextAction` called `deps.timedOut` (`status: "timed_out"`), which Core's lost-reply handler mapped to `.done` when the page navigated mid-wait; `RESENT_ACROSS_NAVIGATION` in `runtime/action-runner.ts` omitted `web.dom.wait_for_text` and `web-automation.wait_for_text`; and `domain/src/environment/web-environment.ts` lacked `result` normalization, letting prose timeout messages reach `evidence.code`.
   - **Fix:** Updated `apps/extension/src/content/actions/wait-for-text.ts` so `web-automation.wait_for_text` timeouts return `deps.success(..., WEB_AUTOMATION_FAILURE_CODES.TIMEOUT)` with `status: "failed"`, added `web.dom.wait_for_text` and `web-automation.wait_for_text` to `RESENT_ACROSS_NAVIGATION` in `runtime/action-runner.ts`, and added `domain/src/environment/result.ts` (`webEnvironmentResult`) wired into `domain/src/environment/web-environment.ts` to normalize prose timeout errors (`"Timed out waiting for..."` / `"timed_out"`) to `web.action.timeout`.
   - **Tests:** Updated/added tests in `apps/extension/src/content/actions/tests/wait-for-text.test.ts`, `apps/extension/src/runtime/tests/action-runner.test.ts`, and `domain/src/environment/tests/web-environment.test.ts`.

5. **HN Attempt 2 replay `read_list` `environment.target_not_found` x8**
   - **Cause:** `identityAttributes` in `apps/extension/src/content/environment-view/identity-readers.ts` ran `recordIdentity(element)` and `accessibleNameFor(element)` unconditionally on list containers (`isList === true`), which climbed HN's `<tr#bigbox>` wrapper and stamped volatile story-list text into `recordKey` (`weight: 20, compare: "exact"`), causing Core's `environmentNodesContradict` to reject the saved `<tbody>` when live stories changed.
   - **Fix:** Updated `capture.ts` and `identity-readers.ts` so `isList === true` suppresses text-derived `recordKey`, unauthored `stableName`, and content-derived `accessibleName` (using authored naming attributes/labels only via `authoredListName`). Also exported `mintElementRef` from `apps/extension/src/content/environment-view/index.ts`.
   - **Tests:** Added regression tests in `apps/extension/src/content/environment-view/tests/environment-view.test.ts` and `domain/src/environment/tests/web-environment.test.ts`.

6. **Search `type(submit: true)` tagged `send_or_publish` and blocked by read-only scope**
   - **Cause:** `actions.ts` described `type` with `submit: true` as `"sends the field's form"` without clarifying search/filter submit takes `consequences: []`, and `roles.ts` / `snapshot-attributes.ts` only tagged `type="search"` / `name="q"|"search"` as `field[search]`, missing fields like YouTube's `name="search_query" placeholder="Search"`.
   - **Fix:** Updated search input classification in `apps/extension/src/content/environment-view/roles.ts` and `snapshot-attributes.ts` (`name` matching `/^(?:q|query|search|search_query|keyword|keywords|find)$/iu` or `placeholder`/`aria-label` containing `"search"`/`"find"`), and clarified read-only search `consequences: []` rules in `domain/src/environment/actions.ts` and `domain/src/environment/guidance/{instructions,rejection-next,script-guidance}.ts`.
   - **Tests:** Updated `domain/src/environment/tests/guidance.test.ts` and `apps/extension/src/content/environment-view/tests/environment-view.test.ts`.

## Commands Run and Observed Results

All checks below ran after the final edit:

- Extension focused suites (`apps/extension`):
  `node scripts/test-extension.mjs content/extraction/ content/actions/ content/environment-view/ runtime/tests/click-landing.test runtime/tests/action-runner.test background/connection/environment-view/`
  -> `tests 995`, `pass 995`, `fail 0`, `EXT_EXIT=0` (4m11s).
- Domain environment suite (`domain`):
  `node scripts/test-domain.mjs src/environment/`
  -> `tests 56`, `pass 56`, `fail 0`, `DOM=0` (30.9s).
- Changed-file TypeScript check (worktree root):
  `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:\Users\osrs_\FluxStuff\fxwork\t1166\!FluxIQWebExtension`
  -> `typecheck-changed: 43 file(s) in 2 project(s), 0 error(s), 12.2 s`.
- Structure audit (worktree root):
  `node scripts/structure-audit.mjs`
  -> `structure-audit: 1 violation(s) across 1 rule(s)` — solely the pre-existing `[working-docs] docs/working/README.md is out of date with the documents' header blocks` (`Must NOT touch: docs/working/README.md`). Zero violations across all code, bounds-register, import-cycles, imports, file-lines, directory-files, statement-packing, and restricted-references rules.

## Not Verified

- Live Chrome / Playwright runs (`test:content`) against YouTube, Hacker News, Amazon, and PyPI.
- `apps/extension/src/runtime/tests/next-page-continuation.test.ts` (untouched; excluded from the focused `runtime/tests/` command due to pre-existing 40–60s tab-readiness waits per lost delivery).

## Open Questions / Notes

- `docs/working/README.md` (`working-docs` rule) was already flagged by `structure-audit.mjs` before our edits and remains untouched per `Must NOT touch: docs/working/README.md`; the lead supervisor will need to regenerate `docs/working/README.md` (`pnpm structure:baseline`) upon integration if appropriate.
