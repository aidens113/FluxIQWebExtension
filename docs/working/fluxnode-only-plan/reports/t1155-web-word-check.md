# t1155 WE-7 follow-up: neutral words & mechanical web-word guard

## Outcome
Done. All owned model-facing and user-facing web words cleaned, mechanical AST web-word guard added and verified (both failing on an injected web word and passing clean), Core `typecheck-changed` clean, all owned changed-directory `parallel` + `real-sql` tests pass, and `.structure-baseline.json` lowered by 4 removed `web-domain-wording` entries (0 raised).

Four out-of-owned-path test files in Core still assert the old prose strings and need a 1-2 line update by the lead (listed under "Open questions or contradictions found" below).

## What changed and why
All edits are in Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1155/!FluxIQ` (branch `task/t1155-t1154`). Data field names, event kinds, and API identifiers were left untouched.

1. **View guidance (`address` -> `location`)**:
   - `packages/fluxiq/src/runtime/llm/provider-task/request-messages.ts`: replaced `"address"` in `FLOW_START_LOCATION_NOTE` with `"location"` (`"first go to the location of the view you are shown"`, `"go straight to the location where the work begins, deeper in the same environment: once you have seen that location is stable"`). No system prompt pin moved (`system-prompt.test.ts` passed 45/45 without updating `system-prompt-pins.json`).
2. **User-facing refusal wording (`page` -> `view`)**:
   - `packages/fluxiq/src/ui/activity-action/refusal-words.ts`: replaced `"page"` with `"view"` in `changes_nothing` (`"on this same view"`), `act_on_a_read` (`"reads the view"`), and `strands_a_step` (`"gets to the view a later step needs"`).
   - `packages/fluxiq/src/ui/activity-action/tests/refusal.test.ts`: extended refusal-word invariant test to cover `resent` and assert no web-domain words appear in `ACTIVITY_ACTION_REFUSAL_WORDS`.
3. **List-coverage and provenance prose (`page`/`pager` -> `part`/`next-part control`)**:
   - `packages/fluxiq/src/framework/automation-service/service/answer-first/result/change-line.ts`: `"had read no page"` -> `"had read no part"`, `"has read no page yet"` -> `"has read no part yet"`, `"so its pages are"` -> `"so its parts are"`.
   - `packages/fluxiq/src/framework/automation-service/service/answer-first/result/empty-refusal.ts`: `"has read no page yet"` -> `"has read no part yet"`.
   - `packages/fluxiq/src/framework/automation-service/service/answer-first/result/header.ts`: `"has read no page yet"` -> `"has read no part yet"`, `"the list shows no pager, so it holds one page"` -> `"the list shows no next-part control, so it holds one part"`, `"a page follows"` -> `"a part follows"`.
   - `packages/fluxiq/src/framework/automation-service/service/answer-first/result/statement-words.ts`: `pageCount()` returns `"1 part"` / `` `${count} parts` `` (method name preserved).
   - `packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/restore.ts`: `"Contributing page"` -> `"Contributing part"`, `"reported page metadata"` -> `"reported part metadata"`, `"Individual page rereads"` -> `"Individual part rereads"`.
   - `packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/source-state.ts`: inspected; contains no web-word prose strings (only comments and identifiers), so no edit needed.
   - Updated unit tests in owned directories:
     - `packages/fluxiq/src/framework/automation-service/service/answer-first/result/tests/{evidence-runs,header-declared,header,ledger,output-group}.test.ts`
     - `packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/tests/{list-move,list-pager,place-of,service,storage,working-rows}.test.ts`
4. **Mechanical web-word guard**:
   - Added `packages/fluxiq/src/runtime/llm/provider-task/tests/no-web-words.test.ts` (placed under `provider-task/tests/` rather than `runtime/llm/tests/` because `runtime/llm/tests/` is already at `structure-audit.mjs`'s 25-file `[directory-files]` limit — see below).
   - Parses every non-test `.ts` file under `runtime/llm`, `runtime/answer-first`, and `framework/automation-service/service/answer-first` with TypeScript's AST, scanning string literals, concatenated strings, and template expressions (rendering interpolations as `_` so `` `${count} pages` `` is caught) while skipping comments, imports, type literals, property names, case/equality literals, single-token identifiers, and `new *Error(...)` developer exceptions.
   - Fails on web-domain words (`page/pages`, `site/sites`, `website`, `webpage`, `browser`, `tab`, `url`, `dom`, `selector`, `click/clicks/clicked/clicking`, `scroll/scrolls/scrolled/scrolling`, `html`, `link/links/hyperlink`, `pager`, `iframe`, `xpath`) with narrow file-scoped allowlists only for the library-book `"at most 300 pages"` example in `runtime/llm/diagnosis-instructions.ts` and `scope.sites` wording in `caller/{replay-scope,scope-gate}.ts`.
5. **Structure-audit baseline lowered**:
   - `.structure-baseline.json`: regenerated with `pnpm.cmd structure:baseline`; removed 4 `web-domain-wording` entries (1 in `result/header.ts`, 3 in `ui/activity-action/refusal-words.ts`), 0 raised, 0 added (1138 -> 1134).

## Commands run and observed results
All commands ran against Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1155/!FluxIQ`.

