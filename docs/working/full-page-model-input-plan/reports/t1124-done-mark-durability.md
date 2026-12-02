# t1124: a lasting act's done mark lost across a Core restart

Brief: `../briefs/t1124-done-mark-durability.md`, plus the lead's follow-up (three gaps). Core tree: `C:/Users/osrs_/FluxStuff/fxwork/t1124/!FluxIQ`, branch `task/t1124-build-state`.

## Outcome

Done. The cause was found, reproduced on demand, and fixed at its root. t1124's build-state changes did not cause it. The lead's three follow-up gaps are closed: a test of `close()`, the Flow store's copy now marked, and the test moved.

**Cause.** When an attempt ends achieved, the ending marks the acts that stood as `doneInAchieved` in the task memory (`attempt/remember.ts`). The act record writes its whole self into the same slots (`acts`, `actsByScope[scope]`) on every change, and nothing waits for those writes (`void this.changed()` in `runtime/answer-first/act-record/record.ts`). Each write saves the Flow's own store first, then the task memory.

The ending flushes the record early, then saves the draft. The draft save (`attempt/draft-save.ts`, `namedBySteps` -> `record.calls.stepsOf`, added in t1075) changes the record again and starts another write. Its comment said "The ending flushes the record after this", which was no longer true. When the Flow store's save is slow (a loaded disk), that write reaches the task memory after `remember` has written the mark, and puts the record back without it. The run has already reported achieved, so a restart reads `doneInAchieved: undefined`, and a later run could treat the lasting act as not done.

**Not t1124.** A forced 400 ms delay before each record write reproduces the failure at exactly the brief's line (`act-scope.test.ts:71`, "expected undefined to be true"). It fails the same way with t1124's three `service.ts` additions temporarily removed (diff against dev: 0 lines). `service.ts` was then restored byte for byte, confirmed with `cmp`. With the delay kept and only `stepsOf` skipped, the test passes, so that is the write that lands late.

## What changed and why

Core, all under `packages/fluxiq/src/framework/automation-service/`.

**`service/answer-first/run-acts/act-writes.ts` (new).** The attempt's record-writing code, moved out of `run-attempt.ts` with the same behaviour: Flow store first, then the task memory; scoped writes must commit, unscoped ones are best effort. New:

- After `endedAchieved()`, every write goes out marked with `automationStudioAttemptActMarkDoneInAchieved`, so no later write can take the mark back.
- Writes go one at a time in the order asked, so the ending's last write and the record's own writes never pass each other.

It lives in `run-acts/` because `attempt/` is at its 25-file limit and the record class at its 40-method limit. The structure audit failed both earlier attempts. It is exported through `run-acts/index.ts`.

**`service/answer-first/attempt/remember.ts`.** On an achieved or taken_unverified ending, in this order:

1. `run.actWrites.endedAchieved()`.
2. Wait for every record write asked so far (`record.flushed()`).
3. One last write of the whole record through `run.actWrites.persist(run.record.data())`. It goes out marked, to the Flow's store and the task memory, so no copy anywhere says an achieved act was not done.
4. Keep the rest of what the task keeps, with the existing guarded mark.

A failure in step 2 or 3 returns `ok: false`, so the ending says part of the record was not written. The final write is sent even when an earlier write failed, because it is the whole record.

**Other source files.**

- `attempt/run-attempt.ts` uses the writer and puts it on the run as `actWrites`.
- `attempt/state.ts` adds `actWrites: { endedAchieved(); persist(data) }`.
- `attempt/index.ts` now exports `automationStudioAnswerFirstRemember`, because a test outside `attempt/` must import from the barrel.
- `attempt/draft-save.ts`: comment only; corrects the stale "flushes after this".
- `task-memory/store.ts`: `drained()` waits for every `update` and `remove` under way, from the task file through its index line. Each write is tracked whole, because the index step is queued only after the task write settles.
- `service.ts`: `close()` waits on the task memory's `drained()`, after the command and parked-run closes and before the cache, build state and database pool closes. One line, a dynamic import, as elsewhere in the service.

**Tests.**

- `service/answer-first/tests/done-mark.test.ts` (new, moved per the lead to the nearest directory holding all its subjects). It drives the real writer, real record and real in-memory task memory, holding writes at a fake Flow store. It asserts the task's scope slot, the latest slot, and the Flow store's copy:
  - a write already on its way when the ending begins;
  - no write on its way (the Flow store copy must still be marked);
  - a write asked after the ending;
  - budget_out, where no copy is marked.
- `tests/task-memory-close.test.ts` (new, real-sql). It makes the service's task memory with a project port that holds the write, starts a write, and calls `service.close()`. While the write is held, `close()` must not have finished and must have called `drained()`. After release, a new service over the same data reads the task and its index line.
- `task-memory/tests/store.test.ts` gains a `drained` case.
- The `acts.test.ts` and `route-signatures.test.ts` fixtures gain `record` / `actWrites`.

`runtime/answer-first/act-record/record.ts` is unchanged in the end.

## Other durable marks (step 4)

Every other task-memory writer is awaited and is a read-modify-write inside the per-task queue that sets only its own fields:

- `opening-row.ts`: attempts and `startedFrom`.
- `remember.ts`: attempts, best, latest and notes.
- `pins.ts`: best.
- `apply-proven.ts`: flowBases.
- `keep.ts` / `opening.ts`: processing.
- Also `task-model/resolve.ts`, humanness, and `project-tasks.ts`.

