# p1a: phase C in Core: FluxNode build, offline engine and replay, with measured calls (t1114)

## Outcome

Partial. Item 3 is fixed and tested. Item 1 is built and measured on a real chat-turn FluxNode run, but the offline engine
could only be shown reaching its stage and saying why it did not run. It never ran on a recording, because no domain
Core can test with gives it a way to read one. That is a structural gap, explained under "Open questions". Item 2 is
mapped: the proofs that can hold inside a FluxNode run now do, and the rest are named with the reason they cannot.

All work is in the Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ`, package `packages/fluxiq`. Paths below
are under `src/framework/automation-service/`.

## Measured provider calls

Every call the scripted provider was asked, counted by kind. The library is a made-up site, not a Lab scenario.

| Stage | Calls | Kind | Measured by |
| --- | --- | --- | --- |
| Chat turn, exploration | 3 | 2 decisions (find, complete) + 1 judge; 0 instruction readings | `service/fluxnode/tests/phase-c/tests/chat-turn-runs.test.ts`, "explores with the model, reaches the offline engine after the draft, then replays the saved Flow with zero model calls" |
| Chat turn, offline engine after the draft | 0 | Engine stage reached, did not run: "This Flow's domain gives the offline engine no way to read its recordings, so the Flow was not checked against them." | same test (`offline` event, `result.offline.ran: false`) |
| Chat turn, first replay of the saved Flow | 1 | 0 decisions + 1 judge (a chat turn has no check of its own, so its first whole run of the saved Flow is judged once) | same test |
| Chat turn, later replay | 0 | none; cost `{calls: 0, tokens: 0, usd: 0}`; engine skipped (no `offline` event) | same test |
| Chat turn, repair of a broken saved Flow | 3 | 2 decisions + 1 judge; engine stage reached again on the repair route | same file, "repairs a saved Flow that broke with the model, and reaches the offline engine's stage on the repair route too" |
| Offline engine on two real recordings, with a repair between engine runs | 0 per engine run (`providerCalls: [0, 0]`); outer purse `spentCalls() === 0` | engine only | existing `service/answer-first/offline-engine/tests/engine.test.ts`, "repairs a Flow until it passes every recording, with zero model calls inside the engine" (ran in this session's acceptance run) |
| FluxNode replay with the program's own check, no model configured at all | 0 | none; `status: achieved, path: replayed, verdict confirmed by check` | `service/fluxnode/tests/phase-c/tests/replay-without-model.test.ts`, "replays with zero model calls under the program's own check, and resolves no model for it" |
| FluxNode replay, checking off, no model configured | 0 | none | same file, "replays with checking turned off and zero model calls" |
| Engine cannot read the Flow's recordings (FluxNode run) | 3 | 3 decisions (find, processing declared, complete); 0 for the engine | `service/fluxnode/tests/phase-c/tests/offline-in-runs.test.ts`, "fails the run with the cause when the Flow's recordings cannot be read, after the attempt's answer is stored" |
| Kiosk (environment over the client gateway): exploration / judged replay / unjudged replay | 6 / 1 / 0 | 5 decisions + 1 judge / 1 judge / none | existing `framework/tests/environment-fluxnode-parity.test.ts` (quoted from its assertions; not re-run here) |

## Item 2: coverage

Each proof is named by file and test. "In a FluxNode run" means it goes through `createFluxNodeService` on the real
service.

1. **Every build and repair route reaches the engine while it is on.** In a FluxNode run: `chat-turn-runs.test.ts`, both
   tests (the explore route and the repair route each emit the engine's `after_draft` row). The engine repairing until
   every recording passes is proved only outside a run: `after-draft.test.ts`, "repairs a failure, told the gaps, until
   every recording passes", and `engine.test.ts`, "repairs a Flow until it passes every recording...".
2. **Each setting off gives a plain note and the run carries on.** In a FluxNode run: `fluxnode/tests/one-door.test.ts`,
   "reports the offline engine and its settings, each with the level that set it" (engine off by the run, recordings off
   by the client). New: `offline-in-runs.test.ts`, "carries on with a plain note naming the FluxNode's own options when
   they turn the engine off" (`set by fluxnode`). Outside a run: `after-draft.test.ts`, "carries on with a plain note
   naming the setting...", and `flow-recordings/tests/attempt.test.ts`, "records nothing and saves nothing, and says
   which layer turned it off".
3. **Recordings exist but the engine cannot run.** Build code `flow_bootstrap.offline_engine_failed`, answer stored
   first: `offline-engine/tests/engine-failure.test.ts`, "fails the run with the cause, after the attempt's answer is
   stored" (a service attempt). In a FluxNode run (new): `offline-in-runs.test.ts`, first test. The cause arrives as an
   `offline` event, then the step `fluxnode.run` fails, and the run ends `stopped`. Two gaps are listed under "Open
   questions".
4. **A replay skips the engine.** In a FluxNode run (new): `chat-turn-runs.test.ts`, first test (no `offline` event on
   either replay). Service attempt: `offline-engine/tests/replay-skips.test.ts`.
5. **Two recordings with different states are repaired until both pass, with zero provider calls in the engine.**
   `engine.test.ts`, "repairs a Flow until it passes every recording, with zero model calls inside the engine". This
   uses real gateway recordings and is outside a FluxNode run. It cannot run inside one: see "Open questions", 1.
6. **A replaced recording is deleted, with its reason on the Flow.** `offline-engine/tests/tool-call.test.ts`, "deletes
   a recording a newer one of the same place replaces...", and `flow-recordings/tests/attempt.test.ts`, "deletes the old
   recording and its trace, and notes why and by which". Not inside a FluxNode run, for the same reason: the tool is only
   offered where the domain has a trace-state half (`offline-engine/tools.ts`).
7. **`core.run_offline` costs nothing beyond the call that asks for it.** The tool runs the engine through
   `automationStudioAnswerFirstOfflineCheck` and then `automationStudioAnswerFirstOfflineZeroCalls`. That guard throws on
   any model call: `engine.test.ts`, "fails loudly when anything inside the engine tries to call a model". The engine
   costs nothing inside or around it: `engine.test.ts`, both repair tests. No test measures it through the tool inside a
   run (same gap).
8. **Offline events arrive in order on the run's event stream.** In a FluxNode run (new): `chat-turn-runs.test.ts`,
   first test. The `offline` event comes after the last `core.*` step and before `ended`, and `seq` is strictly
   ordered. The translation unit is in `fluxnode/events/tests/step-events.test.ts`, "tells offline rows as offline
   events only, in order between live steps".

## Item 3: replaying without a model

**Cause.** `service.ts` resolved the model in `generateFlowBootstrapAdaptationInternal` before the attempt opened. If
the resolver returned nothing, it threw `flow_bootstrap.provider_resolution_invalid` straight away. The setup table
turned that into `setup_needed`, so the FluxNode run ended `waiting_for_person` with `waitingReason: "setup"` before
the attempt could see that it had a saved Flow to replay. This reproduced in a new test: before the fix, a replay with
a check, and one with checking off, both ended `waiting_for_person`, `path: explored`, 0 calls.

**Fix.**
- New `service/answer-first/setup/no-model.ts`, exported from `setup/index.ts`, with three parts:
  - `automationStudioAnswerFirstEndsWithoutModel(caller)`: true where the result can be taken with no model call, that
    is judge `off`, or a caller's check with judge not `always`.
  - A no-model resolution whose provider refuses every call.
  - The refusal it uses (the setup table's own `provider_resolution_invalid`).
- `service.ts` (about lines 1424-1432): with no model resolved, an answer-first attempt that `EndsWithoutModel` goes on
  with the no-model resolution, and `runHarness` refuses every model call before it is sent. Every other attempt still
  throws as before, before anything runs.
- `service/answer-first/attempt/rounds.ts`: a setup-step refusal met after the attempt did something (the saved Flow's
  run acted, or a call was spent) is now kept and thrown, the same way a refused request is. Before, it fell through to
  fresh rounds forever: a fresh round can never clear a setup step, and with no model it would never get past one.
  The header comment says this.

**What still needs the model, by design.** The judge. A replay of a run with no check of its own and judge `auto` or
`always` asks the judge, which is a model call. That includes every chat turn: its first whole run of the saved Flow is
judged (1 call, measured above). These still wait for setup before anything runs (tested). A repair or an exploration
needs the model too. Those reach the setup step at their first model call: untried and nothing kept if nothing was
saved (tested), and kept then waiting if the saved Flow ran and broke (tested).

**Tests:** `service/fluxnode/tests/phase-c/tests/replay-without-model.test.ts` has 5 tests, all passing.

## What changed

- New `service/answer-first/setup/no-model.ts`.
- Edited `service/answer-first/setup/index.ts`: barrel export.
- Edited `service.ts`: the no-model attempt path, about 3 lines.
- Edited `service/answer-first/attempt/rounds.ts`: a setup step after work is kept and thrown, plus its header comment.
- New tests:
  - `service/fluxnode/tests/phase-c/tests/replay-without-model.test.ts`
  - `service/fluxnode/tests/phase-c/tests/chat-turn-runs.test.ts`
  - `service/fluxnode/tests/phase-c/tests/offline-in-runs.test.ts`

  The tests sit in `phase-c/tests/` because the structure audit's test-placement rule refused them directly under
  `phase-c/`. No barrel was needed. All three are marked `// @fluxiq-test-group real-sql`.

