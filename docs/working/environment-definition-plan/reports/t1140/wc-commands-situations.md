# Report wc: the commands world and eight situations

Worker: t1140-wc (worker-heavy). Tree: Core at `C:/Users/osrs_/FluxStuff/fxwork/t1140/!FluxIQ`.
Stopped early on the lead's order (credits). Nothing is committed.

## Outcome

Partial. The commands world is written and was run once. One of the eight situations is written
and none was run. The hub world was not re-run after my addition to it.

## What is written, and its state

| Piece | File | State |
| --- | --- | --- |
| commands world | `scripts/any-environment/worlds/commands/{environment,client,tasks}.mjs` | Written, run once (below). Tasks not yet marked pending for the defects found. |
| hub task `lock-door` | `worlds/hub/tasks.mjs` (appended; nothing else changed) | Written, never run. Asks its permission question at the start (`context: { confirmActs: "at_start" }`), answered by `answerPerson`. |
| situation parts | `lib/situations/parts.mjs` (new sub-folder) | Written, `node --check` only. `plainRun`, `askProgram`, `callsIn`, `eventsIn`, `requestsIn`, `said`, `endedLine`, `until`, `beside`, `verdict`. |
| `no-client-at-start` | `situations/no-client-at-start.mjs` | Written, `node --check` only, never run. Its expectations are guesses until it runs. |
| the other seven situations | none | Not written: `client-gone-mid-run`, `engine-restart-during-run`, `person-question`, `two-programs-at-once`, `wrong-definition-refused`, `budget-spent`, `stop`. |

## Harness edits (shared files)

All three were checked with `node --check` and `run.mjs --list`. None was exercised by a run of
mine, and the README does not describe them yet.

- `program.mjs`: a task's optional `context` is given to `fluxiq.run` as the run's context (needed
  for a run to ask a person anything: a `defineEnvironment` world has no other way, see R5). New
  question `runs`: every run the engine keeps, each as `fluxiq.getRun` answers it (to find the
  handle of a run the engine was ended under). Header comment updated. Edited while other workers'
  runs were queued; programs started after the edit use it.
- `run.mjs`: a situation's `row(label, ok, reasons, pendingOn)` and `run(n, { pendingOn })` can mark
  one row as waiting on a named defect, since a situation had no way to.
- New: `lib/situations/parts.mjs`.

## Commands run and observed results

1. `heavy-slot run t1140-wc --need-gb 2 -- node scripts/any-environment/run.mjs --world commands --task find-take-count --runs 2 --watch`
   -> `2 row(s): 0 passed, 2 failed, 0 pending.` Both runs ended `stopped`, explored, 11 decision
   calls, acts `find; take; count; find; count`.
2. `... run.mjs --world commands` (whole world). I stopped it on the lead's order before it ended,
   so there is no table. Rows read from the run folders:

   | task | run 1 | runs 2 to 4 |
   | --- | --- | --- |
   | take-two | achieved, explored, 3 calls, 1 act, oracle ok | achieved, replayed, 0 calls, oracle ok |
   | take-asked (text and number inputs, other values each run) | achieved, explored, 3 calls, oracle ok | achieved, replayed, 0 calls, oracle ok, on that run's inputs |
   | find-take-count | FAIL: stopped, explored, 11 calls, 5 acts | the same each run |
   | find-take-asked | achieved, explored, 4 calls, 2 acts, oracle ok | not reached |
   | list-shelf (pending t1134) | not reached | |

3. `run.mjs --list` after my edits -> lists `commands` (5 tasks), `hub` with `lock-door`.

Not run: `--world hub`, any situation, `structure-audit.mjs`.

## What Core does with no nodes (observed)

- A view of no nodes works. The model's current view is the empty text `""`, and acts whose
  parameters come from the goal or from inputs explore once and replay with no model call
  (`take-two`, `take-asked`).
- A data answer is shown to the model whole (`evidence[].value.data.rows`), so it can pass one
  answer on as the next parameter while exploring.
- `defineEnvironment` wants an attribute and an identity even when no node is ever sent
  (`environment.empty_id_from`, `packages/contracts/src/environment-nodes/definition/validate/identity.ts:7`,
  read in source, not run). The world declares one attribute, `nothing`, and never sends it.

## Product defects

Observed (reproduce with command 1, then read `runs/<out>/commands.find-take-count/run-1/model/0006-decision/request.json`):

- **C1. A data action that is not lasting is left out of the Flow as "did not work".** In
  `core.flow_draft`, `commands.find` and `commands.count` read `"changed": "no", "disposition": "did_not_work"`;
  only `commands.take` is kept. Where: `packages/fluxiq/src/framework/environments/evidence/run-node/live-call.ts:109`
  (`effectApplied: succeeded && statement.effect === "mutate"`), `.../run-node/statement.ts` (a data
  action with nothing lasting is `observe`), `packages/fluxiq/src/runtime/flow-authoring/draft/entry.ts:262`.
  t1134's `statement.ts` adds read facts for an observing call; I read it and did not run it.
