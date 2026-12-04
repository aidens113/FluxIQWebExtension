# t1131 round 2: runs (findings 9 / H-3, 13, 25 / H-5; decisions 7 paused runs, 11, H-5's half of 12)

Core paths are under `packages/fluxiq/src/` unless said; `AF` = `framework/automation-service/service/answer-first`,
`FN` = `framework/automation-service/service/fluxnode`.

## Outcome

Done in the owned files, with one wording change needed in another lane's file (below). Checks: see "Commands".

## What changed and why

### Finding 9 / H-3, decision 7: a held run parks

Reused, not rebuilt: what a closing Core already does to an attempt (`AF/attempt/run-attempt.ts`, `stoppedForClose`): it
stops where it stands between two steps, flushes its act record, keeps its row unended, and is carried on by its resume
handle from the page as it stands, with landed and may-have-landed acts on its record.

- `framework/automation-service/run-control/held-allowance.ts` (new): the host's allowance for a held run, set around the
  work a host runs and read by the registry as a run is opened, so a part's run is held by the same rule. The controller
  starts it when a hold begins, clears it on hand back, Stop and dispose, and records a `parked` event.
- `AF/attempt-in-flight/place.ts` (new): the place one attempt holds. Its `closing` signal is the service's, or its own
  when the host takes the place back (`AutomationStudioTaskAttemptParked`). `held-of.ts` answers the asking attempt's own
  place, so the attempt and its model calls hear it with no line changed in `attempt/` or `service.ts`; `close.ts`,
  `count.ts` and `track.ts` use the whole service's (`service-attempts.ts`). The session the segment ran under is ended as
  it leaves (`AF/run-control/open.ts`), since no restart will sweep it.
- The FluxNode ends `waiting_for_person`, `waitingReason: "person"`, with plain words (`FN/run-control/parked-words.ts`)
  and its resume handle; the pool's lease, the Flow's build lock, execution ownership and the running-attempt place are
  released as for any run that ended. `hand_back` after that says to resume it. Only its own person (or the local owner)
  can resume it. No contract word was needed.
