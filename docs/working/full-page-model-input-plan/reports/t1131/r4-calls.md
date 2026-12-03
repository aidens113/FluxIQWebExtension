# r4-calls: a model call's clock, and unanswered checks

## Outcome

Done for both items. One test in this lane's directories (`runtime/llm/deepseek/tests/billing.test.ts`) fails on an import
cycle another lane's edit opened (last section, with the one-line change it needs); 60 tests in all fail on it.

## What changed and why

Paths are under Core `packages/fluxiq/src` unless said.

### Finding 5 (1): the clock of one model call

- **What it bounds now.** `timeoutMs` is how long the provider may be silent. `runtime/models/silence/clock.ts`
  is the one clock; it starts over at each sign of the reply, a keep-alive included once the reply has begun. `runTask`'s execution gains
  `progress()` (`runtime/models/contracts/provider.ts`), and `runtime/models/retry/call.ts`, its enforced deadline
  included, starts over on it. So a reply that keeps arriving is read to its end, asked for once and charged once.
- **Anthropic** (`providers/anthropic/{messages,stream}.ts`): same clock, told at the send, the answer and every piece.
  The byte bound now holds what is kept (the message, one unfinished frame) rather than the frames it travels in.
- **DeepSeek** (`providers/deepseek/{completion,stream}.ts`, `llm/deepseek/request-body.ts`): the reply is streamed
  (`stream: true`, usage included), assembled into the envelope a whole reply is, read by the same reader. A whole JSON
  reply is still read. Same bound on what is held, not on frames.
- **The harness** passes `progress` and the run's count (`llm/harness/{run,task-request}.ts`).
- **The judge** (`result-verification/flow-less/judge.ts`): its deadline never cuts a reply still arriving, and asks
  nothing more once it has passed, including after a wait between asks. A reply that goes silent past it is ended by the
  call's own silence.
- **A provider that gives no sign** keeps a whole-call clock. Asks of one kind that run out of it five times in a row
  (`retry/timeouts-in-a-row.ts`, counted by run and by kind) end as `llm.provider_timed_out_the_same`, a fault for the
  person: the run waits (`setup`), cause in plain words, resumable. Each ask is paced and charged. An answer or any other
  failure starts the count over; a Stop is never counted; a check that its own deadline cut is counted, and the next ask
  is told unsent.
- **The run's count holds without a purse** (`runtime/models/retry/pacing.ts`): work observed inside a run's pacing (the judge)
  kept its own, so a run with no purse started its count over at every check. A pacing now names the run it belongs to.
- **Core's own adapters falling silent** are the service's silence: paced and charged, ended by the purse.
- **Kept whole-call:** interpret and the panel command (a person waits for a short answer). Stop, the run's end and the
  purse end any call at once. Money rules of r2-models unchanged: what was sent and received is charged.

Tests named "t1131 finding 5: ...": `runtime/models/retry/tests/silence.test.ts`,
`providers/anthropic/tests/silence.test.ts`, `providers/deepseek/tests/stream.test.ts`,
`result-verification/flow-less/tests/judge-deadlines.test.ts`,
`service/fluxnode/tests/failing-model/tests/paying.test.ts` (whole runs: exploring, judging, repairing; the purse ends
replies that start and fall silent; five asks and then a person for a provider with no sign; a run whose replies take
longer than the silence is answered and charged once for each).

### Finding 16 (2): checks nobody answers, by path

| Path | Before | Now |
| --- | --- | --- |
| Exploration, FluxNode, local or shared host | a wait that ran out started the next round and asked again, until the purse or the host's allowance | `rounds.ts`: ends `waiting_for_person` (`person_only_check`), resumable |
| Saved Flow's run, FluxNode | the step's failed route, then rounds | `flow-run/person-check-port.ts` halts the run; `flow-stage.ts` ends waiting, no route, no model call |
| Shared host, allowance spent first | set aside | unchanged; words fit both a hold and an unanswered question |
| Chat (panel, extension) attempt | no clock already (`person-waits/person-wait.ts`) | unchanged |
| Build test, trial and any engine run on a conversation port | five minutes, then the failed route | no clock: waits in place until an answer or Stop |
| An engine run whose port stops waiting | the failed route | parks where it stands (`engine/automation/step-loop/ask-or-park.ts`), resumable; a resume by timeout is refused |
| A stored parked run (`service/runtime-session/parked-expiry.ts`) | expired after five minutes | the ask carries no deadline, so it never expires |
| Asks whose author set a time (an Approval step) | its own way out | unchanged |
| Permission at the start, nobody answers | refused, then rounds spent the purse without it | refused, never granted; nothing runs, the attempt ends `waiting_for_person` (`permission`), a resume asks again |
| Legacy permission ask with no port wait | refused | unchanged (`permission-ask.ts`) |

`AUTOMATION_STUDIO_PERSON_NEEDED_ASK_TIMEOUT_MS` is gone. The `waiting_for_permission` ending is said in plain words, is
not read as interrupted (`interrupted/`), and a carried-on attempt that did nothing yet asks again and runs its saved
Flow. Words reworded to fit both ends: `run-control/parked-words.ts`, `attempt-in-flight/{stopped-words,parked-error}.ts`,
`run-control/control.ts`.

