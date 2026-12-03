# Brief v-vitest-groups (worker): a plain vitest run in Core can no longer silently skip the real-SQL group

**Read first:** `briefs/t1130/_rules.md` (this folder), then Core `packages/fluxiq/tests/test-groups.ts`, `packages/fluxiq/vitest.config.ts`, `scripts/vitest-groups.mjs` and `apps/web`'s vitest config.

**Goal.** In Core, `npx vitest run <dirs>` with no `FLUXIQ_TEST_GROUP` leaves out every file carrying `// @fluxiq-test-group real-sql`, silently. t1125's validation ran that way and missed a real regression. Make it impossible to miss mechanically, in `packages/fluxiq` and in `apps/web`. The brief allows two designs; pick the one that keeps a developer's `npx vitest run <file>` working for any single file of either group, and justify it in the report:
- (a) with no group set, a run covers every group (the real-SQL files with their low worker count and their timeout, as `test-groups.ts` explains why), or
- (b) with no group set, a run whose filters would leave out a real-SQL file refuses before running, with a message naming the exact command (`node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql <dirs>`), while a run whose filters match only files of one group just runs.
Never let a run report success while real-SQL files its filters matched were not run.

**Care:** five other workers run `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql <dirs>` in this tree while you work. Keep that command working at every save: prototype in a scratch copy, then make each real edit in one write.

**Owned (Core):** `packages/fluxiq/vitest.config.ts`, `packages/fluxiq/tests/**` (test-group infrastructure only), `scripts/vitest-groups.mjs` and its tests, `apps/web/vitest.config.*` and `apps/web`'s test-group infrastructure (never `apps/web/src/features/settings-page/**`), Core docs that describe running tests (`docs/architecture/` or `packages/fluxiq/README.md` sections on tests; find them with grep).

**Must not touch:** `_rules.md`'s list; any source or test file outside the infrastructure above.

**Acceptance (quote each command and output):**
1. Tests for the new behavior (wherever the group infrastructure's tests live), shown failing before the change.
2. In `packages/fluxiq`: `npx vitest run <a directory holding at least one real-SQL file>` either runs those real-SQL files (count them in the output) or refuses naming the command; `npx vitest run <one real-SQL file>` and `npx vitest run <one ordinary file>` each run that file and pass; `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql <same directory>` still runs both groups.
3. The same three checks in `apps/web` if it has real-SQL files (if it has none, show that and make the guard cover it anyway so a future marked file is not skipped).
4. Core typecheck (8 GB) in `packages/fluxiq` and `npx tsc --noEmit -p .` in `apps/web`: no error in your files. Core structure audit: no new violation.

**Report:** `docs/working/fluxnode-only-plan/reports/t1130/v-vitest-groups.md`.
