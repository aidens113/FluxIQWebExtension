# v-vitest-groups report (t1130)

## Outcome
Partial. The guard is built and proven in `packages/fluxiq` and for refusals in `apps/web`; a passing run of a marked web file could not be shown because Core's `dist` was being rebuilt by other workers (see Not verified).

## Cause, as confirmed
The brief's premise did not reproduce. A plain `npx vitest run <dir>` with no `FLUXIQ_TEST_GROUP` already runs real-SQL files (`testGroupOptions(undefined)` returns `{}`; plain run of `canonical-authority` ran `whole-process.test.ts`, 9 files, 59 tests). The real silent-skip holes were:
- a run limited to one group (`FLUXIQ_TEST_GROUP=parallel`, or `--groups=parallel`) whose filters match real-SQL files: they are excluded and the run passes;
- a plain run over both groups: runs them side by side at full concurrency (the starvation `test-groups.ts` documents).
I chose design (b): a run whose filters match files of one group just runs; anything that would leave out or mix groups is refused at startup with the exact command. (a) cannot give the marked files their low worker count inside one run.

## What changed
Core, all under `C:/Users/osrs_/FluxStuff/fxwork/t1130/!FluxIQ`:
- `packages/fluxiq/tests/list-test-files.ts` (new), `vitest-filters.ts` (new, reads the filters from the vitest command line, skips flag values; `related`/`list` are not judged), `refuse-uncovered-test-groups.ts` (new, the rule), `test-group-coverage.test.ts` (new, 9 tests).
- `packages/fluxiq/vitest.config.ts` and `apps/web/vitest.config.ts` call `refuseUncoveredTestGroups`.
- `scripts/vitest-groups.mjs` sets `FLUXIQ_TEST_GROUPS` (every group the command runs) so its one-group-at-a-time runs are covered; `scripts/tests/vitest-groups.test.mjs` asserts it.
- `apps/web/tests/vitest-test-groups.test.ts` asserts the web config uses the guard.
- `docs/architecture/code-structure.md` (Test groups) describes the rule.

## Commands and observed results
1. Failing first: `npx vitest run tests/test-group-coverage` -> "Failed to load url ./list-test-files.ts"; `node --test scripts/tests/vitest-groups.test.mjs` -> `not ok 1`, `# fail 1`. After: `tests/test-group-coverage` 9 passed; `node --test scripts/tests/vitest-groups.test.mjs` -> `# pass 5 # fail 0`.
2. `packages/fluxiq`, dir `src/framework/persistence/automation/canonical-authority` (3 plain, 6 real-SQL files):
   - `npx vitest run <dir>` -> `Error: This vitest run selects test files of both groups ... Run it as: node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/framework/persistence/automation/canonical-authority`.
   - `FLUXIQ_TEST_GROUP=parallel npx vitest run <dir>` -> `Error: ... covers only the parallel group but selects real-sql test files too ...`.
   - `npx vitest run <dir>/tests/process.test.ts` (real-SQL file) -> 1 file, 5 tests passed. `npx vitest run tests/test-groups.test.ts` (ordinary) -> 1 file, 7 passed.
   - `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql <dir>` -> parallel 3 files / 6 tests passed, real-sql 6 files / 53 tests passed, `all groups passed`.
3. `apps/web` has many marked files (e.g. `src/app/setup/server/tests/submitOwnerClaim.test.ts`). With a current dist: `npx vitest run src/app/api/auth src/lib/tests` and `npx vitest run src/app` -> the both-groups refusal naming the command; `FLUXIQ_TEST_GROUP=parallel npx vitest run src/app/api/platform/v1` -> the covers-only-parallel refusal; `npx vitest run tests/vitest-test-groups.test.ts` -> 4 passed.
4. `tsc --noEmit` in `packages/fluxiq` and `apps/web`: no error in my files (grep of output for them empty). `node scripts/structure-audit.mjs`: 7 violations, none in my files (they are in `automation-service/service/...`, other lanes).

## Not verified
- A passing single marked web file and a web grouped run: while I ran them Core's `dist` was missing or stale (other workers rebuilding), giving "dist is missing", "behind its source" and "Worker exited unexpectedly" (the last also with the refusal bypassed via `FLUXIQ_TEST_GROUPS=parallel,real-sql`, and for `src/lib/tests/fluxiq.test.ts`, so not caused by this change, but not proven fixed either).
- Config load now reads each selected test file's header: about 1.5 minutes for the whole of `apps/web/src/app` under machine load. Not measured unloaded.
- Filter parsing assumes unlisted value-taking flags are rare; a missed one can only fail to refuse.

## Open questions
None.

## Supervisor note

Run on the final tree: `npx vitest run` of one marked web file 8 passed; the web grouped run 4 and 14 passed; web `tsc` exit 0.
