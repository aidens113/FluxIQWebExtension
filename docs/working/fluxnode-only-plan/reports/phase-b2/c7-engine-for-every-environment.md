# c7: the offline engine runs for every environment (t1114 phase B2/C)

## Outcome

Done. `registerEnvironment` now gives the offline engine everything it needs. The engine runs a Flow on an
environment's recordings with exactly the recorded inputs. No live act reaches a client and no model is called. This is
proved inside FluxNode runs on the made-up kiosk, with provider calls counted for each stage. Core tree only. Contracts
and the environment definition shape are unchanged.

## What changed and why

The gap had two halves. Both were real, and p1a's guess about the second one was right.

1. **No trace-state half.** `registerEnvironment` bound none, so `check.ts` answered "gives the offline engine no way to
   read its recordings". This is fixed in `framework/environments/offline/trace-state-domain.ts`, which builds
   `environmentTraceStateDomain(environment, names)` from what the environment already declares. An action that
   `returns: "data"` reads, and every other action acts. Two commands are the same call when they have the same action,
   the same client refs and the same values (`operation.key`), with nothing normalised away. An answer's position is the
   digest of the view it carries. A read's rows are its data, one canonical JSON string per row. `register-environment.ts`
   binds this half with `nodes.bindTraceStateDomain`.
2. **The acts went to the wrong gateway.** An environment's acts run through its dispatcher, which works over the
   instance's own gateway and view store. The engine's world builds a gateway of its own. Its runtime service would have
   sent the Flow's raw saved attributes through the client transport, or fallen back to the instance's IO output, where
   there is no session in scope. It now works like this:
   - `framework/environments/offline/engine-acts.ts` (`environmentOfflineEngineActs`) builds the same dispatcher over
     the engine's own gateway. It uses `client/gateway-port.ts` (new) and a view store seeded with the view the
     recording began in (`offline/seeded-view-store.ts`). So each step finds its target by identity in the recording's
     own views and sends the refs the live run sent.
   - The world registers that dispatcher as a runtime adapter on its own runtime service. Adapters are chosen before
     transports.
   - The link between the two halves is `runtime/automation-runtimes/offline-acts/`
     (`AutomationStudioOfflineEngineActsRegistry`, a WeakMap keyed by the trace-state half). The engine is handed that
     half for a Flow's domain, so `service.ts`, the node runtime and `client-gateway/**` needed no change.
   - Offline engine changes: `world.ts` takes `acts`; `engine.ts` hands `world(source)` the recording's trace; `check.ts`
     looks up the acts and passes them on.
3. **The view before the first act was never recorded.** A trace claims a session at its first outbound command, so the
   view the client sent before that is not in the recording. No answer carries it either. Without it, the engine cannot
   find the first act's target.
   - Fix: `environmentActionCommand` now puts the view the targets were found in into `metadata.environmentView`
     (`targets/command-view-key.ts`). The view already has its secret values dropped. This happens on both live paths:
     the dispatcher, and `evidence/run-node/live-call.ts`, which sends the view found after a permission wait.
   - `offline/start-view.ts` reads that view from the recording's first command of the environment. The state engine
     ignores `metadata`, and a client ignores it too.
4. **Tests.**
   - New: `framework/environments/offline/tests/engine-in-fluxnode-runs.test.ts` (five FluxNode runs, real-sql) and
     `offline/tests/trace-state-domain.test.ts` (units).
   - Updated: `register/tests/register-environment.test.ts` asserts the trace-state half and its acts are bound.
   - Updated to expect the `metadata` view: `dispatch/tests/dispatcher.test.ts`, `evidence/run-node/tests/targets.test.ts`
     and `evidence/tests/evidence-runtime.test.ts`. The `targets` test also proves the view after a permission wait is the
     one sent.
   - Updated for the `world(source)` signature: `offline-engine/tests/engine.test.ts`.

### Measured provider calls per stage

`stagesOf(run)` lists, in order, every request the scripted model was sent: E is an exploration decision, R is a
repair-turn decision, J is the judge. Each test also asserts `asked = decisions + judge calls`, so anything else,
including the engine, measured zero calls. The engine's own purse (`zero-calls.ts`) throws on any call made inside it.
In every test, the live client performed only the model's own acts.

| Stage | Calls measured | Test (`engine-in-fluxnode-runs.test.ts`) |
| --- | --- | --- |
| Exploration | 5 | "runs after the draft on the exploration's recording and passes, with no call in the engine": `EEEEEJ` |
| Judge | 1 | same |
| Engine after the draft (1 recording, passed) | 0 | same: asked 6 = 5 + 1, offline `passed 1` |
| Second exploration (`mode: "explore"`, moved layout) + judge | 5 + 1 | "repairs a second exploration's draft until both recordings, in two layouts, pass…": `EEEEEJRRRJ` |
| Engine, first run (2 recordings, both failed) | 0 | same |
| Repair turn: `amend_draft`, `core.run_offline` (engine ran, 2 passed), complete | 3 (`run_offline` is one of them) | same |
| Engine after the repair (2 recordings, both passed) | 0 | same |
| Judge on the repaired result | 1 | same |
| Redesign exploration + judge | 6 + 1 | "deletes a recording a redesign replaced, with why kept beside the Flow…": `EEEEEEJRRJRRJ` |
| Repair turn 1 (drop) + judge; repair turn 2 (`core.run_offline` `replace`, complete) + judge | 2 + 1, 2 + 1 | same |
| Engine, 3 runs (failed 2, then failed 1, then passed 1) | 0 | same |
| `core.run_offline` during an exploration | 1, the call that asks; the next request is the next decision | "answers core.run_offline with no call beyond the one that asks for it": `EEEEEEJ` |
| Later replay (judge off) | 0 (asked 0, `cost.calls` 0); engine skipped, no `offline` events | "replays the saved Flow later with no call, and skips the engine" |

