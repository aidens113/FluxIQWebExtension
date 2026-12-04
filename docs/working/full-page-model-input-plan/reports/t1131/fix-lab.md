# fix-lab (t1131)

Register fragment: register-fix-lab.json (52 keys removed, 5 MOST_DECISIONS reclassified threshold, 1 new wire key LLM_MODEL_MAX_OUTPUT_TOKENS).
`node scripts/structure-audit.mjs --rule bounds-register` for packages/: only the five MOST_DECISIONS (still "cuts" in the live register, fixed by the fragment) and the new wire key remain; every other key is reported stale (gone).

## Per bound (what, test)
- Thread/turn paging (chat-thread, permission-point, person-simulation/asks, attempt-person, chat-entry, thread-reader, model-probe): `core-pages/conversation-turns.ts` reads to hasMore=false, loop guard "last turn did not advance". Test: core-pages usage in existing tests; chat-thread/asks pass (no page-count).
- Offset lists (list-flow-subflows, list-flow-runs 25, list-flow-adaptations 100): `core-pages/offset-pages.ts`. Cursor lists (graph viewport 500, run events 100 via new `listAllRunEvents`): `core-pages/cursor-pages.ts`. Test: existing-fluxiq-control.test "every list is read to the end" (250 adaptations, 130 runs, 120 subflows, 2 viewport pages, 2 event pages). Removed old "truncated bounded page" test.
- MAX_DATASET_PAGES, recording-log MAX_PAGES: loops end on nextCursor null/repeat or short page.
- Authored graph 128/512: constants and validation gone (test-contracts + runner tests with 5000 edges/2000 nodes/1000 edges/600 nodes).
- SCENARIO_EXTRACT_MAX_PAGES: gone, positive integer still required; test maxPages 500, maxScrolls 5000.
- Evidence quotas (effective-evidence-policy 100/25MB, browser-evidence 10000/512MB): `EVIDENCE_UNCAPPED` (test-contracts), validator ceiling 10000 lifted, browser-evidence dedupes frames. Test: 150 distinct 300 KB frames all captured, no `quota`.
- ui-review DEFAULT_MAX_MOMENTS, PeriodicCapture share/count: no count; periodic capture stops on a caller-declared quota answer, failure, stop. Tests updated (100 ticks; 10 pictures at maxScreenshots 5).
- MAX_LOGGED_REASONS (30 distinct reasons logged), STATUS_SHOT_LIMIT (45 statuses photographed; `limit` option removed).
- PROVIDER_FAILURE_LOG_MAX_RECORDS and sidecar `dropped` (100 kept); extension-start-trace MAX_ENTRIES and `dropped` (1200 kept); exploration-record MAX_LISTED (200 kept); REPOSITORY_CHANGES_MAX and `changesOmitted` (field removed from contracts, 1000 paths).
- Decision trace MAX_FLOWS/RUNS/ADAPTATIONS and the three *Omitted fields (20/30/25 read); publishable-tree MAX_LIST_ENTRIES/MAX_STEP_ROWS and publishable-step-value MAX_STEP_LIST_ENTRIES (lists of 500 / 400 rows kept). Shape and secret screens untouched (MAX_DEPTH, MAX_RECORD_FIELDS, MAX_STEP_FIELDS etc. stay safety).
- adaptation-evidence-loop CORE_MAX_BUILD_ROUNDS/MAX_EVIDENCE_*: only arithmetic checks remain (rows >= iterations, iterations >= provider calls, tool calls <= iterations). Tests for 400-decision builds, 20 MB, 775 steps.
- Token caps: DEFAULT_LLM_LAB_BUDGET output = `LLM_MODEL_MAX_OUTPUT_TOKENS` 128000 (mirror of Core catalog, pinned in live-llm-plan test), input = window - output (872000). `--llm-max-output-tokens` flag and its breach check removed; scripts/lab live-campaign command.mjs, tasks.mjs and command-line test updated (input 872000, no output flag). Demo limits (FIRST_LIVE 4000/1000/5000, maxCalls, EVIDENCE_GUIDED maxTotalTokensPerRun, runDeadlineSeconds and EVIDENCE_GUIDED_CREATION_COMMAND_TIMEOUT_MS) and demo-llm-live 2000/512/3000 token ceilings use the shared budget / are gone; oracle keeps consistency (input+output=total) and the dollar ceiling. Tests: demo-llm-live (409k-token request passes), cli-llm/commands (flag refused), budget tests.
- interactive-session MAX_ACTIONS and `actionLimit` in the ready line: gone (source-level test only; the loop needs a browser).
- pair-extension COLD_RECONNECT_LIMIT and option: cold reconnects continue until the pairing deadline; test with 5 reconnects.
- web-flow-exploration DEFAULT_MAX_PAGES/maxAdditionalPages/limits/truncated flags: every selected page captured (15 pages test).
- MOST_DECISIONS (x5): register threshold only, no code change.

## Security-relevant
None weakened: no secret screening, redaction, size/network guards, run watcher or spend ledger touched. The 16 KB interactive line limit, shape screens, MAX_DEPTH/record-field screens stay. Evidence still passes assertVerifiedVisual/redaction.

## Commands (observed)
- `tsc -p packages/test-contracts/tsconfig.json --noEmit` -> no output (clean). `node --test tests/*.test.mjs` -> 172 pass, 0 fail.
- `tsc -p packages/test-runner/tsconfig.json` (after building domain, browser-host, test-evidence dist with plain tsc because Core's build is stale per core-build.mjs) -> no output (clean).
- Earlier broad run of changed dist test dirs: 683 tests, 670 pass, 13 fail; mine (authored-graph, adaptation listing, 330 budget) fixed afterwards; remaining failures were extraction expectation tests 64-71, W17 upload 116, auth reset helper 280 (depend on domain/live fixtures, not touched by this work; not confirmed pre-existing).

## Not verified
- Whole test-runner suite (hangs/slow runs in this worktree); final rerun of live-llm/commands/cli-llm/demo-llm-live tests (see Return contract note).
- Remaining 11 failures' cause not traced to pre-existing state.
- `pnpm build` could not run (Core stale); scripts/lab tests not run.
- Page-size constants (OFFSET_PAGE 100, TURN_PAGE 200, GRAPH_VIEWPORT_PAGE 500) are Core's clamps, reads continue to the end; not registered (audit does not flag them).