Only the act record's unawaited writes shared a field with another writer, so attempts, `startedFrom` and the best attempt are not exposed to this race.

## What a running attempt does at close today (left for the follow-up)

`close()` stops command-execution runs (`commandExecution.close()` aborts each stored command run and waits for them), command contexts and parked-run expiry. It does not cancel the build (`buildCancellation` is not touched) and does not wait for a running answer-first attempt. That attempt keeps going after `close()` resolves, still holding the closed service's stores. Its writes can then land after the next Core over the same data has read the files. `drained()` covers only task-memory writes already asked when `close()` reaches it.

## Commands run and observed results

All from `packages/fluxiq` unless noted.

**Reproduction.** All temporary code was removed afterwards: `grep -rn "T1124_\|T1124-REPRO" src` -> no output.

- `T1124_REPRO_DELAY_MS=400 FLUXIQ_TEST_GROUP=real-sql vitest run .../fluxnode/tests/act-scope.test.ts -t "lands on four runs"` (temporary delay before each record write) -> `× ... expected undefined to be true` at `:71:113`.
- The same with t1124's `service.ts` lines removed -> the same failure.
- The same with `stepsOf` skipped -> passed.
- The same delay with the first fix in place, whole file -> `Tests 6 passed (6)`.

**`answer-first/tests/done-mark.test.ts` before and after.** Each part of the fix was switched off in turn by a temporary env toggle in `remember.ts`:

| Switched off | Result | Failing cases |
| --- | --- | --- |
| All three parts | 3 failed, 1 passed | on its way, no write on its way, after the ending |
| Mark on later writes | 3 failed | Flow copy or scope copy missing `doneInAchieved` |
| Final marked write | 2 failed | on its way (Flow copy unmarked), no write on its way (Flow copy unmarked) |
| Wait for earlier writes (drain) | 4 passed | none (see below) |
| Nothing (fix on) | `Tests 4 passed (4)` | none |

The drain cannot be observed on its own any more. The final marked write is queued in the writer behind any write already there, so it waits for that write itself. The drain is kept because the lead asked for "after endedAchieved() and the flush". It also keeps writes the record has queued but not yet sent ahead of the final write, and it surfaces an earlier write failure as `ok: false`.

**`close()` test.** `FLUXIQ_TEST_GROUP=real-sql vitest run src/framework/automation-service/tests/task-memory-close.test.ts`:

- With the `drained()` entry temporarily removed from `close()`: `× ... → expected "drained" to be called 1 times, but got 0 times`. With the behaviour assertion first: `→ expected true to be false`, meaning `close()` had finished while the write was still held.
- Restored (`git diff dev` shows only the intended `service.ts` lines): `Tests 1 passed (1)`.

**Store `drained` case.** With `drained()` returning at once: `× ... → expected true to be false`. With the fix: passed.

**Narrow suites.** `vitest run .../answer-first/tests/done-mark.test.ts .../attempt/tests/remember .../answer-first/run-acts` -> `Test Files 11 passed (11)`, `Tests 136 passed (136)`.

**act-scope under load, first round** (before the follow-up). 10 runs beside `FLUXIQ_TEST_GROUP=real-sql vitest run src/framework/automation-service/service`:

- 10 of 10 runs: `Tests 6 passed (6)`.
- That load run: `134 passed (134)` files, `843 passed | 1 skipped (844)` tests, exit 0.
- It covered runs 1 to 6. For runs 7 to 10 the load was relaunched, then stopped once the loop ended, with 0 failures logged.

**act-scope under load, after the follow-up.** 5 runs beside the same real-sql service run:

- 5 of 5 runs: `Tests 6 passed (6)`, 0 failures.
- That load run, which ran throughout the loop: `Test Files 134 passed (134)`, `Tests 843 passed | 1 skipped (844)`, `SERVICE_EXIT=0`, 662 s.

**Group runs** (first round, unchanged since except as noted):

- `FLUXIQ_TEST_GROUP=parallel vitest run src/framework/automation-service/service` -> `267 passed (267)` files, `1709 passed (1709)` tests.
- `src/runtime/flow-authoring/domain-build-state`, parallel -> 7 passed; real-sql -> 26 passed.
- `FLUXIQ_TEST_GROUP=real-sql vitest run src/.../answer-first/task-memory` -> `Tests 24 passed (24)`.

**Checks** (Core root, after the follow-up):

- `pnpm --filter fluxiq check` -> exit 0.
- `node scripts/structure-audit.mjs` -> `structure-audit: passed (446 warning(s), 1325 baselined)`, exit 0. Its "17 baseline entries can be lowered" note was there before my changes; I did not touch the baseline.

## Not verified

- A running attempt at close is not waited for or cancelled (above). That is the follow-up task.
- After the follow-up, the parallel group over `service/` and the domain-build-state groups were not re-run. The changed files' own tests, the real-sql service run, the typecheck and the audit were.
- No live or browser run. Core's whole vitest run and this repository's suites were not run.

## Open questions or contradictions found

- The stale comment in `draft-save.ts` is how the ordering broke: t1075 added a record write after the ending's flush. The comment is now corrected and points to `remember.ts`.
- Exporting `automationStudioAnswerFirstRemember` from the `attempt/` barrel makes it visible through `answer-first/index.ts` too. That was needed only for the test's barrel import.
