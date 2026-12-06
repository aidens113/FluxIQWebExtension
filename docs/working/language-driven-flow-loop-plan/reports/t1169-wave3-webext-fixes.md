# Wave 3 WebExt / Domain / Lab Root-Cause Fixes (`t1169`)

## Outcome
Done — all 6 Wave 3 root causes are fixed inside `C:\Users\osrs_\FluxStuff\fxwork\t1169\!FluxIQWebExtension` (`apps/extension/src/`, `domain/src/`, `packages/test-runner/src/`) with targeted regression tests and clean structure audit / builds.

## What Changed and Why

### 1. `findProposalForList` `t1166` Regression (Auction Marketplace `ntvhm`)
- **Cause:** `findProposalForList` ran `inwardListProposal(listElement)` across all descendants first and ranked candidates purely by `itemCount * contentFieldCount`, allowing Card #3's inner obfuscated 18-`<span>` `"Sponsored"` badge inside `ntvhm` (`<ul class="srp-results">`) to outrank the 25 direct `<li>` product cards.
- **Fix:**
  - `apps/extension/src/content/extraction/infer-list.ts` & `index.ts`: added `directListProposal(root, runs)` (direct child runs and direct table/`tbody` rows without descending into card interiors), excluded hidden (`[hidden]` / `!isRenderedItem`) candidates via `isVisibleCandidate`, excluded unsemantic inline formatting/decoy token runs (`<span>`, `<i>`, etc. lacking record substructure) via `isInlineSoupRun`, and stopped `inwardListProposal` BFS from descending inside cards of an already-matched non-thin block card run (`matchedCardItems`).
  - `apps/extension/src/content/actions/extract/inferred-list.ts`: updated `findProposalForList` to evaluate `directListProposal` first and return any non-thin `>= 3` direct child run before falling back to `inwardListProposal` for true wrapper containers (e.g., YouTube `#section-contents` shells).
- **Tests:** Added Auction Marketplace 25-`<li>` + Card #3 18-`<span>` Sponsored-badge regression test in `apps/extension/src/content/actions/extract/tests/read-list.test.ts`; kept existing YouTube `#n4kmi` (20 videos vs 5 leading/interleaved ads) and `infer-list.test.ts` (`#section-contents` wrapper unwrapping) green.

### 2. YouTube `read_list(no7dy)` + Masthead `[nhr4x]` / Thumbnail `[n6toy]` + MDN `"Original capture is incomplete."`
- **Cause:**
  1. On YouTube `no7dy`, `inwardListProposal` / `inferFields` descended into hidden `#details[hidden]` chapter markers (`<ytd-macro-markers-list-item-renderer>`), extracting 0 visible rows while `extractListAction` still emitted `"List extracted."` with `validation.status === "failed"` (`web.validation.output_not_observed`).
  2. In `environment-view/lists.ts`, `NAV_ROLES` omitted `"banner"` and `"search"`, `detectSiblingRuns` allowed Polymer `sameClass` matching (`style-scope ytd-masthead`) across chrome `#start`/`#center`/`#end` slots, and `<a>` / interactive control parents were not excluded from `detectSiblingRuns`.
  3. On MDN, cross-origin `<iframe class="interactive">` yields `receipt.state === "incomplete"` (`source.frame_unavailable`), which `list-reader.ts`, `actions/extract/list.ts`, and `actions/extract/scalar.ts` rejected via `!== "complete"` instead of allowing durable `"complete" | "incomplete"` receipts.
- **Fix:**
  - `apps/extension/src/content/extraction/infer-list.ts` & `infer-fields.ts` (`insideHiddenSubtree`): skip `[hidden]` and unrendered subtrees.
  - `apps/extension/src/content/actions/extract/list.ts`, `scalar.ts`, `extraction/list-reader.ts`: accept both `"complete"` and `"incomplete"` capture receipts; set validation failure message in `list.ts` via `extractionMessageFor(validation)` instead of misleading `"List extracted."`.
  - `apps/extension/src/content/environment-view/lists.ts`: added `"banner"` and `"search"` to `NAV_ROLES`, excluded `CONTROL_LIST_HOST_TAGS` (`a`, buttons, inputs, etc.) and control roles as list hosts, and rejected chrome/control slots during `sameClass`-only matching in `detectSiblingRuns`.
