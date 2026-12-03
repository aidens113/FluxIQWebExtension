# Brief p1-port (worker): one FluxNode harness, and the first 16 of the 42 unported Core tests

**Read first:** `briefs/t1130/_rules.md` (this folder), then `reports/t1125/i-test-audit-a.md` ("Cause as confirmed", "What is left") and the table "Core: behavior lives" in `reports/t1125/i-test-audit-a-tables.md` (lines 239-284).

**Goal.** 42 deleted Core tests checked behavior that still runs in production, but drove it through service entries that are gone (`runRuntimeSession`, `startRuntimeSession`, `cancelRuntimeSession`, pause/resume, `resolveRuntimeAdaptationContext`). The FluxNode service is now the only door. Build ONE harness on `framework/automation-service/service/fluxnode/tests/library-lane.ts` (FluxNode service over a scripted model and the lending library) that lets a test start, stop, pause/resume, carry on and inspect a FluxNode run and read the service's stores afterwards. Then port your 16 files so each case drives a FluxNode run through that harness and asserts the same behavior. Read each old test with `git show 7e7466ed6^:packages/fluxiq/src/<path>` (or `550f13abe^` if absent).

**Your 16 files** (paths under `framework/automation-service/`): `service/command-context/tests/controller.test.ts`, `service/command-execution/tests/controller.test.ts`, `service/command-execution/tests/required-transport.test.ts`, `service/command-run/tests/controller-withdraw.test.ts`, `service/command-run/tests/controller.test.ts`, `service/datasets/tests/intermediate-output.test.ts`, `service/datasets/tests/service-wiring.test.ts`, `service/project-parts/tests/pinned-flows.test.ts`, `service/run-detail-read/tests/flow-run-detail-reader.test.ts`, `service/summaries/tests/run-detail-preservation.test.ts`, `tests/domain-hooks/tests/activity-control-hook.test.ts`, `tests/importer-record-capture.test.ts`, `tests/person-humanness/tests/run-session.test.ts`, `tests/refuted-result/tests/{flow-purse-chain,repair-purse-chain,repair-replay-chain}.test.ts`.

**Porting rules.** Keep each case's behavioral claim; drop only an assertion whose subject is truly gone and say which and why. If a behavior is already asserted by an existing FluxNode-path test, name that test and line instead of duplicating. If a ported case fails because the product is wrong (a real regression), do not change source: keep the test, mark it in the report with the failure output, and leave it failing only if the lead must decide; otherwise report it. Place each file where the structure audit passes (subject directory's `tests/`; a moved subject goes to its new directory). A real-SQL test carries the `// @fluxiq-test-group real-sql` marker.

**Owned (Core):** `service/fluxnode/tests/library-lane.ts` (additive changes only: existing callers must keep passing) and one new harness file beside it; the 16 test files above (new) at their placement.

**Must not touch:** `_rules.md`'s list; every non-test source file; any existing test file other than library-lane.ts; `service/fluxnode/tests/already-done/**` (worker r).

**Acceptance (quote each command and output):**
1. `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/framework/automation-service/service/fluxnode/tests <every directory you added a test to>` in `packages/fluxiq`: all pass (or each failure listed as a product defect with output).
2. Core typecheck (8 GB) in `packages/fluxiq`: no error in your files.
3. Core structure audit: no new violation in your files.
4. Report: a table, one row per old file: new path, cases kept/dropped/covered-elsewhere, result. Describe the harness API in five lines so worker p2 can use it.

**Report:** `docs/working/fluxnode-only-plan/reports/t1130/p1-port.md`.
