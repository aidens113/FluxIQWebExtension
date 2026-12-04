# t1131 r4-memory

## Outcome

Done. All five items of the brief are built and tested. One change is needed in a file this lane does not own (Needs).

Paths below are under Core `packages/fluxiq/src/framework/`; A = `automation-service/service/answer-first/`,
F = `automation-service/service/fluxnode/`, L = `persistence/automation/project/command-ledger/`.

## What changed and why

### 1. The command ledger (finding 10)

- `L/change-log.ts` (new): the database itself notes, by trigger, which command's stored rows changed and in what order
  (claims, receipts, unknowns, refusals, the ledger's mutations), one row a command. `L/run-migration.ts` makes the log
  and the indexes the checks use.
- `L/run-standing.ts` (new; `run-rows.ts` is gone): an admission keeps what lets its next command be judged: the commands
  that stand open, and digests of what it consumed. Each claim and consume reads only the commands whose rows changed
  since it last looked, by any process, and judges those again with the same checks as before.
- `L/store.ts`, `L/contracts.ts` (`allStand?`): what an owner that takes its tickets back all at once can answer without
  being asked for each. `automation-service/service/command-run/controller.ts` passes it (one line of my own there).
- Every protection the ledger's tests and the review's sound list name still has its test, unchanged in meaning.
- Tests `L/tests/long-run.test.ts`: "t1131 finding 10: the command after thousands reads what the second did, reads no
  table through, and takes no longer"; a command consumed long before that lost or changed any part of its record refuses
  the run's next claim, each time asked (ten cases); a claim another process made stands in front; a ticket taken back
  long after it was consumed stops the run (both owner forms).

### 2. What attempts hold for a judge (finding 10)

`A/held-evidence/` (new) is the one owner of the three; `MOST_HELD` is gone from each.

| Held by | What | What ends it |
| --- | --- | --- |
| `A/trail/held.ts` | an attempt's trail, with its checkpoint and before-page | the attempt achieves its task, or the rows below |
| `A/witnesses/before-readings.ts` | the page before its acts, with its kept page | the task no longer names the attempt |
| `A/witnesses/carried-evidence.ts` | the trail entries its acts landed with | the task no longer names the attempt |

- While the attempt goes on in this process: in memory, any number at once.
- When its work here is over (`interrupted/live-attempts.ts` `release`: it ended, waits, or gave its place back): sealed
  on disk under a key only this process's memory holds, read back when asked. A task nobody resumes holds no memory.
- Ended when the task's memory no longer names the attempt (`A/task-memory/named-attempts.ts`: its last attempt, and those
  whose acts it carries), when the task is forgotten, when the attempt is taken back, or with the process.