- **Tests:** Added hidden `#details` YouTube test, MDN `incomplete` source capture test, and failed-validation message test in `read-list.test.ts`; added `<ytd-masthead role="banner">` and `<a id="thumbnail">` non-list test in `environment-view.test.ts`.

### 3. Wikipedia `/wiki/Apollo_11` Sticky `loading: loading` / `environment.view_not_settled` + `wait_for_text`
- **Cause:**
  1. Verified in `ActivePage` (`background/connection/active-page.ts`): when Chrome focus was on FluxIQ's own panel/extension tab (`isOwnPageTab`), `sendBrowserState()` dropped `captureEnvironmentView` (`reported = undefined`) both on `tabs.onUpdated({ status: "complete" })` and on heartbeats, freezing Core on an earlier mid-load `settled: false, loading: "loading"` view.
  2. In `runtime/action-runner.ts`, `web-automation.type({ submit: true })` navigating across documents either returned the pre-navigation `settled: false` view (`needsMergedEnvironmentView` saw `view !== undefined`) or captured before `waitForTabReady` + `ensureContentScript` finished on the landed document.
  3. Off-viewport `[role="status"]` live regions (negative bounding rect `right <= 0` / `bottom <= 0`) could pass `isPainted` in `evidence/painted.ts`; in `content/actions/execute.ts`, `addressSettled()` ran even for `wait_for_text` / `wait_for_selector`.
- **Fix:**
  - `apps/extension/src/background/connection/active-page.ts`: tracked `lastAutomationTab` across background non-own updates and captured `web-automation.view` via `viewTargetTab` even while FluxIQ's own panel/extension page holds Chrome focus (still keeping `activeContextId: undefined` in `browserStateFromTabs`).
  - `apps/extension/src/runtime/action-runner.ts`: detected top-frame navigation epochs (`tabNavigationEpochs` / `navigation.began`) across `runActionInFrame` and waited for `waitForTabReady` + `ensureContentScript` before re-capturing the landed `EnvironmentView`.
  - `apps/extension/src/content/evidence/painted.ts` & `content/actions/execute.ts`: ignored off-viewport negative-coordinate boxes in `hasVisibleBox`, and skipped `addressSettled()` pre-wait on `wait_for_text` / `wait_for_selector`.
- **Tests:** Added sidepanel-focus `web-automation.view` settle test in `background/connection/tests/active-page.test.ts`, navigating `type(submit)` landed view re-capture test in `runtime/tests/navigate-action.test.ts`, and offscreen status indicator test in `content/evidence/tests/loading.test.ts`.

### 4. Hacker News Page 5 YC Job Row Breaking 2-Row `table-stride`
- **Cause:** Job #130 (`<tr class="athing submission">`) lacked `td.votelinks` (2 `<td>`s instead of 3) and `.subline`, causing `cellStructure(row)` mismatch in `table-stride/stride.ts`, splitting the 30 `tr.athing.submission` rows into 29 + 1 so `generalizedItemSelector` rejected `tr.athing.submission` and collapsed to 31 subtext rows.
- **Fix:**
  - `apps/extension/src/content/extraction/table-stride/stride.ts`: merged primary rows that share a non-bare authored row template (`hasNamedRowTemplate` + `compatibleRowVariant`), keyed `byOffset` companion buckets by `cellSig`, and anchored companion field discovery on `dominantCompanionSample(companions)`.
- **Tests:** Added 29-story + 1-YC-job-row regression test in `apps/extension/src/content/extraction/table-stride/tests/stride.test.ts`.

