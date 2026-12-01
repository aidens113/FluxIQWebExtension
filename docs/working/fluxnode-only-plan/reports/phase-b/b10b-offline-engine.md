# B10b: the offline engine in every default Answer First attempt

## Outcome

Done, with one deviation from the brief (where the module lives) and one consequence of B10a's wiring to note.

- **The engine runs after the draft.** It runs on every attempt that explored or repaired, against every counted
  recording (`recordings.list` plus `currentRecording()`), through `runAutomationStudioOfflineStateTrial`, which I
  did not change.
- **It repairs until the recordings pass.** On failures, a repair turn is told the gaps, and the engine runs again.
  This continues until no recording fails or the purse, a Stop or loop detection ends it. No count of tries ends it.
- **The model has a tool for it.** `core.run_offline` runs the Flow, or steps up to `to`, and can mark a recording
  replaced.
- **The attempt row records the result.** The `simulation` slot is written, and the offline rows go to the chat.
- **Proven provider-free.** Two recordings of different states: a Flow that fits one and fails the other is
  repaired until both pass. The measured model calls inside the engine are zero.

**Deviation: where the module lives.** The brief named `answer-first/attempt/offline-engine/`. That path is 10
segments deep, and the structure audit's limit is 9, so every file failed `[naming]`. I moved it to
`answer-first/offline-engine/`, which is still inside my owned `answer-first/**`.

**B10a's I-9 file was already there**, so I did not create it. Its `operations` cannot feed the engine: they hold
no answers. B10a's `AutomationStudioFlowRecordingTraces.traceOf(recording)` gives the whole trace, and the engine
reads that. I did not need to extend I-9.

## What changed and why

Core, `packages/fluxiq/src/`.

**The model tool.**
- `runtime/llm/node-tools/offline/{tool-id.ts,tool.ts,index.ts}` (new) declares `core.run_offline`.
  - Inputs: `from`, `to`, and `replace {old,new,why}`.
  - Effect: `observe`.
  - Its words are generic. A test asserts it says none of page, site, web, browser, click or url.
- `runtime/llm/node-tools/index.ts` exports it.
- `runtime/llm/evidence-loop.ts:476` keeps the tool's calls out of the drafted Flow, as is already done for
  `core.run_flow` and `core.set_result_processing`.

**The engine,** in `framework/automation-service/service/answer-first/offline-engine/` (new):
- `world.ts`: what a simulated run runs in.
  - A private `ClientGatewayService` and `RuntimeService` that no live client is ever connected to.
  - Rows go to a throwaway sink and are counted per node.
  - Runtime sessions stay in memory and are never written.
  - The judge calls no model.
  - There is no host runtime and no trial reads (no end view, no way-out handles).
- `zero-calls.ts` and `model-call.ts`: the engine runs under its own purse, opened at 2× the purse's rounding margin.
  - A priced model call inside is refused before it is sent.
  - Afterwards any spent, pending or refused call throws `AutomationStudioAnswerFirstOfflineModelCall`.
  - It is not the attempt's purse. That purse would make the trial runner's judge-affordability check refuse
    (`candidate.trial_unaffordable`) once the attempt is low on money. I measured this: with a zero purse, every run
    came back `not_run`.
- `engine.ts` and `report-of.ts`: one state trial per recording.
  - The simulated run's own step rows are kept out of the chat: it runs in a `pending` activity frame.
  - A recording the engine cannot read, or that it refuses or faults on, is `not_run` with why.
- `recording-result.ts`: the status of each recording and each draft step.
  - Recording status: `passed`, `failed` (a gap, or a violated assertion against a confirmed recording),
    `not_covered` or `not_run`.
  - Step status: passed, failed with why, `rowsOut`, or not covered.
  - Steps are mapped through `automationStudioAnswerFirstFlowRunStepsRan`, now exported from the `flow-run`
    barrel, so step numbers are the draft's.
  - Only Core's words are used: gap codes and field paths, never recorded values.
- `presented.ts`: what the model sees.
  - Everything is shown while it fits a view allowance of 4,000 estimated tokens.
  - Past that, passed steps fold to numbers first, then uncovered ones, then quiet recordings. Failures are always
    shown whole.
  - Only the view is shortened; the report keeps everything.
