# t1131 fix round 2: models (findings 5, 12, 14, 17 interpret entry, 18, 19)

Core paths are under `packages/fluxiq/src/`.

## Outcome

Done. Every owned finding is fixed at its root with a named regression test.

## What changed and why

### 5 (money): fixed

- One rule for a failed call, `runtime/models/failures/charge.ts`: what it reported or its adapter measured; nothing where the
  provider refused before generating (HTTP refusal, rejected key, empty balance, rate limit, redirect) or nothing was sent;
  its hold where it was sent, or may have been, and nothing was measured. `UNBILLED_USAGE` by default is gone. t966 is kept:
  refused calls stay at zero (`refused-unbilled.test.ts`, `charge.test.ts`, `paying.test.ts` last case).
- Every request of a retried call is charged as it fails and the next is held before it is waited for, in both ledgers:
  `runtime/llm/build-purse/call-admission.ts` (new), `retry/call.ts` (`again`, `asking`). Purse or run budget refusing the next
  hold ends the call as `llm_budget.run_cost_limit` (the round as `budget_out`, the judge as `refusedByPurse`), with the
  provider's fault beside it as a warning. Each charged ask is its own receipt line (`<requestId>.ask2`, ...). A free failed
  ask keeps its hold and adds no line.
- Adapters report what they received before failing, as numbers: Anthropic (`messages.ts`, `stream.ts`, `pricing.ts`) charges
  the input as `message_start` counts it, cache split included, and the output bytes that arrived; before `message_start`,
  the body as Core measures it. DeepSeek (`completion.ts`, `transport/bounded-read.ts`) the body and the non-blank bytes that
  arrived. The wrong comment in `messages.ts` is replaced. Not sent (no key, ended first, connection never made: a code such
  as `ECONNREFUSED`, `failures/throw/network.ts`) costs nothing, so an unreachable service costs nothing while it is waited for, at the schedule's pace.
- `retry/call.ts`: a deadline or Stop gives the adapter one turn of the event loop to fail with its numbers, so its own race
  no longer discards them. A throw out of `whenReady` gives its holds back (they stayed pending before).
- Tests: `models/failures/tests/charge.test.ts`, `models/tests/charged-failures.test.ts`,
  `models/retry/tests/charged-attempts.test.ts`, `llm/build-purse/tests/charged-attempts.test.ts` (both ledgers, real
  Anthropic adapter), `service/fluxnode/tests/failing-model/tests/paying.test.ts` (FluxNode runs: exploring, judging and
  repairing a replay, each with a stream dropping after its start and with a timeout, all end `budget_out`).
- Changed on purpose: `endings/tests/person.test.ts` asserted a timed-out request costs exactly 0; it now costs its hold.

### 12 (unnamed throws): fixed

- Each wait notice says the screened cause ("Asking the model failed (TypeError: ...), so I am waiting 8 seconds ..."), and
  every wait, short ones too, writes a step-log note with it.
- `AUTOMATION_STUDIO_LLM_PROVIDER_RETRY_LIMITS.identicalThrows` = 5 (class threshold): the identical throw (digest of class,
  message and stack top, `throw/read.ts`) that many times in a row, with nothing to show it was sent, becomes
  `llm.provider_threw_the_same`, kind `person`, and the run waits `setup` with what was thrown. A resume asks again. A throw
  whose codes name the network never counts (an outage is waited for), nor does a throw at the call's own deadline (a timeout).
- `failures/disposition.ts` comment now says what happens.
- Tests: `models/retry/tests/held-for-a-person.test.ts`, `policy.test.ts`, `throw/tests/read.test.ts`, `harness/tests/run.test.ts`,
  `keep-going/tests/next.test.ts`, `failing-model/tests/{exploring,judging,replaying}.test.ts`.

### 14 (long waits): fixed

- `retry/decision.ts`: a wait longer than the longest step (Core's 60 s, or the run's own `modelSilence.capMs` where longer) is
  not slept on. The call fails as `llm.provider_asked_to_wait` (kind `person`), the refusal record carries `comeBackAtMs`, and
  the run ends waiting `setup`: "said to come back in about 3 hours (after <UTC time>)". What was done is kept; the resume
  goes on with the same attempt; host and admission go with the run's ending (`hosts/host-pool.ts` releases in `finally`; read,
  not tested here). Same for decision, judge, repair. The judge's deadline is not extended, since nothing is slept.
- Tests: as 12, plus `interpret.test.ts` (a chat message is not asked again within its turn).

### 18: fixed

`conversations/instructions/interpret.ts`: unreadable answers in a row wait by `automationStudioLlmModelWaitMs`, the first
re-ask at once. Test "t1131 finding 18: ..." (6 asks in 24 s, waits 1, 2, 4, 8, 9 s).

### 19: fixed

`automation-activity/observer.ts` both sentences (they now also say the budget can end it, which is true since 5);
`attempt/state.ts` no longer names `asks_exhausted`. Searched for others: `automation-activity/build.ts` titles
`provider_unavailable` and `replies_unreadable` belong to ending kinds nothing produces any more (the kinds live in
`runtime/flow-authoring/bootstrap/unfinished-build` and `generation-failure`, not mine). `ui-components` and `ui` tests still use the old
sentence as fixture text only.

