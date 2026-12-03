# t1131 r2-audit

## Outcome
Partial: the rule, the register, the classification and the fixes are done; two of my new test files had test-script bugs that I fixed after the one test run and could not re-run (gate queue), and the web tests could not start (stale Core build). See "Tests" and "Not verified". Part 1 (rule, mirror, counts) was written to this file before part 2 began. Part 2 classified all new findings (722 Core, 623 downstream), fixed the real cuts in files no other lane owns, and left 4 for their lanes. With my register file merged over the current registers, the rule reports exactly those 4 `cuts` in Core and none downstream (verified by running the rule over both trees with a temporary merged register, removed afterwards).

## Part 1: the rule

Files (Core `scripts/structure-audit/`, copied byte for byte downstream): `rules/bounds-register/{bounds-register.rule.mjs, scan.mjs, words.mjs, syntax.mjs, inline.mjs}`, `rules/tests/bounds-register.test.mjs` (26 tests, 12 new, named "t1131 finding 16/17: ..."). `config.mjs` `boundsRegister.paths`: Core `packages/*/src/`, `apps/*/src/`; downstream `domain/src/`, `apps/*/src/`, `packages/*/src/`.

What the rule now finds (the rule file's header states it, with the holes):
- Words: ends vocabulary attempt, retry, round, step, pass, page, window, timeout, deadline, shown, listed, recent, history (singular and plural); count, size, length only in names of constants (forms a, b). Under an ends word a literal 0, 1 or -1 is a counter and is skipped, and an object literal is not read whole (`const page = { total: 3 }`). Limit words behave as before.
- Forms f (slice 0,n / -n / n kept or returned), g (splice), h (Math.min literal), i (length/size comparisons guarding a drop, throw, break, continue, or a return inside a loop), j (function returning a bound number; found 0 times), k (Infinity / Number.MAX_SAFE_INTEGER / MAX_VALUE / POSITIVE_INFINITY given to a bound name; unregistered it fails with "Make the count optional"; registerable when it is a real measurement).
- Formatting exclusion for slices: the receiver is a call to digest, toISOString, toString(arg), randomUUID, toFixed, padStart..., or a name with a word hash, digest, hex, sha, uuid, guid, checksum, iso, etag; and slices whose result lands only in a template or a log call. JSX is skipped for every inline form.
- Holes stated in the header: names with none of the words, other calls (`clamp`, `Math.max`, `.at`, `.substring`, `take(n)`, `.length = n`, loop bounds), numbers assembled first, files outside the paths, JSX lists, a length check whose body only returns outside a loop, `.length < n`, slices that only feed a string, `{ size: 5 }` and `size = 5` parameters, `attempts: 1`.

### Counts, against an empty register (final tree state; lists `r2-bounds-core.json`, `r2-bounds-downstream.json`, entries `{path,line,key,form,words}`)
| | Core | Downstream |
|---|---|---|
| total | 1388 | 1173 |
| form a / b / c / d / e | 559 / 4 / 465 / 18 / 55 | 656 / 0 / 328 / 22 / 8 |
| form f slice / g splice / h min / i length | 110 / 1 / 57 / 104 | 124 / 0 / 13 / 16 |
| form j function / k unbounded | 0 / 15 | 0 / 6 |
| (before: forms a-d only) | 760 | 614 |

Per package, Core: packages/fluxiq 934, apps/web 328, contracts 80, ui-components 28, cloud 10, sdk 5, client-gateway-websocket 3. Downstream: test-runner 361, scenario-lab 297, extension 281, domain 182, test-contracts 35, browser-host 8, real-site-policy 4, test-evidence 4, boundary-audit 1.

Per extra word, findings only that word catches (all other words on), and my reading of them:
| word | Core | Downstream | verdict |
|---|---|---|---|
| attempt | 11 | 20 | real (retry counts, poll attempts); kept |
| retry | 14 | 23 | mostly `RETRY_AFTER_*` and pauses; kept |
| round | 2 | 0 | real (REFUSED_ROUNDS_BEFORE_SETUP); kept |
| step | 15 | 9 | about half layout offsets (`STEP_X_OFFSET`); the real ones are DEFAULT_STEPS and steps-without-progress; kept |
| pass | 6 | 1 | small; kept |
| page | 33 | 29 | page sizes (contracts pageSize, `*_PAGE`); kept |
| window | 7 | 26 | `*_WINDOW_MS` timings, PENDING_ASK_WINDOW, PERSON_TURN_WINDOW; kept |
| timeout | 34 | 209 | real timing bounds; downstream 184 of 209 are scenario-lab and test-runner fixture timeouts (noise for product cuts, one timing class each); kept |
| deadline | 6 | 11 | kept |
| shown / listed / recent / history | 4 / 1 / 1 / 0 | 1 / 4 / 0 / 2 | tiny; kept |
| count, size, length (constants) | 21 | 25 | `DEFAULT_BATCH_SIZE`, `*_LENGTH`; kept |

No word was nearly all noise, so none is left out. Two noise sources were removed instead: ends words do not make an object literal read whole (about 50 findings of `const page = {...}`), and a literal 0, 1 or -1 under an ends word is a counter (about 60 findings of `let attempt = 0`).

Acceptance: `node --test scripts/structure-audit/rules/tests/bounds-register.test.mjs` -> 26 pass, 0 fail in both trees; downstream `node scripts/check/core-mirror.mjs` -> `1 mirror set(s) match ... structure-audit (96 files).` `node scripts/structure-audit.mjs --json` on both trees (before the part 2 fixes) showed `bounds-register` failures only for the unregistered new findings; every other failing rule (directory-files, web-domain-wording, failure-as-empty, imports, statement-packing, 2 each in Core) is in files other lanes are editing.

## Part 2: classification and fixes

### Register file
`register-r2-audit.json` = `{entries, removed}`. 1,815 entries: 1,345 new findings (722 Core, 623 downstream; the Core list also covers `packages/contracts` and `sdk`), 468 rewritten reasons, 2 corrections. `removed`: 5 stale keys the rescan no longer finds (another lane's moved or deleted bounds: FLUXNODE_DEFAULT_BUDGET_USD, FLUXNODE_MIN_RETRIES, AUTOMATION_STUDIO_MAX_STEPS_WITHOUT_PROGRESS in iteration-allowance.ts, RETRY_AFTER_MAX_MS, `maxSteps` in engine/index.ts, MAX_RUN_PROVIDER_CALLS). None of my own fixes needed a removal (the bounds I removed were never registered).

Classes of the new entries. Core: ui 188, safety 184, numeric 128, timing 101, threshold 46, wire 36, owned 30, rule 6, cuts 3 (+1 correction). Downstream: timing 249, ui 169, numeric 84, owned 72, safety 44, wire 5. `unsure: true` on 190 Core and 148 downstream entries.

How they were classified: all by rules over the key, the number and the source line, with about 140 entries decided one by one by reading the file (the manual list). Callers were traced only for the entries named in the brief and for the `cuts` candidates; the rest are not caller-traced, and `unsure` marks every entry whose class depends on what a caller does. Reasons quote the key, the number or the line, so each is its own, but the generic ones (`timing`, `ui` slices, test-harness `numeric`) say "not traced to a caller". Owned paths use the lane names of classify-common.md (environment phase 2 t1134, FluxNode follow-ups t1130, the CLI lane, settings E1 t1133), each reason "owned by <lane>; apparent class <class>: ...". Part 2 was under 1,400 findings, so no directory is left unclassified.

### Reasons rewritten (finding 17)
25 groups of 7 or more copies in the current registers (Core 44, 28, 27, 22, 19, 19, 13, 12, 11, 11, 10, 8 and smaller; downstream 73, 31, 26, 24, 16, 13, 12, 10, 10, 8, 7, 7, 7 and smaller): 468 entries now read "<key> in <file>:<line> (`<the line>`): <what the number bounds>", class unchanged, owned prefix kept. This makes each reason its own by quoting its code; the "what it bounds" half is still the shared class explanation. Corrections:
- `migration-cutover.ts maxFiles`: reclassified `cuts` (unsure). `collectRecursive` stops at 50,000 files and `files.slice(0, maxFiles)` drops the rest; the caller (`inventoryAutomationStudioLegacyProject`) does not refuse, so "refuses an implausibly large folder" was false. Persistence lane.
- `AUTOMATION_STUDIO_CONVERSATION_INTERPRET_LIMITS.deadlineMs`: stays `timing`, reason corrected (it ends the asking of one message, not a run), unsure.
- Not touched, as the brief says: `AUTOMATION_STUDIO_REPEAT_NO_PROGRESS_LIMIT` (follows r2-loops), `AUTOMATION_STUDIO_MAX_NODE_RETRY_WAIT_MS` (finding 8), `RETRY_AFTER_MAX_MS` (finding 14; gone from the scan), `MAX_RUN_PROVIDER_CALLS` (gone).

### Real cuts found and fixed (test names carry the finding number)
| where | what it cut | root fix | test |
|---|---|---|---|
| programs/production-runner, background-tasks, compute-control, deployment-sync, database-manager runtimes | stored history rewritten to the newest 500 rows (and 100 executions per run) | the stores keep every row; a snapshot is a preview with the total beside it (`runsTotal`, `commandsTotal`); background tasks write only runs that changed since last written (a `WeakSet` of written run objects), so no history is dropped for being old and a flush does not rewrite it all | `programs/tests/history-kept.test.ts` (5 cases, 520 rows each, reloaded from a fresh service) |
| adaptation-projections/typed-store.ts | `approvalDecisionHistory` kept the last 20 | the function had no caller; deleted | none (nothing left to call) |
| panel-capabilities/parse.ts | a capability's phrases and consequences cut to 40 | kept whole; the request frame bounds the sender | `parse.test.ts` "t1131 finding 16: keeps every phrase..." |
| apps/web conversation/activity/history.ts | the last 10 units of 500 events held; the same cut was already removed from the shared package | limits and their type removed; the session that holds them ends with the project | `history.test.ts` "t1131 finding 16: holds every unit..." |
| client-gateway-websocket outbox | default entry count 1,000; the extension passed `Number.MAX_SAFE_INTEGER` to mean none | `limit` optional, absent is no count; a default byte budget of 16 MiB bounds the queue (loss still counted); the extension passes none | `outbox.test.ts` "t1131 finding 17: ..." (two cases) |
| llm-execution-settings.ts | `maxCalls` demanded, with `Number.MAX_SAFE_INTEGER` as its ceiling | optional; present must be a whole number of at least 1 | `llm-execution-settings.test.ts` "t1131 finding 17: a call count is optional" |
| runtime/conversations (`PENDING_ASK_WINDOW` 50) | asks pending further back than the newest 50 turns were not found | store method `turnsWithPendingAsks` selects every turn with a pending ask; both callers use it | `store.test.ts` "t1131 finding 16: finds a waiting ask wherever it sits" |
| programs/automation-studio panel-assistant (`PERSON_TURN_WINDOW` 50) | the person's turn behind an answer was looked for in the newest 50 turns, and the hand-over threw if it was further back | store method `personTurnBefore` finds the last person turn before a turn by ordinal; port, service, register and test fixture updated | `store.test.ts` "t1131 finding 16: finds the person's turn..." |
| apps/web adaptation-queries.ts | the graph read stopped after 10 pages (5,000 nodes) and gave up | reads to the last page; a repeated cursor fails the read | `change-diff.test.ts` "t1131 finding 16: reads a graph of any number of pages..." |
| apps/web pending-asks.ts | a dismissed question came back after 20 later dismissals | no count (the prompt owns them) | `thread-model.test.ts` |
| apps/web hierarchy/store.ts | collapsed-folder ids cut to 500 | dedupe only | `hierarchy-state.test.ts` |
| apps/web run-input-model.ts | a Flow's declared inputs cut to 50 in the run form | all offered | `runtime-views.test.tsx` |
| ui-components library read | stopped at 10 pages of 50 | reads to the last page; a repeated cursor is a plain problem | `screens/library/tests/read-library.test.ts` (new) |
| ui-components thread-tail | a read of every turn stopped at 100 pages and then restarted from the start each time | no page count for a read of every turn; a page that does not move on ends it incomplete | `thread-target.test.ts` "t1131 finding 16: reading every turn goes to the end..." (5,300 turns) |
| extension panel/tasks core-tasks-port.ts | a search read the first 10 pages (1,000 tasks) | reads to the last page | `tasks-port.test.ts` "t1131 finding 16: a search reads every page" |
| extension runtime/automation-tab.ts | only the last 8 driven tabs remembered | a tab leaves when closed or forgotten (the existing owners) | `automation-tab.test.ts` |

Judged on the code (the brief's four): `PENDING_ASK_WINDOW` and `PERSON_TURN_WINDOW` were real cuts, fixed as above. `LISTED_FLOWS` (8) only shortens a sentence that says "or one of N more": class `ui`, no change. `REFUSED_ROUNDS_BEFORE_SETUP` (3, answer-first lane, `attempt/rounds.ts`): three rounds in a row that spent nothing on a refusal before any model call end the rounds as `setup_needed`; that is a count ending rounds, so by the user's rule it is a cut candidate. It is registered as owned (FluxNode follow-ups) and I did not change it: it needs the answer-first lane's decision on what a repeated refusal should do (a setup refusal is not a run failure, but "three" is a count).

`EVIDENCE_UNCAPPED` no longer exists under that name. The same stand-in is `AUTOMATION_STUDIO_LLM_EVIDENCE_ACCOUNTED_BYTES_MAX = Number.MAX_SAFE_INTEGER` (`runtime/loop-limits/evidence-bytes.ts`), used only so readers refuse a recorded figure that is not a safe whole number: a numeric range, not a cap. It is registered `numeric` (unsure) with that reason rather than rewritten; its readers are in the llm and draft lanes' files.

### Left for the supervisor (real cuts in other lanes' files; each is `cuts` in my register and fails the rule until fixed)
- `packages/fluxiq/src/engine/automation/progress/max-steps-without-progress.ts:10` `AUTOMATION_STUDIO_MAX_STEPS_WITHOUT_PROGRESS` and `packages/fluxiq/src/engine/index.ts:166` `RUN_FLOW_STEPS_WITHOUT_A_NEW_NODE` (engine lane, findings 3 and 4): the lane is replacing them by the progress rule; they leave when it lands.
- `packages/fluxiq/src/framework/automation-service/run-control/run-controller.ts:44` `MAX_EVENTS_KEPT = 50` (run-control lane): the controller keeps only its newest 50 events; the run should own them.
- `packages/fluxiq/src/framework/persistence/automation/project/migration-cutover.ts:297` `maxFiles` (persistence lane): above.
- Registered but not `cuts`, worth a lane's look (they are the `unsure` entries): `maxIterations: Number.POSITIVE_INFINITY` in `runtime/llm/evidence-loop.ts:603` and `conversations/assistant/loop/run-turn.ts:38` (`maxIterations` should be absent, finding 17); `maxCallsPerRun` in `runtime/llm/run-budget.ts:23`; `maxAttempts ?? Infinity` in `runtime/models/retry/call.ts:97`; `AUTOMATION_STUDIO_PERMISSION_ASK_TIMEOUT_MS` and `AUTOMATION_STUDIO_PERSON_NEEDED_ASK_TIMEOUT_MS` (timing, unsure: the 300 s in `person-needed-ask.ts` ends the work); `AUTOMATION_STUDIO_RESULT_VERIFICATION_DEADLINE_MS`; `CHAT_STEP_MESSAGE_LIMIT` (ui-components; the ui lane owns what is held); `fluxnode-run.ts:243 waiting.slice(0, 64)` (owned, FluxNode follow-ups); scenario `maxPages` and the test-runner `PAGES = 5` (a fixture store with exactly five results pages).

## Commands run and observed results
- `node --test scripts/structure-audit/rules/tests/bounds-register.test.mjs` (Core and downstream) -> 26 pass, 0 fail.
- `node scripts/check/core-mirror.mjs` (downstream) -> `1 mirror set(s) match FluxIQ Core ... structure-audit (96 files).`
- `node scripts/structure-audit.mjs --json` both trees through the heavy gate (before part 2 edits) -> bounds-register only for unregistered findings (Core 732 unregistered, 5 stale; downstream 626) plus the other lanes' failures named above.
- Rule over both trees with `register-r2-audit.json` merged into a temporary register file (deleted after) -> Core 4 findings, all `cuts` (the four above); downstream 0.
- Fix tests: see "Tests".

## Tests
Run through the heavy gate as one job (`t1131-r2-audit-tests`), observed:
- fluxiq, groups parallel and real-sql, 15 files (programs tests, panel-capabilities, flow-settings-requests, runtime/conversations, panel-assistant): 104 of 105 tests pass. The one failure is my own new test, the production-runner case of `history-kept.test.ts` ("expected 131 executions, got 1"): the test advanced the run with a tiny `nowMs` while the run's next time was the real clock, so it never ran. A test-script bug, not the code. The other four cases of that file passed (compute control 5 s, deployment sync 13 s, database manager 18 s, background tasks 89 s with 520 runs written and reloaded).
- client-gateway-websocket `src/outbox`: 9 files, 62 tests, all pass (includes the two new "finding 17" cases).
- ui-components `src/screens/library` and `thread-target.test.ts`: 58 of 59 pass. The one failure is my new read-library stuck-cursor case, a bug in its fake port (it returned an empty page for a cursor it could not parse). The 1,230-subflow read and the 5,300-turn thread read passed.
- apps/web: not run. The web tests refused to start: "Core's library build is 100 minute(s) behind its source" (other lanes changed Core since the last `dist` build; the guard asks for a rebuild of contracts, fluxiq and ui-components). I did not rebuild a Core other lanes are editing. So the web changes (adaptation-queries, pending-asks, hierarchy store, run-input-model, activity history) and their new tests are unrun.
- extension (`EXTENSION_TEST_BUILD_LABEL=r2-audit node scripts/test-extension.mjs panel/tasks/tests runtime/tests/automation-tab.test.ts`): 29 tests, 29 pass (includes the new search-every-page and no-tab-count tests).
- After the run I fixed the two test-script bugs: the production-runner test now passes the real clock plus a margin and uses 505 rows; the fake port returns the same page for every cursor when stuck. A re-run of those two files was queued behind 14 other jobs and I stopped it rather than leave it running after my turn, so they are not re-verified. To repeat: from `packages/fluxiq`, `node ../../scripts/vitest-groups.mjs --groups=real-sql src/programs/tests/history-kept.test.ts`; from `packages/ui-components`, `npx vitest run src/screens/library`.

## Not verified
- Callers were not traced for most of the 1,345 classifications; the `unsure` entries (338) are the ones to read first, and a reviewer should sample the generic ones (`timing`, test-harness `numeric`, `ui` slices).
- The 468 rewritten reasons quote the code but keep the old explanation; a few shared ones (for example the "schema depth" group) may say more than each member does.
- No type-check of the changed packages was run (the brief names tests, the mirror and the rule); the edits are small, but `PanelAssistantProjectConversations` gained a required method (fixture updated), and `ProductionRunnerSnapshot`, `ComputeControlSnapshot`, `BackgroundTasksSnapshot` gained an optional field.
- Programs' stores still write the whole state as one document; with no row count it grows with history. A store per row would be the next step and I did not take it.
- No document describes the rule, so none was updated; docs naming the old history counts (`ACTIVITY_HISTORY_LIMITS`, `client-gateway.md:844`) belong to the ui lane.
- The web changes and their tests were not run (stale Core build guard); the two corrected test files were not re-run.
- Live browser behaviour of the changed extension and web files was not exercised.

## Needs in others' files
- The four `cuts` above, and the `maxIterations` / `maxCallsPerRun` / `maxAttempts` Infinity stand-ins.
- Merge `register-r2-audit.json` into both registers: Core paths and downstream paths are in one file and cannot clash (the trees' paths differ).
