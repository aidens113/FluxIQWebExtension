# t1131 fix-pacing: a failing model cannot be hammered

Core tree `fxwork/t1131/!FluxIQ`. Paths below are under `packages/fluxiq/src`.

## Outcome

A model that keeps failing is asked **15 times in its first 10 simulated minutes** (0, 1, 3, 7, 15, 31, 63 s, then once a
minute), where t1136 saw 900+ in minutes. This holds for exploration, the judge and a replay's repair, each proven through
a FluxNode run. What only a person can put right is asked once and the run ends `waiting_for_person` / `setup` with its cause
in plain words. No count ends anything, and every wait resolves on a Stop or on Core closing.

## Trace (the brief's, verified, with what it left out)

- As the brief traced: untyped throw -> `llm.provider_request_failed`, `retryable: false` -> not retried in the call -> build
  code `provider_transport_unknown` -> `thrown-kind` "other" -> `fresh_round`; `rounds.ts` waited only when
  `purse.spentCalls()` had not moved, and a failed call that billed nothing is settled like any other, so it moved.
- **A rejected key did the same.** `provider_auth_failed` was also "other" (the old table test pinned "a rejected key is a
  fresh round"), so it looped at once too. So did a typed 408: `decide.ts` called it silent, the table did not.
- **The judge:** a timeout or a silence was `not_judged` at once, so the *deciding* model was asked again (a paid decision) to
  send the check again, with no wait. A 401 at the judge did the same. Unreadable judge replies were asked again with no wait.
- **Unreadable and unusable decisions** had no wait at all, and the count lived in one loop, so loop detection's fresh round
  would have started any wait over.
- **A saved key that cannot be opened** (`legacy_recovery_required`, `host_protection_unavailable`, `ciphertext_invalid`)
  arrives as an untyped throw. It would have become "transient for ever"; it is now `provider_secret_unavailable`.
- **`Retry-After` never reached the hint reader**: neither adapter carried the header. Both do now.
- A single wait above 2,147,483,647 ms makes Node's timer fire at once, so honouring a long `Retry-After` in full would
  itself have been a tight loop. Waits are split (`retry/wait.ts`).
- **The runtime ladder's model rung no longer exists.** `runtime-adaptation` is gone (t1114 B8b). The only harness callers
  left are `attempt/decide.ts`, the attempt's judge and `instruction-authority.ts`, all through
  `service.ts runFlowBootstrapLlmHarness`, which puts Stop and Core closing on every call. A replay's repair is the rounds.

## What changed and why

| Kind | Path | Before | Now |
| --- | --- | --- | --- |
| Transient or unknown: 429, 5xx, network, untyped throw | any call (`models/retry`) | 1 s then 3 s for ever; untyped never waited for | 1, 2, 4 ... 60 s, then every 60 s; in full where a longer `Retry-After` was given; long waits (>= 5 s) said |
| Timeout, or a transient fault its adapter called not retryable | exploration / repair (`decide.ts`) | 5 s doubling to 60 s | the one schedule (1 s doubling to 60 s), growing until a usable decision |
| same | judge | `not_judged`, then a paid decision | waits by the schedule and asks again inside the check |
| 408; or a silence thrown as a build failure | exploration / repair | fresh round at once | waits |
| Permanent: 401/403, missing or unopenable key, 404, other 4xx, redirect | exploration / repair / judge | 401: fresh rounds for ever; 4xx: "Build failed" | asked once, what was done is kept, `waiting_for_person` / `setup` with cause; resumes the same attempt |
| Unreadable or unusable decisions in a row | exploration / repair | at once | first re-ask at once, then 1, 2, 4 ... 60 s; counted across rounds; loop detection unchanged |
| Unreadable judge replies in a row | judge | at once | first at once, then the schedule |
| Rounds in a row that got no usable answer, or that a throw ended | rounds | waited only if no call was settled | waits by the schedule; >= 5 s said |
| Checks in a row with no answer | completion check | at once | from the second in a row, the schedule |
| Empty balance | all | `budget_out` | unchanged (see Open questions) |

- **One schedule.** `models/retry/schedule.ts`, base 1 s, longest 60 s (`limits.ts`), a run's `modelSilence` applied to all
  of it. `keep-going/backoff-schedule.ts` (5 s base) is gone; `backoff.ts` reads the one schedule. The documented default of
  `modelSilence.baseMs` is therefore 1000, no longer 5000 (docs changed; nothing in `contracts` states the default).
  Jitter: as before only when another call shares the endpoint; at the longest wait it now spreads downwards, since the old
  form gave none there.
- **One owner of the waits.** `models/retry/pacing.ts` (async-local: how a run sleeps, the signal that ends it, the run's
  count of unusable replies) and `models/retry/wait.ts`. `rounds.ts` sets it with the attempt's own `ports.sleep`.
  `failures/provider-wait.ts`, `call.ts`'s own timer and `unreadable-asks/turn.ts` are gone.
- **Who can clear a failure.** `models/failures/kind.ts`: `service` (wait), `person` (setup), or neither. `keep-going/
  provider-failure.ts` reads it off a provider error or the build failure projected from one; `thrown-kind.ts` and
  `refused-request.ts` use it. `refused-request.ts` also holds the plain words (`say`).
- **Judge deadline.** The waits are no part of the check's deadline where a signal can end them (as a person's are not);
  with no signal the deadline still counts them, so nothing waits unbounded. `judgement.failedCall` hands the last call to
  `completion/check.ts`, which throws a person-only refusal as the round's own.
