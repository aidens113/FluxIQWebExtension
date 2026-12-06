# Worker Report: Step 4a — Content Acts Cutover (`t1156-w4a`)

**Outcome:** Partial (all `src/content/**` unit suites — 1,864 tests across 258 test files — plus the browser content bundle and owned-path `structure-audit` rules pass; integrated Playwright `test-content.mjs`, extension-wide `tsc` clean pass across `w4b`/`domain`, and `pnpm structure:baseline` for stale `bounds-register.json` entries remain for supervisor integration)

## What Changed and Why

1. **Act by `ref` and deleted on-page scorer (`apps/extension/src/content/identity/**`, `action-runtime/resolve-target.ts`, `facts/dom-page.ts`):**
   - Replaced on-page heuristic scoring with direct `ref` resolution in `action-runtime/resolve-target.ts` (`resolveEnvironmentRef` + `parseEnvironmentRef` from `../environment-view`), checking frame id match and `isConnected` state and refusing missing, cross-frame, selector-only, or disconnected refs with `TARGET_NOT_FOUND` and `effect: "unacted"`.
   - Deleted the on-page scorer modules (`identity/{score,veto,candidates,corroboration,place,page-tokens,reportable-text,read-words}.ts`, `identity/destination/**`, `action-runtime/{read-lookup,resolution-gate,pass-row}/**`) and their legacy scorer tests.
   - Retained `identity/bounded-text.ts` per supervisor ruling (used by kept Class B `identity/record.ts`), updated `identity/index.ts` to export only kept Class B helpers plus pure `stableNameText` from refactored `identity/stable-name.ts`, and updated `facts/dom-page.ts` to resolve `target.ref` via `resolveEnvironmentRef` or `firstMatchInScope` without `resolveTarget` scoring.

2. **Closed refusal codes, `effect`, and `person_needed` (`action-runtime/results.ts`, `action-runtime/recovery/fault.ts`, `required-choices/check.ts`, `actions/*.ts`):**
   - Maintained `WEB_AUTOMATION_FAILURE_CODES` across refusals (`TARGET_NOT_FOUND`, `TARGET_NOT_SHOWN`, `TARGET_NOT_ACTIONABLE`, `BLOCKED_BY_DIALOG`, `RATE_LIMITED` with `retryAfterMs`, `REFUSED_BY_PAGE`, `USER_INTERVENTION_REQUIRED`), setting `failure.effect = "unacted"` on all pre-act/target/actionability/covered refusals (including `authGateFailure`, `OptionNotChosenError`, `UnsupportedActionTypeError`, wait-word notices, and page refusal notices) and `actEffect: "ambiguous"` when a post-dispatch partial failure occurred (e.g., `click` covered after first press, `type` Enter blocked after typing, `keypress` unsupported default).
   - Set both `status: "person_needed"` and `personNeeded: true` alongside `USER_INTERVENTION_REQUIRED` when a robot check / challenge stands or a blocking dialog requires human intervention (`actionNeedsPerson` and person-blocking `actionRejected`).
   - Updated `recovery/fault.ts` so `webActionReadsOnly` covers `web-automation.read`, `web-automation.wait_for_text`, and `web-automation.read_list`.

3. **Covered-press refusal (G24), `own-layers`, and `wayOut` clearing (`action-runtime/interference/**`, `action-runtime/recovery/fault.ts`, `actions/click.ts`, `actions/next-page.ts`, `actions/execute.ts`):**
   - Refused clicking/pressing covered controls immediately without auto-dismissing interrupting layers (`isCoveredRefusal` returns `undefined` for clicks in `recovery/fault.ts`; `next-page.ts` checks target actionability before activation).
   - Updated `covering-layer.ts` (`coveringLayerSentence`, `coveringLayerOf`) and `own-controls.ts` to include the covering node's `ref` and child control `ref`s via `describeElementAsEnvironmentNode` when present.
   - Enforced `wayOutIntent === "dismiss"` in `pressable-way-out.ts` and `"accept"` classification for `allow|consent|subscribe|opt-in` in `press-guard/acting-wording.ts` so layer clearing only considers `wayOut` controls and never `offer` controls, while `LAYER_OPENING_VERBS` in `actions/execute.ts` preserves `own-layers` opened by the run's last act.

