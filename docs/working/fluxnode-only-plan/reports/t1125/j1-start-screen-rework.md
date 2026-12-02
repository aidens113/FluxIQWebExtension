# j1-start-screen-rework (t1125 item 5, second round)

## Outcome

Partial. Goals 1 and 2 are done and tested. Goal 3 is not met as asked: the test no longer forces a repair (see below), it now proves the
no-repair path in two layouts, and I could not find a premise that forces a repair and ends with both recordings passing.

## Cause as confirmed

A trace claims a session at its first outbound command, so the screen the client sent before it is in no recorded message. Lane h fixed
that by asking the client for its screen before every act (a wire round trip with no end). The screen Core already holds is the environment
view store's latest view (it also takes in views that arrive with action replies; the gateway session's own `stateUpdate` does not, so it
was stale in the kiosk lane and I did not use it).

## What changed and why

Client package (`packages/client-gateway-websocket`): the request, the capability and the answer are removed. `git status` on
`src/environment-client` and `src/environment-test-client` is clean again, so its public API is as before lane h.

Core, wire/ports removed: `server.capture_snapshot` of kind `environment.view`, `answersViewRequest`, `EnvironmentViewStore.refresh`,
`refreshedEnvironmentClientSession`, `requestSnapshot` and `capabilities` on `EnvironmentClientPort`, and the fake-client/kiosk-context
support for them (files deleted or restored: `views/{answers-view-request,refreshed-client-session,request-kind,request-capability}.ts`,
`views/tests/view-request.test.ts`). Commands still carry no `metadata.environmentView` (lane h's removal stands).

Core, new:
- `client-gateway/service/trace-tap/trace-holders.ts` (`ClientGatewayTraceHolders`), exposed as `ClientGatewayService.traceHolders` (a field,
  not a method: the class was at its 40-method limit). A domain adds a holder that says what Core holds for a session, as state update payloads.
- `trace-tap/tap.ts` (`recordClaimedView`, `heldFor`): at a trace's first claim of a session, `session.claimed` also carries `held` (what the
  holders hold). A holder that throws is said on the claim as `heldUnreadable: <error kind only>`, never read as "nothing held". Nothing is sent
  to the client. `trace-tap/types.ts` gains the `holdsOf` option; `client-gateway/service.ts` wires it.
- `framework/environments/register/register-environment.ts`: registers the environment's holder, the view store's latest view as a state update
  payload.
- `framework/environments/offline/start-view.ts`: reads the newest view before the recording's first act of the environment from `session.claimed`
  `held`, then any later `client.state_update`. Never guessed.

Goal 2: `framework/environments/offline/engine-acts.ts` records the plain reason when it refuses a step for want of a starting screen and offers it as
`notCoveredWhy()`. `offline-engine/engine.ts` then reports that recording `not_covered` with that reason (no steps, so no failed flags), and
`world.ts` passes it through. `after-draft.ts` is unchanged: `not_covered` is neither a failure nor `not_run`, so the attempt carries on.
One file I do not own was touched, minimally: `runtime/automation-runtimes/offline-acts/contracts.ts` got an optional `notCoveredWhy?(): string | undefined`
on `AutomationStudioOfflineEngineActsBound`, because the engine must learn this generically (the service has no environment imports). Say if it should
move elsewhere.

Docs: the environment paragraph of `docs/fluxnodes/guides/replay-and-offline-building.md`.

## Commands run and observed results

Red first (before any code): `npx vitest run src/client-gateway/service/trace-tap/tests/session-claim.test.ts src/framework/environments/offline/tests/start-view.test.ts src/framework/automation-service/service/answer-first/offline-engine/tests/not-covered-start.test.ts` -> `Tests 7 failed | 22 passed (29)` (claim holds the state, start screen from the claim, `notCoveredWhy`, engine not-covered x3).

