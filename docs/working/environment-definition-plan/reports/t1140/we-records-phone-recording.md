# t1140 we: records and phone run to a verdict, and the recording situation

## Outcome

Done. Records (5 tasks), phone (4 tasks), `phone-redesign` and `recording` all ran through the gate and exit 0.
Every row passes or is pending on a traced defect. Final runs: `runs/we-final-records` (24 rows: 17 pass, 7 pending),
`runs/we-final-phone` (16 rows, 16 pass), `runs/we-redesign-6` (7 pass), `runs/we-recording-2`.

## Rows (run 1 / later runs / oracle)

| World task | Run 1 | Runs 2-4 | Oracle |
| --- | --- | --- | --- |
| records pause-one | explored, 4 calls | replayed, 0 calls x3 | ok |
| records pause-both | explored, 5 calls | replayed, 0 calls x3 | ok |
| records set-limit | explored, 5 calls | replayed, 0 calls x3 | ok |
| records owing-list | explored, 5 calls | replayed, 0 calls x3 | ok |
| records pause-owing | explored, 8 calls, achieved (data, `$row` repeat, `run_flow` all work) | stopped, PENDING defect WE-4 x3 | run 1 ok |
| records pause-twins | stopped, PENDING defect WE-3 (11 calls) | PENDING WE-3 x3 | no (the twin is skipped) |
| phone night-large | explored, 4 calls | replayed, 0 calls x3 | ok |
| phone star-contact | explored, 4 calls | replayed, 0 calls x3 | ok |
| phone family-list | explored, 3 calls | replayed, 0 calls x3 | ok |
| phone send-note | explored, 8 calls | replayed, 0 calls x3 | ok |
| situation phone-redesign | runs 1-2 version 1: explored, then replayed 0 calls | run 3 on version 2 `repaired` (8 calls); runs 4-6 replayed, 0 calls | ok |
| situation recording | person's acts reach the client as recorded acts: pass | rows "start/stop a recording" PENDING WE-1; "SDK finishes/describes a recording" and "run 1 from the recording" PENDING WE-2; the task's own runs 1-4: explored, then 0 calls | ok |

The recording situation's four runs are ordinary `send-note` runs and are labelled "not from the recording".

## What changed and why (all under `C:/Users/osrs_/FluxStuff/fxwork/t1140/!FluxIQ/scripts/any-environment/`)

- `worlds/records/{environment,truth,tasks}.mjs`: the shown `line` attribute (part of identity) so twin lines are two rows;
  `owing-list` on t1134's data form with copies of the column list; `pause-owing` and new `pause-twins` use the `$row`
  repeat (`write` step, `amend repeat over`, `core.run_flow {from}`); `pause-both` skips typing a name the field holds.
- `worlds/phone/environment.mjs`: `recording` mappers (`chat.opened`, `text.entered`, `message.sent`).
- `worlds/phone/tasks.mjs`: ids from `core.show_more` read and asked again before each act (the newer view forgets them);
  `send-note` repair for version 2: reads `flowRun.stoppedAt` from the round note, writes the changed `type` and `send`
  steps as new steps, drops the old ones (only those still `kept`), then, when the offline engine failed an older
  recording of the same place, replaces it with `core.run_offline {replace}` and completes.
- `situations/recording.mjs` (new).
- Shared harness edits (smallest, each re-read first): `lib/world-client.mjs` (`record: (emit)` option, a `person`
  control op that performs a person's act on the world, logs `person.jsonl`, and emits the event), `lib/stage.mjs`
  (`client.person(act)`), `lib/model-calls.mjs` (`callId` added to the repeat fingerprint: identical `show_more` calls
  with different call ids were falsely called stuck). My own helper `we-aerun.sh` only randomises the gate retry sleep.

## wa's six candidates

1. No streaming of rows from `perform`: confirmed as a limit, entry WE-6 (read from source; rows go whole in one outcome, which works).
2. Twins that cannot replay (`pause-both`): refuted once the world shows a `line` attribute; replays with 0 calls. The
   related real defect is the repeat skipping a twin: WE-3.
3. "For each row": refuted. `{"$row": ...}` and the `repeat` amendment work (pause-owing run 1).
4. A 200-deep view spending its allowance on indentation: refuted by measurement; night-large explores and replays.
5. Web words said to the model: confirmed, WE-7 ("The page is where it left it" on a phone).
6. Ids from `core.show_more` forgotten on a newer view: refuted as a defect. It is the designed behaviour
   (`environment.node.not_shown`); the simulated model asks again before each act.

## Defects (`R/t1140-defects.md`)

- WE-1: the client library cannot start, stop or hear a recording.
- WE-2: no public way to finish/describe a recording or get its id; no `evidence` run option in the SDK. (A correction
  note after it names `getRunEvidence`, which reads a past run's evidence only.) Missing exactly: start/stop for a
  connected client, finish-and-describe returning the id, `evidence` among run options.
- WE-3: a repeat over a read's rows skips the second line of a record entered twice, as "already done".
- WE-4: a saved Flow whose typed input narrows a list cannot replay with another input (`core.step.effect_not_seen`).
- WE-5: the words "records", "rows", "columns" in an instruction are read as a data request.
- WE-6: `perform` answers data only whole. WE-7: web words in the round note.
- Observed, not filed: pause-twins run 1 showed 11 decision calls at $0.0000 cost in the table; not traced.

Held findings: none. No exploitable finding was made.

## Not verified

- WE-6 comes from reading source, not a run that failed.
- The recording situation could not run its third part (a FluxNode run built from a recording), by design: pending on WE-1 and WE-2.
- Structure audit and any live-model run were not run. Nothing under `packages/` or `docs/` was touched; no git command was run.
- Whether WE-3 and WE-4 together or only one blocks pause-owing run 2 after a fix of the other is not known.
- No process of mine is left running (checked with a process list before this report).