- `check.ts`: one engine run over an attempt's draft as it stands.
  - It makes the Flow from the steps the same way a saved Flow is made when it runs
    (`automationStudioAnswerFirstFlowRunAssemble`), with the caller's inputs bound and the result processing
    written in. The steps are copied; nothing on the attempt changes.
  - A stored recording's reference is `judged_yes` when the attempt that made it is `achieved` and `confirmed`.
    The current recording's is `judged_yes` when this attempt achieved its result.
  - Each recording's trace is copied closed into a fresh memory store per run.
- `after-draft.ts`: the stage and its rules (I-7).
  - Not explored: nothing happens and nothing is emitted.
  - No input: a note, and the slot stays empty.
  - Engine off: a note with `setBy`.
  - Nothing to run on: a note. This covers no recordings, recordings off, a domain with no state-engine half, and
    steps that are not a Flow yet.
  - Recordings exist and cannot be run: `failure` with the cause.
  - Only `achieved` or `taken_unverified` endings are repaired.
  - Loop detection: the same draft failing the same way gets one steer ("take a different way"); if it repeats
    after that, the repair ends and the result stands.
- `activity.ts`: rows with `detail.kind:"offline"`, `phase` `started` or `ended`, and `scope` `after_draft` or
  `tool`, with an `outcome` or a `note`. The person-facing words have no em dashes.
  - "Started" is emitted only when the engine really runs.
- `tool-call.ts`, `tools.ts`, `executor.ts`: the tool's handler.
  - It runs the engine, or replaces a recording. The old recording must be a saved recording of the Flow; the new
    one must be counted, from the same place, and not older.
  - Bad input is refused in Core's words.
  - Its state digest is the draft plus the recordings, so the repeat guard allows a rerun after an edit.
  - Each call goes on the attempt's trail.
  - The tool is offered only when the engine is on and the domain has a state-engine half.
- `failed.ts`: `AutomationStudioAnswerFirstOfflineEngineFailed`.
- `index.ts`.

**The attempt,** `answer-first/attempt/`:
- `contracts.ts`: `offline?: AutomationStudioAnswerFirstOfflineInput`.
- `state.ts`: `simulation?`.
- `keep.ts`: the attempt row carries `simulation`.
- `round.ts`: offers the tool and answers its calls.
- `index.ts`: type exports of the run and the rounds ending.
- `run-attempt.ts`:
  - `stagedThenRounds` now also returns whether the rounds ran (`explored`).
  - The stage runs between the rounds and `automationStudioAnswerFirstFinish`. A repair turn is
    `automationStudioAnswerFirstRounds(run, roundNote(run, note))`.
  - On `failure`, the attempt's answer is stored first, then it throws
    `flowBootstrapPhaseFailure("post_provider_validation", accounting, "flow_bootstrap.post_provider_validation_failed", new ...OfflineEngineFailed(cause))`.
  - I first threw a plain error, and the service reported it as
    `setup_needed / pre_provider_validation_failed`: "before anything was done or spent", which was false.

**Semantics decision: a domain with no state-engine half is "nothing to run on", not a failure.** The engine was
never able to run there, and the user's words are "unless it should have been able to". B10a now hands every
attempt an offline input, so without this every attempt on such a domain, including every existing fake-library
test, would have failed.

## Commands run and observed results

Run in `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ/packages/fluxiq` unless stated.

**The answer-first suite:** `npx vitest run src/framework/automation-service/service/answer-first`
- Result: `Test Files 3 failed | 209 passed (212)`, `Tests 3 failed | 1432 passed (1435)`, 724 s.
- All 19 of my new tests passed in that run (5 files).
- `rows/tests/row-sink-real-store.test.ts` failed (pre-existing).
  - The received object has the extra `source: {datasetCaptures: [], sourceState: "legacy_unknown"}`.
  - `git log -S legacy_unknown` names `bc7be576c` (2026-11-28) and `e5b289429` (2026-11-30), the record-source
    commits. The test was last changed in `c7b2c989a` (2026-11-23), before them. The test is stale.
- `tests/endings/tests/stalls.test.ts` failed (pre-existing): 6 lines where 3 are expected.
  - `0108caf6b` (t1099, 2026-11-28) made `automationStudioAnswerFirstModelServiceWait` (`attempt/say.ts`) emit a
    second event per wait, the status clear, with the same label "Waiting for the model service".
  - The test, last changed in `daa5cd34a` (2026-11-27), counts every event line holding that label. So 3 waits give
    6 lines. The waiting behaviour is right; the test's count is stale.