Final, `packages/fluxiq` (with `--exclude "ta-b-tmp/**"`, see below):
- `npx vitest run src/framework/environments src/runtime/environment-nodes src/framework/automation-service/service/answer-first/offline-engine src/client-gateway/service/trace-tap src/client-gateway/trace src/client-gateway/trace-replay src/client-gateway/trace-state` -> `Test Files 78 passed (78)`, `Tests 470 passed (470)`.
- `npx vitest run ... src/framework/environments src/runtime/environment-nodes .../offline-engine src/client-gateway/service` -> `Test Files 99 passed (99)`, `Tests 712 passed (712)`.
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` -> no output.
Client package: `npx vitest run src/environment-client src/environment-test-client` -> `Test Files 9 passed (9)`, `Tests 78 passed (78)`; `npx tsc --noEmit -p .` -> no output.
`grep -rn "environmentView\|answersViewRequest\|environment.view" packages/*/src` -> only unrelated names (`environmentViewDigest`, `environment.view_not_settled`, ...) and one test line that asserts no command holds `metadata.environmentView`.
`node scripts/structure-audit.mjs` (Core root) -> `passed (455 warning(s), 1325 baselined)`. My first run flagged four of my own things (41st class method, a failure turned into empty, an `as never`, packed statements); all fixed. It also says one baseline entry can be lowered, not mine.

New test proofs: `session-claim.test.ts` (held recorded once at the claim, nothing sent; nothing held; unreadable holder said by kind only), `start-view.test.ts` (from the claim; a later view wins; wrong domain/input/non-view ignored), `not-covered-start.test.ts` (one recording not covered while the other runs; all not covered gives `inconclusive`, `flags 0`, no failure; the world passes the reason through), and in `engine-in-fluxnode-runs.test.ts` a real run: the first act's starting screen is in the claim record, no `server.capture_snapshot` was sent, no command carries a screen.

## Goal 3 (engine-in-fluxnode-runs "repairs a second exploration's draft...")

Not met as asked. Lane b's draft assembly now leaves out the saved steps this attempt never ran, so the engine's Flow is only the second exploration's own steps and both recordings pass first time (`EEEEEJ`). I tried four premises that fail one recording first:
1. a control only the moved layout shows, tapped mid-way or last (voucher, dismiss notice): the older recording fails, but dropping the step then fails the newer recording (`state_changed_by_act`, or the Flow leaves out an act the recording did);
2. a read only the moved checkout answers: the older recording passes, and the newer fails with `same_rows` (the read is the recording's result);
3. the model's own amendment dropping the pay step: the steps no longer make a Flow (`evidence_completion_plan_invalid`), so the engine is not run;
4. a first-step control missing from the older recording: that recording is `not_covered`, not failed.
The state engine requires the Flow to cover every act a recording did, so a repair by dropping a step cannot fix one layout without breaking the other. The test is now "passes a second exploration's draft on both recordings, in two layouts, with no repair and no call in the engine" (`EEEEEJ`, `passed 2`, six client acts). The repair loop across a redesign is still covered by the existing "deletes a recording a redesign replaced..." test, and a Flow-level repair by `offline-engine/tests/engine.test.ts`. Call counts elsewhere in that file did not rise (`EEEEEJ`, `EEEEEEJRRJRRJ`, `EEEEEEJ`, `""`). A premise that ends with both recordings repaired needs a repair move that changes a step's target for both layouts (an amendment the grammar has no word for), or a lane c decision on whether a recording's extra act the Flow omits should be a gap.

## Not verified

- A real socket or browser, or the web extension's client (its views reach Core by its own state updates, so the claim holds its latest view; not exercised live).
- The held view is the view store's latest for the session at the claim. Two environments on one session, or a session claimed by several traces, were not exercised (one environment per instance today).
- An older recording with no starting screen inside a FluxNode run end to end: proved at the units (start view, acts refusal and `notCoveredWhy`, engine not-covered), not through a full run, since a run cannot now record without one.

## Open questions or contradictions found

1. `packages/fluxiq/ta-b-tmp/` is an untracked copy of an older `src` and tests that vitest picks up (its `session-claim.test.ts` fails against its own older tap). It is not mine; I excluded it with `--exclude "ta-b-tmp/**"`. Whoever owns it should remove it.
2. Versions: `@fluxiq/client-gateway-websocket` public API is back to pre-h (no bump needed for h's additions); `fluxiq` gains `ClientGatewayService.traceHolders`, `ClientGatewayTraceHolders`, and `session.claimed` fields `held` and `heldUnreadable` (additive, minor). The lead sets versions.
3. `contracts.ts` of `runtime/automation-runtimes/offline-acts` was edited outside my owned list (one optional field); see above.

Outcome: Partial
Changed: packages/fluxiq/src/client-gateway/{service.ts, service/trace-tap/{tap.ts,types.ts,index.ts,trace-holders.ts}, service/trace-tap/tests/session-claim.test.ts}; packages/fluxiq/src/framework/environments/{register/register-environment.ts, views/{index.ts,view-store.ts} (+4 view files and view-request.test.ts deleted), client/{port.ts,fluxiq-port.ts}, dispatch/dispatcher.ts, evidence/run-node/live-call.ts, offline/{start-view.ts,engine-acts.ts}, offline/tests/{start-view.test.ts,engine-in-fluxnode-runs.test.ts}, tests/{fake-client.ts,kiosk-context.ts}}; packages/fluxiq/src/framework/automation-service/service/answer-first/offline-engine/{engine.ts,world.ts,tests/not-covered-start.test.ts}; packages/fluxiq/src/runtime/automation-runtimes/offline-acts/contracts.ts; packages/client-gateway-websocket/src/{environment-client,environment-test-client}/** (reverted to pre-h); docs/fluxnodes/guides/replay-and-offline-building.md