- The allowance is the host's: `FluxNodeHostPool.heldAllowanceMs`, or `FluxNodeServiceSource.heldRunAllowanceMs` where
  there is no pool, default `FLUXNODE_HELD_RUN_ALLOWANCE_MS` (15 minutes, the idle workspace's default). No owner's setting
  exists for it; none was added. `programs/_shared/runtime.ts` (one line, no other lane had it open) sets it on every
  profile but `local`.
- **Keeps holding:** a server on the `local` profile with no managed pool. The browser is the person's own and nobody
  waits for the place, so nothing is exhausted.

Tests: `run-control/tests/run-controller.test.ts` ("on a host that gives a held run an allowance (t1131 H-3)", 4),
`run-control/tests/held-release.test.ts` (3 "t1131 H-3"), `FN/run-control/tests/parked-runs.test.ts` (4 "t1131 H-3": two runs
on one place with the second started because the first parked and the first resumed to its result, its act not pressed
again; a saved Flow held mid-run; Stop and close at once; a shared server with no pool, and a local one that keeps holding).

### Finding 13, decision 11: the carried-on record

- An attempt names itself to whoever started its work as it becomes live (`AF/interrupted/opened-attempt.ts`, told by
  `live-attempts.ts` `claim`). `FN/offline/kept-attempt.ts` finds the kept record by that id, or by the id the resume
  carries on; `FN/setup-attempt.ts` (by start time) is deleted, and the offline engine's failure is read the same way.
- A resumed run that stops, or waits for setup, before its attempt went on still names that attempt, with its spend, acts
  and rows, so the next resume carries the same one on instead of starting fresh. `offline.started` is true only where the
  attempt worked in this run.
- Found on the way: a resume made as soon as a run was told ended could be refused as still going, because the carry-on
  let go of the attempt after that. `FN/carry-on/` now lets go first (`released`).
- `FN/evidence/attempt-evidence.ts` reads a row nobody works on any more as every other reader does (waiting for a person),
  not as `working`.

Tests: `FN/carry-on/tests/resume-setup.test.ts` (3 "t1131 finding 13").

### Finding 25 / H-5, half of decision 12

- The run controller keeps counts of every event and the latest 50; a snapshot's size does not grow with the asking.
  Test "t1131 H-5: counts every control event ..." (replaces the test that kept every event).
- `runtime/automation-parking/person-needed-tool-calls.ts` tells the port how many Continues in a row left the check where
  it was (`standing`, `runtime/parking/port.ts`); `AF/person-waits` passes it on; `FN/events/person-sink.ts` waits by the one
  schedule (`automationStudioLlmModelWaitMs`, slept as the run sleeps, ended by its signal) before putting the next question
  where a program answered the last, counted from when that was put. A person's answer (a panel session or a paired client)
  is not paced; an API key's and the local owner's SDK are programs. Nothing counts questions or ends the asking.
  The engine's own asks in a saved Flow were already bounded (`AUTOMATION_STUDIO_PERSON_NEEDED_ASKS_PER_RUN`), untouched.
  Tests: `FN/events/tests/person-sink.test.ts` (4 "t1131 H-5"), `FN/events/tests/standing-check.test.ts` (a whole run),
  `runtime/automation-parking/tests/person-needed-tool-calls.test.ts`, `AF/person-waits/tests/person-wait.test.ts`.

Docs: `docs/fluxnodes/guides/{runs-and-people,safety}.md`, `docs/fluxnodes/reference/limits.md`,
`docs/architecture/managed-hosts.md`. Test support: `FN/tests/library-lane.ts` gained `heldRunAllowanceMs` and `fault`.

## Needs in others' files

1. `AF/attempt/run-attempt.ts`, `stoppedForClose` (exact): replace
   `automationStudioAnswerFirstSay("Stopped while FluxIQ shuts down", CLOSING_SAID);` with
   `const said = automationStudioTaskAttemptStoppedWords(input.closing?.reason);` and
   `automationStudioAnswerFirstSay(said.title, said.text);`, delete `CLOSING_SAID`, and import
   `automationStudioTaskAttemptStoppedWords` from `../attempt-in-flight/index.ts`. Until then a parked run's activity
   stream carries one note saying FluxIQ is shutting down; its result, its chat line and the panel's line are right.
2. `packages/ui-components/src/chat/fluxnode/outcome.ts` line 99: `waitingWords` is passed only for `waitingReason: "setup"`,
   so the chat card of a parked run shows the generic "It reached something only you can do" lead instead of `waitingFor`.
   Pass it for every wait that has `waitingFor`, and let `answer-model.ts` line 35 use its "needs setting up" headline only for
   setup. The card of the kept attempt reads `interrupted` ("FluxIQ restarted while I was working on it") for the same reason:
   `packages/ui-components/src/chat/answer/words/waiting-words.ts` should say it stopped, without saying why.

## Commands run and observed results

All through the heavy gate, from Core `packages/fluxiq`, `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql <dirs>`:

- `run-control`, `FN/{run-control,carry-on,events,hosts}`, `AF/{attempt-in-flight,run-control,interrupted,person-waits}`,
  `runtime/{automation-parking,parking,automation-host}` -> parallel 18 files, 96 tests passed; real-sql 4 tests failed, all in
  my new files: three were the tests' own expectations, and two pointed at real gaps (a resume refused as still going just
  after its run ended; evidence reading a parked row as `working`), both fixed above.
- After the fixes, all of `FN` (failing-model included, read only) -> "all groups passed", real-sql 40 files passed (parallel
  group passed too).
- `npx tsc --noEmit -p .` (fluxiq) -> 5 errors, all in other lanes' files (`service/evidence/tests/correlation-spans.test.ts`,
  `service/recordings/tests/mapper-following.test.ts`, `programs/tests/history-kept.test.ts`,
  `runtime/answer-first/act-record/tests/same-row.test.ts`); none in mine.
- `AF/tests/{close-mid-act,carry-on,interrupted}`, `AF/tests/endings/tests/person`, `AF/{run-control,attempt-in-flight}`,
  `run-control`, `server/cli`, `programs/_shared/tests/runtime*`, `runtime/conversations/fluxnodes`, bootstrap person-needed ->
  parallel 24 files, 150 tests passed; real-sql 11 files, 80 tests passed.
- `node scripts/structure-audit.mjs` (last 60 lines read) -> 739 violations, nearly all the audit lane's unregistered bounds;
  none of the other rules' lines seen names a file of mine. Scanning my changed files with the rule's own scanner: the two
  new bounds in `register-r2-runs.json`, and ones that were there before (`FluxNodeRun.state:slice:64`, `STOP_RETRY_MS`,
  `AUTOMATION_STUDIO_PERSON_NEEDED_ASK_TIMEOUT_MS`), which the new rule finds and the audit lane registers.

Contracts were not touched, so their check was not run.

## Not verified

- No browser and no live run.
- Two residual notes on H-3 were given to the lead directly, not here.

## Open questions or contradictions found

- None that blocked. A parked saved Flow resumes by the attempt's rounds, as any carry-on does (the Flow is never run again
  from its start), so it may need model calls a hand back would not have needed.
