# g-restart-attempt (t1125 item 10): a Core restart while an attempt is running

Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1125/!FluxIQ`, branch `task/t1125-fluxnode-followups`. Core paths below are
under `packages/fluxiq/src/framework/automation-service/` unless they say otherwise. Line numbers in the trace are from
the files as I found them, before my change.

## Trace: what `close()` did mid-attempt (step 1)

`service.ts:465-469`. `close()` closed command runs, command contexts, parked-run expiry, then waited on the task
memory's `drained()`, then closed the UI cache, the domain build state and the project database pool. Nothing in it
knew an answer-first attempt was running. The in-flight counter (`service/answer-first/attempt-in-flight/`) had no
writer: phase B removed `track.ts` and left `count.ts` reading a counter that is always 0. So `close()` returned at once
and the attempt kept running against the closed service, at every point:

- **Before an act is sent.** The act gate writes the act as `may_have_landed` and waits for that write before it
  sends anything (`runtime/answer-first/act-record/gate/act-gate.ts:95-97`, `record.ts:241-262`). That part was already
  durable. But after `close()` returned, nothing stopped the attempt from going on to send the act. The Flow's act
  store is a plain JSON file (`service/answer-first/run-acts/store.ts:130-137`), so those writes still landed.
- **A lasting act in flight.** The record already said `may_have_landed`, so a crash here is safe. But the attempt
  was still waiting on the target (`attempt/run-attempt.ts:335`, `domain: (call) => run.options.executeTool(call)`). A
  client that went away never answers, so the attempt never ended. If the client answered later, the gate settled the
  act and the attempt carried on (`act-gate.ts:111-126`). Its act writes then landed in `attempt-acts.json` after the
  next Core had read it.
- **After it landed, before its record is written.** `settled()` queues its write and nothing waits for it
  (`record.ts:297/308`, `void this.changed()`). The gate then waits for it (`act-gate.ts:125`), but `close()` did not
  wait for the gate. The Flow-store half (JSON) lands late. The task-memory half fails once the pool is closed:
  `database.ts:85`, "pool is closing".
- **During a model call.** The harness call uses the build's cancellation signal only (`service.ts:1373`,
  `attempt/decide.ts:50-66`). `close()` aborted nothing, so the call ran to its end and the rounds went on.

The failing test (below) showed it: `close()` returned while the attempt was still waiting on a held press.

**Second cause, found while fixing the first.** Making `close()` wait for the attempt alone was not enough. The build
writes more after its attempt answers: the attempt's recording (`service/flow-recordings/attempt.ts:95`, not best
effort) and the end of the domain build. Those raced the pool closing. The recording save was refused, the build's
catch made that a generation error, and the setup table turned it into `setup_needed`, which tells the person
"Something went wrong getting this ready, before anything was done or spent". That is false. Observed:
`expected an answer, got setup_needed`. So `close()` has to wait for the whole build call, not only the attempt.

## Outcome

Done, with one edit outside the literal `close()` method, flagged below.

**Choice: stop safely, do not wait.** Waiting for a running attempt to end on its own could take a whole task. Waiting
for the target to answer a call in flight cannot be promised at all, and the brief rules out a timeout. Three things
make stopping safe:

1. A lasting act is already on the record as `may_have_landed` before it is sent.
2. The act gate settles a call that throws as `uncertain` and flushes it (`act-gate.ts:103-107`).
3. A row nobody is working on already reads as interrupted and can be carried on (`../interrupted/`).

So `close()` stops each build where it stands, waits only for work that is sure to finish (record writes, the row,
the build's own writes), and the task waits to be carried on. A restart writes no ending and fails nothing.

## What changed and why

Core:

- **`service/answer-first/attempt-in-flight/`**: the service's registry of running builds. It holds a closing
  `AbortController` and a `closed` flag.
  - `counter-of.ts` is replaced by `held-of.ts`. `count.ts` now counts running builds.
  - New files, one export each, all in the barrel: `track.ts` (`trackAutomationStudioTaskAttempt`), `close.ts`
    (`closeAutomationStudioTaskAttempts`), `closed-error.ts` (`AutomationStudioTaskAttemptClosed`), `until-closing.ts`
    and `closing-cancellation.ts`.
  - `until-closing.ts` lets go of a target call when closing starts, and sends nothing after.
  - `closing-cancellation.ts` puts the closing signal into the build cancellation's `signal`, `checkpoint` and `tool`.
- **`service.ts`**:
  - `close()` stops and waits for running builds first, before command runs, task memory, caches and pools close.
    Command runs may drive attempts, and the attempts' writes need the pool.
  - **Outside `close()`:** the build entry `generateFlowBootstrapAdaptation` (one line, around line 1380) now runs
    inside `trackAutomationStudioTaskAttempt(this, ...)`. This is what close waits for, and it is the second cause
    above. Neither edit added a line: service.ts stays at its 3699/3700 baseline. Another worker (f-build-lifecycle)
    edits lines 1435-1458 of the same method body; my edit is at the method's first line.
- **`service/answer-first/attempt/run-attempt.ts`**:
  - The attempt reads the service's closing signal and wraps its cancellation, so model calls, waits, the saved
    Flow's run and tool calls all hear it.
  - Every call to the target (the chain's `domain` and the end-view look) goes through `until-closing`.
  - The permission question's wait gets the closing signal.
  - `worked()` catches a stop for closing (and `stopIfClosing` runs before any ending would be written). `stoppedForClose`
    then flushes the act record, keeps the row unended (`working`), tells the person in plain words, and answers its
    caller with the row as the interrupted view reads it (`waiting_for_person`, `interrupted`). A FluxNode run on top
    therefore waits with a resume handle (`fluxnode/result-of.ts` already maps that) and never reads as failed or
    as needing setup.
- **`attempt/contracts.ts`**: optional `closing` signal on the attempt input.
- **`run-acts/act-writes.ts`**: optional `closed()`. After close, act writes are refused, so no late write lands over
  what the next Core reads.
- **`fluxnode/run-store/restore.ts`**: I kept lane a's `failed` / `run_failed` for a restarted run whose secret
  inputs were withheld, and revised its words.
  - Why keep it: secrets are never in the record, so nothing can carry the run on. A resume handle would promise what
    `target-of.ts:96` refuses.
  - Why change the words: a new run is a new act scope and does not carry the earlier run's acts
    (`attempt/opening.ts`, seedOf). The old words, "Start it again", hid that the run may already have acted. They now
    say plainly that it may have done part of its work, and to check before starting it again.
- **Docs**:
  - `docs/architecture/automation-studio/llm-flow-bootstrap.md`: new paragraph "A closing Core stops its attempts and
    waits for them", including what it does not cover.
  - `docs/fluxnodes/guides/runs-and-people.md`, "Runs survive a restart": the closing behaviour and the secret-input
    case.

Tests:

- `service/answer-first/tests/close-mid-act.test.ts` (new, real-sql). A held press: the target counts the renewal and
  never answers. Then `close()`. It asserts:
  - close finishes;
  - the caller was answered `waiting_for_person` / `interrupted`, with no `endedAtMs`;
  - the act is `may_have_landed` in the answer, in the Flow's store and in the task memory, read by a new service on
    the same root;
  - the raw row is unended and reads as interrupted;
  - releasing the held answer after close changes neither the target's calls nor the record;
  - the next Core's attempt asks for the press again, and the card is still renewed exactly once.

  A second case covers close with nothing running, and close after an achieved attempt.
- `attempt-in-flight/tests/closing.test.ts` (new): close, waiting, refusal after close, letting go of a call that
  never answers, and the cancellation wrapper.
- `run-acts/tests/act-writes-closed.test.ts` (new): writes refused after close leave both copies unchanged.

## Commands run and observed results

All from `packages/fluxiq` unless noted.

**New test before the fix.** `npx vitest run src/.../answer-first/tests/close-mid-act.test.ts`:

- With no change: `× ... → expected undefined to be 'threw'`. close() had returned while the attempt was still
  running. `1 failed | 1 passed`.
- With the attempt-level wait only: `→ expected an answer, got setup_needed`. This is the second cause.
- After the full fix: `✓ ... (2 tests)`, `Test Files 1 passed (1)`, `Tests 2 passed (2)`.

**Unit tests.** `npx vitest run .../attempt-in-flight/tests/closing.test.ts`:

- First run: 1 failed, a test timeout. `track` started its work a microtask late, after an abort that happened in the
  same tick. I changed `track` to start the work at once.
- Then: `Tests 6 passed (6)`.

`act-writes-closed.test.ts` -> `1 passed`.

**Acceptance suite.** `npx vitest run src/framework/automation-service/service/answer-first src/framework/automation-service/service/fluxnode/run-store`:

- Result: `Test Files 10 failed | 212 passed (222)`, `Tests 31 failed | 1435 passed (1466)`, 1799 s.
- All 10 failing files are untracked (`git ls-files --error-unmatch` fails for each). They were deleted in Core commit
  7e7466ed6 (phase B) and have been reappearing in this worktree since about 21:52; something outside my brief is
  restoring them. The files are `interrupted`, `carry-on`, `second-attempt-proof`, `later-attempt`, `dropped-act`,
  `same-words`, `apply-proven`, `one-question-per-chat`, `double-act` and `task-memory/saved-state`.
- Their errors are removed APIs: `automationStudioAnswerFirstSavedStateOf is not a function` ×10,
  `automationStudioAnswerFirstRunAgain is not a function` ×3, `personRuns`, `automationStudioAnswerFirstPermissionForBuild`,
  `automationStudioAnswerFirstChatRecoveryGround`, `startRuntimeSession does not exist`, one carry-on refusal that
  phase B changed, and 6 timeouts in `double-act` on the removed candidate build path. None mentions closing.
- Every tracked file passed, including `close-mid-act` (2), `closing` (6), `act-writes-closed` (1), `run-store` (6),
  `done-mark` (4), `run-gate` (17), `carried-before` (4) and `begun-in-chain` (4).

**Other commands.**

- `npx vitest run src/framework/automation-service/tests/task-memory-close.test.ts` (t1124's close test) -> 1 passed.
- Core typecheck, `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .`: 1281 errors, none in
  my files and none outside `tests/` folders (grep of the output). They are in the restored stale tests and other
  lanes' tests.
- Structure audit at the Core root: `82` and then `80 violation(s)`. None is in my files; my only line is a warning
  that `run-attempt.ts` has 524 lines, past the 400-line advisory threshold (it had 463 before; the hard limit is 800).
  The violations are in other lanes' files and the restored tests, plus `dry-run.ts`, which another worker had
  mid-edit and which briefly did not parse.

## Not verified

- **A saved Flow's run** reaches the target through the engine's node executor (`run-acts/run-gate.ts`). That path is
  given the closing signal through the cancellation, but its dispatch is not let go here. Whether close finishes with
  a dead client in that stage depends on the domain honouring the signal. Not tested.
- **Build phases before the attempt opens** (instruction authority, interpretation) hear only the build's own
  cancellation. close() waits for them, bounded by the provider's own timeout. Not tested.
- **Shutdown order with the FluxNode service** is not exercised. If `FluxNodeRunRegistry.close()` runs first, it stops
  runs as a Stop (`fluxnode/run-registry.ts:76-90`, `run-fluxnode.ts` `cancelUntilLanded`). That makes the attempt end
  `stopped_by_person`, which is not mine to change.
- **Recordings and chat line.** The attempt's recording on a close-stop is saved inside the wait, as the build's tail
  is. I checked only that the build answered; I did not inspect the saved recording or the chat line.
- No live or browser run, and no downstream tests: no downstream file changed, and nothing was rebuilt.

## Open questions or contradictions found

- The one-line `generateFlowBootstrapAdaptation` edit in `service.ts` is outside `close()` itself. It is what `close()`
  waits on; revert it and close stops waiting for the build's tail (the second cause).
- `track.test.ts` in `attempt-in-flight/tests/` is one of the restored untracked files. It passes against the new
  `track.ts`, whose signature is compatible. Whoever restores these files should decide whether it stays.
- About 240 untracked files are reappearing in the t1125 Core worktree. The lead should find out what is restoring them
  before committing anything there.
- Pre-existing, not changed here: any non-instruction throw from an attempt becomes a generation error that the
  setup table can read as `setup_needed`, with words saying nothing was done (`service.ts` generate catch,
  `answer-first/setup/setup-needed.ts`). The close path no longer throws, so it no longer hits this.