- `apply-proven/tests/old-modes.test.ts` failed, and is **new but not mine**.
  - The test greps `service.ts` for
    `if (authoringMode === "answer-first") return await (await import("./service/answer-first/index.ts")).runAutomationStudioAnswerFirstAttempt(`.
  - B10a's wiring changed that line to call `.../flow-recordings/index.ts")).automationStudioFlowRecordingAttempt(`.
  - Fixing it means changing the test's pattern. That belongs with B10a's `service.ts` change, so I left it.

**My tests:** `npx vitest run src/framework/automation-service/service/answer-first/offline-engine` → 4 files,
18 tests passed. The fifth file, `engine-failure.test.ts`, was added after this run and passed alone (1 test). All
19 passed again in the suite run above.

**Measured call counts (engine.test.ts):**
- Per engine run, `report.providerCalls` was `[0, 0]` across the repair.
- The outer purse showed `spentCalls() === 0` and `refusal === undefined` around the engine and around the whole
  repair loop.
- The recorded clients' `live.commands()` count was unchanged, and `localDispatches` was `[]`.
- When a model-call hold is made inside the engine, it rejects with `AutomationStudioAnswerFirstOfflineModelCall`.

**The repair:**
- First check: `recording.ready` passed, and `recording.late` failed with "the Flow ended on other rows than the
  ones the recording's result was read from".
- One repair turn was told this.
- Second check: both passed, giving `simulation {verdict: "passed", flags: 0}`.
- The chat rows were exactly `offline` started, ended, started, ended. No simulated step rows appeared.

**Run failure through the real service (engine-failure.test.ts):**
- The recordings store `list` was made to reject.
- The build threw with `diagnostic {code: "flow_bootstrap.post_provider_validation_failed", stage: "post_provider_validation"}`,
  with accounting.
- The chat row was "The offline check could not run | The Flow's recordings could not be read...".
- The stored attempt was `achieved`, with `simulation not_run` and 3 rows.

**Replay skips (replay-skips.test.ts, real service):**
- The exploring attempt had a domain note, and its row had `simulation {not_run,0}`.
- The replay (`run_flow`, zero decisions) had no `simulation` and no offline rows.

**Typecheck:** `pnpm --filter fluxiq check` → one error, in another worker's
`src/server/fluxnode-api/tests/fake-fluxnode-service.ts(51,3)` (missing `control`). None in my files.

**Structure audit:** `node scripts/structure-audit.mjs` (Core root) → `structure-audit: passed (594 warning(s), 1747 baselined)`.
- The first run had 19 violations in my files: depth, one barrel bypass, and packed statements in tests. All are
  fixed.

## Not verified

- **No live or web run.** The web domain's `webTraceStateDomain` on real recordings made by B10a's
  attempt-recording path has not been run. I have not checked whether those traces carry `session.claimed`, or
  give a reliable verdict. With no claim, the trial is refused (`incomplete_capture`) and the run fails with that
  cause.
- **A real model's repair turn after `achieved`.** `rounds()` is called with `completion.state.achieved` already
  true. The stage tests inject `repair`. Through the real service I did not exercise a model editing the draft and
  calling `core.run_offline`.
- **The tool's run path end to end.** `check.ts` was not run on a real attempt with the engine running. The tool
  tests cover replace, refusals and offering, and the service tests reach `check.ts` only up to "nothing to run on".
- **The offline Flow is not byte-identical to the saved one.** It is assembled from the steps without the draft
  save's stated-toggle stamping and loop-copy dropping. A Flow with those may send commands that differ from what
  the saved Flow sends.
- **The view allowance is mine.** I found no Core "current-view allowance", so 4,000 estimated tokens is my own
  named constant.
- **No recording saved after a failed run.** When the engine failure throws, B10a's recording save is skipped,
  since "a recording is saved only when the attempt answers". That attempt's recording is lost.

## Open questions or contradictions found

1. **`old-modes.test.ts` is broken by B10a's `service.ts` wiring.** Its pattern needs updating with that change.
2. **The failure code is borrowed.** An engine that cannot run surfaces as
   `flow_bootstrap.post_provider_validation_failed`, with the cause only in the chat row and the class name. A
   dedicated code (for example `flow_bootstrap.offline_engine_failed`) needs
   `runtime/flow-authoring/bootstrap/generation-failure/codes.ts`, which is outside my paths.
3. **A domain with no `traceStateDomain` is treated as "nothing to run on".** That is my reading of "unless it
   should have been able to". If the lead wants that case to fail instead, change one line in
   `offline-engine/check.ts`, but every non-web domain would then fail every exploring attempt.
