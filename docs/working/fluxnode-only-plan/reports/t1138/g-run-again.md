# g-run-again (t1138): the extension's Run again starts the FluxNode Core named

## Outcome

Done in code and tests. Not proven in a browser or against a live Core.

## What was wrong and why

Worker c's reading was true. Core names a chat task's FluxNode `chat.<40 hex>` (`runtime/conversations/fluxnodes/name.ts`,
`service/fluxnode/by-flow/chat-name.ts`), a task a FluxNode drove is that FluxNode (`fluxnode:<name>:...` caller key), and the
task's own id is `task.<hex>`. The extension's `runAttemptAgain` started `{ name: query.taskId }`, so the start was refused
`unknown_fluxnode`; the old test hid it by having the fake answer `name: "task.1"`. The tasks screen's `followRunAgain` followed
the new run under `query.taskId` too. The shared `ui-components` results port (`chat/fluxnode/results-port.ts` `runAgain`) starts
`mine.attempt.taskId` for runs its own chat followed: the same shape, in Core, not mine (see open items).

Core's task record (`AutomationStudioProjectTask`, `list-project-tasks`) and its attempt record carry no FluxNode name. What does
name it is the FluxNode run's result (`name`, `attemptId`). So the name is read from Core's run of the task's latest attempt,
never derived here (no second derivation of `chat.<hex>`). The Flow list and the tasks screen's other paths do not derive a
name; `startFlow` lets Core resolve it.

## What changed (downstream only)

- `panel/chat/transport/ports/results/run-again.ts`: `runAttemptAgain(request, fluxNodes, query)` reads the task's latest attempt
  (new `read-latest-attempt.ts`, a paged `listTasks` read, as `readTaskHumanness` does), finds the FluxNode run of that attempt
  (`runsOfAttempts` with `anyEnding`), starts it by that run's `name`, and answers `{ attemptId, fluxNodeName }`. With no run to
  name it, it says so in words and starts nothing.
- `runsOfAttempts` (panel side and `background/panel/fluxnode-run/runs-of-attempts.ts`), the relay and `shared/protocol.ts`:
  optional `anyEnding` also looks through achieved and failed runs (Run again follows a finished attempt; Carry on stays on the
  three carry-on endings).
- `panel/tasks/follow-run-again.ts`: follows the run under the FluxNode name the start reported, not the task id; none reported, none followed.
- `results-port.ts`: passes `request` through.

## Commands and observed results

- `node scripts/test-extension.mjs background/panel panel/chat/transport panel/tasks` (apps/extension, through the gate): 200 tests, 200 pass, 0 fail.
- Red proof: with `fluxNodes.start({ name: query.taskId })` temporarily restored in `run-again.ts`, the same directories gave
  `not ok` for "run again starts the FluxNode Core's run of the task's latest attempt names, not the task's id" and the tasks-port
  Run again test (91 tests, 2 fail). File restored with the Edit tool; the final run above is after the restore.
- New tests: `core-attempts.test.ts` (name from the run, no run to name it, refusal), `tasks-port.test.ts` (end to end through the
  tasks port, `chat.abc` not `task.1`), `follow-run-again.test.ts` (follows by the reported name), `relay-fluxnode-run.test.ts` (`anyEnding`).
- `node scripts/check-extension.mjs`: exit 1, 27 TS errors, all in `e2e/content/...` and `packages/test-runner/...`
  (`@fluxiq-web-extension/domain/node` and `browser-host/reaper` not built in this worktree). None in a file I touched.
- `node scripts/structure-audit.mjs` (downstream, label `t1138-g-audit` because the first label was still held by a queued job): exit 0, "passed (243 warning(s), 524 baselined)".

## Not verified

- No browser, no live Core: the run's `name` and `attemptId` on achieved and failed results are read from the contract, not seen live.
- A task that never ran as a FluxNode (none expected under FluxNodes only) gets the "cannot tell which FluxNode" sentence.
- The cost: Run again reads the task list, then the runs of every ending (each ended run after the attempt started is fetched once).
  A Core field naming the FluxNode on the task row would end that.

## Open items

- **Core (not mine):** a `fluxNodeName` on `AutomationStudioProjectTask` (and the attempt/outcome) would let every client start
  the task's FluxNode without reading runs; `chat/fluxnode/results-port.ts` `runAgain` in ui-components starts `mine.attempt.taskId`
  and has the same defect for a followed run whose task id is `task.<hex>` (its `name` should be the followed run's own name).
- No compatibility alias was added.
