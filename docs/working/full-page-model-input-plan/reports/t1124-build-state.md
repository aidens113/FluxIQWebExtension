# t1124 build state: report

## Follow-up (the lead's second message): Done

The lead accepted the first round and will wire the lifecycle hooks after t1114 merges, so the "Partial" below is superseded. All four follow-up items are done:

1. **Cleared ways out** (`domain/src/cleared-way-outs/registry.ts`). I checked first: the file is not in t1114's diff or status.
   - **No trimming.** `RETAINED_WAY_OUTS`, `STORED_BYTES` and `RETAINED_FLOWS` are gone. Every way out is kept whole in the process, and when it has a Flow, as its own Flow-scoped record `web.cleared-way-out:<reference>`. Writing one no longer rewrites the whole list.
   - **Lifecycle.** A way out has no ending of its own short of its Flow's, since any later run may name it, so it lives as long as the Flow.
   - **Old data.** Lists written before t1124 under `web.cleared-way-outs` are still read when a reference has no record of its own.
   - **Failures recorded.** A failed write or a refused read is recorded under the Flow as `{ name: "web.cleared-way-outs", reason }`, once per reason. The new `failed(flow)` returns those records and clears them.
   - **Where it surfaces.** `tools.ts` merges `clearedWayOuts.failed(flow)` into the same call diagnostic (`buildStateUnsaved` / `buildStateReasons`) as the build memories' failures.
   - **Tests.** Rewritten or new in `cleared-way-outs/tests/registry.test.ts`, plus `runtime/llm-evidence/tests/build-state/tests/way-outs.test.ts`.
2. **Docs.**
   - Core `docs/architecture/automation-studio/llm-flow-bootstrap.md` ("Durable domain build state") now covers:
     - storage: one record per value, the SQLite rows over the store's own kept connection, injective segments, the schema-1 carry
     - no bounds; only format rules remain
     - failure recording on the call's diagnostic
     - the lifecycle hooks, called at each build's start and end
   - t1114 also changes that file, but only in hunks up to about line 4015. Mine is at about line 4180, so they do not overlap.
   - Downstream `docs/architecture/build-loop.md` (memories write-through and cleared way-outs) is updated likewise. No other authored doc described the old bounds; I grepped both repositories' `docs/architecture`, READMEs and AGENTS.md.
3. **One storage root serves one Core process.** The Core doc now says this in one sentence, with the reason: `startBuild` retires builds this host is not running.
4. **Slow SQLite writes.**
   - **Cause.** Every SQLite operation of the store went through `ProgramJsonStore`. Its shared program-state pool keeps a connection only inside a unit of work's `keepWhile`, and a build's writes run outside one. So each write opened the database, re-ran `prepare` (pragmas plus `create table/index if not exists`), wrote, and closed. Closing the last connection of a WAL database checkpoints it.
   - **Measured** (scratch benchmark, 50 operations each, deleted afterwards): write 29.85 ms per op with no kept connection, 6.96 ms on a kept one; read 4.58 ms against 0.74 ms.
   - **Fix.** I used the pattern t1121 set today for stores that own their SQLite connections. New `storage/rows.ts` reads and writes the same `program.state` rows (same table, same ids as `ProgramJsonStore`) through a `SQLiteConnectionPool({ idleCloseMs: SQLITE_STORE_IDLE_CLOSE_MS })` the store owns. Its `removeTree` is one indexed range delete. The store gains `close()`.
   - **Result.** The 200-key SQLite test went from 8,368 ms to 1,678 ms; the 40-builds SQLite test from 3,275 ms to 422 ms; the whole store file from 21.1 s to about 5 to 6 s. The test and the timeout are unchanged. The store tests now close their stores before removing their temp roots, since a kept connection holds the file open on Windows.
   - **Lead to add (t1114's `service.ts`).** When the service closes, call `await this.domainBuildState.close()`. Until then the idle timer (unref'd) closes the connection one second after the last operation.

### Follow-up commands and results

- **Tests first, registry.** I put HEAD's registry logic in a scratch folder (`cleared-way-outs/t1124-orig-scratch/`, deleted after) and ran `DOMAIN_TEST_BUILD_LABEL=t1124-before2 node scripts/test-domain.mjs t1124-orig-scratch` -> `# tests 5 / # pass 0 / # fail 5`:
  - 600 ways out in the process: the first was evicted
  - 400 kept across two restarts: the oldest were lost
  - 1 MiB way out: not stored
  - `registry.failed is not a function` (two cases)
  
  The new `way-outs.test.ts` needs `tools.ts` to read the registry's failures; the HEAD code it would run against does not, so its diagnostic is absent there, as in the first round's test #42.