4. **The brief's path is too deep.** `answer-first/attempt/offline-engine/` breaks the 9-segment depth rule; the
   module lives at `answer-first/offline-engine/`.

## Follow-up (B10c, wave 3)

Outcome: Partial. Items 1-4 and 6-8 are done. **Item 5 (interpretation spend) is blocked on a path I do not own**;
the cause and the exact change are below.

Paths below are relative to `packages/fluxiq/src/framework/automation-service/service/` unless they start with
`runtime/`.

### Items done

1. **A dedicated failure code.**
   - I added `flow_bootstrap.offline_engine_failed` to the `post_provider_validation` stage
     (`runtime/flow-authoring/bootstrap/generation-failure/codes.ts`).
   - `answer-first/attempt/run-attempt.ts` throws it, with accounting, once the answer is stored.
   - The failure-code tests pass with it, and its stage maps it to the post-model state (provider attempted, reply
     received).

2. **A failed attempt keeps its recording.**
   - Changed `flow-recordings/attempt.ts`, `answer-first/attempt/contracts.ts` and `run-attempt.ts`, plus one call
     site in `service.ts`.
   - The attempt callback now receives `identify`. `service.ts` passes it in as the attempt input's
     `recording: {identify}`.
   - The attempt identifies itself as soon as it has opened, with a reader of `{attemptId, path}`. It takes that
     back (`undefined`) on `setup_needed`, so an attempt that tried nothing keeps no recording.
   - If the attempt throws, `attempt.ts` saves the recording under the attempt's last id and the route from its
     path, then rethrows the attempt's own error.
   - A save that fails at that point is said in the chat ("The recording was not kept"). It is never thrown in place
     of the attempt's error.
   - Before, the recording was lost: the success path read `answer.attempt`, and a throw has no answer.

3. **The offline Flow is exactly the saved Flow.**
   - The assembly moved out of `draft-save.ts` into `answer-first/draft-assembly/`.
     - `assembled.ts` does input binding, loop-copy dropping, result processing, the completion check, the
       output-held check and stated-toggle stamping. It never changes the attempt.
     - `candidate.ts` makes the candidate digest the one way.
   - `attempt/draft-save.ts` and `offline-engine/check.ts` both use it. The second assembly in `check.ts` is gone.
   - `upTo` filters the steps before that same assembly when the tool asks for a range.

4. **Take over and hand back act on a live attempt.**
   - The attempt input gains `runControl` (`service.ts` passes `this.runControl`).
   - `answer-first/run-control/open.ts` opens the attempt session's run on it and closes it when the attempt ends.
   - FluxNode finds a run's session by run-scoped activity (`fluxnode/run-control/session-runs.ts`). So the run says
     once, as a status-only event under its session id, that it is working. Nothing is added to the chat.
   - `run-control/hold-gate.ts` holds before every call the attempt sends to the target, via the run controller's
     `checkpoint`.
   - A saved Flow's run inside the attempt gets the same gate as its graph options' `runControl` (`flow-run/ports.ts`,
     `flow-run/flow-run.ts`, `attempt/flow-stage.ts`).
   - A held run that is stopped sets `controlStopped`, which `rounds.ts` reads as a person's Stop.

6. **Old tests.**
   - `apply-proven/tests/old-modes.test.ts` now asserts the same property at the new call site:
     `automationStudioFlowRecordingAttempt(... async (offline, identify) => ...runAutomationStudioAnswerFirstAttempt(`
     under the answer-first branch, still exactly one call.
   - `rows/tests/row-sink-real-store.test.ts`: **the test was wrong.** `bc7be576c` and `e5b289429` intentionally added
     each batch's source lineage to the dataset evidence. A read handed no capture receipts says so honestly, as
     `legacy_unknown` with no captures (`engine/automation/records/source/lineage.ts:54-56`). The expectation now
     includes that field.
   - `tests/endings/tests/stalls.test.ts`: **the test was wrong.** t1099 (`0108caf6b`) correctly clears the live status
     line after each wait, with a status-only event (no row) under the same label. The test counted every event line,
     not chat rows. It now counts lines with a row: three.

7. **Imports go through barrels.** No offline-engine file imports `offline-input.ts` directly; they use the
   `flow-recordings` barrel. The audit names none of my files.

