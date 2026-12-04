# t1138-f: a resumed attempt's recordings are whole

## Outcome

Done. An attempt has one recording. A carried-on attempt goes on with the recording it began, read from what is
stored, so a Core restart between segments changes nothing. The recording is whole only once the attempt reached
its result. The offline engine runs the resumed attempt's Flow on the joined recording.

## What changed and why

Paths are under Core `packages/fluxiq/src`; `service/` is `framework/automation-service/service/`.

- **How much a recording holds.** `AutomationStudioFlowRecording.way` is `whole` (the attempt reached its result and
  this holds all of it), `part` (unfinished, may be carried on) or `cut` (the attempt went on past what this holds).
  Migration `0045_flow_recordings_way` (`service/flow-recordings/way-schema.ts`) adds `way` and `trace_id`. A whole
  one is final. An upsert writes the joined trace under a new version and switches the row to it, so a crash
  mid-save leaves the earlier one readable.
- **The join.** `runtime/recording/gateway-trace/attempt-recording/joined-copy.ts` joins two closed traces into one a
  reader admits like any other: sequences go on, the client that came back is the client that left, the wait is left
  out of the clock, artifacts, checkpoints, losses and streams merge. What Core held of the client's state when the
  later segment claimed its session is put at the seam as the updates they were; without them a Flow still stood on
  the screen from before the wait. Traces recorded under different contract versions are refused.
- **Going on.** `service/flow-recordings/carried-on.ts` finds the stored part by attempt id and marks it `cut` while
  the segment runs, so a Core that dies mid-segment leaves an honest mark. `attempt.ts` saves the joined recording at
  the segment's end, throwing or not. Nothing is saved for a segment that sent nothing; the kept one's mark is
  updated. A replay cut off part way is kept as a part, and as one whole once carried on to its result.
- **Offline engine.** `counted.ts` counts the attempt's own recording as it stands, joined, in place of its stored
  part. A saved part is listed `not_covered` with the reason, nothing is run on it, and it does not change the
  verdict (`engine.ts`, `report-of.ts`, `check.ts`, `contracts.ts`). `core.run_offline` refuses to let a part
  replace a recording (`tool-call.ts`, `offline_engine.part_recording`), since the replaced one is deleted.
- **The one seam that cannot be joined.** An act sent before the wait whose answer never reached Core: the recording
  does not hold what it did, and the drafted Flow lacks the step. The recording is `cut` unless the attempt sends that
  act again. Evidence: with that rule removed, the engine failed the Flow on it and asked the model for a repair.
- **Named call site.** `service/answer-first/attempt/run-attempt.ts` (and its type in `attempt/contracts.ts`):
  `identify` now carries the status, and is said again after the answer is stored, so an attempt that throws
  afterwards (offline engine failed) is kept as whole when it reached its result.

Outside the owned paths, all small:

- `framework/automation-service/service.ts` (about line 1455): passes the carry-on scope as `carriedOn`.
- `service/answer-first/attempt/{run-attempt,contracts}.ts`: above.
- `framework/tests/kiosk-fluxnode-lane.ts` (test support): `rootDir`, and `after`, which reopens another lane's root.
- New test `service/fluxnode/tests/no-client/tests/resumed-recordings.test.ts`.

Docs: `docs/fluxnodes/guides/replay-and-offline-building.md`, `docs/fluxnodes/reference/options.md`.

## Commands run and observed results

All through the heavy gate, label `t1138-f`.

- `vitest-groups --groups=parallel,real-sql` on `service/flow-recordings`, `attempt-recording`,
  `answer-first/{offline-engine,carry-on,apply-proven}`, `framework/environments/offline` and
  `server/fluxnode-api/tests/sdk-failed-ending.test.ts`: parallel 52 passed; real-sql 33 passed, 1 failed.
  The failure was `offline-engine/tests/engine-failure.test.ts`: its library lane sends nothing to a client, so by
  the brief it keeps no recording. Corrected, and the point it made is now proven on the kiosk lane, which does send.
- `service/fluxnode/{tests,carry-on,offline}`: parallel 29 passed, real-sql 136 passed.
- `answer-first/{attempt,tests}`: parallel 169 passed, real-sql 339 passed.
- After the corrections: `flow-recordings`, `engine-failure.test.ts`, `resumed-recordings.test.ts`: 1 and 21 passed.
- After the last edit to `carried-on.ts`: `service/flow-recordings` and `service/fluxnode/tests/no-client`: 1 and 24
  passed. The model call counts asserted in the existing no-client tests are unchanged.
- fluxiq `tsc --noEmit`: 4 errors, all in `answer-first/run-control/` (`open.ts` line 33, `tests/ending.test.ts`),
  files another worker is editing. None in mine. Run before the last `carried-on.ts` edit (the last-call rule), not after it.
- `node scripts/structure-audit.mjs`: passed (it first failed on a caught failure in `carried-on.ts`, fixed).

Acceptance, in `resumed-recordings.test.ts` (7 passed): client loss, resume, achieved, one joined recording passed
with 0 repair requests, and a second exploring run passed on 2; Core restart between segments; a moved layout at the
seam; a wait at the start saves nothing; a replay cut off and carried on keeps one recording; an act whose answer
never came is `cut` with no repair; budget out never carried on is a `part`, and a fresh run passed on its own (1
passed, 1 not covered, 0 repairs).

Red proofs (temporary edits applied and restored by a script; `git diff` hash identical before and after):

- A stored part counted as whole: the budget test failed (verdict `inconclusive`, the engine ran on the part).
- No held updates at the seam: the moved layout test failed.
- Empty segments saved: the wait-at-the-start test failed.
- Unanswered acts ignored: the never-answered test failed (engine failed the Flow, repair asked).
- The kept recording not gone on with: loss, restart, moved layout, replay and never-answered tests failed.

## Not verified

- No live run, and no web client. The joined trace is proven on the kiosk test client only. A web client that comes
  back with new tab ids depends on the domain's own trace-state handle scope (t1134's area).
- The red proofs ran before two last edits in `carried-on.ts`: `undefined` became named outcomes (audit), and an
  unanswered act is judged by the last call of its key. The second has no test of its own.
- A hard kill of Core mid-segment: the mark is written before the segment runs, but no test kills the process.

## Open questions or contradictions found

- Recordings saved before this change get `way = 'whole'` from the migration's column default. The brief asks for no
  reader of old rows, so none tells an old part from an old whole; saved test Flows re-explore once.
- When a client answers an act after the gateway closed its session (in-process harness only: the socket outlives the
  session), the trace holds the answer with disposition `pairing_required`, and
  `client-gateway/trace-state/recorded-calls.ts` reads it as answered. The recording is then joined, the drafted Flow
  lacks that act, and the engine asks for a repair. The act did land and the Flow does lack it, so the finding is
  true, but Core never took the answer. If that should be `cut`, `recorded-calls.ts` (t1134's) must skip refused
  answers.
- A segment whose replay's first call was refused counts as begun when no part is kept, so its later recording is
  `cut`. That is the cautious reading.
