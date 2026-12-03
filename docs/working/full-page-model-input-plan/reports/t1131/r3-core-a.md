# t1131 r3 lane core-a: Core framework, programs, persistence, platform, server, client-gateway

Fragment: `register-r3-core-a.json` (205 entries, 7 removals). List: 212 entries.

## Outcome

Done. 205 of 212 entries re-classified from the code; 6 cuts or stand-ins fixed with tests (7 removals including one r2 had already removed).

## Counts per class

| Class | Before (list) | After (fragment) |
| --- | --- | --- |
| safety | 118 | 104 |
| wire | 14 | 39 |
| numeric | 28 | 27 |
| ui | 25 | 10 |
| timing | 16 | 14 |
| threshold | 10 | 10 |
| rule | 0 | 1 |
| cuts | 1 | 0 |
| removed (fixed or already gone) | 0 | 7 |

The big move is page-size clamps and batch sizes from safety to wire (pages whose rest is read by cursor or offset), and
display slices from ui to numeric or safety where the whole was not kept or the number is a format width.

## Cuts found and fixed (tests named "t1131 finding 16: ...")

1. `persistence/automation/project/migration-cutover.ts` `maxFiles` (the known cut): the legacy inventory stopped listing
   files at a fixed count (default 50 000), so a larger project's backup and cutover covered a part. The parameter is
   gone; the walk lists every file. Test: `tests/migration-cutover.test.ts` "t1131 finding 16: the inventory lists every
   file of a project, past any old file count" (51 000 files). The manifest by nature holds one row per file, so it is
   whole in memory, not streamed; at that size it is a few tens of megabytes of rows.
2. `service/instruction-led/recordings.ts`: more than 20 linked recordings made a build (and a FluxNode run's evidence)
   fail with `recording.supporting_evidence_invalid`. The count is gone; each recording is still checked one by one.
   Test: `instruction-led/tests/authority.test.ts` "t1131 finding 16: any number of linked recordings ...".
3. `service/summaries/conversions.ts` `attemptOutputShape`: the shape of a step's outputs shown for a run's attempts kept
   12 ports and dropped the rest. Now every output. Test: `summaries/tests/conversions.test.ts` "t1131 finding 16: the
   output shape names every output ...".
4. `programs/automation-studio/api/handlers/diagnostics/runtime-identity.ts`: the build-identity check refused more than
   5000 reached inputs while the built tree has about 5000 files, so a real check would soon be refused. The count is
   gone; every input must still be an artifact of the executing build. Test: `diagnostics/tests/runtime-identity.test.ts`
   "t1131 finding 16: a build that reached any number of artifacts is answered ...".
5. `persistence/automation/project/unit-of-work.ts` and `compiled-plan-store.ts`: the failure message stored for a failed
   mutation or compile job was cut after being written as JSON, so a long message left a record that did not parse.
   The message is cut first, then written. Test: `project/tests/unit-of-work.test.ts` "t1131 finding 16: a long failure
   message is stored as a record that still parses" (the compile-job write has the same one-line fix, no separate test).
6. `framework/automation-service/composite-execution/owner.ts`: `Number.POSITIVE_INFINITY` stood for "no deadline" in the
   earlier-of-two-deadlines computation. An absent value now means none (no stand-in). Behaviour is unchanged and is
   covered by the existing flow-run tests that set a Flow timeout; no new test.
7. `service/command-run/controller.ts` `issueEffect` size 4096: already removed by r2 (r3-heavy's file); the entry is
   listed as removed.

## Commands run and observed results

- vitest-groups parallel,real-sql over migration-cutover, unit-of-work, compiled-plan-store tests, instruction-led, summaries,
  composite-execution, flow-run, diagnostics: first run 21 + 111 tests passed in the files that loaded; 7 suites failed to
  load with a ReferenceError from another lane in flight (runtime/flow-authoring/bootstrap/evidence-loop-steps.ts,
  automationStudioFlowBootstrapLargestSizeLimits). Rerun of instruction-led, composite-execution, flow-run, summaries once
  that was fixed: "all groups passed" (19 files / 154 tests parallel; 4 files / 46 tests real-sql). The new finding-16
  tests passed: migration-cutover (35 s for 51 000 files), unit-of-work, runtime-identity, conversions, authority.
- structure-audit.mjs (whole repo): in my files the only bounds-register FAILs are the six stale entries of fixed bounds
  (deadlineAt, ownDeadline, supportingAutomationRecordings:length:20, attemptOutputShape:slice:12, maxFiles,
  handler:length:5000), all listed under removed in the fragment; no unregistered key in a changed file. One
  statement-packing FAIL in my new authority test was fixed and the test rerun.
- fluxiq tsc: not run (edits are small, covered by vitest transpile).

## Not verified

- Whether a workspace with more than 10 000 projects is realistic: `canonical-authority/catalogue.ts` still refuses the
  index past that count (classified safety, tied to the bounded snapshot read). Tied to a security design this round
  keeps; flagged below.
- The claim in the 161 entry that a migration step holds the database's own write lock so a stale-lock takeover cannot
  run concurrently was read from the lock code, not tested.
- Callers of recoverExpiredSpools and archiveChunksBeforeSequence repeat until done: assumed from the `limit` shape, not
  traced to every caller.

## Needs (not done here)

- `service.ts:1034-1035` mined-evidence policy node: `timeout 5000` and `retry.maxAttempts 1` are written on each proposed
  node. If these policy nodes are ever executed, the "first attempt plus 3 retries" rule applies to them; I could not
  tell from this file whether the policy executor adds its own retries. Left as timing, unsure.

## The ten classifications I am least sure of

1. `canonical-authority/catalogue.ts` 10000 projects (safety): may be a true cut for a very large workspace.
2. `persistence/automation/schema-migrations.ts` `lockTimeoutMs` (timing): a stale-lock line with no renewal.
3. `persistence/automation/project/database.ts`, `catalog.ts`, `ui-cache-store.ts` `busyTimeoutMs` (timing): a busy answer
   reaches the caller as an error; I did not trace each caller's retry.
4. `service.ts:1034` `timeoutMs` 5000 (timing): see Needs.
5. `server/data-root-owner/claim.ts` `CONTENDED_ROUNDS` (safety): a count that refuses a start; kept as the exclusive
   claim's contention protocol.
6. `persistence/automation/project/parts/search-text.ts` 24 words (rule): a retrieval heuristic, could be argued a
   model-view bound.
7. `persistence/automation/project/flow-resource-repository.ts` `clampOffset` 10 000 000 (safety): an offset past it
   is held there.
8. `service/end-view/look.ts` `LOOK_TIMEOUT_MS` (timing): a look that times out is withheld from the judge.
9. `platform/environments/docker/environment-driver.ts` tail of 4 lines (ui): the rest of docker's stderr is not kept.
10. `automation-service/run-control/run-controller.ts` `MAX_EVENTS_KEPT` (safety): drops the oldest hold events from
    the in-memory history, totals stay exact.