- **C2. The offline engine fails the chain, and the run never ends well.** After the check passed,
  the offline pass said `failed 1`: "The Flow ended on other rows than the ones the recording's
  result was read from." (`recording.same_rows`, `packages/fluxiq/src/client-gateway/trace-state/verdict.ts:40`).
  The model is told to fix the draft, the round starts again, and again. The take was not made
  twice (`attempt.act_already_done`), but find and count were. The harness stopped the simulated
  model on the third round. `find-take-asked`, which has no read after the take, achieved, so the
  read after the lasting act is the likely trigger; I did not isolate the cause.
- **C3. A stopped run reports no cost.** The run's `cost.calls` was 0 while 11 model calls were
  answered (same folder, `row.json`).
- **C4. Web words for a world with nothing to look at** (known from h1, seen again): event titles
  "Looking over the page the Flow starts on" and "Looking over the whole page" for `commands.find`,
  `outputs.acts[].where: "On the site"`, and guidance about "the handle the page printed".

Read in source only, not run (each needs its situation):

- **R1.** `defineEnvironment` with `attributes`, `identity` or `actions` missing would throw a plain
  `TypeError`, not an `EnvironmentDefinitionError` (`definition/validate/attributes.ts:8`, `identity.ts:7`, `actions.ts:9`).
- **R2.** `defineEnvironment` accepts any non-empty `runtime` (`define-environment.ts:25`), but a
  FluxNode's runtime allows no `_` (`packages/contracts/src/fluxnode/spec/runtime.ts:18`). An id such as
  `ticket_kiosk` reused as the runtime is accepted and no FluxNode can name it.
- **R3.** `createEnvironmentClient` does not check the definition it is given
  (`packages/client-gateway-websocket/src/environment-client/create-environment-client.ts:59-63`); the host does.
- **R4.** A host module whose default export lacks a text `title` or `runtime` is not seen as an
  environment at all (`packages/fluxiq/src/platform/panel/host-modules/default-environment.ts:3`), so
  `fluxiq dev` would say only what a host module must export.
- **R5.** A `defineEnvironment` client has no way to say that only a person can go on (no
  `personNeeded` under `framework/environments` or the client library).
- **R6.** Core refuses with `environment.client_ambiguous` when two sessions of one environment exist
  (`framework/environments/views/client-session.ts:15`); a client that comes back may meet it.

No held security finding.

## Pending on t1134

`list-shelf` (data rows), and most likely both chain tasks once C1 is confirmed there.

## Not verified

- Whether a replay of `find-take-asked` with another name takes the right part. From C1 the lookup
  is not in the Flow and the take's code is the first run's literal, so I expect the wrong part to
  be taken. This is the most important thing left to run.
- Everything about the eight situations, `lock-door`, the hub world after my addition, the audit.
- Whether t1134 changes C1 to C3.

## Exact next steps

1. Delete what is left of `scripts/any-environment/runs/wc-c1` and `wc-c2` with `rm -rf` in Git Bash
   (PowerShell's `Remove-Item` failed on the long paths, partly deleted). No process of mine is
   left running (checked by command line after the stop).
2. Run `--world commands --task find-take-asked`, confirm or refute the wrong-part replay, then mark
   `find-take-count` and `find-take-asked` pending on the defect or on t1134.
3. Run `--world hub --task lock-door` and `--situation no-client-at-start`; fix their expectations
   to what a developer should get.
4. Write the seven situations. Planned: `client-gone-mid-run` on `set-two` (connection closed after
   the first act, then away as a replay starts); `engine-restart-during-run` and `stop` on
   `warm-tank` (its wait is the window), using the `runs` question for the handle; `person-question`
   on `lock-door` with inputs `locked: true` and `false`; `two-programs-at-once` with `set-two` and
   `evening`; `budget-spent` on `set-two` with `budgetUsd: 0.0025`, then resume with more;
   `wrong-definition-refused` with the cases R1 to R4 name.
5. Add `context`, `runs`, `pendingOn` and `lib/situations/parts.mjs` to the README, then run the audit.

```text
Outcome: Partial
Changed: scripts/any-environment/worlds/commands/** (new), worlds/hub/tasks.mjs (lock-door added), situations/no-client-at-start.mjs (new, unrun), lib/situations/parts.mjs (new), program.mjs, run.mjs
Validation: `run.mjs --world commands` (stopped before its table) -> take-two and take-asked 4 of 4 pass, find-take-count 0 of 4, find-take-asked run 1 pass, rest not reached; situations and audit not run
Not verified: all eight situations, lock-door, hub after my edit, replay of find-take-asked, t1134's effect, structure audit
Report: C:/Users/osrs_/FluxStuff/fxwork/t1140/!FluxIQWebExtension/docs/working/environment-definition-plan/reports/t1140/wc-commands-situations.md
Notes: Stopped on the lead's order. Remains of runs/wc-c1 and wc-c2 need `rm -rf`; no process left running.
```
