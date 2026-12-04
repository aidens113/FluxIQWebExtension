# t1142: a client that leaves and comes back mid-run is one client (t1142b), and recordings the offline engine can run (t1142c)

t1142b's design and proof are unchanged and stay in this tree's history: the line of sessions, the tap claiming at
`session_ready`, unseen calls, "not covered at that point", and the dispatcher's `no_client` fix. This report is
t1142c, brief `briefs/t1142c-defects-recordings.md`.

## Outcome

Partial.

- **Fixed and proven by a test that fails without the fix:** Rule 5's recording half (one recording per attempt across an
  engine restart, a budget-out, or a Stop and carry on), WF-10, WF-14 (in Core's own tests), WF-2, WF-5, WF-13 and
  WD-7. Also a race found on the way: a Stop that lands while the model provider is starting a call was never heard.
- **Gone before this work**, no change needed: WF-11, and WD-5's refusal (`ambiguous_context`, fixed by t1142b). The two
  `lost-answer-not-twice` rows still marked "WD-5" are relabelled to their real cause, t1134 round 3.
- **Not met: `run.mjs --all --model simulated` reports 7 failed** (331 rows: 280 passed, 7 failed, 44 pending):
  - Six are the `engine-restart-during-run` rows, which this work made reachable. Before it, the run could not be found
    again after a restart, and those rows were marked pending on WF-10 and WF-14. Now the run is found, carries the
    same attempt on, and makes no act twice. The resumed run then ends `stopped` for two causes named below, neither
    one the restart itself.
  - One is `situation recording`: `environment_client.client_id_required`, from the environment client's new
    `clientId` rule (t1145's area). It is not mine.
- **Not started: the lead's mid-task request.** Merging Core dev (carrying t1140's 34ab90955) and making the offline trial
  restore secret input values. The hook refuses every git command that changes history or the index for a worker, so
  I cannot merge. The secret-inputs code is not in this tree. See Open questions 1.

## What changed and why

Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1142/!FluxIQ`. Paths are under `packages/fluxiq/src/framework/automation-service/service/`
unless they say otherwise.

1. **Closing the engine is not a Stop (WF-10).** Before, `fluxNodes.close()` stopped each run as a program's Stop does:
   the run ended `stopped` with no handle, and `run-dev.ts` closes runs first.
   - `fluxnode/fluxnode-run.ts`: a third way to stop, `interrupt(reason)` (first wins; `byClose`). A program's Stop and
     a person's Stop are unchanged.
   - `fluxnode/run-registry.ts`: `close(interruptAttempts)` first aborts the attempts' closing signal, then interrupts
     the runs (non-pipeline runs first), and waits for them. `add()` on a closed registry interrupts, never stops.
   - `fluxnode/create-fluxnode-service.ts`: `close` passes `closeAutomationStudioTaskAttempts(service)`, so each
     attempt stops where it stands and is kept unended.
   - `fluxnode/run-fluxnode.ts`: an interrupted run does not cancel its acts ("until landed"). A run whose attempt
     threw under the closing signal is interrupted, not failed.
   - `fluxnode/result-of.ts`: a run interrupted by close (and not stopped by a person) answers `waiting_for_person`,
     with `FLUXNODE_INTERRUPTED` and its resume handle.
   - `fluxnode/pipeline/run-fluxnode-pipeline.ts`: a pipeline interrupted by close answers the same way.
2. **The resume carries the same attempt (WF-14, Rule 5).** Before, a run restored with no result had no `attemptId`,
   so its resume started a new attempt with a second recording.
   - `answer-first/interrupted/opened-attempt.ts` and `answer-first/attempt/run-attempt.ts`: once the attempt's row is
     first kept, the run is told its attempt id (`run.attemptKept`).
   - `fluxnode/run-store/{record,snapshot,restore}.ts`: the record keeps `attemptId`. A restored run that never ended
     names it in its interrupted result, so `resume` carries that attempt on.
3. **Carried-on recordings (WF-5, WF-13).** `flow-recordings/carried-on.ts`: whether the attempt "had begun" before it
   was carried on is now whether it had sent anything to its client (an act, `core.run_node`, or any tool outside
   `core.*`). Before, it counted any step, so a resume after a budget-out with nothing sent had its one recording
   marked as lacking its start (`cut`). Stopped runs' recordings stay `part` and are not offered to the offline engine.
4. **A task that asks for no rows is not held to rows it read (WD-7).**
   - `client-gateway/trace-state/{types,recording,verdict,engine}.ts` (paths under `packages/fluxiq/src/`): a recording
     says whether its task asked for rows (`asksRows`). Where it did not, the last read is not its result, and the
     verdict asserts no `same_rows`.
   - `offline-trial/state/run.ts`, `answer-first/offline-engine/{engine,check}.ts`: `asksRows` comes from
     `processingDeclaration().task !== null`.
5. **A Stop that lands while the provider starts a call** (`packages/fluxiq/src/runtime/models/retry/call.ts`). The
   abort listener was attached after `provider.runTask(...)` was called. An abort raised synchronously inside it was
   never heard, and the call hung (it was the `runs_first` restart test's timeout). The listener is now attached first.
6. **Tests** (each fails without its fix):
   - `trace-state/tests/verdict.test.ts`: a task that asked for no rows (2 tests).
   - `fluxnode/run-store/tests/run-store.test.ts`: a run Core stopped under names its attempt.
   - `fluxnode/tests/no-client/tests/resumed-recordings.test.ts`: a budget run out before anything was sent keeps one
     `whole` recording, and offline passes.
   - `fluxnode/run-control/tests/parked-runs.test.ts`: close now answers waiting with handle and attempt.
   - `runtime/models/retry/tests/call.test.ts`: a Stop while the provider starts.
   - `framework/environments/offline/tests/engine-restart.test.ts`: `orderly`, `runs_first` and `killed`. Each waits with
     `FLUXNODE_INTERRUPTED`, a handle and an attempt id. Its resume achieves on the same attempt, pays once
     (`tap, pay, tap`), and keeps one recording: `whole` when stopped in order, `cut` when killed.
   - `.../offline/tests/reconnecting-kiosk-lane.ts`: `restart(how)`. `killed` copies the instance's files before the close
     and puts them back after it (leaving out SQLite's `-shm` index, as a crash does). It also gives the claim files
     (`*.owner`) an ended process id, since the killed engine and the new one share one test process.
7. **Harness** (Core `scripts/any-environment/`):
   - Pending markers removed for WF-10 and WF-14 (`situations/engine-restart-during-run.mjs`), WF-5
     (`budget-spent.mjs`), WF-2 (`no-client-at-start.mjs`), WF-13 (`stop.mjs`), WF-11 (`client-gone-mid-run.mjs`) and
     WD-7 (`worlds/orders/tasks.mjs`).
   - `situations/lost-answer-not-twice.mjs`: rows 2 and 5 relabelled from "defect WD-5" to "t1134 round 3", with the
     observed cause.
8. **Docs.** Core `docs/architecture/environments.md`: the bullet "The engine itself restarting" now describes the
   waiting run, the same attempt, one recording, and `cut` after a kill. The kill claim is now tested.

## Commands run and observed results

All heavy steps ran through `heavy-slot.mjs`.

- **tsc**, `node --max-old-space-size=8192 ../../node_modules/typescript/bin/tsc --noEmit -p tsconfig.json`
  (packages/fluxiq): exit 2 with 14 errors, all in two files I did not touch, and the same before my work:
  - `client-gateway/trace-matcher/tests/session-line.test.ts`: 13 × TS2345;
  - `runtime/recording/gateway-trace/attempt-recording/tests/joined-copy.test.ts`: 1 × TS2551.

  Both came with merge `6ddb6769d`.
- **vitest groups** over the changed directories: `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql
  src/client-gateway/trace-state src/framework/automation-service/service/{answer-first,flow-recordings,fluxnode,offline-trial}
  src/framework/environments/offline src/runtime/models/retry`.
  - parallel: `Tests 1 failed | 1424 passed (1425)`. The failure is
    `answer-first/attempt-store/tests/store.test.ts` "t1131 finding 16" at its 15 s limit. Rerun alone: `Tests 7 passed
    (7)`, finding 16 in 2894 ms. It is load, not my change.
  - real-sql: `Tests 5 failed | 830 passed (835)`. These five are the same five that fail with HEAD's sources (baseline
    `base1.log`, my sources set aside): client-reconnect "before the run's first act", "between two acts", "during a
    lasting act whose answer is lost", "more than once in one run", and resumed-recordings "is kept for what it is where
    an act went out and its answer never came".
- **The restart test after the last change**: `engine-restart.test.ts` real-sql gave `Tests 4 passed (4)`.
  - Earlier, `killed` failed in three ways that led to the lane above: `whole` instead of `cut` (the lane's "kill" had
    closed in order), "Another live or unverified engine owns this execution" (shared test process id), and EBUSY on
    `global.sqlite-shm`.
  - `runtime/models/retry`: `Tests 66 passed (66)`.
- **Harness before and after**, `repro.sh <tag> <items>` (each item runs `run.mjs --situation <name>` or `--world orders
  --task hold-and-back --runs 4`):

  | Item | Before | After |
  | --- | --- | --- |
  | no-client-at-start | 7 passed | 7 passed (WF-2 marker gone) |
  | budget-spent | 8 passed (marked) | 8 passed |
  | stop | 11 passed (marked) | 11 passed |
  | engine-restart-during-run | 6 passed, 5 pending (WF-10, WF-14) | 6 passed, 6 failed |
  | lost-answer-not-twice | 11 passed, 3 pending | 11 passed, 3 pending (relabelled) |
  | client-gone-mid-run | 6 passed, 1 pending (WF-12) | the same |
  | orders hold-and-back | 3 passed, 1 pending (WD-7) | 4 passed |
- **The whole harness**, `node scripts/any-environment/run.mjs --all --model simulated`: `331 row(s): 280 passed, 7
  failed, 44 pending`. The six restart rows and `situation recording` fail, as in Outcome.
- **Structure audit**, `node --max-old-space-size=8192 scripts/structure-audit.mjs` (Core root), run last:
  `structure-audit: passed (476 warning(s), 1279 baselined)`. Nothing downstream changed but this report, so the
  downstream audit was not run.

## Not verified

- **The restart rows reaching `achieved` in the harness.** What happens in each case:
  - **Stopped in order (row 2).** The resumed attempt finds the boost switch already done, goes on and completes. Its
    draft Flow is `switch, wait_until, schedule, switch, wait_until`, and the whole-Flow check fails step 5
    (`hub.wait_until` `argument_mismatch`: the boost is off, so the tank never warms). Repair goes round to 67 calls
    and 15 acts until the simulated model is stuck, and the harness stops it.
    - So the draft built from an attempt carried across a restart puts a wait after the last act. I did not read the
      drafting code, so the cause is not confirmed. My change made this path reachable; the draft is not my code.
    - Run folder: `scripts/any-environment/runs/t1142c-after-engine-restart-during-run/situation.engine-restart-during-run/run-2-engine-stopped-mid-run-resumed`.
  - **Killed (row 3).** Core answers the boost switch with `attempt.act_look_first` ("This act may already have
    happened"), which is right after a kill: the client did it, and Core never stored the answer. The harness's
    simulated model has a look only for the second switch, so it is stuck, and the harness stops the run.
    - The simulated model needs a move for an act that may have landed: look, then count the step as done when its
      effect shows.
    - Core's instruction text says "Check the page where its effect would show": a web word in Core (not my file).
- **A program following a run whose engine was killed** is never told the run's ending. Seen in the in-process kill:
  the follower had read events up to 30, and the restored run told `26:cost 27:ended`. A follower skips events at or
  below the last it read (SDK `follow-run.ts`). The server ends an empty stream for an ended run
  (`fluxnode/events/event-stream.ts`), and the SDK reconnects for ever by design.
  - The cause is that the run's record is saved after each event is told, and saves are combined
    (`run-store/project-store.ts`), so after a crash the restored numbering can fall below what a program read.
  - In the lane, part of the gap came from the old engine telling events while its files were being copied. In the
    harness's real process kill, the program did hear its ending (`waiting_for_person`), so how often a real kill hits
    this is not measured.
  - The test aborts its first program call in the killed case, with a comment naming this.
- `client-reconnect.test.ts` (4) and one `resumed-recordings` test fail before and after my work. I did not trace
  them; they look like the merged client-wait behaviour (runs end `waiting_for_person`, and the offline engine is not
  run).
- No browser, no live model, no downstream tests, no full Core suite.

## Open questions or contradictions found

1. **The lead's request to merge Core dev and restore secret inputs in the offline trial** cannot be done by a worker:
   the hook refuses `git merge` (and refused `git branch`).
   - 34ab90955 is not an ancestor of `task/t1142-client-reconnect` or of local `dev`.
   - Four of my uncommitted files are also changed by the incoming commits (`git diff --name-only HEAD...34ab90955`):
     `answer-first/offline-engine/check.ts`, `scripts/any-environment/situations/{lost-answer-not-twice,stop}.mjs` and
     `worlds/orders/tasks.mjs`.
   - Once the lead commits this work and merges, the offline trial (`offline-trial/state/run.ts`, which takes the
     recording) should take the same memory-only copy that `check.ts` makes from `runtime/recording/gateway-trace/secret-inputs/`.
2. **`docs/fluxnodes/guides/runs-and-people.md:99` says an engine shutdown leaves no handle.** That is now false. The
   file is t1145's (`docs/fluxnodes/`), so I did not edit it.
3. **Who owns the two restart findings?** The draft from a carried-on attempt (a trailing wait) and the follower that
   never hears a restored ending each need their own task. Fixing the follower means changing when a program is told
   an event: told only once it is saved, or an `ended` the program always hears. That touches the run, the registry,
   `events/event-stream.ts` and the SDK's `follow-run.ts`.
4. **`situation recording` fails on `environment_client.client_id_required`.** The script builds its client without a
   `clientId`; whoever added that rule (t1145) should update the script.
5. A keep-time guard for a recording with no session view was not added: no path reproduces one. The only remaining
   source is an unreadable claimed view, in `views/client-session.ts` (t1144's).

```text
Outcome: Partial
Changed: (Core) docs/architecture/environments.md; packages/fluxiq/src/client-gateway/trace-state/{engine,recording,types,verdict}.ts, tests/verdict.test.ts; .../service/answer-first/{attempt/run-attempt,interrupted/opened-attempt,offline-engine/check,offline-engine/engine}.ts; .../service/flow-recordings/carried-on.ts; .../service/fluxnode/{create-fluxnode-service,fluxnode-run,pipeline/run-fluxnode-pipeline,result-of,run-fluxnode,run-registry}.ts, run-store/{record,restore,snapshot}.ts, run-store/tests/run-store.test.ts, run-control/tests/parked-runs.test.ts, tests/no-client/tests/resumed-recordings.test.ts; .../service/offline-trial/state/run.ts; framework/environments/offline/tests/{engine-restart.test,reconnecting-kiosk-lane}.ts; runtime/models/retry/call.ts, tests/call.test.ts; scripts/any-environment/situations/{budget-spent,client-gone-mid-run,engine-restart-during-run,lost-answer-not-twice,no-client-at-start,stop}.mjs, worlds/orders/tasks.mjs. (Downstream) this report.
Validation: `vitest-groups --groups=parallel,real-sql <changed dirs>` -> parallel 1424/1425 (the 1 passes alone: 7/7), real-sql 830/835 (the same 5 fail at baseline); `engine-restart.test.ts` -> 4/4; `tsc` -> only the 14 errors already there; `run.mjs --all --model simulated` -> 280 passed, 7 failed, 44 pending; `structure-audit.mjs` -> passed (476 warnings, 1279 baselined)
Not verified: restart rows reaching achieved (draft from a carried-on attempt ends with a wait; the simulated model has no move for a may-have-landed act); a program following a killed engine's run never hears its ending; the lead's secret-input merge (workers cannot merge)
Report: C:/Users/osrs_/FluxStuff/fxwork/t1142/!FluxIQWebExtension/docs/working/environment-definition-plan/reports/t1142-client-reconnect.md
Notes: Closing is no longer a Stop: runs wait with handle and attempt, and resume on the same attempt with one recording (whole, or cut after a kill).
Fixed a hang in runtime/models/retry/call.ts: a Stop raised while the provider starts a call was never heard.
Lead to merge Core dev (34ab90955; check.ts and 3 harness files overlap), then brief the offline-trial secret-input wiring.
```