- `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1155-typecheck-final --need-gb 4 -- node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1155/!FluxIQ`
  -> exit 0: `typecheck-changed: 20 file(s) in 1 project(s), 0 error(s), 14.2 s`
- `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1155-vitest --need-gb 4 -- node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/runtime/llm/provider-task src/runtime/llm/tests/no-web-words.test.ts src/runtime/llm/deepseek/tests/system-prompt.test.ts src/ui/activity-action src/framework/automation-service/service/answer-first/result src/framework/automation-service/service/answer-first/result-feed` (from `packages/fluxiq`)
  -> exit 0: `parallel` 61 files / 608 tests passed; `real-sql` 3 files / 10 tests passed (`[vitest-groups] all groups passed: parallel, real-sql`).
- Negative verification (temporarily appended `"Temporary click test."` to `FLOW_START_LOCATION_NOTE` in `request-messages.ts`):
  `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1155-negative-test --need-gb 4 -- node ../../scripts/vitest-groups.mjs --groups=parallel src/runtime/llm/provider-task/tests/no-web-words.test.ts`
  -> exit 1: failed as expected with `{ file: "runtime/llm/provider-task/request-messages.ts", line: 284, word: "click", ... }`.
- Positive re-run after reverting the temporary injection:
  `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1155-positive-test --need-gb 4 -- node ../../scripts/vitest-groups.mjs --groups=parallel src/runtime/llm/provider-task/tests/no-web-words.test.ts`
  -> exit 0: `Test Files 1 passed (1)`, `Tests 2 passed (2)`.
- `pnpm.cmd structure:baseline`
  -> exit 0: `structure-audit: baseline written: 1134 entries across 16 rules (0 lowered, 4 removed).`
- `node scripts/structure-audit.mjs` (final, after baseline update)
  -> exit 0: `structure-audit: passed (477 warning(s), 1134 baselined).`

## Not verified
- Full Core test suite outside the changed directories was not run (only the owned changed directories plus `system-prompt.test.ts`).
- The four out-of-owned-path test files listed below were identified by static search and NOT edited or run.

## Open questions or contradictions found
1. **`no-web-words.test.ts` placement (`[directory-files]` limit)**:
   `packages/fluxiq/src/runtime/llm/tests/` already contains 25 source files, which is the hard `[directory-files]` ceiling in `scripts/structure-audit.mjs`. Placing `no-web-words.test.ts` there failed `structure-audit.mjs` (`26 source files exceeds the 25-file limit`). Since I do not own other files in `runtime/llm/tests/` to group them and may not raise `.structure-baseline.json`, I placed the test at `packages/fluxiq/src/runtime/llm/provider-task/tests/no-web-words.test.ts` (within owned `provider-task/**`, beside `default-wording.test.ts`). It scans the exact same three directories (`runtime/llm`, `runtime/answer-first`, `framework/automation-service/service/answer-first`). If the lead wants it at `runtime/llm/tests/no-web-words.test.ts`, grouping two existing `runtime/llm/tests/*.test.ts` files into a feature subfolder first will free a slot.
2. **Four out-of-owned-path tests in Core (resolved by lead):**
   The lead updated all four test files (`request-body.test.ts`, `draft-save.test.ts`, `latest-read.test.ts`, `data-end-to-end.test.ts`) to the neutral `"location"` / `"part"` wording and verified `typecheck-changed.mjs` (`24 file(s), 0 error(s)`) plus `vitest-groups.mjs --groups=parallel,real-sql` across all four (`17 passed` parallel, `32 passed` real-sql; 49/49 passed).