- As before, a Core that restarted holds none and the judge is told so: page text is never written readable.
- Small edit outside the strictly named files: `A/interrupted/live-attempts.ts` gained `whenReleased`.
- Tests: `A/held-evidence/tests/held-evidence.test.ts` (ten, "t1131 finding 10: ..."),
  `A/witnesses/tests/before-readings.test.ts`, `A/witnesses/tests/judge-before-page.test.ts` ("still is after the attempt
  waited, holding no memory, and then carried on, and so is a later attempt's judge").

### 3. Retention (finding 16)

`A/kept-newest/` (new) is `run-store/kept-runs.ts`'s shape: the newest N ended entries, and every one that can still be
gone on with besides.

| Where | Never dropped now | Test |
| --- | --- | --- |
| `A/attempt-store/store.ts`, `going-on.ts` | an open, waiting or carry-on-able attempt | store.test "keeps an attempt that can be carried on however many ended since..." |
| `A/attempt-store/locator.ts` | its spot, and the thread holding its Flow | locator.test "finds an attempt that can be carried on, and its thread..."; "notes which of the Flow's attempts..." |
| `A/task-memory/store.ts` | attempts the task names; each task's last in the index; bases of Flows in use | store.test "keeps the attempts the task can still go on from..."; "an attempt taken back is not the task's last..."; flow-base.test "keep the Flows the task can still go on with..." |
| `A/chat-permission/store.ts` | a need the person has not answered | store.test "keeps what an instruction needs until the person has answered it..." |
| `F/pin/pins.ts` | every unreviewed proposal (`KEPT_PROPOSALS` removed) | `F/pin/tests/proposals-kept.test.ts` |

`KEPT_NOTES` (10) stays, answered: each note is of a round already ended, a waiting attempt goes on from its newest, and
no note is an attempt, an ask or a proposal. The old flow-base test asserted that the task's own Flow's base was dropped;
it now asserts it is kept.

### 4. Pipeline datasets (finding 10)

`F/pipeline/datasets.ts`: a dataset is stored beside the record of the run that stored it and is readable for as long as
the run registry keeps that run, after a restart too; with no project directory it is in memory with its run.
Small edits: `F/create-fluxnode-service.ts` (passes where a run's dataset lies), `F/pipeline/run-fluxnode-pipeline.ts` (at
the run's end its datasets are cleared of secret values the run met; nothing called that before, and what rests on disk
must be), `F/pipeline/tests/pipeline-secrets.test.ts` (awaits it). Tests: `F/pipeline/tests/datasets.test.ts` (four).

### 5. `programs/tests/history-kept.test.ts`

`up: async () => undefined`; it compiles and passes.

## Commands run and observed results

All through the heavy gate, from `packages/fluxiq`, both groups (`node ../../scripts/vitest-groups.mjs
--groups=parallel,real-sql ...`).

- command-ledger, command-run -> `Tests 108 passed (108)`, "all groups passed: parallel, real-sql".
- held-evidence, kept-newest, trail, witnesses, attempt-store, task-memory, chat-permission, interrupted, fluxnode/pin,
  fluxnode/pipeline -> parallel `147 passed (147)`; real-sql `1 failed | 42 passed`: the old flow-base assertion above,
  since corrected and passing in the next run.
- task-memory, answer-first/tests, attempt-in-flight, carry-on, person-waits, run-acts, all of service/fluxnode (carry-on,
  pipeline, run-store, pin), programs/tests/{history-kept,json-store} -> parallel `308 passed (308)`; real-sql
  `1 failed | 527 passed`: `pipeline/tests/source-continuation.test.ts` ran past its 180 s test time with other teams' jobs
  beside it. Run alone: `1 passed (1)`, 34 s, rc 0 (24 s in the run before).
- After the last edit (`held-evidence/sealed-files.ts`): held-evidence, trail, witnesses -> parallel `39 passed (39)`, real-sql `2 passed (2)`, "all groups passed", rc 0.
- `npx tsc --noEmit -p .` -> no output, rc 0 (run twice, the second after the last edit).
- `node scripts/structure-audit.mjs` (whole tree, all lanes' work) -> 49 violations, rc 1. Of this lane's files only the five stale register entries my fragment removes; the first run's one other (`held-evidence/sealed-files.ts`, failure-as-empty) is fixed. The rest are other lanes'.

## Not verified

- No live run, no browser. Nothing in this lane changes what a person sees.
- Removal of the process's directory at exit, and the sweep of a dead process's, have no test.

## Open questions or contradictions found

- Once a trail was put away, the judge's in-memory retry source (`AutomationStudioJudgeEvidenceRetry`) and the journal's
  source owner are not restored for it, exactly as after a restart. Restoring them needs a seam in
  `runtime/result-verification` (must not touch); the judge itself gets the trail, checkpoint and before-page.
- What was put away lies in the machine's temporary directory, sealed; on a machine whose temporary directory is memory it
  is still memory, though not this process's.
- Evidence of a deleted project's attempts stays sealed until the process ends.
- A pin's proposals each hold a whole Flow inside the Flow's metadata, rewritten with each new one. Correct, and worth
  its own file one day.

## Needs in others' files

- `packages/contracts/src/fluxnode/http/export-flow.ts:45`: `proposals: z.array(...).max(64)` must lose its count, else an
  export of a pin with more waiting proposals than that is refused by the SDK
  (`packages/sdk/src/client/fluxiq.ts:242,249`).
- `F/tests/` has 26 files (limit 25): another lane's new `fluxnode-run-waiting.test.ts`.
- Register: `register-r4-memory.json` (reclassified reasons, five stale entries removed).
