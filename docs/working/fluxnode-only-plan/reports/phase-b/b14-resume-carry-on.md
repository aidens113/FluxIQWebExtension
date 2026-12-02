# B14: a FluxNode resume carries the same attempt on (t1114 phase B)

Worker report. Tree: Core `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ`. No git command that changes anything was run;
edits went through file tools (plus `sed` for small test edits, and `cp` to restore two files after mutation checks).

## Outcome

Done in my paths, with one defect found outside them that the lead must route (it blocks some carried-on attempts from
completing), and one out-of-scope test that my change breaks by design (fix given).

1. **Resume carries the same attempt on.** A resume of a run whose result names an attempt is launched inside
   `automationStudioAnswerFirstCarryOn`. The attempt keeps its id, act record, steps and rows. Its purse is what was
   left plus `addBudgetUsd`. A resume that cannot carry on is refused `invalid_request` in the decision's own words,
   with an issue at `/resumeHandle` (`resume.<code>`). Two concurrent resumes of one attempt share one run.
2. **`stored-rows.ts` imports `trial-ports/index.ts`.** The audit has 0 violations.
3. **Evidence `flowRuns` is deterministic.** Cause found and removed (below). Ten repeated rounds were identical, plus
   two regression tests.
4. **Acceptance:** the full vitest command printed `1534 passed (1534)` across 249 files. tsc has 0 errors in the
   package, and the audit passes with 0 violations.

## What changed and why

### 1. Resume through the carry-on decision (`service/fluxnode/`)

- **`carry-on/carried-launch.ts`** (new): `fluxNodeCarriedLaunch(service, { projectId, attemptId, addUsd }, launch, ended)`.
  - It dynamically imports `answer-first/carry-on`, as evidence imports the attempt store, to avoid the module cycle.
  - It calls the decision with ports `{ paths, flows, projects }`.
  - It launches the run inside the decision's `run`, so the AsyncLocalStorage hold reaches the attempt's opening,
    ceiling, caller options and task model.
  - It holds the scope until the run ends, as the decision requires.
  - It answers the launched run at once, or `{ refused: { code, say } }`.
- **`carry-on/carry-ons.ts`** (new): `FluxNodeCarryOns`. Two resumes of one attempt at once share the first one's
  launch and run. This keeps the existing guarantee "returns one held execution for concurrent resumes"; without it,
  the second resume would be refused "still going". A resume through another FluxNode service over the same Core is
  refused `resume.live` by the decision's claim.
- **`target-of.ts`**: a resume target now carries `carriesOn: { projectId, attemptId }` when the first run's result
  names an attempt. Pipelines never do: their map steps are runs of their own.
- **`create-fluxnode-service.ts`** (`start`): when `carriesOn` is set, the launch goes through `carryOns.launch`.
  - A refusal answers `{ code: "invalid_request", message: say, issues: [{ path: "/resumeHandle", code: "resume.<code>", message: say }] }`.
  - The run is held until `runs.get(runId).finished`.
- **`answer-first/carry-on/carry-on.ts`** (`whyNot`): every `waiting_for_person` attempt may now be carried on.
  - Before, only `interrupted` and `stuck_in_a_loop` were allowed. A permission or model-access wait already read as
    interrupted through `interruptedView`. A person-only check that returned "check missing" was refused.
  - The refusal would have left the resume handle that every waiting FluxNode run carries with nothing to do but start
    a fresh attempt, which a carry-on must never do. The person resuming is the answer the attempt waited for.
  - The refused code `waiting_for_person` and its words are removed (`answer.ts`, `refused-words.ts`). A row still
    `working` that is not live already reads as interrupted, so the unreachable fallback is now `live`.
  - Header comments in `carry-on.ts` and `index.ts` name the FluxNode caller.
- **No restart carry-on.** A run Core restarted under is read back with no result, so with no `attemptId`. Its
  resume is still a new attempt seeded by its act scope, as before. See Not verified.

### 2. Barrel import

`fluxnode/outputs/stored-rows.ts:9` now imports `"../../trial-ports/index.ts"`. The audit reports no import or cycle
violation for it.

### 3. Evidence `flowRuns`: cause and fix

- **Cause.** `evidence/flow-runs.ts` found an attempt's saved-Flow runs by listing the Flow's runs since the attempt
  began (`service.listFlowRunSummaries`). That listing is not strict. `summaries/store.ts`
  `tryWithRuntimeStreamStore` catches any error opening or reading the typed run store and returns `null`. The
  listing then falls back to the legacy flow-run summary index, which is empty whenever the typed store is in use.
  So any transient typed-store failure during an evidence read gives `flowRuns: []` with no gap: exactly the B13
  symptom.
  - Every other evidence read is strict. `readAutomationStudioFlowRunDetail` documents why treating a failed read as
    "not held" is wrong.
  - I could not reproduce B13's single empty read: 15 rounds of the old code returned `flowRuns` every time. So I
    cannot prove which transient failure hit that run. The silent fallback is the one path in evidence that turns a
    failure into "nothing", and the regression test below shows the old code answering exactly that.
