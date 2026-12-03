# r-replay (t1130, workers r and r2)

## Outcome

Partial. The fix, its tests and the red/green runs are done. The supervisor took over the remaining runs: the rest of the `fluxnode/tests` real-SQL group, the Core rebuild and both downstream proofs. No known unfinished or wrong line.

## The cause, as confirmed

`answer-first/completion/check.ts` refused a completion as `answer_first.nothing_to_judge` when it held no row, no act and no answer. A stated press on a control already in its state lands nothing, so the act record holds nothing (`run-acts/node-answer.ts`). An action-only replay whose one act was already done therefore held nothing. It was refused before the developer's check was asked, and the attempt went on to the rounds and a model call.

## What changed and why (Core, `framework/automation-service/service/`)

- `answer-first/completion/states-held.ts` (worker r, kept; header extended) counts the steps of a replay that were passed over with `already_in_state`.
- `answer-first/completion/check.ts`: such a count makes the completion something to check, as a landed act does.
  - r2 added: it counts nothing where nothing checks (judge `off` and no check).
  - r2 added: `state.statesAlone` is set when the completion held only such states (no row, act, answer or ready dataset).
- `answer-first/completion/whole-run.ts` (new, exported from the barrel): whether a run proved its Flow. This was `wholeRunYes` in `attempt/remember.ts`. A yes over `statesAlone` is no proof.
- `attempt/remember.ts` (`provenWhole`) and `attempt/ending.ts` (applying the Flow to the person's Flow) both read `whole-run.ts`.
  - Without this, worker r's fix let a run that pressed nothing mark a never-proven Flow as proven, apply it, and let every later replay stand unjudged. That is against "a trial that would start already in the asked-for end state" not being meaningful. The second mutation below shows it.
- Tests:
  - `completion/tests/states-held.test.ts` (new, 8 cases).
  - `fluxnode/tests/already-done/tests/already-done.test.ts` (6 cases; 4 are new).
  - `hold-lane.ts` gained a judge that says yes, and `kept`.

## The four checks

1. **Which steps count.** Only `ran: "skipped"` with `skipped: "already_in_state"`, and only where `reachedEnd`.
   - The word comes from the client's own answer on a succeeded attempt (`engine/automation/node-execution/already-in-state.ts`).
   - Every other reason, a missing reason, and every other `ran` value count 0; each has a unit case. A replay that stopped short counts 0. A later round or a carried-on attempt has no replay record, so it counts 0 too.
   - The engine does not require the step to carry `ensureState`; it takes the client's word. I left that as it is.
2. **No check and judge `off`.** With worker r's code it ended `achieved`, unverified, on the skipped press alone. The `judge: "off"` branch decided it (`takenUnverified`), and a misread state was returned too. I judged that wrong by the brief's rule, so a held state alone is now nothing to judge there, and the attempt goes on to its model as before.
   - Cost: an unchecked action-only FluxNode pays a model call on every replay that is already done, and at `budgetUsd: 0` it ends `budget_out`. A landed act or rows are still taken unverified, as before. To have zero calls there, the one line to change is `const statesHeld = unchecked ? 0 : ...`.
3. **`judge: "auto"` and no check.** The existing rule (`replay-stands.ts`) covers it: `already_in_state` is no deviation, so a Flow proven whole and confirmed stands on its record with 0 calls.
   - Until a run that really pressed was judged yes, the deviation is `flow_not_proven` and each such replay is 1 judge call. The proof runs the sequence explore, held x2 (1 judge call each, `provenWhole` false), pressed (1 call, proven), held x2 (0 calls).
   - The proven case trusts the client's reading, as that rule already does for every passed step.
   - `judge: "always"` is always judged.
4. **Rows as well as an act.** Such a run was never refused as nothing to judge. The proof has the act already done and the rows read: the check is asked once, 0 model calls, the typed rows are returned. With the list then emptied it does not end achieved. A proven replay whose read came back empty is judged (`shape_differs`, unit case). Rows and acts keep their old paths and are never `statesAlone`.

## Commands run and observed results

In Core `packages/fluxiq`, `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql ...` unless said. The machine was at 100% CPU throughout, so runs were slow.

- **Green before the whole-run move**, `.../fluxnode/tests/already-done .../completion/tests/states-held`: `Tests 8 passed (8)`, `Tests 6 passed (6)`, `all groups passed: parallel, real-sql`.
- **Red 1**, one line mutated to `const nothingDone = acts.length === 0;`:
  - unit: `3 failed | 5 passed (8)`, first `AssertionError: expected { ok: false, …(2) } to deeply equal { ok: true }`.
  - real-SQL proof: `4 failed | 2 passed (6)`. The first is `"status":"stopped" ... "cost":{"calls":1` with checks `expected [] to deeply equal [ true ]`, which is the reported defect.
- **Red 2**, both r2 guards removed, proof only: `3 failed | 3 passed (6)`. They were `expected { provenWhole: true, …(2) } to match object { provenWhole: false, applied: false }`, the same for the judged sequence, and `expected 0 to be greater than 0` (the unchecked state was taken).
- **Restored.** My first restore of the `unchecked` line did not apply (a trailing space was lost). `git diff` showed it, I stopped the runs that had started on it, and fixed it. `git diff` now shows `const statesHeld = unchecked ? 0 : automationStudioAnswerFirstStatesHeld(input.replay?.());` and `const nothingDone = acts.length === 0 && statesHeld === 0;`.
- **Final code**, `answer-first/attempt/ answer-first/completion/ answer-first/apply-proven/ fluxnode/tests`:
  - parallel group: `Test Files 41 passed (41)`, `Tests 228 passed (228)`.
  - real-SQL group: cut off before its summary. No `FAIL` line in what it printed. `already-done.test.ts (6 tests)` passed, printing `t1130 already-done replay {"status":"achieved","path":"replayed","modelCalls":0}` and `t1130 misread replay {"status":"stopped","checks":[false],"modelCalls":1}`.
- **Core typecheck** (8 GB), final code: `tsc exit 2`. Two errors, neither in my files: `src/programs/automation-studio/api/handlers/tests/dataset-evidence-routes.test.ts(55,89)` TS2353 and `.../run-control.test.ts(54,15)` TS2412.
- **Core structure audit**, final code: `structure-audit: passed (456 warning(s), 1325 baselined).` An earlier run failed on my file making `attempt/` 26 files, so I moved it to `completion/`.

## Not verified

- The whole real-SQL group to its summary, on the final code.
- The Core library rebuild and both downstream proofs. `alreadySavedReplay.modelCalls` 0 is therefore expected from the Core proof, not observed downstream.
- The real extension.

## Open questions or contradictions found

- `answer-first/attempt-store/outcome-of-record.ts` `savedOf` (not owned) reads any `run_flow` + `achieved` + `liveSteps > 0` attempt as `state: "ready"`. After a replay that only found its state held, the saved line can say ready while the task memory says not proven. The attempt record would need to carry the fact (for example the kept replay verdict with its held-only mark), and this line would read it.
- A FluxNode replay standing on its record has no `confirmedBy`, so `fluxnode/result-of.ts` labels it `unverified` while its status is `achieved`. This predates t1130 and holds for every on-record replay.
- A repeat whose passes were all skipped takes its last pass's reason (`flow-run/steps-ran.ts`, `ranOf`), so an earlier `absent_not_done` pass under a last `already_in_state` one is not a deviation. Read in the source, not reproduced.

## For environment phase 2

Read from source only; not run and not changed.

- **What is wrong.** Downstream `domain/src/runtime/offline-reads/state-domain/answer-reading.ts`, `webTraceStateReadAnswer`, reads `payload.skipped === "already_in_state"` as `succeeded`. In Core `client-gateway/trace-state`:
  - `recording.ts` then adds the skipped press to every later call's `actsBefore`, as a state-changing act.
  - `end-check.ts` requires a Flow to use it, or reports it as skipped.
  - `walker.ts` `act()` treats it as a landed act: used once, then `would_repeat_act`.
  - The contract already has the right word. `ClientGatewayTraceStateCallOutcome` includes `no_effect`, which starts no new state; nothing in the web domain answers it.
- **Change 1 (downstream), `webTraceStateReadAnswer`:** `const skipped = payload?.skipped === "already_in_state";` and `outcome: !succeeded ? "failed" : skipped ? "no_effect" : "succeeded"`. `recording.ts` and `end-check.ts` then need no change, since both test for `succeeded`.
- **Change 2 (Core), `walker.ts` `act()`, the filter:** `const same = acts.filter((entry) => entry.key === key && this.domain.recordedAnswerFits(operation, entry.call.answer));`, as `read()` does. `same` is today matched by key alone.
- **Change 3 (downstream), `webTraceStateRecordedAnswerFits`:** it returns true for everything but a list read. For `web.dom.click` with a readable `ensureState`: a recorded answer with a `payload.toggle` fits only when that toggle is the stated state; a `skipped: "already_in_state"` answer fits only when the recorded command stated that same state; an answer with neither fits as today. That needs the recorded operation beside its answer, so either the port gains it or the skip is compared by key only.
- **Change 4 (Core), `walker.ts` `act()`:** once skips are `no_effect`, `landed` leaves them out.
  - With only skips recorded, the press is answered by the `landed.length === 0` branch as `act_recorded_failure`. The answer is right and changes nothing, but it bypasses the place and acts-done checks, and the rule's name is wrong for it.
  - With a landed press and a later skip under one key, the second press gaps `would_repeat_act` though the recording answers it.
  - So split that branch, before `landed`: answer a `no_effect` entry of `same` whose node is in `placesFromHere()` and for which `sameActs(entry)` holds, leaving `usedActs`, `doneActs` and the node as they are, under a rule of its own (`act_no_effect`). Only failures keep `act_recorded_failure`.
- **Tests to write first.** A recording of a press that landed then the same stated press skipped, walked by a Flow that makes both (passes, 0 gaps); the same recording walked by a Flow that makes only the first (passes, not `recorded_act_skipped`); and a recording whose press flipped the control out of the stated state (gap, never an answer).

## Supervisor note

The remaining acceptance was run on the final tree and passed (`t1130-supervisor.md`); `alreadySavedReplay` is achieved with 0 calls.