### 17, interpret entry: reclassified

`register-r2-models.json`: `deadlineMs` is `wire`: it does end the asking, so that the panel's write is answered within 30 s;
the message is then read by Core's own matcher. Also there: `identicalThrows`, the corrected `longestWaitMs` reason and
`REQUEST_ID_LENGTH` (`call-admission.ts`). The widened scanner, run on my files, finds nothing else new.

### The dead script in 10 minutes

- The same throw each time (the t1136 quick start): 5 calls, at 0, 1, 3, 7 and 15 s, then the run waits for the person with
  what was thrown. Paced by the one schedule; each call charged its hold, because an unnamed throw does not say it was not sent.
- A different throw each time: 15 calls in 10 minutes, as before (waits 1, 2, 4 ... 60 s), each charged its hold, so the purse
  ends it if nobody stops it.

### Docs

`docs/architecture/automation-studio.md`, `docs/architecture/automation-studio/llm-flow-bootstrap.md`,
`docs/fluxnodes/guides/retries-and-deadlines.md`.

## Commands run and observed results

All through the heavy gate, from Core `packages/fluxiq`.

- `vitest-groups --groups=parallel,real-sql` over `runtime/{models,agents,result-verification,automation-activity}`,
  `runtime/llm/{build-purse,harness,tests,provider-retry,anthropic,deepseek,evidence-loop}`, `runtime/answer-first/keep-going`,
  `runtime/conversations/instructions`, `runtime/flow-authoring/bootstrap/generation-failure`: parallel `4 failed | 383 passed`
  files, `4 failed | 3554 passed` tests; real-sql `4 passed`, `19 passed`. The four: three tests pinning the old rule (harness
  wait words, an interrupted stream's bill left unknown, a 180 s hint slept on), changed to the new rule, and
  `models/tests/ownership.test.ts` timing out at 15 s under load.
- Rerun after that (and after moving `call-admission.ts` into `build-purse`, so `harness` stays at 25 files), over
  `runtime/models`, `runtime/llm/{harness,build-purse}`, `runtime/llm/anthropic/tests/provider.test.ts`: `94 passed` files,
  `666 passed` tests, the ownership test included.
- `service/fluxnode/tests/failing-model`: `4 passed` files, `38 passed` tests (run before the file move).
- `service/answer-first`: parallel `140 passed` files, `941 passed` tests; real-sql `80 passed`, `510 passed`.
- `npx tsc --noEmit -p .`: exit 2 with 5 errors, none in this lane's files: `service/evidence/tests/correlation-spans.test.ts`,
  `service/recordings/tests/mapper-following.test.ts` (2), `programs/tests/history-kept.test.ts`,
  `runtime/answer-first/act-record/tests/same-row.test.ts`.
- The widened bounds scanner on this lane's source files: new keys `identicalThrows` and `REQUEST_ID_LENGTH` only (both in the
  register file). Seen unregistered but older, for the audit lane: `AUTOMATION_STUDIO_LLM_DEFAULT_TIMEOUT_MS`,
  `retry/call.ts maxAttempts`, `anthropic/stream.ts event:slice:from:5`.

## Not verified

- No live provider call: the Anthropic and DeepSeek failures are scripted through `fetchImpl`. Output is estimated at bytes/3,
  which over-counts a little; a non-streamed reply's unreceived output is not counted (the rule is sent plus received).
- Host release on the `setup` ending was read in `host-pool.ts`, not asserted by a test here.
- The structure audit was not run by me, and `failing-model` was not rerun after the import-only move of `call-admission.ts` or
  over the other lanes' later FluxNode edits.

## Open questions or contradictions found

- A foreign provider that throws `fetch failed` with no code (some browsers' fetch) counts as an unnamed throw: charged its hold,
  and after five identical ones it waits for a person rather than being polled. With a code it is the service.
- `result.usage` of a call stays its last ask's own usage; what earlier asks cost is in the ledgers and on
  `providerRetry.attempts[].usage`.

## Needs in others' files

- `packages/ui-components/src/chat/stream/step/tests/{messages,words}.test.ts` and `ui/activity-status/model/tests/thought.test.ts`
  quote the old observer sentence as fixtures; harmless, worth refreshing.
- `runtime/flow-authoring/bootstrap/generation-failure/harness-failure.ts` has no name of its own for the two new provider codes:
  it carries them as issue codes under `provider_transport_unknown`, which `keep-going/provider-failure.ts` reads back. It works
  and is tested; naming them there would be cleaner.

```text
Outcome: Done
Changed: Core runtime/{models,llm/harness,llm/build-purse,llm/model-wait,answer-first/keep-going,conversations/instructions,automation-activity,result-verification/unreadable-asks}, service/answer-first/{attempt,completion,setup}, their tests, service/fluxnode/tests/failing-model, three docs
Validation: vitest groups over every changed directory, service/answer-first and failing-model -> all pass after the fixes above; fluxiq tsc -> 5 errors, all in other lanes' files
Not verified: live providers; host release on the setup ending (read only); structure audit
Report: docs/working/full-page-model-input-plan/reports/t1131/r2-models.md
Notes: register-r2-models.json beside this file
```