Tests named "t1131 finding 16: ...": `engine/automation/tests/person-needed.test.ts`,
`runtime/flow-authoring/bootstrap/tests/person-needed.test.ts`, `service/fluxnode/hosts/tests/unanswered-run.test.ts`.

Docs: `docs/fluxnodes/guides/{retries-and-deadlines,runs-and-people,safety}.md`, `reference/{overrides,http-api}.md`,
`docs/architecture/automation-studio.md`.

Register: `register-r4-calls.json`.

## Commands run and observed results

All from Core `packages/fluxiq`, through the gate.

- First run, changed directories plus `runtime/models`, `runtime/llm`, `engine/automation`, `runtime/result-verification`,
  both groups -> parallel `8 failed | 531 passed (539)` files, `65 failed | 4541 passed (4606)` tests; real-sql `2 failed |
  5 passed (7)` files, `7 failed | 47 passed (54)`. 60 of the 65 are the import cycle, 1 is finding 3's (last section); the
  other 4 and the 7 were this lane's and were fixed: one product defect (the run's count without a purse, above) and test
  expectations.
- Rerun after the fixes, `vitest-groups.mjs --groups=parallel,real-sql` over `runtime/models`, `runtime/llm/harness`,
  `runtime/llm/deepseek`, `runtime/result-verification/flow-less`, `engine/automation/tests/person-needed.test.ts`,
  `service/answer-first`, `service/fluxnode/{events,hosts,run-control,tests}` -> parallel `1 failed | 284 passed (285)`
  files, `1 failed | 2013 passed (2014)` (the failure is the cycle); real-sql `113 passed (113)` files, `686 passed (686)`.
- After moving the clock to `runtime/models/silence/` and the audit fixes: `npx tsc --noEmit -p .` -> `tsc exit 0`;
  parallel over `runtime/models`, `runtime/llm/{harness,anthropic}`, `runtime/llm/tests/deepseek-provider.test.ts`,
  `runtime/result-verification/flow-less` -> `128 passed (128)` files, `961 passed (961)`.
- `node scripts/structure-audit.mjs` -> `49 violation(s) across 8 rule(s)`. This lane's: three register entries, all in
  `register-r4-calls.json` (two to add, one to remove). `llm/harness/run.ts` line 13's leaf import of `step-log/note-step.ts`
  is r2's, deliberate (its barrel reaches this module again), and needs a seam or a baseline decision. The rest are other lanes'.

## Not verified

- The real-sql group was not rerun after the last refactor (the clock's move, and how an ended attempt's own account is read).
- No live provider call was made: DeepSeek's streamed shape is per its documented format, exercised with scripted frames.

## Open questions or contradictions found

- `packages/contracts/src/settings/registry/entries/deadlines/llm-call-ms.ts` still describes `llmCallMs` as the longest
  one call may take, and `judge-ms.ts` similarly: they should say "how long the model service may be silent while it
  answers" and "how long the judge may go on asking; a reply still arriving is read to its end".
- t1131 finding 5: what counts as a sign of a reply follows the brief's rule (any byte); one question on it went to the lead.
- `AUTOMATION_STUDIO_PERSON_NEEDED_ASKS_PER_RUN` (engine/automation/person-needed.ts) still ends a saved Flow's own run
  after three Continues in a row that left the check standing. It ends that run, not the task, and is no clock, so it was
  left; the rounds' own count was removed earlier (t1131).
- **Needed in another lane's file (r3-core-b's edit, already in the tree).** Deleting `loop-limits/evidence-bytes.ts` moved
  where the module cycle `llm/evidence-loop.ts` -> `loop-limits/index.ts` -> `loop-limits/flow-bootstrap-evidence-loop.ts` ->
  `llm/index.ts` is entered, so a module graph entered at `llm/harness/index.ts` or `llm/provider-contract.ts` gets
  `buildAutomationStudioLlmEvidenceLoopDecisionSchema` (every name `evidence-loop.ts` exports) as undefined from
  `llm/index.ts`. 60 tests fail on it: `runtime/llm/tests/unusable-decision.test.ts` (51), `runtime/llm/tests/decision-kind`
  (8), `runtime/llm/deepseek/tests/billing.test.ts` (1). The change: `loop-limits/flow-bootstrap-evidence-loop.ts` line 48
  imports `automationStudioLlmRunCostCeilingUsd` from `../llm/flow-execution-limits/index.ts`, and
  `AutomationStudioLlmEvidenceLoopBudget` as `import type` from `../llm/index.ts`. An import-order walk of both graphs with
  that change never enters `llm/index.ts` from inside `evidence-loop.ts`. Not applied: not this lane's file.
- `engine/automation/tests/repeat-progress/tests/no-progress-run.test.ts` (finding 3, "counts the passes an author's number
  asks for ...") failed in this lane's run, 3 passes for 1,003; its files (`components/automation/control-flow/loop.ts`,
  `engine/automation/repeat-progress/**`) are another lane's, being edited at the time.
- Untracked `packages/fluxiq/src/runtime/r3cb1.mjs` in the Core tree is not this worker's.
