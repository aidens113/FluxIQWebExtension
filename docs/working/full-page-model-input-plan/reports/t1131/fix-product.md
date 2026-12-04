# t1131 fix-product

## Outcome

Partial: 12 of the 15 bounds are gone, plus one reviewed-as-safe bound and two unregistered inline counts of the same kind. Three extraction constants are gone from everything I own but stay exported, because their last readers are in another lane's paths.

## What changed and why

| Bound | What replaced it | Test |
| --- | --- | --- |
| `AUTOMATION_RUN_LIST_LIMIT` | The relay pages `list-flow-runs` (100 a page, `RUN_PAGE_SIZE`, a request page size, not a total) until every listed Flow's newest run is seen or the runs end. It answers each Flow's newest run only. A page that fails fails the list. | automation-relay.test: a Flow whose last run is 451st; early stop; never-run Flow; failed page |
| `RECORDING_LOG_LIMIT` | The recording owns the log: opens when it starts, closes when it stops or is refused, stays for review until the next starts. Outside a recording entries go to the recent list only, so the log cannot grow without end. | activity-log.test (600 steps, remove step 1; ownership), active-recording.test (wiring) |
| `RECORDED_STEP_INDEX_LIMIT` | The index holds one recording; another recording's first step clears it. | recorded-steps.test |
| `MAX_EXPLANATORY_ACTIONS` | Kept for the whole recording; `endRecording()` at stop (after the flush) and at refusal. Not dropped on tab removal: a debounced navigation of a closed tab still needs its history. | navigation-recorder.test (100 later actions) |
| `ACTIVE_RUN_LIMIT` | Stop follows `nextCursor` to the end, then lists again until no running run is unreached (Core ends a listing early when the cursor's run ended). A repeated cursor ends a listing. | run-control.test (130 runs, one started meanwhile) |
| `TRACED_COMMAND_LIMIT` | Held from `begin` to `end` of its command (`handleCommand` try/finally). What never became a command goes when the connection closes. One still running keeps its mark across a close, since its queued result is owed its trace. | traced-commands.test (400), server-command-channel.test |
| `ROW_LIMIT` | Every Flow is a row; the tab already scrolls and searches. | rows.test |
| `MAX_EVENT_QUEUE_SIZE` | `outbox/outbox.ts` builds the queue with the byte budget as its only bound (see Open questions). Loss stays declared. | outbox/store.test (1,100 kept and delivered; byte-budget loss declared) |
| state-diff `MAX_ITEMS`, `MAX_REPLACED` | Removed. | places.test (3,001 items), value-witness.test (300) |
| `REMEMBERED_SNAPSHOTS` | New `domain/src/runtime/state-refs/`: a value is held by Core's own state ref object (`WeakMap`; found by `stateRef` through a weak index). Places are let go when their attempt was diffed and another begins, unless Core offers that page on. If an offered page's places are gone the page is read again. | state-refs.test (with a real GC), host-runtime-places.test: 80 steps through Core's real executor, and a step with 20 others inside it |
| target places `limit` | Held by the state ref, with its attempts, so a place lasts as long as the run holds its refs. | identity/tests/places.test (200 later; released by GC when the run lets go) |
| `REMEMBERED_ATTEMPTS` | `attemptId` to the run's own ref, weakly; the location is read off it. `begin(attemptId)` clears an earlier run's place. | host-runtime-reacquire.test (100 later steps; an earlier run's place not used) |
| `EXTRACT_MAX_PAGES` (domain half) | Clamp and schema maximum removed; the authored count arrives whole. `webAutomationExtractListTimeoutMs` is held to the longest timer delay, or a huge count would fire at once. | gateway-command-parameters, schemas, list-timeout tests |
| `KEPT_VALUES_MOST` (domain half) | The reader takes every value. Core fits them to the token allowance (`repeat-guard/narrowed-nothing.ts`, `modelViewFirst`), so the domain adds none. | kept-values.test (400) |

Also removed (same class, not in the brief):
- `panel/shell/run-follow.ts` `REMEMBERED`: I disagree with "safe". After 64 other runs, a later event of a run already decided pulled the person back to Chat, against the file's own "once per run". Now a Set owned by the mounted panel. Test in run-follow.test.
- `runtime/runtime-repeat/memo.ts`: unnamed `32` captures and `256` tokens, which the rule's scan did not see. Captures follow the attempt as above; tokens are a salted SHA-256, so there is no table. Tests in host-runtime-repeat.test.

Why attempt-owned, not run-owned, for pages: nothing in Core tells the host a run ended (`buildEnded` carries no run, `automationStudioLlmAtRunEnd` is `outside` in a zero-call replay), and holding every whole page for a run is unbounded heap. Every page an undiffed attempt needs is kept, and no count applies.

### Reviewed-as-safe, verdicts

- `page-work/requests.ts` WAITING_FETCHES_MAX: agree, `safety`. Page-controlled; a forgotten fetch only stays outstanding until the tracker's horizon.
- `request-starts.ts` RECORDS_MAX: agree, `safety`. A forgotten cause counts as the press's, the cautious side.
- `remembered-scopes.ts`: agree. Eviction re-uploads; Core keeps one copy.
- `run-follow.ts`: disagree, removed (above).

### Security-relevant bounds

Only the offline queue. The count went; the byte budget (four fifths of session storage) stays and bounds count too, since every entry has bytes. Commands refused as unreadable leave a trace mark until the connection closes, where the count dropped it at 256: only the paired Core can send them, each is a small id, and the frame limit and the close bound them.

## Blocked (other lane's paths), exact lines

- `WEB_AUTOMATION_EXTRACT_MAX_PAGES`: `apps/extension/src/content/extraction/pagination.ts:34,67` (the live clamp), `content/actions/extract/list.ts:7,315`, `content/extraction/detect-pagination.ts:45` (comment), `domain/src/runtime/llm-evidence/structure/packet.ts:132,624`, and tests `content/actions/tests/extract-list-paging-account.test.ts`, `content/extraction/tests/pagination.test.ts`, `llm-evidence/structure/tests/detect.test.ts`. Until then a content-script follow still stops at 50.
- `WEB_AUTOMATION_EXTRACT_CONDITION_KEPT_VALUES_MOST`: `content/extraction/item-filter.ts:70,74,167`.
- `WEB_AUTOMATION_EXTRACT_MAX_ITEMS`: no product reader; only `content/extraction/tests/list-reader/tests/reader.test.ts:11,735,766-785`. Comments in `apps/scenario-lab/src/scenarios/data-table/{inventory.ts:26,scenario.ts:46}` name it.

Each is registered `owned` in register-fix-product.json.

## Commands run and observed results

- `EXTENSION_TEST_BUILD_LABEL=t1131-fix-product node scripts/test-extension.mjs background/connection/tests background/connection/outbox background/connection/active-recording background/tests/ background/automation-relay background/panel/fluxnode-run background/trace-capture panel/automations/tests panel/shell/tests` -> `# tests 739 # pass 739 # fail 0`. After the later test edits: `background/connection/active-recording` -> 35 pass; `connection/tests/server-command-channel` -> 25 pass.
- `DOMAIN_TEST_BUILD_LABEL=t1131-fix-product node domain/scripts/test-domain.mjs runtime/state-refs runtime/state-diff runtime/target-reacquire runtime/tests/ runtime/runtime-repeat actions/ client/tests output-nodes/ tests/web-panel` -> `# tests 884 # pass 884 # fail 0`. After later test edits: the changed directories -> `# tests 241 # pass 241`, then `host-runtime-places` -> 7 pass.
- `pnpm --filter @fluxiq-web-extension/domain check` -> exit 1, only because Core's dist is stale: `FluxIQ Core's build ... is not current with its source. Stale: ... sdk:build, fluxiq:build, client-gateway-websocket:build, ui-components:build`. Its two compilers run directly: `tsc -p tsconfig.json --noEmit` -> exit 0; `tsc -p tsconfig.test.json --noEmit` -> exit 0.
- `node scripts/check-extension.mjs` (apps/extension; what `check` runs after the Core-build gate) -> exit 0, no output: both tsc projects and the browser bundle check. Two earlier tries: one type error in server-command-channel.test.ts (fixed), and a 580 s shell timeout while the machine was loaded.
- `node scripts/structure-audit.mjs --rule bounds-register` -> for my paths: 14 "stale" entries (the removed keys), `MAX_TIMER_DELAY_MS` unregistered, and the 2 kept `cuts` (`MAX_PAGES`, `KEPT_VALUES_MOST`), all answered by register-fix-product.json. `MAX_ITEMS` in request.ts is registered `numeric` and does not fail.
- `node scripts/structure-audit.mjs` -> the five failures outside bounds-register are all in `packages/test-runner` (fix-lab's).

## Not verified

- No browser, live or Lab run. Nothing was run against a rebuilt Core dist.
- Memory use was not measured. Two runs at once on one host: an attempt beginning in one run lets go of the other's already diffed pages. That run re-reads its next page and, in that window, its repeat observer reads `missing` (it abstains). The browser lease is capacity 1.
- Two runs of one Flow at once share attempt ids, so `source-places` answers the later one, as before. Core would have to pass a run or a ref in `sourceAttempt`.

## Open questions or contradictions

- Core `packages/client-gateway-websocket/src/outbox/outbox.ts` `DEFAULT_LIMIT = 1_000` applies to every client that passes no `limit`, and the SDK package is not in Core's bounds-register paths. The extension passes `Number.MAX_SAFE_INTEGER` until Core makes the count optional.
- Core `candidate-trial/landed-acts.ts` `MAX_ITEMS = 2_000` (lines 229, 270, 298, 351) is still there: the domain now sends whole lists, which Core still refuses past 2,000.
- `runtime-repeat/target.ts:35` refuses an identity over 65,536 characters inline; with digest tokens it is no longer needed. Not touched.
- Docs to update (not mine): `docs/architecture/element-identity.md:501` ("last 64 attempts"), `extension-client.md:452` ("at most 1,000 entries"), `page-evidence.md:520` ("last few snapshots").
- `packages/test-contracts` `SCENARIO_EXTRACT_MAX_PAGES` mirrored the domain's 50 (fix-lab's).