- **Fix: read by id, from the segments Core knows.** No listing and no clock-window comparison.
  - `FluxNodeRun.segmentRunId` is new. `run-fluxnode.ts` sets it from `answered.attempt.runId`.
  - The run record keeps it (`run-store/record.ts`, `snapshot.ts`, `restore.ts`), so it survives a restart.
  - `FluxNodeRunRegistry.segmentsOf(attemptId)` returns the segments this Core's runs of that attempt ran.
  - `fluxNodeRunEvidence(service, run, segmentsOf)` passes them on; `create-fluxnode-service.ts` binds them.
  - `flow-runs.ts` takes `segmentRunIds` (known segments plus the attempt's latest). For each segment it does strict
    `getRuntimeSession` reads:
    - the segment session must carry `explorationAttempt.attemptId` = the attempt;
    - its `<segment>.flow-run` session must carry `attemptFlowRun.attemptRunId` = that segment.
  - A failed read is the existing gap.
  - **New gap:** when a later segment is read and none of the known segments is the opening one (its session
    `startedAt` equals the attempt's `startedAtMs`), the evidence says Core does not know the run that opened the
    attempt, instead of reading it as no Flow run.

### Docs

- `docs/fluxnodes/guides/chat-runs.md`, "Run again and Carry on":
  - the "bare resume starts a new attempt" caveat is removed;
  - it now describes the service entering the decision, the refusals with their issue codes, waiting attempts, and the
    purse.
- `docs/fluxnodes/guides/runs-and-people.md`: a new bullet, "A resume carries the same attempt on".

### Tests

- **New: `fluxnode/carry-on/tests/resume-carry-on.test.ts`** (beside its subject, which also keeps `fluxnode/tests/` at the 25-file limit).
  - **Budget ran out mid-exploration.**
    - A bare resume is refused `resume.no_budget_added` in words; no run is listed and the attempt row is unchanged.
    - With `addBudgetUsd: 1`: `achieved`, same `attemptId`, outputs hold the rows the first segment found, and 2 model
      decisions (it does not search again).
    - The attempt's `budgetUsd` is the old budget + 1, the extra spend is at most left + 1, and `startedAt` is
      unchanged with a new segment run.
    - A second resume of the same handle is refused `resume.achieved`.
  - **A person's Stop:** the same attempt id, `budgetUsd` the old budget + 1, one decision fewer, and the first
    segment's rows in the output.
  - **Saved Flow failed, then budget out:** goes on as the same attempt with budget the old budget + 1.
  - **`it.fails`:** the same scenario reaches `achieved`. This documents the defect below and flips once that is fixed.
- **`evidence-import-bind.test.ts`:**
  - The carry-on test now just resumes, since the service enters the decision. Wrapping the resume in the decision
    would double-claim the attempt.
  - It asserts `gaps: []` and the same `flowRuns` after `close()` and `restart()`, read from the run records.
  - New test: a replay's flow run is found, with no gap, while `listFlowRunSummaries` is mocked to answer empty.
- **Tests that encoded a bare resume of `budget_out` getting a fresh purse** now add budget:
  - `fluxnode-registry.test.ts`: asserts the bare refusal, then resumes with `addBudgetUsd: 0.0005`, giving the same
    attempt, `budget_out` again;
  - `idempotency.test.ts`: two tests, `addBudgetUsd: 1`;
  - `act-scope.test.ts`: the explore resume, `addBudgetUsd: 1`.

## Commands run and observed results

All from `packages/fluxiq` unless noted.

- **Baseline:** `npx vitest run .../fluxnode/tests/evidence-import-bind.test.ts -t "a run's evidence"` printed
  `3 passed | 10 skipped`.
- **Reproduction attempt** (scratch loop, since deleted): 15 rounds of explore, replay and evidence on the old code
  printed `B14 empties []`.
- **Determinism after the fix** (scratch loop, since deleted): `B14_ROUNDS=10`. All 10 rounds printed
  `replay=1:succeeded:gaps=0 carried=1:failed:gaps=0 same=true`.
- **Mutation checks**, each file restored with `cp` afterwards and checked by grep:
  - Forcing the carry-on path off in `start` made 3 of the resume tests fail: a bare resume was accepted, the Stop
    resume did not achieve, and the attempt ids differed.
  - Dropping `segmentRunId` from the record made the carried evidence test fail at the restart read
    (`expected [] to deeply equal [ [ …(2) ] ]`).
- **Affected files after the final code:** `fluxnode-registry`, `idempotency`, `act-scope`, `carry-on/` and
  `answer-first-run-task-flow` printed `Test Files 1 failed | 4 passed (5)` and `Tests 1 failed | 25 passed (26)`.
  - The one failure is `answer-first-run-task-flow` (out of scope, see Open questions).
  - The act-scope pipeline test passed in this run.
- **Full acceptance run #1** (before `FluxNodeCarryOns` and the 3 test updates): `npx vitest run src/framework/automation-service/service/fluxnode src/framework/automation-service/service/answer-first src/server/fluxnode-api`
  printed `Test Files 3 failed | 246 passed (249)` and `Tests 5 failed | 1529 passed (1534)`.
  - 4 failures were the resume tests listed above, which I then fixed.
  - The fifth was act-scope "a pipeline resumes each intentional equal-input invocation…". It failed at its first
    run's `budget_out` assertion (`stopped`, 121 s), before any resume: the run guard firing under load, as B2 wave 4
    recorded. It passed alone afterwards.
- **Full acceptance run #2** (final code), the same command: `Test Files 249 passed (249)`, `Tests 1534 passed (1534)`,
  exit 0, 814 s.
- **Typecheck:** `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit` printed nothing, exit 0, 0 errors in the whole package (final code). An
  earlier run, before `FluxNodeCarryOns`, also printed `exit 0` with 0 errors.
- **Structure audit** (from the Core root): `node scripts/structure-audit.mjs` printed
  `structure-audit: passed (441 warning(s), 1335 baselined)`. That is 0 violations, none of them engine-entry.
  - Advisory warnings in my paths: `create-fluxnode-service.ts` is 448 lines (it was 437), and `fluxnode/tests/` has
    25 files.
  - An earlier audit flagged my packed line and 27 test files; both are fixed.

## Not verified

- **A run Core restarted under is not carried on.** Its record has no result, so it has no `attemptId`. Its resume
  starts a new attempt seeded with its act scope's record. To carry it on, the run would need its attempt id before it
  ends: for example, set from the attempt's opening and written to the record. Nothing in the run learns it before the
  attempt answers today.
- **Pinned FluxNodes.** The hold applies only when the attempt's Flow matches the run's working Flow
  (`run-attempt.ts:123`). A pinned run works in the pin's proposal Flow, which I read as stable per pin (`pins.ts`
  `proposalFlowOf`). I did not test a pinned carry-on, and `pins.begin` rewrites task memory before the attempt opens.
- **The waiting cases.** Resuming a `waiting_for_person` run (permission, person-only check, stuck, model access) now
  carries the attempt on. I did not add a test per waiting reason.
- **HTTP, SDK, extension and live runs:** not run. They are out of scope.

## Open questions or contradictions found

1. **A carried-on attempt that published nothing cannot complete** (defect, `answer-first/attempt/run-attempt.ts`,
   not my path).
   - In `carriedOn()`, when the attempt holds a data declaration (explicit or automatic, `declaration.task !== null`),
     it always calls `automationStudioAnswerFirstRestoreResult({ evidence, ... })`.
   - If the earlier segment published no result, `evidence` is undefined. The restore then answers `ok: false`,
     "Exact contributing page provenance is missing or invalid", and `run.result.sourceUnavailable(...)` marks the
     result's source unavailable for the rest of the attempt.
   - The carried segment's own read then completes into `answer_first.processing_source_missing` with 0 rows. Seen in
     the decision history: `[2,"completion",…,"answer_first.processing_source_missing",…{"resultHolds":[{"totalRows":0}]}]`.
   - It completes only if the model declares its processing again. A fresh attempt in the same place achieves: my
     scratch run printed `achieved 2 {"records":[{"title":"Clockmaking",…}]}`.
   - This hits every "budget ran out (or stopped) before anything was published" carry-on, including the common case of
     a saved Flow that failed with no budget left.
   - Suggested fix (for the owner of `attempt/`): restore only when there is something to restore. Call the restore
     only when `evidence !== undefined` (or `shown` has rows). With nothing found so far, nothing is missing.
   - The `it.fails` test in `resume-carry-on.test.ts` flips to failing once it is fixed; then make it a plain `it`.
2. **`programs/automation-studio/api/tests/answer-first-run-task-flow.test.ts` fails by design** (not my path).
   - Its "Carry on…" test wraps `lane.fluxNodes.start({ resumeHandle, addBudgetUsd: 1 })` in
     `automationStudioAnswerFirstCarryOn` itself. The service now enters the decision too, so the inner resume is
     refused `resume.live` ("That attempt is still going.").
   - Fix: drop the outer wrapper and assert on the resume directly:
     `const carried = await lane.fluxNodes.start(ANA, { resumeHandle, addBudgetUsd: 1 }); const ended = await lane.ended(ANA, carried.value.runId);`
     then expect `ended` to match `{ status: "achieved", attemptId }`, and keep the budget and spend assertions on
     `getTaskAttempt`.
3. **Behaviour change.** A bare resume of a `budget_out` run (no `addBudgetUsd`) is now refused
   `resume.no_budget_added` rather than starting a fresh attempt with the whole budget again. This is the rule as
   briefed. Clients that resumed without adding budget need to add some; the SDK, extension and chat should be checked
   for such calls.