- `DOMAIN_TEST_BUILD_LABEL=t1124-final node scripts/test-domain.mjs cleared-way-outs/tests/ runtime/llm-evidence/tests/build-state/ way-out-handles/tests/ io/tests/gateway-output-dispatcher-cleared-layers node-run/build-state/tests` -> `# tests 38 / # pass 38 / # fail 0`.
- `npx vitest run src/runtime/flow-authoring/domain-build-state --reporter=verbose` -> 26/26 in store.test.ts. SQLite: `200 keys … 1678ms`, `40 builds … 422ms`. Then `npx vitest run src/runtime/flow-authoring/domain-build-state` -> `Test Files 4 passed (4)`, `Tests 33 passed (33)`, `Duration 6.87s`.
- `pnpm check` (fluxiq) -> exit 0 (`fluxiq:check … "ms":143363`).
- Core `node scripts/structure-audit.mjs` -> `structure-audit: passed (593 warning(s), 1747 baselined).`
- Core libraries rebuilt with the brief's command -> `exit=0`.
- `pnpm --filter @fluxiq-web-extension/domain check` -> `exit=0`, `core-build: … current with its source`.
- Downstream `node scripts/structure-audit.mjs` -> `structure-audit: passed (268 warning(s), 579 baselined).`
- `DOMAIN_TEST_BUILD_LABEL=t1124-dirs node scripts/test-domain.mjs runtime/llm-evidence/tests/ runtime/llm-evidence/node-run/ runtime/llm-evidence/way-out-handles/ cleared-way-outs/tests/ io/tests/gateway-output-dispatcher` -> `# tests 983 / # pass 974 / # fail 9`. The 9 are the same `recovery-selector-hints.test.ts` cases as in the first round (t1114's file, `web.look.retired`); everything else passes.

### Follow-up: not verified, and notes

- `domainBuildState.close()` is not called by the service on shutdown (t1114's `service.ts`); the idle timer covers it within a second.
- In the SQLite layout the store's own connection and the shared program-state pool's connections can be open on one database file at once. Both go through the per-file operation queue (`enqueueDatabaseOperation`), so one process never runs two operations on a file together.
- **Process memory now grows with use.** Ways out are no longer evicted from process memory, so a long-lived host's memory grows with every way out pressed. Each is a URL and one element descriptor. This is the "no drop" choice the lead asked for.
- I did not run Core's whole vitest suite, the full downstream suite, `pnpm check` or `pnpm build` (full-suite allowance), and did no live or Lab run.

## Outcome

**Partial.** Steps 1, 2, 4 and 5 are done. Step 3 (retire by lifecycle) is done on the store's side: `startBuild` and `endBuild` exist and are tested, and `maxBuildsPerFlow` is gone. They are **not wired**, because the point where the engine decides a build has ended is in files t1114 owns. The brief says to stop and report the exact change, and that change is listed below. Until the lead applies it, a build's state stays on disk until the Flow's next build starts on a restarted host. Nothing is dropped by count any more.

## What changed and why

### Core (`packages/fluxiq/src/runtime/flow-authoring/domain-build-state/`)

- **One record per value.** `store.ts` was rewritten. Each value is its own program-state document in either storage layout, or in memory when there is no root:
  - `flow/<domain>/<key>` for the Flow's own values
  - `builds/<build>/values/<domain>/<key>` for a build's values
  - `builds/<build>/build` for the build's marker
  
  Putting one key writes that one record and nothing else. New files:
  - `layout.ts`, `record.ts` (schema 2: each record names its domain, build and key in full; a mismatch is refused, never read as another key's value)
  - `storage/{files,memory,types,index}.ts`
- **Injective segments** (`segment.ts`). Before, `safeSegment` folding made `Warehouse`/`warehouse` and `a:b`/`a_b` share one file. Now upper case, `.`, `:` and `_` are escaped. A segment longer than 48 characters becomes `_3` plus the first 32 hex digits of its SHA-256.
- **No caps.** `limits.ts` is deleted and replaced by `formats.ts` (`AUTOMATION_STUDIO_DOMAIN_BUILD_STATE_FORMATS`, which keeps only the `key` and `id` format regexes). `document.ts` is deleted. `json-value.ts` checks plain JSON with its own stack, so the old 32-level depth limit is gone too. The refusal codes `value_too_large` and `scope_full` no longer exist.
- **Lifecycle API on the store** (not on the domain accessor):
  - `endBuild({projectId, flowId, buildId})` removes that build's values for every domain. The Flow's own values stay.
  - `startBuild(build)` marks the build as running and retires every build of the Flow that this host is not running (that is, left by a stopped host; t683 says Core never resumes those). A build counts as running from `startBuild` or its first write until `endBuild`.
- **Legacy carry** (`legacy.ts`). The first time a (domain, Flow) is touched under a root, the schema-1 `<flow>/domain-build-state/<domain>.json` document is converted. Its Flow-scoped values move into records (a newer record wins). Its build scopes are dropped as dead, and the document is removed. Without this, cleared ways out would be lost on upgrade.
- **Storage errors** reach the caller unchanged; no failure is read as absence. `types.ts` gains `AutomationStudioDomainBuildStateBuild`. The barrel exports `FORMATS` in place of `LIMITS`.

### Downstream (`domain/src/runtime/llm-evidence/`)

- `node-run/build-state/persistence.ts` no longer swallows failures. Each failed write or drop, and each refused read, is recorded per build (whichever brief) as `{name, reason}`. The reason is the refusal's or error's `code`, otherwise the error's name; never its message. The new `failed(build)` returns those records and clears them. In-process memory still answers, so behaviour stays safe: for printed handles, a restart refuses a handle it cannot place.
- `node-run/build-state/failure-diagnostic.ts` (new) adds `buildStateUnsaved` and `buildStateReasons` (two lists of codes in the same order) onto the call's `diagnostic`. Core already records that field on the call's trace row (`runtime/llm/evidence-loop.ts` `recordRow(... callDiagnostic(execution))`), which is where a run records its calls' outcomes. The model is not shown it.
- `tools.ts`: after `persistence.settled()` in `executeTool`'s `finally`, the call's answer gets the build's failures on its diagnostic. A call that threw leaves them for the build's next call.
- `node-run/shown-addresses.ts` now stores the whole memory. The t737 byte budget and `STORED_BYTES` are removed.
- `node-run/build-state/stored-prefix.ts` and its test are deleted (they existed only to fit Core's bound).
- Headers updated in `build-state/memory.ts` and `printed-handles/memory.ts`.

## Step 3: where the engine decides a build ended (t1114's files, not changed)

1. **Every Flow build** (candidate, project, answer-first): `framework/automation-service/service.ts` `generateFlowBootstrapAdaptationInternal`. The build id is minted at line ~1555 (`buildId = automationStudioGatewayTraceBuildId()`) inside `this.locks.withBootstrapGenerationLock(projectId, flowId, …)` (line 1495), which holds builds of one Flow one at a time. The build ends when that locked body returns or throws. Exact change: right after `buildId` is minted, add `await this.domainBuildState.startBuild({ projectId, flowId, buildId });`. Wrap the rest of the locked body in `try { … } finally { await this.domainBuildState.endBuild({ projectId, flowId, buildId }); }`.
2. **Recovery exploration** (build id = the run's id): `runtime/adaptation/recovery/annotation/exploration.ts` `runAutomationStudioRecoveryExploration` (line 212). The domain forgets its memories on each exploration's fresh opening, so the exploration's end is the build's end. It needs a way to reach the store (the service's `domainBuildState`, passed in on its input). Then add `finally { await store.endBuild({ projectId, flowId, buildId: runId }); }`.
3. **Bindings with a minted id** outside every build (for example `service/project-parts/known-parts.ts`) have no ending point. Their state is retired by the Flow's next `startBuild` after a host restart.

## Commands run and observed results

- **Tests first, Core.** I put HEAD's store, document and limits logic in a scratch folder (`flow-authoring/t1124-orig-scratch/`, deleted afterwards) and ran the new cases against it: `npx vitest run src/runtime/flow-authoring/t1124-orig-scratch` -> 12 of 12 failed, in memory, files and SQLite alike:
  - 1 MiB: `domain_build_state.value_too_large`
  - 200 keys: `domain_build_state.scope_full`
  - 40 builds: `expected undefined to be +0`
  - ended build: `store.endBuild is not a function`
- **Tests first, downstream.** I ran the new tests against the old domain source and old Core `dist`: `DOMAIN_TEST_BUILD_LABEL=t1124-before node scripts/test-domain.mjs node-run/build-state/tests/memory printed-handles/tests/restart llm-evidence/tests/build-state-failure node-run/tests/shown-addresses` -> `# tests 43 / # pass 35`. The 8 that failed:
  - memory.test #4 to #7: `persistence.failed is not a function`
  - restart #11: `the numbering is past the 64 KiB Core refused before t1124`, expected true, actual false
  - shown-addresses #40 and #41: the stored copy was trimmed, so #41 got expected true, actual false
  - build-state-failure #42: no diagnostic on the call
  
  Test #43, the "all kept" control, passed as intended.
- `npx vitest run src/runtime/flow-authoring/domain-build-state` (Core, final) -> `Test Files 4 passed (4)`, `Tests 33 passed (33)`. The only readers of the store in Core are the accessor and `service.ts`'s constructor; no other Core test references it.
- `pnpm --filter fluxiq check` -> exit 0 (`fluxiq:check … "ms":139364`).
- Core `node scripts/structure-audit.mjs` -> `structure-audit: passed (593 warning(s), 1747 baselined).` An earlier run failed on one `as never` in my test, which I fixed.
- Core libraries rebuilt with the brief's `pnpm … build` -> exit 0, twice. The second rebuild was because a test edit made the stamp stale.
- `pnpm --filter @fluxiq-web-extension/domain check` -> exit 0 (`core-build: … current with its source`, `domain:check … ms":95976`).
- Downstream `node scripts/structure-audit.mjs` -> `structure-audit: passed (268 warning(s), 579 baselined).` Earlier runs failed on:
  - an `as never` cast
  - `llm-evidence/tests/` reaching 26 files
  - a test group of only one file
  
  I fixed all three by moving the new test into `tests/build-state/tests/` as `failure.test.ts`, `kept.test.ts` and `ledger.ts`.
- `DOMAIN_TEST_BUILD_LABEL=t1124-final node scripts/test-domain.mjs runtime/llm-evidence/tests/build-state/ node-run/build-state/tests node-run/printed-handles/tests node-run/tests/shown-addresses cleared-way-outs/tests/ io/tests/gateway-output-dispatcher-cleared-layers` -> `# tests 63 / # pass 63 / # fail 0`.
- Every changed directory and its consumers: `DOMAIN_TEST_BUILD_LABEL=t1124-dirs node scripts/test-domain.mjs runtime/llm-evidence/tests/ runtime/llm-evidence/node-run/ cleared-way-outs/tests/ io/tests/gateway-output-dispatcher-cleared-layers` -> `# tests 928 / # pass 919 / # fail 9`.
  - All 9 failures (783 to 791) are in `runtime/llm-evidence/tests/recovery-selector-hints.test.ts`, which is t1114's file. The error is `web.recovery.navigate_in_scope was refused: {"code":"web.look.retired","message":"Use the current view. A navigation requires a destination."}`.
  - That test builds its runtime with no build-state source, so `persistence.failed()` is always `[]` and my `tools.ts` change leaves its answers untouched. The refusal comes from the look-retirement branch of `tools.ts`, which I did not change.
  - I could not confirm the failure on a clean tree. The dev checkout's Core `dist` is stale (`does not provide an export named 'automationStudioDatasetCaptureData'`).

## Not verified

- **The lifecycle is not wired**, so no live build calls `startBuild` or `endBuild` yet (step 3 above). Until it is, build state stays on disk until the Flow's next build starts on a host that did not write it. With the count cap removed, a long-lived host now keeps every build's state until that wiring lands.
- The 9 `recovery-selector-hints` failures were not shown to fail on a clean tree (see above).
- No live or Lab run.
- I did not run Core's whole vitest suite, the full downstream suite, `pnpm check` or `pnpm build` (the full-suite allowance rule).
- Speed: in the SQLite layout one `put` costs about 20 ms on this machine. The 200-key SQLite test took 8.4 s against vitest's 15 s timeout, so it could get slow under heavy machine load.

## Open questions or contradictions found

- `domain/src/cleared-way-outs/registry.ts` is outside my brief, so I left it alone. It still trims its Flow record to `STORED_BYTES = 60 * 1024` and `RETAINED_WAY_OUTS = 256` ("under Core's 64 KiB bound"), and swallows write failures (`.catch(() => undefined)`, line ~139). Core no longer has that bound, so this cap and the swallow should go in a follow-up.
- Core's `docs/architecture/automation-studio/llm-flow-bootstrap.md` (around line 4180, "Durable domain build state") still describes the per-(domain, Flow) file and the 64 KiB / 64-key / 16-build bounds, and `AUTOMATION_STUDIO_DOMAIN_BUILD_STATE_LIMITS`. It needs to describe one record per value, `FORMATS`, `startBuild`/`endBuild` and the schema-1 carry. Docs were not in my owned paths.
- **Public API.** `fluxiq/automation` no longer exports `AUTOMATION_STUDIO_DOMAIN_BUILD_STATE_LIMITS` (it now exports `…_FORMATS`), and the refusal codes `value_too_large` and `scope_full` are gone. The only downstream user was `shown-addresses.ts`, which I updated. Versions were not mine to bump.
- **Two Core hosts on one storage root.** `startBuild` treats any build this host is not running as left by a stopped host. If two Core processes build the same Flow at once on one root, one would retire the other's build state. Today's build lock is per process. This was not a supported case before either, but the lead should know.
- Writes no longer read the old record first, to save one read per put; reads still check names. With injective segments, only a 128-bit hash collision on names over 48 characters could make two names share a record.
