# r2-sdk report (t1131 round 2)

## Outcome
Done, with two gaps named under "Not verified" (apps/web tests could not start; finding 21 is bounded by Core giving the host no run id or run end).

## What changed and why (per finding)

### Finding 6 and the lead's decision 5 (Core `packages/sdk`)
Fixed.
- `execute-run.ts`: `executeRun` gives `followRun` its own signal. The program's abort sends the run's stop request at once and gives it `STOP_GRACE_MS` (750 ms, class timing); if the run's `ended` event has not come by then the follow is ended with an `SdkError("aborted")` whose hint says to read the run with `getRun`. The caller is never held past that grace by an unreachable server. A run that ends within the grace still returns its `stopped` outcome as before.
- `follow-run.ts`: a new `onUnreachable` callback (public vocabulary: `RunOptions` and `FollowOptions`, type `UnreachableNotice { unreachableMs, nextTryMs, failures, reason }`) is called on every wait while the server cannot be reached; `unreachableMs` counts from the first failure of the current streak. The abort listener of each wait is removed when the timer fires (before, one was left per reconnect). A reconnect continues after the last event seen (`Last-Event-ID` and `after`), unchanged and now tested.
- `stream_lost`: its only producer was `endedResult` in `fluxiq.ts`, which `followRun` can no longer reach (it ends only with `ended` or throws), so the code is removed from `sdk-error.ts`, `docs/fluxnodes/reference/errors.md` and `apps/web .../run-commands.ts`; `endedResult`'s unreachable end is a `protocol` error. `aborted` and the docs now describe the abort-after-grace case. Docs: `errors.md`, `sdk-connect.md`.
- Tests: `packages/sdk/src/client/tests/execute-run-abort.test.ts` (three tests named "t1131 finding 6: ...": abort ends within a second against a dead server and the stop was sent; every wait tells the program; no listener outlives its wait) and `follow-run-reconnect.test.ts` ("a reconnect asks for the events after the last one seen, so none repeat and none are lost").

