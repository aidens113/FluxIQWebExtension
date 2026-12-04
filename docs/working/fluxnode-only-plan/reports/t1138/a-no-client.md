# t1138-a: a run with no client connected waits for the person

## Outcome

Done. A FluxNode run with no client connected (at its start, part way through exploring, at the start of a replay, part
way through one, on an environment or on the web runtime) ends its segment as one `waiting_for_person`: attempt wait
`client_not_connected`, result `waitingReason: "client"`, `waitingFor` in the environment's or the web's own words, a
resume handle, everything kept, and no model call while none is connected. Not verified in a live browser.

## What changed and why

**What happened before (measured by the red proof below).** Every read and act was refused
(`environment.no_client`; on the web "exactly one connected web-automation client is required" and "a single paired
web-automation client must be selected"), each refusal was shown to the model as a tool error, and loop detection steered
into fresh rounds until the purse, a Stop or the script ended it. Never a wait. The scripted run spent 13 model calls at
its start, 13 replaying a saved Flow and 13 after its client left part way through a replay (12 scripted decisions and the
one that met the script's end, which stops the run); nothing else would have ended it.

**The seam.** A runtime that acts through clients says so with `clients: { connect, connected() }`
(`answer-first/client-wait/runtime-clients.ts`), on its evidence binding (environments, `evidence/environment-clients.ts`)
or its host boundary (web, `domain/src/runtime/web-sessions/web-clients.ts`). One that carries none never waits. No timeout
was added or lowered: a command in flight is waited for as long as the client gateway already waits for the client it was
sent to, reconnected or not.

- **Where it waits** (`answer-first/client-wait/`): before the permission question and saved Flow; before each round,
  before each decision, after any call the client left in, after the Flow's run, and before the judge where client work
  was needed. A call is not sent with no client, so it reaches no act record. A Flow of data processing alone runs with none.
- **Uncertain acts** (`left-answer.ts`): a call the client was there for as it was sent and gone as it came back, whose
  answer does not itself say nothing was done, is told as `outcome_uncertain`, so the act record holds it. Without it a
  payment whose answer was lost was recorded as not done (the in-flight test failed that way).
- **Carrying on.** Same attempt, act record and task. One that had sent nothing begins as a new attempt does
  (`carry-on/not-begun.ts`): its permission question is asked, its saved Flow runs, and a replay of it stands on its record
  with no judge call (`run-attempt.ts`).
- **What a wait decides:** nothing. The Flow the task keeps stays as it is, proof included, and a replay its client left is
  no failed Flow and leaves no "stopped at step" note (`remember.ts`, `flowRun.clientLeft`).
- **The offline engine** (`offline-engine/counted.ts`). A carried-on attempt has a recording for each time it went on, each
  with only its part of the way. Run against a part, a right Flow failed and the model was asked to repair it. Parts are now
  reported "could not vouch for it", plainly, and a recording of a run that sent nothing is not counted (one made the resumed
  run end `failed`). Both hold for any carry-on (budget added, a restart), not only for a client.
- **The step done by hand after a cut-off replay** takes the place of the step the replay left (`carry-on/left-at.ts`,
  `stand-in/`), and the stand-in is now applied before the offline check as well as at the ending, since the Flow checked
  must be the Flow saved. Before, the draft kept both steps, failed its recording and asked the model for repairs.
- **Words.** `fluxnode/result-of.ts`, the conversation's `ending-words.ts`, the panel's `ending-line.ts` and the Flow
  editor's `run-ending.ts` say which client to connect. Docs: `guides/runs-and-people.md`, `reference/http-api.md`,
  `docs/fluxnodes/README.md`.
- **`remember.ts` also holds worker b's** `automationStudioAnswerFirstKeepProven` call, applied at b's request.

## Files changed

Core, `packages/fluxiq/src/framework/automation-service/service/`: `answer-first/client-wait/**` (new),
`client-to-connect/**` (new), `stand-in/**` (new), `carry-on/{index,left-at,not-begun,tests/left-at.test}.ts`,
`offline-engine/{after-draft,check,counted,engine}.ts` with `tests/{after-draft,counted}.test.ts`,
`attempt/{decide,ending,flow-stage,keep,remember,round,rounds,run-attempt,state}.ts` and three test stubs under `attempt/tests`,
`tests/done-mark.test.ts`, `interrupted/interrupted-view.ts` and its test, `answer-first/index.ts`;
`fluxnode/{index,result-of,run-fluxnode}.ts`, `fluxnode/tests/no-client/**` (new).
Core elsewhere: `framework/environments/evidence/{environment-clients,evidence-runtime}.ts` and test,
`runtime/conversations/fluxnodes/ending-words.ts` and test,
`apps/web/src/features/automation-studio/fluxnode-runs/ending-line.ts` with `tests/follow-flow-run.test.ts`,
`apps/web/src/features/flows/editor/{run-ending,use-run}.ts` with `tests/run-ending.test.ts`, the three docs above.
Downstream, `domain/src/runtime/`: `host-runtime.ts`, `web-sessions/{index,web-clients}.ts`,
`web-sessions/tests/{no-browser,web-clients}.test.ts`.

## Commands run and observed results

All through the gate, one at a time.

- `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql` over `answer-first/{attempt,carry-on,client-wait,client-to-connect,flow-run,interrupted,offline-engine,tests}`, `fluxnode/{tests,carry-on,offline}`, `framework/{environments,tests}`, `runtime/conversations/fluxnodes`: `Test Files 79 passed (79), Tests 455 passed (455)` and `Test Files 108 passed (108), Tests 625 passed (625)`. Final source.
- fluxiq `tsc --noEmit`: exit 0 (final source). contracts `tsc --noEmit`: exit 0.
- `pnpm build` in `packages/fluxiq`: exit 0 (final source).
- apps/web vitest, `fluxnode-runs` and `flows/editor`: `Test Files 5 passed (5), Tests 32 passed (32)` (final source).
- Downstream domain tests (`runtime/web-sessions`, `runtime/host-resources`, `runtime/tests/host-runtime`, `tests/domain.test`, `tests/trace-state-port`): 108 tests, 108 pass, 0 fail, the web run with no browser among them.
- Downstream domain `tsc -p tsconfig.json --noEmit`: clean. `tsc -p tsconfig.test.json`: exit 2, five errors, all `rerunAuthority` in `llm-evidence/node-run/frozen-execution/tests/{core-loop.test,paired-host}.ts` (worker's removal of the prior-nodes lane; a path I must not touch).
- Downstream structure audit: passed. Core structure audit: 3 violations, none in my files (`runtime/llm/evidence-loop-decision.ts` exported-values, `fluxnode/run-control/tests/trace.test.ts` statement-packing, a `web-domain-wording` line in the evidence loop's words).

## Red proof

`automationStudioAnswerFirstClientsOf` made to answer nothing: all five tests of `no-client.test.ts` failed, with `status:
"stopped"` and `cost.calls: 13` where a wait with 0 calls is expected (start, replay, mid-replay). The file was restored
byte for byte (`cmp`), and the five pass. Each later fix failed its test before it: the part recordings (mid-run resume ended
`stopped` after bogus repair turns), the replay that stands on its record (`cost.calls` 1, expected 0), the stand-in after a cut-off replay
(mid-replay resume ended `stopped`), the lost answer of a payment (the act record held no act).

## Not verified

- Live browser behaviour (extension disconnecting, reconnecting, service worker stops).
- A Flow that needs no client, run with none, is covered by unit tests (`steps-need-client`, `at-start`), not through a FluxNode.
- `packages/ui-components` showing the words (worker c).

## Open questions or contradictions found

1. **`environment.client_ambiguous`, traced, not changed.** With two clients connected the environment refuses each read and
   act and the model meets it in a loop, as no client used to; the web's two browsers do the same. "Connect a client" is the
   wrong remedy, the wait vocabulary has no reason for it, and t1134 changes how a run chooses its client. It needs its own
   wait reason over the same `clients` seam.
2. **A browser a person is recording in counts as connected**, so that refusal still reaches the model.
3. **t1134** rewrites the environment evidence runtime: it must carry `clients: environmentClients(environment, store)` there.
   For the web, `connected()` does not read the run's acting client session, which is private to the transport.
4. **Recordings, outside my paths.** `flow-recordings/attempt.ts` still saves an empty recording for a segment that waited at
   its start (exact change: do not save where `recording.operations().length === 0` and nothing was sent). The replay segment
   of a run cut off part way is not saved at all (`route-of-path.ts` gives `run_flow` no route), so once the attempt ends its
   later segment is alone on the Flow and a later run counts it as whole. The structural fix is one recording per attempt, its segments joined.
   A partial recording of an attempt never carried on (budget gone, then a fresh run) fails a whole Flow the same way today.
5. **A replay cut off part way is carried on by the rounds**, as every carry-on is, so it costs model calls; it is not
   resumed at its step by the engine.
6. **`fluxiq/automation` does not publish `AutomationRuntimeClients`**, so the web declares the same shape
   (`WebAutomationClients`). Exact change: in `framework/automation-service/index.ts`, export the type from `./service/fluxnode/index.ts`.
7. `use-run.ts` is a one-line caller change. An empty, untracked directory `answer-first/client-wait/connect/` is left by a move.