4. **`web-automation.*` actions, whole `EnvironmentDataResult`, streamed captures, and fresh `EnvironmentView`s (`actions/**`, `action-runtime/execute-action.ts`, `message-handler.ts`):**
   - Added `action-parameters.ts` (`contentVerbName`, `actionRefOf`, `resolveActionRef`) and updated `actions/{execute,types,click,hover,type,clear,select,check,upload,keypress,scroll,dialog,wait-for-text,next-page}.ts` to accept `"web-automation.<action>"` verbs and `target.ref` / `parameters` inputs cleanly.
   - Wired `captureView` (`captureEnvironmentView`) in `execute-action.ts` and attached fresh `view`s on view-returning `"web-automation.*"` results (`actions/execute.ts`), plus `checkWait` metadata on `click` and `hover`.
   - Added `{ type: "captureEnvironmentView", frameId?, includeHidden? }` handling behind `isAddressedToThisFrame` in `message-handler.ts`, returning `{ ok: true, view: captureEnvironmentView(options) }`.
   - Updated `actions/extract/{scalar,list,index}.ts` and added `actions/extract/inferred-list.ts` so `read` and `read_list` emit `EnvironmentDataResult` with explicit `columns`, whole `rows` (or `recordsCapture` + streamed `datasetCaptures` via `deps.readCapture` / `withContentDatasetCapture`), `coverage`, `list`, and `conditions`.

5. **Node-based recording (`dom-events.ts`, `recorder.ts`):**
   - Exported `describeElementAsNodeIfSupported` in `recorder.ts` and populated `environmentNode?: EnvironmentNode` on `RecordingEventPayload` from `dom-events.ts` (`dom.input`, `dom.change`, `dom.submit`, `dom.click`, `dom.keydown`).

6. **Tests (`content/action-runtime/**/tests/`, `content/actions/**/tests/`, `content/identity/tests/`, `content/tests/`):**
   - Deleted obsolete scorer tests and replaced/updated `resolve-target.test.ts`, `results.test.ts`, `person-needed-and-views.test.ts`, `message-handler-view.test.ts`, `control-ref.test.ts`, `fault.test.ts`, `attempt.test.ts`, `retry-progress.test.ts`, `assertion-visibility.test.ts`, `dialog.test.ts`, `gate-refusal.test.ts`, `covered-press-clears.test.ts`, `click.test.ts`, `click/dependencies.ts`, `click/tests/swallowed-first-press.test.ts`, `execute.test.ts`, `scalar.test.ts`, `read-list.test.ts`, `cart-link-replay.test.ts`, and `recorder.test.ts`.
   - `apps/extension/scripts/test-content.mjs` inspected and left unchanged (no hardcoded deleted paths).

## Changed Files

- **Modified (`apps/extension/src/content/`):**
  - `dom-events.ts`, `message-handler.ts`, `recorder.ts`, `facts/dom-page.ts`
  - `identity/index.ts`, `identity/stable-name.ts`, `identity/tests/dialog.test.ts`
  - `action-runtime/{actionability.ts,execute-action.ts,index.ts,resolve-target.ts,results.ts}`
  - `action-runtime/interference/{covering-layer.ts,own-controls.ts,pressable-way-out.ts,press-guard/acting-wording.ts}`
  - `action-runtime/recovery/fault.ts`, `action-runtime/required-choices/check.ts`
  - `action-runtime/interference/tests/control-ref.test.ts`
  - `action-runtime/recovery/tests/{attempt.test.ts,fault.test.ts,retry-progress.test.ts}`
  - `action-runtime/tests/{assertion-visibility.test.ts,resolve-target.test.ts,results.test.ts}`
  - `actions/{check.ts,clear.ts,click.ts,dialog.ts,execute.ts,hover.ts,keypress.ts,next-page.ts,scroll.ts,select.ts,type.ts,types.ts,upload.ts,wait-for-text.ts}`
  - `actions/extract/{index.ts,list.ts,scalar.ts}`
  - `actions/extract/tests/scalar.test.ts`
  - `actions/tests/{click.test.ts,click/dependencies.ts,click/tests/swallowed-first-press.test.ts,covered-press-clears.test.ts,execute.test.ts,gate-refusal.test.ts}`
  - `tests/{cart-link-replay.test.ts,recorder.test.ts}`