## Commands run and observed results

Run from `packages/fluxiq` unless noted:

- `npx vitest run src/framework/automation-service/service/fluxnode/tests/phase-c` gave 3 files and 9 tests, all
  passing. The chat-turn file was then re-run alone after its replay assertions changed: 2 passed.
- The acceptance command, `npx vitest run src/framework/automation-service/service/fluxnode src/framework/automation-service/service/answer-first src/framework/automation-service/service/flow-recordings src/framework/automation-service/service/offline-settings`,
  gave `Test Files 1 failed | 249 passed (250)` and `Tests 1 failed | 1502 passed (1503)`, in 1249 s.
  - The one failure was `fluxnode/pipeline/tests/source-continuation.test.ts`: "expected 'stopped' to be 'achieved'".
    That test took 126 s, past the library lane's 90 s run guard (`RUN_GUARD_MS`), which stops the run.
  - Re-run alone, it passed in 28 s. It also failed in a baseline run made before most of my edits, alongside 4 other
    tests, while two vitest processes were loading the machine.
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` printed nothing and exited 0. It ran
  after the test move.
- `node scripts/structure-audit.mjs` at the Core root printed `structure-audit: passed (443 warning(s), 1325 baselined).`
  The first run failed on `[test-placement]` for `phase-c/`, which the move fixed.

## Not verified

- The offline engine running on a recording inside any FluxNode run. No Core test domain makes this possible (see
  "Open questions", 1).
- The kiosk parity numbers (6 / 1 / 0) were read from its test assertions, not re-run in this session.
- Whether a later resume of a run that waited for setup after its saved Flow acted carries on as the same attempt. The
  attempt row is kept but the thrown ending leaves it as last kept. Not exercised.
- The 4 baseline failures besides source-continuation (act-scope, pin-act-scope, flow-run, saved-on-every-ending) all
  passed in the acceptance run. I read them as load timeouts, but did not prove that.

## Open questions or contradictions found

1. **Structural gap: no Core environment can run the offline engine.** The engine only reads recordings for a domain
   that binds a trace-state half (`AutomationStudioNativeNodeRuntime.bindTraceStateDomain`). The only caller in either
   repository is the web extension's `domain/src/host.ts`. `registerEnvironment` (`framework/environments/register/`)
   binds none, so every environment defined through `defineEnvironment` gets the plain note "gives the offline engine
   no way to read its recordings" and the engine never runs. This contradicts "the offline engine is never left out"
   for any non-web client.
   - My reading of the code, not proven: even with a trace-state half bound, the environment dispatcher sends through
     the instance's own gateway port and view store. The engine's world builds a gateway of its own and refuses
     commands on any other, so environment acts would be refused in the engine.
   - The fix belongs in `framework/environments/**`, which another worker owns.
2. **A FluxNode run whose engine could not run.** Measured in `offline-in-runs.test.ts`, test 1:
   - The person is told "Build failed: what the model wrote could not be used" and "Core could not run this FluxNode
     (AutomationStudioFlowBootstrapGenerationError)". Neither is the offline engine's cause, which only appears in the
     earlier `offline` row.
   - The run's result says `stopped`, `cost.calls: 0` and no `attemptId`, though 3 calls were made and the attempt's
     answer was stored.
   - The wording lives in `runtime/automation-activity/` (being edited by another worker now) and the result in
     `service/fluxnode/` (not mine), so I did not fix either.
3. **Duplicated predicate.** `judgeMayBeAsked` in `service/answer-first/attempt/run-attempt.ts` (which another worker is
   editing now) is the inverse of the new `automationStudioAnswerFirstEndsWithoutModel` for caller attempts. It could
   import it once that file is free.