### Finding 21 (downstream `domain/src/runtime/state-refs` and host-runtime)
Fixed as far as Core's contract allows; see "Needs in others' files".
- What a ref keeps is now held by the host itself under the ref's id (`state-refs/held-memory.ts`), used by the places memo and the repeat capture memo, so it no longer depends on the collector whether Core hands back the ref or a copy of its ids.
- `attempt-life.ts` no longer lets any run's `begun` drop every diffed page of the process. Each page is released by its own attempt's end: a diffed page after `WEB_DIFFED_PAGE_HELD_MS` (5 s, many times Core's own 250 ms offer window, within which its repeat check also reads it), an offered page passes to the attempt that begins on it, a page no diff reached after `WEB_ABANDONED_PAGE_HELD_MS` (1 h, an abandoned attempt). Another run's attempts never drop a fresh page.
- The target places memo (`target-reacquire/identity/places.ts`) is left held by the ref itself (it needs run lifetime, and a strong hold without a run end would leak).
- Tests: `state-refs/tests/state-refs.test.ts` (held value survives the collector with a copy of the ref; another run beginning 50 attempts never drops this run's diffed captures), `tests/host-runtime-places.test.ts` (another run's step never lets go of the page this step ended on; a page whose attempt ended long ago is read again), `tests/host-runtime-repeat.test.ts` ("the repeat check of one run still reads its captures while another run begins attempt after attempt", with copies of the refs).

### Finding 22 (`packages/test-runner` core-pages and thread readers)
Fixed. `readCursorPages` and `readConversationTurns` keep the set of cursors (last turn ids) given in the read and throw "...the list loops" on any one seen before (same one again or a cycle). The three thread readers (`flow-lane/creation/chat/chat-thread.ts`, `flow-lane/creation/permission-point.ts`, `person-simulation/asks.ts`) used private copies of the loop; they now call `readConversationTurns`. Tests: `core-pages/tests/cursor-pages.test.ts`, `core-pages/tests/conversation-turns.test.ts`, `chat-thread.test.ts` (all "t1131 finding 22: ...").

### Finding 23 (`apps/extension/src/background/automation-relay`)
Fixed. `listAutomations` asks Core per Flow (`list-flow-runs` with `flowId`, newest first, `limit: 1`), one after another, instead of paging the project's whole run history; a Flow that never ran is one empty answer. Test: "t1131 finding 23: a Flow far behind the newest, and one that never ran, cost one read each, never the project's run history" (5,000 runs, three Flows) plus the failure passthrough test.

### Finding 17, `MAX_RUN_PROVIDER_CALLS`
Fixed. The constant, its refusal past 250 lines and its misplaced doc comment are gone from `packages/test-runner/src/existing-fluxiq-control.ts`. Test: "t1131 finding 17: a run detail with more than 250 per-call lines is read whole" (600 lines).

## Commands run and observed results
All through `heavy-slot.mjs run t1131-r2-*`.
- Core `packages/sdk`: `npx vitest run src/client` -> first run 58 pass, 2 fail (my new tests: a request the contracts refuse, and a fake-timer window too short to reach the wait ceiling; both test mistakes, fixed). Rerun of `execute-run-abort.test.ts` and `follow-run-reconnect.test.ts` -> `Test Files 2 passed, Tests 6 passed`. `npx tsc --noEmit -p .` (first run before the last test edits, and again after them) -> no output.
- Core `apps/web` `run-commands.test.ts`: not run; vitest refuses to start ("Core's library build is 45 minute(s) behind its source", the other lanes keep editing Core). The only change there is removing the `stream_lost` alternative from one condition.
- Downstream domain: `DOMAIN_TEST_BUILD_LABEL=t1131-r2-sdk node domain/scripts/test-domain.mjs runtime/state-refs runtime/state-diff runtime/target-reacquire runtime/tests/ runtime/runtime-repeat` -> first run `# tests 271 # pass 270 # fail 1` (the old repeat test that asserted another run's step drops a page; rewritten to the new rule), rerun `# tests 271 # pass 271 # fail 0`. `tsc -p tsconfig.json --noEmit` and `tsc -p tsconfig.test.json --noEmit` in `domain` -> no output.
- Extension: `EXTENSION_TEST_BUILD_LABEL=t1131-r2-sdk node scripts/test-extension.mjs background/automation-relay` -> `# tests 31 # pass 31 # fail 0`. `node scripts/check-extension.mjs` -> errors only in `src/background/activity/work-story.ts`, `src/panel/chat/transport/tests/story-hold.test.ts`, `src/shared/activity/story-part.ts` (Core's stale `fluxiq/ui` build lacks `UnitHistoryRow`; not my files, none in automation-relay).
- test-runner: `npx tsc -p tsconfig.json` -> no output; `node --test dist/core-pages/tests/*.test.js dist/flow-lane/creation/chat/tests/chat-thread.test.js dist/tests/existing-fluxiq-control.test.js dist/flow-lane/creation/tests/*permission*.test.js dist/person-simulation/tests/*.test.js` -> `# tests 84 # pass 84 # fail 0` (an earlier run had one failure: the old `tooMany` case asserting the 250-line refusal; removed).

## Not verified
- `apps/web` `run-commands.test.ts` and `pnpm check` for apps/web (stale Core build gate above); the `stream_lost` removal there is one token.
- Nothing ran against a real server or browser: the abort grace is proven against a dead fake transport with fake timers, not a live engine; the 750 ms grace is also a trade (a healthy server whose stop takes longer than the grace gives the caller an `aborted` error with the `getRun` hint instead of the `stopped` outcome).
- Finding 21: no live concurrent-run check; the two-run proof drives the host runtime directly.
- The three other cursor loops outside my owned files (see below) were not changed.

## Needs in others' files
- Finding 21, the proper fix: Core's `AutomationStudioHostRuntimeActionContext` (`packages/fluxiq/src/runtime/automation-host/boundary.ts`) carries only `attemptId`, not a run id, and nothing tells the host a run ended (Core's `automationStudioLlmAtRunEnd` is internal, not exported by `fluxiq/automation`, and `outside` in a zero-call replay). If Core adds `runId` to that context (set in `engine/automation/host-state/capture.ts`, `inspectStateDiff`'s input and the repeat observation input) and a run-end hook on the host boundary, the host can hold each run's pages and places strongly in one life object per run and release them at its end; `attempt-life.ts` is then replaced by that. Until then the release is per attempt and by Core's offer window (documented in `attempt-life.ts`). The target places memo (`target-reacquire/identity/places.ts`) still lives with the ref (run lifetime needs the same run end).
- Finding 22, same class, other lane's file: `packages/test-runner/src/flow-lane/run-datasets.ts` lines 154-171 (`next === cursor` ends the dataset read silently; should keep a set and throw "the list loops" as `readCursorPages` does).
- Registers: `register-r2-sdk.json` (this folder) adds `STOP_GRACE_MS` (Core `packages/sdk/src/client/execute-run.ts`, timing), `WEB_DIFFED_PAGE_HELD_MS` and `WEB_ABANDONED_PAGE_HELD_MS` (timing), reclassifies the `limit` reason in automation-relay.ts, and removes `MAX_RUN_PROVIDER_CALLS`. The Core entry's path is the Core repository's.