- **Said.** `runtime/llm/model-wait/said.ts`: note plus `model_service` live status, cleared when the wait ends, in the
  phase the work is in. New directory because `llm/harness/` is at its 25-file limit.

### Edits in files t1130 also works on

- `answer-first/attempt/rounds.ts`: header; imports `AutomationStudioLlmModelPacing`; `SAID_FROM_MS`; pacing set around
  `rounds(...)` (new parameter); `thrownRounds`, `answersBefore`; the `refused` branch (throw, or `setup_needed` when the
  model decided nothing, nothing was billed and no saved Flow acted); the wait between barren rounds.
- `answer-first/attempt/decide.ts`: header paragraph; one `cancellation.checkpoint()` at the top of `waitedOut`.
- `answer-first/attempt/say.ts`: not edited.
- `answer-first/setup/setup-needed.ts`: import; header; `REFUSED_TITLE`; `preModelStep(code) ?? refusedRequest(error)`.
- `answer-first/completion/check.ts`: three imports; header lines; `notJudgedInARow`; the throw and the wait in `not_judged`.
- `service/fluxnode/run-fluxnode.ts`: import; header; `kept = fluxNodeSetupAttempt(...)` passed as `answered`, its
  `segmentRunId`, and `started`.
- `service/fluxnode/result-of.ts`: one comment; `setup` no longer suppressed by an answer.
- New `service/fluxnode/setup-attempt.ts`: the attempt a setup wait left, so its result carries what it did and spent.

### Edits outside the owned list (each small)

- `runtime/result-verification/flow-less/{judge,types}.ts`: the judge is where the asks are made.
- `runtime/models/providers/anthropic/messages.ts`, `.../deepseek/completion.ts`: `Retry-After` onto the failure.
- `runtime/llm/model-wait/` (new).
- Core docs: `docs/fluxnodes/{guides/retries-and-deadlines,reference/overrides}.md`,
  `docs/architecture/{automation-studio,automation-studio/llm-flow-bootstrap}.md`.

### Bounds

`register-fix-pacing.json`. Security-relevant: none weakened. The dropped 5 s clamp on `Retry-After` was a pacing bound:
a hostile endpoint can now make Core wait longer, never ask faster, and a Stop ends the wait. `SAID_FROM_MS` (5 s, two
places: when a wait is said) and `TIMER_LONGEST_MS` (Node's own timer ceiling) are not found by the bounds rule and are
named here.

## Commands run and observed results

(filled at the end)

## Not verified

(filled at the end)

## Open questions or contradictions found

- **Empty balance left as `budget_out`.** The readers of the ending: Core's own (`ending.ts`, `result-of.ts`), contracts,
  ui-components and the Lab's balance guards (`scripts/lab/live-guards/{run-outcomes,step-log-outcome,balance-failure}.mjs`,
  `attempt-lane/live/balance-failures.ts`) would all cope: the guards read the step log's
  `llm.provider_balance_exhausted`, not the ending. Three downstream readers forbid the setup wait:
  1. `packages/test-runner/src/attempt-lane/live/follow-attempt.ts` `stopsOn`: with a played person it follows any
     `waiting_for_person` on, so an empty balance would stall 10 minutes and end `AttemptProofStuck` instead of stopping at
     once; where the first call is the one refused, no attempt row is left, with the same stall.
  2. `packages/test-runner/src/flow-lane/creation/answer/score-answer.ts` (with `live-driver.ts` `endingOf` and
     `lane/run-ending.ts`): `budget_out` is an excused ending; a wait is `other`, scored `no_result`, a product failure.
  3. `packages/test-runner/src/flow-lane/creation/lane/run-ending.ts` `assertRunNotWaitingForSetup`: would report
     `environment.missing`, "the run's model key did not reach the person's client", which is not the cause.
  They are downstream and not this brief's; the user's rule also names "its budget gone". Once they read a setup cause, the
  change in Core is one line in `kind.ts` (balance becomes `person`) plus its words.
- **A foreign adapter's untyped throw is always transient**, even if it carries `status: 401` (an SDK error thrown as it is).
  It is asked once a minute at most and the person is told, but not that the key is wrong. Typing it is the adapter's job.
- A test double that throws a plain `Error` to fail fast now waits in real time instead. The suites run here were updated;
  any other that relies on it needs `providerRetry: { maxAttempts: 1 }` or an end.
