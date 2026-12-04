# t1140 supervisor report: prove FluxNodes work for any environment

Stopped on the lead's order (credits nearly out, 2026-12-03) with the work partly done. Nothing is committed.
All code is in the Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1140/!FluxIQ`, branch `task/t1140-any-environment-proof`:
`scripts/any-environment/**` (new) and `packages/fluxiq/src/tests/any-environment.test.ts` (new). Nothing under
`packages/**` source was edited.

## Outcome

Partial.

- **Done and run:** the harness, its interface, the hub world, one situation, the live refusals, the thin test.
- **Written, partly run:** the commands world (two of five tasks pass 4 of 4).
- **Written, never run:** the records, phone, orders and field worlds, and four situations. Treat them as untested.
- **Not written:** seven situations, and the recording situation the lead added.
- **Not run:** `run.mjs --all --model simulated`, so the acceptance table does not exist. No live run was made.

## The interface

The full version is `scripts/any-environment/README.md` in the Core worktree (347 lines, written so a world can be
built from it alone).

- Three kinds of process, all on the built packages through each package's `exports`, ports the system picks: the
  `fluxiq dev` bin with `FLUXIQ_HOST_MODULE=host.mjs`, a world's `client.mjs` on `createEnvironmentClient`, and
  `program.mjs` on `FluxIQ.connect` and `fluxiq.run`.
- `run.mjs --world W [--task T] | --situation S | --all | --list`, with `--model simulated|live`, `--runs 4`, `--out`,
  `--watch`, `--i-am-watching`, `--llm-model`, `--dry-run`. Exit 0 when every row passed or is pending, 1 when a row
  failed, 2 when the command was refused.
- A world is `worlds/<name>/{environment,client,tasks}.mjs`. The client is one call, `runWorldClient(environment,
  makeWorld)`; the helper keeps the client's storage in a folder, logs every act to `acts.jsonl` before its answer
  leaves, and takes control messages (state, go away, come back, drop the connection or end the process after the
  next act, change version).
- A task is `{ name, node, inputs?, simulate(request), judge?, oracle({ before, after, acts, result, inputs }),
  answerPerson?, pendingOn?, notLive? }`. `simulate` is a pure function of one request, with no memory.
- A run must: run 1 `achieved` and `explored`; every later run `achieved`, `replayed`, 0 model calls; oracle ok. The
  world is never reset between runs.
- A situation is `situations/<name>.mjs` with `play({ stage, task, run, row, say })`; the stage starts, stops, kills and
  restarts the engine and the client on the same data folder and ports.
- Each run writes a folder (git-ignored): the row, events, one line per model call, every simulated request and reply,
  and the engine's own step log.
- Live: Core's own Anthropic provider, the key read from `CLAUDE_API_KEY` in the engine process at the moment of a
  call, refused without `--i-am-watching` and without the key, one line per model call and an alert on a repeat.
- The harness refuses to start when a package was not built from the source in the checkout. That check costs about
  27 seconds per start, and any edit to a tracked file under a package needs a rebuild of it.
- `fluxiq dev` has no way to approve a pairing or bind a model without the panel, so the host module does both.

## Worlds and tasks

"Passes" means explored once, then three replays with 0 model calls, oracle ok.

| World | Task | State |
| --- | --- | --- |
| hub | set-two | passes (h1; I re-ran it through the gate: exit 0, table not read before the stop) |
| hub | evening | passes (h1's run) |
| hub | warm-tank | passes at the default pace (h1's run); marked `notLive` because of defect D4 |
| hub | read-schedule | pending t1134: run ends `stopped`, oracle finds 0 of 6 entries |
| hub | mode-by-name | pending defect D3: achieves, but explores again on every run |
| hub | lock-door | written by wc, never run; the hub world was not re-run after it was added |
| commands | take-two | passes |
| commands | take-asked (inputs differ) | passes |
| commands | find-take-count (chain of three) | fails, 0 of 4: stopped, 11 calls (defects C1, C2). Not yet marked pending |
| commands | find-take-asked | run 1 achieved and explored; replays not reached. Not yet marked pending |
| commands | list-shelf | pending t1134; not reached |
| records | pause-one, pause-both, set-limit | written, never run |
| records | owing-list, pause-owing | written, marked pending t1134, never run |
| phone | night-large, star-contact, send-note | written, never run; `send-note` has no repair plan for version 2 yet |
| phone | family-list | written, marked pending t1134, never run |
| orders, field | 13 tasks (names in wb's report) | written, never run; three are shaped for t1134 |

| Situation | State |
| --- | --- |
| engine-restart-between-runs | passes, 4 rows (h1's run): same ports after a stop and after a kill, later runs replayed with 0 calls |
| phone-redesign | written, never run |
| secret-input-on-resume, lost-answer-not-twice | written, never run |
| no-client-at-start | written, syntax-checked, never run |
| client-gone-mid-run, engine-restart-during-run, person-question, two-programs-at-once, wrong-definition-refused, budget-spent, stop | not written; a plan for each is in wc's report |
| recording (below) | not started |

## Per-worker summary

All four were `worker-heavy` on model `fable` (the user's choice for this session). No escalation.

| Worker | Brief | Outcome | What I verified |
| --- | --- | --- | --- |
| h1 | `briefs/t1140/h1-harness.md` | Done | Read the README and the file list; `git status` showed only the two owned paths; re-ran `--world hub --task set-two` through the gate (exit 0). I did not re-run the situation, the live refusals, the thin test or the audit. |
| wa | `briefs/t1140/wa-records-phone.md` | Partial, stopped | Nothing. Its first run sat in the gate about 20 minutes and never started. |
| wb | `briefs/t1140/wb-orders-field.md` | Partial, stopped | Nothing. Its first run was stopped 86 seconds in. |
| wc | `briefs/t1140/wc-commands-situations.md` | Partial, stopped | Nothing. Its commands rows were read from run folders, not from a finished table. |

Worker reports are in `reports/t1140/` beside this file: `h1-harness.md`, `wa-records-phone.md`,
`wb-orders-field.md`, `wc-commands-situations.md`.

**Integration changes I made:** none.

**One departure from the file partition, mine:** the three world workers were allowed small edits to the shared harness
files for a blocking defect, each to be listed. Only wc made any: `program.mjs` (a task's optional `context` goes to
`fluxiq.run`; a new `runs` question), `run.mjs` (a situation's `row` and `run` can mark one row `pendingOn`), and a new
`lib/situations/parts.mjs`. These are syntax-checked only and not in the README. A copy of the harness as h1 left it
is in my session scratchpad (`h1-snapshot`), which will not outlive the session; `git diff` cannot show wc's edits
because the files are untracked.

## Product defects so far

None fixed, as briefed. Nothing was written to `fxwork/held-security/t1140.md`.

**Observed in a run:**

- **D1. A hidden attribute named `key` makes Core withhold its own request text.** One decision request held 158
  withheld spots, 135 of them the `"type"` of tool schemas; renaming the attribute gave 0. The guide's own example uses
  a hidden `key`. Not re-run on the final harness. t1134's documents say the by-value screen is removed.
- **D2. A lasting action whose name is not plain words fails every call, and the definition is not refused.**
  `set_number`, lasting: `AutomationStudioActionDeclarationError`, code `verb_invalid`; the model is told only
  `llm_evidence_loop.tool_failed`; the run ends `stopped`. Where:
  `packages/fluxiq/src/framework/environments/permission/declaration.ts:16`. t1134 has `environmentQuestionVerb`.
  Reproduce: copy hub, rename `set` to `set_number`, run any task that sets a number.
- **D3. A text input equal to something the target shows stops the Flow from saving.** The run still ends `achieved
  explored`, nothing tells the developer, and every later run explores again. Where:
  `packages/fluxiq/src/framework/automation-service/service/answer-first/flow-run/input-bound-steps.ts`, unchanged in
  t1134. Reproduce: `node scripts/any-environment/run.mjs --world hub --task mode-by-name`.
- **D4. A node whose shown value moves by itself cannot be acted on once it has moved.** Refused
  `environment.node.changed`, then the same call is refused `llm_evidence_loop.repeat_refused`, and the model's view is
  updated once and not again. Reproduce (timing-dependent, failed 3 of 4):
  `ANY_ENVIRONMENT_HUB_TANK_WARMS=15 node scripts/any-environment/run.mjs --world hub --task warm-tank --runs 1 --watch`.
- **D5. The client library blanks data cells that name a node.**
  `packages/client-gateway-websocket/src/environment-client/result-text/screen-result.ts` replaced every cell that held
  the words of a ref, before the data left the client. Seen on hub's `read-schedule`.
- **C1. A data action that is not lasting is left out of the Flow as "did not work".** Only the lasting act of a chain
  is kept. Where: `packages/fluxiq/src/framework/environments/evidence/run-node/live-call.ts:109` and
  `runtime/flow-authoring/draft/entry.ts:262`. t1134's `statement.ts` adds read facts for such a call (read, not run).
- **C2. The offline engine fails a chain and the run never ends well.** "The Flow ended on other rows than the ones
  the recording's result was read from" (`client-gateway/trace-state/verdict.ts:40`); the round starts again and
  again. The lasting act was not made twice; the lookup and the count were. Cause not isolated.
- **C3. A stopped run reports no cost:** 0 calls while 11 were answered.
- C1 to C3 reproduce with `node scripts/any-environment/run.mjs --world commands --task find-take-count --runs 1 --watch`,
  then `model/0006-decision/request.json` in the run folder.
- **Smaller:** Core's guidance and outputs use web words for a made-up environment ("the page", "On the site",
  "Looking over the whole page"); `fluxiq dev` cannot approve a pairing or add a model key without the panel; a failed
  provider call is counted in the run's `cost.calls`.

**Predicted from reading source, not confirmed by any run** (details in the worker reports): wa lists six (no way for
`perform` to stream rows; two lines nothing tells apart cannot replay; "for each row" cannot be generalised on dev; a
200-deep chain spends about 15,000 of 20,000 view tokens on indentation; web words; ids from `core.show_more` may be
forgotten on a newer view), wb lists five, wc lists six (R1 to R6).

**For the lead before committing:** one of wb's predictions concerns a lasting act whose answer never came. If it
reproduces it belongs in the held-security file, and `reports/t1140/wb-orders-field.md` already describes it. Read
that line and decide whether the report is committed as it stands.

## Pending on t1134

- Every data task: hub `read-schedule`, commands `list-shelf`, records `owing-list` and `pause-owing`, phone
  `family-list`, and three orders and field tasks. On `dev` a data action's rows are not kept as the run's rows for an
  environment made with `defineEnvironment`, so `core.set_result_processing` is answered `result_processing.invalid`.
- "For each row do": needs kept rows and the `$row` binding, so it cannot be exercised on `dev`.
- Whether t1134 changes D1, D2, C1, C2 and C3 is unverified; D3 is unchanged there.
- After the merge: rebuild the four packages through the gate, or the harness refuses to start.

## Recording

Not started. The lead's request stands as given: in one world (phone or records) a person does the task on the client
while it is recorded, the recording is finished and described, and a FluxNode run takes it as evidence and builds a
Flow that replays with other inputs and 0 model calls, using only what an outside developer has. No missing public
piece has been confirmed by this workstream; the lead's own reading (the client ignores `server.start_recording` and
`server.stop_recording`; `@fluxiq/sdk` has no `evidence` option and nothing to start or stop a recording) is untested
here.

## Commands run and observed results

- h1 (its report has the full output): `run.mjs --world hub --model simulated` -> exit 0, 20 rows: 13 passed, 0 failed,
  7 pending. `--situation engine-restart-between-runs` -> 4 passed. Live without `--i-am-watching` and without the key
  -> exit 2 each. Dry run with a made-up key -> key found nowhere. `vitest-groups --groups=real-sql
  src/tests/any-environment.test.ts` -> 2 passed. `structure-audit.mjs` -> passed, 460 warnings against 459 before.
- Mine: `heavy-slot.mjs run t1140-sup-verify --need-gb 2 -- node scripts/any-environment/run.mjs --world hub --task
  set-two` -> exit code 0 after a long wait in the gate. I did not read its table before the stop order.
- wc: `run.mjs --world commands`, stopped before its table; rows above read from the run folders.

## Not verified

- `run.mjs --all --model simulated`, the acceptance table, and the structure audit on the tree as it stands now.
- Every file written by wa and wb, and everything wc wrote except the commands rows above.
- The thin test and the hub world after wc's edits to `program.mjs`, `run.mjs` and `worlds/hub/tasks.mjs`.
- Any live run, and so the live path through Core's Anthropic provider.
- Every predicted defect.

## Open questions for the lead

1. The thin test at the briefed path is the 16th file in `packages/fluxiq/src/tests/`, one new advisory warning (the
   audit still passes). Move the test or accept the warning.
2. The machine's heavy gate was the bottleneck: single task runs queued 18 to 20 minutes behind other teams. Three
   workers each gating every run will be slow; consider one worker running worlds in turn, or a lower `--need-gb`.
3. A stage has one world, because `fluxiq dev` takes one host module. A situation needing two worlds on one engine
   cannot be written.
4. Two programs on one stage share the engine's current run folder for model-call files.

## Exact next steps

1. Clean up, in Git Bash (PowerShell fails on the long paths): `rm -rf` of `scripts/any-environment/runs/wa-probe-hub`,
   `runs/wc-c1`, `runs/wc-c2`, and my own verification folder under `runs/` (all git-ignored).
2. Check the tree still stands: `--world hub` (with `lock-door`), `--situation engine-restart-between-runs`, the thin
   test, then add wc's harness edits to the README.
3. commands: run `--task find-take-asked` (does a replay with another name take the right part?), then mark the two
   chain tasks pending on C1 and C2 or on t1134.
4. orders first (`--world orders --watch`), fixing the simulated models in `worlds/orders/tasks.mjs` and `walk.mjs`
   from each failing row's `model/NNNN-*/request.json`; then field, then `secret-input-on-resume` and
   `lost-answer-not-twice`.
5. records, phone, then `--situation phone-redesign`; finish the three half-done simulated models wa names
   (`pause-owing`, `send-note`, `star-contact`).
6. Run `no-client-at-start`, write the seven remaining situations from wc's plans, then the recording situation.
7. Confirm or drop each predicted defect with its command; mark stopped tasks `pendingOn: { task: "defect <name>", why }`.
8. After t1134 merges and the packages are rebuilt: re-run every pending task unchanged.
9. `node scripts/any-environment/run.mjs --all --model simulated` for the table, the thin test, and
   `node --max-old-space-size=8192 scripts/structure-audit.mjs`. Only then the lead's live run.

```text
Outcome: Partial
Changed: scripts/any-environment/** (new), packages/fluxiq/src/tests/any-environment.test.ts (new), in C:/Users/osrs_/FluxStuff/fxwork/t1140/!FluxIQ
Validation: `node scripts/any-environment/run.mjs --world hub --task set-two` (through the gate) -> exit 0, table not read; `--all` not run (stop order)
Not verified: --all table, structure audit now, every wa and wb file, wc's situations and harness edits, any live run
Report: docs/working/environment-definition-plan/reports/t1140-supervisor.md
Notes: Four worker-heavy on fable, no escalation. Harness and hub proven; four worlds written but never run.
Eight defects observed (D1 to D5, C1 to C3), none fixed; read wb's lost-answer prediction before committing its report.
```
