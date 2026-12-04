# wf: eight situations (t1140)

## Outcome

Partial. All eight situations are written and each ends in a table with every row passing or pending on a traced defect, exit 0.
Core defects are WF-1 to WF-14 in `reports/t1140-defects.md`. The structure audit shows one violation, not mine (`lib/world-client.mjs:143`, `statement-packing`, another worker's edit).
Partial because one planned check could not be made (see Not verified) and no `--runs 4` pass: situations are single `--situation` runs.

## Rows (last run of each, `scripts/any-environment/runs/wf-<name>-<n>`)

| situation | run | rows | pass | pending | defects |
| --- | --- | --- | --- | --- | --- |
| no-client-at-start | nc-2 | 7 | 4 | 3 | WF-1, WF-2 |
| client-gone-mid-run | client-gone-mid-run-6 | 7 | 4 | 3 | WF-11, WF-12 |
| engine-restart-during-run | engine-restart-during-run-5 | 11 | 6 | 5 | WF-10, WF-14 |
| person-question | person-question-7 | 14 | 7 | 7 | WF-2, WF-3, WF-4, WF-9 |
| two-programs-at-once | two-programs-at-once-3 | 12 | 12 | 0 | none |
| wrong-definition-refused | wrong-definition-refused-3 | 78 | 63 | 15 | WF-6, WF-7, WF-8 |
| budget-spent | budget-spent-2 | 8 | 7 | 1 | WF-5 |
| stop | stop-5 | 11 | 9 | 2 | WF-13 |

Every run ended exit 0. Rows pending on a defect that now pass show "passed (marked pending)"; a few of the 15 in wrong-definition-refused do.

## What changed and why

Situations (new, under `scripts/any-environment/situations/`): the eight above. Each case is held to what an outside developer expects,
not to what Core does. Choices that matter:
- person-question runs on the orders world. Core asks only about money, send and delete; the hub's door lock is a plain change and is never asked about. Core holds an answer for the Flow, so each scenario has its own Flow (slip task: no; refund task: nobody answers, then yes). The unanswered watch reads the event's own `waitUntil` (ten minutes) and stops the run only after that.
- stop and engine-restart start each run on a hub put back as it began (`stage.client.version(n)`), since a stopped run leaves the boost on.
- client-gone-mid-run keeps one undisturbed exploration first, so runs 2 and 3 are true replays; run 5 explores the `evening` task with the connection closed after its first act.
- wrong-definition-refused writes 13 definition files and tries each through `fluxiq dev` and through `createEnvironmentClient` (6 rows per case).

Shared harness (all by me; each is small):
- `program.mjs`: the run payload takes `unanswered`, `context`, `answer` (precedence: unanswered, then answer, then the task's `answerPerson`).
- `lib/task-run.mjs`: `runOnce` passes `context` and `answer` on.
- `lib/situations/parts.mjs`: `plainRun` takes `unanswered`, `context`, `answer`; new `runTogether(stage, name, jobs)`; silent `.catch` calls now record to `alerts` (the audit's `swallowed-failure`).
- `lib/decisions.mjs` `follow`/`step`: a person's `permission_required` with `declined: true` ends the plan with a completion saying nothing was done; `step(id, decide, look)` reads before making a second act on a control Core holds to a look (`attempt.act_look_first`; Core wants the read node described first, so ids end `.look0`, `.look1`). Without a `look`, one resend as the refusal invites.
- `worlds/hub/tasks.mjs`: `lock-door` has no `context`/`answerPerson` and inputs `[{locked:true},{locked:false}]`; `warm-tank` has its `look` (`readTheHub`: describe `hub.schedule`, then run it) and its oracle ignores that read.
- `worlds/hub/client.mjs`: `setVersion()` puts the hub back to its start values.
- `README.md`: `context` row, updated `answerPerson` and `pendingOn` rows, "Data tasks today" replaced by "Data tasks", `runs`/`unanswered`/row `pendingOn`, `parts.mjs` section, the `look` and declined-answer rules of `follow`.
Another worker also edited `worlds/hub/tasks.mjs` and `worlds/orders/walk.mjs` (their own `look` using `core.describe_nodes`); I replaced the hub step's look with the two-step read because a description alone left Core refusing the resend (`runs/wf-warm-2`). They may want to check their orders look the same way.

## Defects (by label, from `reports/t1140-defects.md`)

- WF-1 a run with no client goes on into model calls and tells no one. WF-2/WF-5 a stopped or budget-out run's recording has no session view, so the next run (or the resume) fails `offline_engine_failed`.
- WF-3 a replay with `confirmActs` still makes one `instruction` call. WF-4 an unanswered permission question does not park the run (it loops, or ends stopped with no handle).
- WF-6 to WF-8 wrong definitions: missing parts throw a plain `TypeError`, runtime `ticket_kiosk` is accepted and refused later without the rule, `createEnvironmentClient` given a plain object throws a raw `TypeError`.
- WF-9 a person's no ends the run `stopped` with no word that they did not allow it. WF-10 a stopped engine loses its run (a killed one can be resumed). WF-11 a reconnect mid-exploration leaves a recording over two sessions, refused offline. WF-12 a replay whose client is away falls into exploration with no client. WF-13 a stopped run's recording fails the Flow, so the next run cannot finish. WF-14 a carried-on run's `outputs.acts` lacks the acts made before the interruption.

## Commands run and observed

- `node scripts/any-environment/run.mjs --situation <name> --out ...` through the heavy gate, one at a time: results in the table; exit 0 each.
- `node scripts/structure-audit.mjs`: "1 violation(s) across 1 rule(s)", `statement-packing` at `lib/world-client.mjs:143` (not mine).
- Earlier runs that failed and were mended: wrong-definition-refused-1 (15 failed, `wordsOf` took stack lines), engine-restart-during-run-1/3/4 (look-first, dirty hub), stop-1/3/4, client-gone-mid-run-3/4/5, person-question-1 to -6.

## Not verified

- No `--runs 4` pass of the situations (each is one run; the replays inside them are the repeats).
- WF-13 and WF-14 are traced from events and comparisons of runs, not from Core's source. WF-4 showed two behaviours across runs (loop, then stopped) and I did not find what decides which.
- The "wrong definition" client rows run against a closed port, so "refuses before it connects" is judged by the client not reaching a connection within 5 s.
- Resume rows pass or pend by the client's act log; I did not check the engine's own record of the same acts.

## Open questions

- Should `step(id, decide, look)` and the orders `walk` look be one mechanism? Both now exist.
- Held finding: none.