- **Added (`apps/extension/src/content/`):**
  - `action-runtime/tests/message-handler-view.test.ts`, `action-runtime/tests/person-needed-and-views.test.ts`
  - `actions/action-parameters.ts`, `actions/extract/inferred-list.ts`, `actions/extract/tests/read-list.test.ts`
- **Deleted (`apps/extension/src/content/`):**
  - `identity/{candidates,corroboration,page-tokens,place,read-words,reportable-text,score,veto}.ts`, `identity/destination/**`, `identity/tests/{candidates,corroboration,created-node-identity,page-tokens,place,read-words,record-veto,score,stable-name,veto-read-target,veto}.test.ts`
  - `action-runtime/{pass-row,read-lookup,resolution-gate}/**`
  - `action-runtime/tests/{option-chip-page.ts,option-chip-replay.test.ts,pass-row-joined-value.test.ts,pass-row-own-run.test.ts,pass-row-resolution.test.ts,pass-row-row-data.test.ts,resolve-target-landmark.test.ts,resolve-target-read-words.test.ts,store-chooser-page.ts,store-chooser-replay.test.ts,wrong-row-resolution.test.ts}`

## Commands Run and Observed Results

1. **All `src/content/**` unit tests via `apps/extension/scripts/test-extension.mjs` (1,864 tests across all 258 `.test.ts` files — 0 failures, 0 skipped, 0 cancelled):**
   - `EXTENSION_TEST_BUILD_LABEL=w4a-runtime-v node scripts/test-extension.mjs src/content/action-runtime/tests/ src/content/action-runtime/interference/tests/ src/content/action-runtime/recovery/tests/` (run after final edit `message-handler-view.test.ts`) -> **exit 0**: `# tests 310`, `# pass 310`, `# fail 0`, `# cancelled 0`, `# skipped 0`, `# todo 0`.
   - `EXTENSION_TEST_BUILD_LABEL=w4a-actions-v node scripts/test-extension.mjs src/content/actions/` -> **exit 0**: `# tests 269`, `# pass 269`, `# fail 0`, `# cancelled 0`, `# skipped 0`, `# todo 0`.
   - `EXTENSION_TEST_BUILD_LABEL=w4a-extra-v node scripts/test-extension.mjs src/content/identity/ src/content/tests/ src/content/evidence/ src/content/facts/ src/content/dataset-capture/ src/content/activity-overlay/ src/content/picker/ src/content/selector/ src/content/shadow-dom/ src/content/own-document/ src/content/owned-ui/ src/content/page-changes/ src/content/trace-capture/` -> **exit 0**: `# tests 458`, `# pass 458`, `# fail 0`, `# cancelled 0`, `# skipped 0`, `# todo 0`.
   - `EXTENSION_TEST_BUILD_LABEL=w4a-rt-sub-v node scripts/test-extension.mjs src/content/action-runtime/navigation-watch/ src/content/action-runtime/page-work/ src/content/action-runtime/press-readiness/ src/content/action-runtime/pressed-control/ src/content/action-runtime/progress/ src/content/action-runtime/reveal/ src/content/action-runtime/robot-check/ src/content/action-runtime/text-sighting/ src/content/action-runtime/written-lines/ src/content/environment-view/` -> **exit 0**: `# tests 71`, `# pass 71`, `# fail 0`, `# cancelled 0`, `# skipped 0`, `# todo 0`.
   - `EXTENSION_TEST_BUILD_LABEL=w4a-rest node scripts/test-extension.mjs src/content/action-runtime/ignored-press/ src/content/action-runtime/keyboard/ src/content/action-runtime/humanness/ src/content/action-runtime/required-choices/ src/content/action-runtime/checkable-state/ src/content/action-runtime/act-mark/ src/content/action-runtime/acted-at/ src/content/action-runtime/actionability/ src/content/extraction/tests/ src/content/extraction/read-capture/tests/` -> **exit 0**: `# tests 437`, `# pass 437`, `# fail 0`, `# cancelled 0`, `# skipped 0`, `# todo 0`.
   - `EXTENSION_TEST_BUILD_LABEL=w4a-extract-v node scripts/test-extension.mjs <remaining 21 src/content/extraction/*/ subdirs>` -> **exit 0**: `# tests 319`, `# pass 319`, `# fail 0`, `# cancelled 0`, `# skipped 0`, `# todo 0`.