8. **No new constant for the view allowance.**
   - Core has no token-denominated current-view allowance. The model-view token allowance from the full-page plan
     (20,000 estimated tokens, `core:utf8-bytes/3 (estimate)`) lives in the web domain:
     `!FluxIQWebExtension/domain/src/runtime/llm-evidence/tools.ts:131`, `viewOptions.tokenAllowance ?? 20_000`.
   - Core's `runtime/model-presentation/` presenter takes `allowanceTokens` per request, and no consumer passes one
     yet.
   - Core's own current-view budget is `AUTOMATION_STUDIO_LLM_PAGE_BUDGET_CHARS` (20,000 characters per delivery,
     `runtime/llm/view-channel/budget.ts`), or the domain's `pageChannel.budgetChars`.
   - `offline-engine/presented.ts` now uses that budget in characters: the run's `pageChannel.budgetChars`, else
     Core's default. My 4,000-token constant and the chars/4 estimator are gone.

### Item 5: blocked

`service.ts:1556` builds the attempt's purse with `repair: Boolean(repairBrief) || authoringMode === "answer-first"`.
`flow-bootstrap-commands/creation-purse.ts:81` (`interpretationUsd = repair ? 0 : ...`) then drops the caller's
interpretation spend for every repair-shaped purse.

Answer-first needs half of that behaviour:
- **Keep:** no creation record read or written. A creation record would carry every attempt's spend into the next.
- **Change:** the interpretation spend should be carried.

The root-cause change is one input on `automationStudioFlowBootstrapCreationPurse`, for example
`carryInterpretation?: boolean`, read as `interpretationUsd = repair && !input.carryInterpretation ? 0 : input.interpretationCostUsd ?? 0`.
`carriedUsd` already adds it when there is no creation record. `service.ts` would then pass
`carryInterpretation: authoringMode === "answer-first"`.

`creation-purse.ts` is not in my owned paths, so I changed neither file. Nothing within my paths can fold it in: the
purse's carried spend is set only in its constructor.

### Tests added
- `answer-first/run-control/tests/take-over.test.ts`: the real service, and FluxNode's own `fluxNodeSessionRuns` and
  `fluxNodeRunControl`, provider-free.
  - A take over as the model answers its press holds the attempt before the press: `{state:"paused", holder:"person"}`,
    with only the read sent.
  - The hand back is answered.
  - The attempt then reaches `achieved`, with the card renewed exactly once and its run closed.
  - The hand back fires on the attempt's own "paused" event. An earlier 150 ms timer raced under the full suite's
    load (it saw `pause_requested`) and was replaced.
- `offline-engine/tests/engine-failure.test.ts` now also asserts the code `flow_bootstrap.offline_engine_failed`, and
  that the failed attempt's recording is kept under its attempt id with route `explore`.

### Commands and observed results (B10c)
- **Full suite:** `npx vitest run src/framework/automation-service/service/answer-first`, before the take-over timing
  fix: `Test Files 1 failed | 212 passed (213)`, `Tests 1 failed | 1436 passed (1437)`. The one failure was the timer
  race described above. **After the fix, the same command → `Test Files 213 passed (213)`, `Tests 1437 passed (1437)`.**
- **Take over alone:** `npx vitest run src/framework/automation-service/service/answer-first/run-control`, 3 runs →
  `Tests 1 passed (1)` each time.
- **Recordings and settings:** `npx vitest run src/framework/automation-service/service/flow-recordings src/framework/automation-service/service/offline-settings`
  → `Test Files 3 passed (3)`, `Tests 15 passed (15)`.
- **Failure codes:** `npx vitest run .../offline-engine/tests/engine-failure.test.ts src/runtime/flow-authoring/bootstrap/generation-failure`
  → `Test Files 14 passed (14)`, `Tests 369 passed (369)`.
- **Typecheck:** `pnpm --filter fluxiq check` → no errors in my files. The remaining errors are in B6's
  conversation/program tests (`answer-first-chat-road.test.ts` and others: `fluxNodes` missing, `answered` not on the
  outcome).
- **Structure audit:** `node scripts/structure-audit.mjs`, final run after the suite →
  `structure-audit: passed (593 warning(s), 1736 baselined)`. The run before it showed 23 violations, all in other
  lanes' files.
  - Earlier runs flagged my files three ways, all fixed:
    - `attempt/` grew to 29 files, so the new modules moved to `draft-assembly/` and `run-control/`;
    - a value import cycle through `attempt/index.ts`, cut by the move;
    - one `as never` and two packed statements in tests.