What the tests also assert:

- **Both layouts pass with the same steps.** In the second test, the first engine run passes steps 2 to 4 on both
  recordings. Recording A has the first layout and recording B the moved one, with every ref different. So the steps
  were resolved against each recording's own start view.
- **The replaced recording is gone.** It is deleted, and the Flow's notes hold `{recordingId, replacedBy, reason}`.
- **Order of `core.run_offline` events.** Its `offline` events (scope `tool`) come before the after-draft ones.

## Commands run and observed results

- `npx vitest run src/framework/environments src/framework/automation-service/service/answer-first/offline-engine src/framework/automation-service/service/fluxnode/tests/phase-c src/framework/tests`
  (in `packages/fluxiq`), the final run after the last edit printed `Test Files 40 passed (40)` and `Tests 181 passed (181)`.
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` (in `packages/fluxiq`, after the last
  edit) exited 0 with no output, so no errors in any file.
- `node scripts/structure-audit.mjs` (Core root, after the last edit) printed `structure-audit: passed (443 warning(s),
  1325 baselined)`, web-vocabulary included. The only warning touching my area is the existing `directory-files` note on
  `offline-engine/` (16 files). I added no file there.
- Extra regression check:
  `npx vitest run src/platform/panel/host-modules/tests/environment-host-module.test.ts src/server/host-module/tests/import-registration.test.ts src/tests/environment-host-module.test.ts src/framework/automation-service/service/offline-trial src/runtime/automation-runtimes`
  printed `Test Files 9 passed (9)`, `Tests 44 passed (44)`.
- Contracts `npx vitest run src/environment-nodes` was not run. Contracts were not touched.

## Not verified

- No real client over a WebSocket and no Lab run. The kiosk lane is Core's real gateway with the in-memory test client.
- The downstream web domain is untouched and unaffected: it binds its own trace-state half and no acts, so its world is
  as before. Its suites were not run.
- The full Core suite was not run, by the full-suite rule.
- Recordings made before this change: their first command carries no view. The engine would then refuse that
  recording's first step before sending ("no client"), and report the recording `failed`, not `not_run`. Only reasoned
  from the code; not exercised by a test.

## Open questions or contradictions found

1. **A wire addition for the lead to rule on.** Every environment command now carries the view its targets were found
   in (`metadata.environmentView`). That sends one view back to the client per act, and the trace stores each view
   twice.
   - Lighter alternative: when the trace tap first claims a session (`client-gateway/service/trace-tap/`, t1119's area),
     it records that session's latest state, the way it already records `session.claimed`. The command could then go
     back to how it was.
   - This is not a contracts change: `metadata` is free-form. Document it in the environment client docs if it stays.
2. **Explore mode seeds the saved Flow's steps into the draft.** The draft holds them "as a known start only", before the
   new exploration's own acts, so the Flow run whole buys the ticket twice. The engine caught this on both recordings,
   which is what the second test's repair fixes.
   - With the engine turned off, nothing I saw would stop such a draft before it is saved.
   - This belongs to answer-first draft composition, which is not mine. I did not change it.
3. **Act order is strict.** `siblingKey` equals the canonical key, because a command holds only the client's refs, with
   no row grouping. So two acts on two rows of one list must come in recorded order. This is the conservative choice.
4. **Docs.** No authored architecture document covers the offline engine for environments, or the new `metadata` view.
   I edited no document beyond this report.
5. **Versions.** No contracts public API change. New Core exports: `AutomationStudioOfflineEngineActsRegistry` and its
   types (from `runtime/automation-runtimes`), and the `framework/environments` barrel's offline pieces and
   `environmentGatewayPort`. `fluxiq/automation` (`public/index.ts`) is untouched.

Outcome: Done
Changed: packages/fluxiq/src/framework/environments/{offline/*, offline/tests/*, client/gateway-port.ts, client/index.ts, targets/action-command.ts, targets/command-view-key.ts, targets/index.ts, dispatch/dispatcher.ts, evidence/run-node/live-call.ts, register/register-environment.ts, index.ts, and 4 updated tests}; packages/fluxiq/src/runtime/automation-runtimes/{index.ts, offline-acts/*}; packages/fluxiq/src/framework/automation-service/service/answer-first/offline-engine/{world.ts, engine.ts, check.ts, tests/engine.test.ts}
Validation: the acceptance vitest command -> 40 files and 181 tests passed; tsc -> exit 0, no output; structure-audit -> passed
Not verified: real client over a socket or the Lab; the full suites; recordings made before this change
Report: C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/phase-b2/c7-engine-for-every-environment.md
Notes: commands now carry the view their targets were found in (a lighter trace-tap alternative is in Open questions 1). Explore mode's seeded draft would buy twice, and the engine catches it (Open questions 2).