### 5. Truncated 100-Char CSS-Module / Emotion Column Names & Collisions
- **Cause:** `infer-fields.ts` reused raw hashed CSS-module/Primer/styled-components/Emotion classes (`ResultRow__bjr5xh`, `prc-Stack-Stack-9m6DI`, `css-0bayf6v`, `Box-sc-g0xbh4-0`) inside human `label`s, and `domain/src/extraction/label-key.ts` sliced overflowing keys from index `0..100`, amputating trailing field names (`_title`, `_stargazers_url`, `_price`).
- **Fix:**
  - Created `apps/extension/src/content/extraction/clean-class-label.ts` (`cleanClassFieldStep`) and wired it in `infer-fields.ts` to strip generated hashes from field `label`s (falling back to `${tag}:${index}` when all classes are opaque hashes) while keeping DOM `selector`s intact.
  - Updated `domain/src/extraction/label-key.ts` (`compactKeyWords`) to drop middle generic `div`/`span` wrappers and preserve trailing distinguishing words within the 100-character Core limit.
- **Tests:** Added >100-char prefix-collision test in `domain/src/extraction/tests/label-key.test.ts` and CSS-module/Primer/Emotion label-cleaning test in `apps/extension/src/content/extraction/tests/infer-fields.test.ts`.

### 6. Multi-List `target_ambiguous` + Auction `next_page` + `ref` Error Leak + GitHub Modal Settle + Lab `ECONNRESET`
- **Fix:**
  - **Multi-list `target_ambiguous` (`environment-view/identity-readers.ts`):** assigned `role: "list"` to `isList` containers without an authored/implicit role (separating Bigbox `div` grid `main.s4` from child `div` cards), added static enclosing section headings (`enclosingListHeading`, excluding volatile digits/row text) and non-volatile structural container path tokens (`listStructuralSignature`) to `label` so peer `<ul role="list">` rails in `section[2]` vs `section[3]` separate decisively in Core's scorer while preserving `stableName: undefined` on unnamed lists.
  - **Auction `next_page` (`detect-pagination.ts`, `lists.ts`, `roles.ts`, `capture.ts`):** recognized `"Go to next search page"` and pagination arrows (`›`/`»`) in `PAGER_NEXT_LABEL` / `proposalAmong` (without altering numbered-priority precedence when numbered links exist), tracked `paginatedLists` in `analyzeLists`, and emitted `"next_page"` alongside `"read_list"` in `elementActions`.
  - **`ref 0:...` error leak (`actionability.ts`, `covering-layer.ts`, `own-controls.ts`, `control-ref.test.ts`):** removed raw internal client refs (`(ref 0:...)` / `[ref 0:...]`) from human-facing `Action blocked` and covering-layer error strings.
  - **GitHub modal settle (`content/actions/transition-settle.ts`):** waited via `askPageQuiet` whenever `PAGE_WORK_WATCHED_EVENT` + `PAGE_WORK_BUSY_EVENT` show active page work after the post-action animation frames even when URL did not change.
  - **Lab teardown `ECONNRESET` (`packages/test-runner/src/extension-chat-check/core-recording-proxy.ts`):** tracked active `upstream` requests, used `!incoming.complete` (never `incoming.destroyed`, which Node 22 sets true on clean stream `end`), guarded client `outgoing.once("close")` + `response.on("error")` + `.catch(...)` on async handlers, and destroyed open upstreams cleanly inside `close()`.
  - Also aligned cross-directory barrel imports in `environment-view/` (`capture.ts`, `identity-readers.ts`, `layers.ts`, `lists.ts`, `roles.ts`, `state.ts`) and `content/extraction/index.ts`.
- **Tests:** Added regression tests in `environment-view.test.ts`, `domain/src/environment/tests/core-identity-equivalence.test.ts`, `detect-pagination.test.ts`, `actionability.test.ts`, `control-ref.test.ts`, `execute.test.ts`, and `core-recording-proxy.test.ts`.