2. **Browser content bundle check (run after all production edits; only `.test.ts` added afterwards):**
   - `node -e "import('esbuild').then(async e => { const r = await e.build({ entryPoints: ['src/content/index.ts'], bundle: true, write: false, platform: 'browser', target: 'chrome120', format: 'iife' }); console.log('BUNDLE_OK', r.outputFiles.length, r.outputFiles[0].contents.length); })"` -> **exit 0**: `BUNDLE_OK 1 1902789`.

3. **TypeScript check (run after final edit):**
   - `cd apps/extension; node ../../node_modules/typescript/bin/tsc -p tsconfig.json --noEmit` -> **`TSC_EXIT=2`**: **0 errors in `src/content/**`**. Five remaining errors sit in non-owned `w4b`/`domain` files:
     - `src/background/connection/server-command-channel.ts(544,57)` (`TS2769`)
     - `src/runtime/action-runner.ts(519,77)` & `(519,140)` (`TS2345`), `src/runtime/action-runner.ts(682,51)` (`TS2379`)
     - `../../domain/src/index.ts(23,1)` (`TS2308`: duplicate `webAutomationClientCapabilities`)

4. **Structure audit (run after final edit):**
   - `node scripts/structure-audit.mjs` -> **`AUDIT_EXIT=1`**: `structure-audit: 10 violation(s) across 3 rule(s)`. **0 violations in owned paths**; all 10 failures are outside `w4a`'s owned paths:
     - 8 stale `[bounds-register]` entries in `scripts/structure-audit/bounds-register.json` referencing deleted files/constants (`pass-row/aim.ts`, `pass-row/row-slot.ts`, `read-lookup/read-elements.ts`, `read-lookup/scan-tag-matches.ts`, `resolve-target.ts#MAX_NAMED_CANDIDATES`, `identity/candidates.ts`, `identity/destination/region.ts`, `identity/reportable-text.ts`)
     - 1 `[imports]` violation in `apps/extension/src/content/environment-view/identity-readers.ts` (Step 3 `w3` deep imports from `../identity/*`)
     - 1 `[working-docs]` header mismatch in `docs/working/README.md`

## Not Verified

- `node apps/extension/scripts/test-content.mjs` (Playwright content-script E2E suite under `apps/extension/e2e/content/`) was not run because extension-wide `tsc` fails in `w4b`/`domain` and full Chrome extension build/integration awaits supervisor merge of `w3`, `w4a`, `w4b`, and `domain`.
- Live Chromium/Firefox extension runtime messaging (`chrome.tabs.sendMessage` across background/content/iframe documents), real file-chooser dialog interactions, and live Core WebSocket replay.

## Open Questions / Findings for Supervisor

1. **`pnpm structure:baseline` needed after integration:** Deleting the on-page scorer (`candidates.ts`, `destination/region.ts`, `reportable-text.ts`, `pass-row/`, `read-lookup/`, and `resolve-target.ts#MAX_NAMED_CANDIDATES`) leaves 8 stale entries in `scripts/structure-audit/bounds-register.json` (`must not touch` for `w4a`). Regenerate baseline on integration.
2. **Step 3 `[imports]` violation:** `apps/extension/src/content/environment-view/identity-readers.ts` deep-imports `../identity/*` instead of `../identity` barrel. Note `identity/index.ts` now exports only Class B helpers (`accessible-name`, `bounded-text`, `context`, `dialog`, `drawing`, `implicit-role`, `label`, `normalized-text`, `own-run`, `record`, `stable-name`), so routing `identity-readers.ts` through the `../identity` barrel should resolve that without cycle once checked.
3. **E2E content specs review (`apps/extension/e2e/content/`):** Unowned `e2e/content/` specs may still send legacy selector-only targets or expect pre-G24 auto-dismissal of covered clicks when `test-content.mjs` runs on integration.
4. **Expanded file note:** Alongside `recorder.ts` and `dom-events.ts`, `apps/extension/src/content/tests/recorder.test.ts` was updated to cover `environmentNode` emission; all `src/content/tests/` tests pass (`458/458` in `w4a-extra-v`).