### Not verified (B10c)
- **No dedicated test that the two Flows are identical.** It holds by construction: one function, one candidate
  builder.
- **No test of the recording save failing on the throw path.** The note is emitted, but I didn't force a save failure.
- **No take over during a saved Flow's run inside an attempt.** The gate is wired into its graph options; only the
  rounds path is tested.
- **The run-scoped status events.** "Working on the task" at open and a final "The task's work ended" at close may
  show as a separate run entry in a panel that lists run-scoped activity. I did not check the panel UI.

## Follow-up (B10c, wave 4): interpretation spend reaches the attempt's purse

Outcome: Done.

**Cause.** `service.ts` builds every answer-first attempt's purse with `repair: true`.
`flow-bootstrap-commands/creation-purse.ts` then set `interpretationUsd = repair ? 0 : ...`. So the caller's
`interpretationCostUsd` was dropped. That covers a FluxNode run's `context.interpretationSpend`, which
`fluxnode/run-context/attempt-request.ts` maps into the generate request, and the chat's reading too.

**Fix.**
- `automationStudioFlowBootstrapCreationPurse` gains `carryInterpretation?: boolean`. It now computes
  `interpretationUsd = repair && carryInterpretation !== true ? 0 : interpretationCostUsd ?? 0`.
- With `repair`, the creation record is still never read or written, so `carriedUsd` is the reading's spend alone.
  One attempt's spend never carries into the next.
- `service.ts` (the answer-first call site) passes `carryInterpretation: authoringMode === "answer-first"`. Other
  repairs are unchanged.
- The spend is carried in dollars, which is what `purse.spentUsd()` and hence the attempt's `spend.usd` and the
  FluxNode result's `cost.usd` read.
- It is not added to the attempt's call count. `spentCalls()` is documented as "excluding interpretation", and the
  attempt input carries no interpretation call count.

**Tests (provider-free).**
- `flow-bootstrap-commands/tests/creation-purse.test.ts`, new case:
  - an answer-first purse opens at the reading's $0.004 and adds its own calls;
  - the next attempt's purse opens at $0;
  - the creation record is untouched;
  - a plain repair still carries nothing.
- `answer-first/caller/tests/interpretation-spend.test.ts`: two FluxNode runs through the real service with the same
  script.
  - The one whose `context.interpretationSpend` is `{usd: 0.004, calls: 1}` has a result `cost.usd` exactly $0.004
    higher, with the same number of model decisions.
  - A later run of the same spec does not carry it.
  - **Negative check:** with the call site's flag temporarily set to `false`, this test failed
    (`expected +0 to be close to 0.004`). The file was then restored byte for byte from a copy.

**Commands and observed results (wave 4).**
- **The two new tests:**
  `npx vitest run .../answer-first/caller/tests/interpretation-spend.test.ts .../flow-bootstrap-commands/tests/creation-purse.test.ts`
  → `Tests 5 passed (5)`.
- **The two acceptance dirs:**
  `npx vitest run src/framework/automation-service/service/answer-first src/framework/automation-service/service/flow-bootstrap-commands`
  → `Test Files 1 failed | 238 passed (239)`, `Tests 1 failed | 1576 passed (1577)`. It took 3,813 s on a machine
  running several other lanes' suites.
  - Every answer-first file passed.
  - The one failure is `flow-bootstrap-commands/tests/candidate-tool-cards.test.ts:75`: it expects
    `"Saving the Flow's steps — not done"` and receives `"Saving the Flow's steps: not done"`.
  - It was there before my change. Committed `c5af60321` (2026-11-28, "Show screened model messages") changed the
    activity wording from the em dash to a colon (`runtime/automation-activity/`, in line with the user's "NO EM
    DASHES" rule) and did not update this test.
  - The behaviour is right and the test is stale. It is not one of `creation-purse.ts`'s tests, so I left it.
- **Typecheck:** `node node_modules/typescript/bin/tsc --noEmit` (packages/fluxiq) → `exit 0`, 0 errors.
- **Structure audit:** `node scripts/structure-audit.mjs` → `12 violation(s) across 3 rule(s)`, none in my files: as-never,
  imports and statement-packing in other lanes' `apps/web/src/features/...` files and
  `programs/_shared/key-access/tests/key-session-payment.test.ts`.
  - An earlier run crashed (ENOENT) on a temp `apps/web/vitest.config.ts.timestamp-*.mjs` that another lane's vitest
    wrote and deleted during the scan. The rerun is the one quoted.

