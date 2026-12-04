# t1131 r3-web report

## Outcome
Partial: all 373 entries re-read at the code and given a class and a one-sentence reason in
`register-r3-web.json`; 8 real cuts fixed with regression tests (written, not all run: apps/web
vitest is held until the library build, see Not verified). Scanner clean over the 178 files named
by the list plus the new helper (own script, 0 unregistered, 0 stale).

## Counts per class (373 entries)
Before: timing 69, ui 124, wire 17, safety 55, numeric 61, rule 4, threshold 43.
After (361 remain, 10 removed because the code no longer has them, 12 added new keys):
timing 29, ui 120, wire 29, safety 59, numeric 51, threshold 71, rule 4.
Main moves: rate-limit windows timing -> safety (they are the abuse guard); performance budgets and
settings-form starting values numeric/threshold kept as threshold with a reason; page sizes of reads
that run to the end ui -> wire.

## Cuts found
1. Flow change topology (`adaptations/adaptation-queries.ts`) read only the first 100 Subflows, so a
   Flow with more looked like it had lost them in a change diff. Fixed: new
   `automation-studio/data/read-every-page.ts` reads every page (total, short page or empty page ends
   it; a failed page fails the read). Tests: `data/tests/read-every-page.test.ts`,
   `adaptations/tests/adaptation-topology-pages.test.ts` (230 Subflows).
2. Instruction scope picker (`instructions/instruction-queries.ts`, `InstructionsView.tsx`): first 100
   Subflows only. Fixed with the same helper (limit/offset removed from the call).
3. Subflow settings instruction picker (`settings/settings-queries.ts`): first 50 instructions only.
   Fixed with the helper.
4. Chat capabilities "review/accept a waiting change" and "roll back" (`catalog/adaptations.ts`,
   `catalog/versions.ts`): looked for the newest waiting change in the newest 50 only. Fixed with the
   helper (covered by the helper tests; the two functions are not exported, no separate test).
5. Thread reader (`conversation/thread/contracts.ts`): refused any turn over 8000 characters and any
   ask over 12 options or with a label over 200 / description over 600, while Core accepts 16000
   characters and 20 options, so a stored turn or ask vanished from the thread. Fixed: bounds now
   match Core. Test: `conversation/tests/turn-length.test.ts`.
6. Hierarchy children transport (`hierarchy/browser-hierarchy-transport.ts`): sliced the returned page
   to the asked size while keeping the server's cursor, which skipped entries if a page ran long.
   Fixed: every returned entry is read. Test in `hierarchy/tests/browser-hierarchy-paging.test.ts`.
7. Panel UI that cut silently: compute-control Activity (newest 50 commands) now has "Show N older
   commands"; production-runner console (newest 500 log rows) now adds 500 older entries per press;
   JsonViewer preview now has "Show everything". Test: `programs/components/data/tests/JsonViewer-preview.test.tsx`
   (the other two have no test, see Not verified).
8. Chat attach menu (`ui-components/chat/attachment`): offered 10 recordings out of the newest 100 of the
   whole domain. Fixed: reads page after page to the end (stops on a short page or a page with nothing
   new), shows newest 10 and "Show N older recordings". Tests in `attachable-recordings.test.ts`,
   `recording-attachment.test.ts`. `MAX_ATTACHABLE` export removed (no other user).

## Commands run and observed results
- Own scanner script (`r3web-check.mjs` in scratchpad, uses the rule's `scanBounds`) over 178 files
  against register + fragment: `files 178 problems 0`.
- ui-components `npx vitest run src/chat/attachment src/chat/stream/tests src/chat/stream/step/tests/messages.test.ts`: first run 82 passed, 1 failed (my old "at most ten" test, fixed to the new rule); `npx vitest run src/chat/attachment` rerun: 2 files, 8 tests passed.
- sdk, websocket, cloud, contracts: no source edits (classification only), no tests run.

## Not verified
- apps/web tests were not run (library build is older than source and must not be rebuilt now).
  Commands for the supervisor, from `apps/web` after the build:
  `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/features/automation-studio/data src/features/automation-studio/adaptations src/features/automation-studio/conversation src/features/automation-studio/hierarchy/tests src/features/automation-studio/instructions src/features/automation-studio/settings src/features/programs/components/data src/features/programs/tests/component-contracts.test.tsx src/features/settings-page/tools/compute-control src/features/settings-page/tools/production-runner`
- No type check run (fluxiq tsc not used); `readEveryPage` is generic over `ProgramCommandTransport`
  and the catalog call sites rely on `ApiResponse<Record<string, T[]>>`; a type error there would show
  in apps/web tsc.
- No tests for the compute-control "older commands" and production-runner "older entries" buttons.

## Needs (others' files)
- `ui-components/chat/stream/step/messages.ts` / `stream-items.ts`: the chat keeps only the newest 1000
  step messages (`CHAT_STEP_MESSAGE_LIMIT`, positional `limit` used by ~100 tests). Making it optional
  is a wide test edit; classified `ui` with the caveat that Core's activity window is smaller.
- `deferred-audit-sink.ts` drops the oldest audit record past 1000 while the store is not open; the
  count is kept but nothing reads it. Surfacing `droppedRecords` is a server change.
- `append-audit-line.ts` keeps one rotated file, so audit lines older than two files are deleted.

## Least sure (10)
1. `problem-model.ts` MAX_PROBLEM_INPUTS_SCANNED / MAX_NORMALIZED_PROBLEMS (ui): the list states how
   many it shows, but problems past the cap are not reachable.
2. `stream-items.ts` CHAT_STEP_MESSAGE_LIMIT (ui), see Needs.
3. `deferred-audit-sink.ts` DEFAULT_MAX_PENDING (safety): drops audit records.
4. `append-audit-line.ts` DEFAULT_AUDIT_MAX_BYTES (safety): deletes old audit lines.
5. `GlobalAlertViewport.tsx` slice 4 (ui): a fifth alert pushes the oldest off before its time.
6. `draft-store.ts` / `instruction-draft-repository.ts` max storage chars (safety): an over-size draft
   loses its local backup (instruction draft deletes any earlier backup).
7. `flow-graph-diff/parse.ts` MAX_ENTRIES (wire): Core counts entries past 50 instead of listing them.
8. `workspace-manager.ts` MAX_OPEN_ATTEMPTS (rule): five evictions in a row fail the open.
9. `viewport-store.ts` maxRenderedNodes/Edges (ui): relies on the "capped" flag reaching the person.
10. `BlankFlowAuthoringPanel` / improvement instruction max 4000 (wire): mirrors Core, but the text box
    silently stops a long paste.