## Commands Run and Observed Results
All commands below were run after the final edit inside `C:\Users\osrs_\FluxStuff\fxwork\t1169\!FluxIQWebExtension` (unless cwd is noted):

1. `pnpm.cmd --filter @fluxiq-web-extension/extension exec node scripts/test-extension.mjs content/extraction/ content/actions/ content/environment-view/ content/evidence/ content/action-runtime/ runtime/tests/click-landing.test runtime/tests/action-runner.test runtime/tests/navigate-action.test background/connection/tests/active-page.test` -> **Exit 0 (`1619 / 1619` passed, 0 failed, 0 skipped)**
2. `pnpm.cmd --filter @fluxiq-web-extension/domain exec node scripts/test-domain.mjs src/environment/ src/extraction/` -> **Exit 0 (`90 / 90` passed, 0 failed)**
3. `pnpm.cmd --filter @fluxiq-web-extension/test-runner check` -> **Exit 0**; `pnpm.cmd --filter @fluxiq-web-extension/test-runner build` -> **Exit 0**; `node --test packages/test-runner/dist/extension-chat-check/tests/core-recording-proxy.test.js` -> **Exit 0 (`3 / 3` passed, 0 failed)**
4. `pnpm.cmd --filter @fluxiq-web-extension/extension build` -> **Exit 0** (`tsc -p tsconfig.json --noEmit` + Chrome, Firefox, and e2e-chromium builds verified)
5. `node scripts/structure-audit.mjs` -> **0 code violations**; exit 1 solely on pre-existing `[working-docs] docs/working/README.md` (explicitly ignored per brief)
6. `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:\Users\osrs_\FluxStuff\fxwork\t1169\!FluxIQWebExtension` -> **0 errors in `apps/extension` and `domain`**; exits 1 on `packages/test-runner` files (`Cannot find module 'node:http'`) because `!FluxIQ/scripts/typecheck-changed.mjs` invokes `ts.createProgram` from root `process.cwd()` without per-project `getCurrentDirectory()` while `packages/test-runner/tsconfig.json` uses `NodeNext` with non-hoisted `@types/node`. Running the exact same script from `packages/test-runner` cwd (`typecheck-changed.mjs --cwd ... -- packages/test-runner/src/extension-chat-check/core-recording-proxy.ts packages/test-runner/src/extension-chat-check/tests/core-recording-proxy.test.ts`) passed with **0 error(s) (exit 0)**, matching `pnpm --filter @fluxiq-web-extension/test-runner check`.

## Not Verified
- Live Chrome Lab runs against external sites (`Auction`, `YouTube`, `Wikipedia`, `Hacker News`, `GitHub`, `Bigbox`, `MDN`, `npm`) and full Playwright `e2e` suites were not executed (all validation above used unit/contract suites with stubbed DOM / Core identity scorer / loopback HTTP servers).
- `pnpm --filter @fluxiq-web-extension/extension check` (which includes `e2e/` checks) was not re-run after final cleanup; extension typechecking (`tsc -p tsconfig.json --noEmit`) and all 3 browser/e2e bundles were verified via `pnpm --filter @fluxiq-web-extension/extension build`.

## Open Questions / Cross-Repo Boundary Note
- **Core (`!FluxIQ`, outside owned paths / Must Not Touch) & `web-automation.wait_for_text`:** Observed in read-only inspection of `!FluxIQ/.../live-call.ts` that Core checks `if (!view.settled) return refusedLazy("environment.view_not_settled", ...)` prior to dispatching any `environment.actions` call (no unsettled opt-out exists on `web-automation.wait_for_text` in Core contracts). Our fixes resolve sticky `settled: false` deadlocks on the extension side (`ActivePage` panel-focus capture, `action-runner` landing settle/re-capture, `painted.ts` offscreen filter, `execute.ts` skipping `addressSettled()` on wait verbs), while a Core-side `wait_for_text` exemption when `!view.settled` (if desired while background assets settle) remains a Core change in `!FluxIQ`.
