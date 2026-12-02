# h-starting-screen (t1125 item 5)

## Outcome

Partial. The wire field is gone and the starting screen now lives in Core's own recording, and every check in the
acceptance list passes except one existing test, `engine-in-fluxnode-runs.test.ts` "repairs a second exploration's draft
until both recordings...", which fails for a reason outside my files (below). One part of the brief is also not met
exactly: an older recording with no starting screen is reported by the engine as a failed recording with a plain reason,
not as skipped (also below).

## Cause as confirmed

t1114/c7 put the view each act's targets were found in on the command (`metadata.environmentView`) because a trace claims
a session at its first outbound command, so the screen the client sent before it is not in the recording. The recording
therefore never held the first act's starting screen.

## What changed and why

Decision: where Core's recording keeps the starting screen. The trace already records every inbound `client.state_update`
after it claims the session. So Core now asks the client for its screen just before each act, using the existing
`server.capture_snapshot` message with `kind: "environment.view"`. The client answers by sending its view the way it sends
one whenever it changes. The outbound request claims the session, so the answer is recorded in the run's own trace, right
before the act. Nothing is added to any command. The record is the trace's inbound `client.state_update` event, read back
by `framework/environments/offline/start-view.ts`.

Core, `packages/fluxiq/src/framework/environments/`:
- `targets/action-command.ts`: no `foundIn`, no `metadata`. `targets/command-view-key.ts` deleted, barrel updated.
- `views/view-store.ts`: new `refresh(sessionId, signal?)`. Asks only a client that says it answers (capability below) and
  only through a port that can ask. Waits for the client's view, the session leaving, or the abort signal.
- `views/refreshed-client-session.ts` (new): the session an act goes to, after `refresh`. Used by `evidence/run-node/live-call.ts`
  and `dispatch/dispatcher.ts` (so the replay path too). The offline engine's port has no `requestSnapshot`, so the engine
  never asks.
- `views/answers-view-request.ts`, `views/request-kind.ts`, `views/request-capability.ts` (new): the capability check and
  the two names (`"environment.view"`, `"answersViewRequest"`).
- `client/port.ts`: `sessions()` now also carries `capabilities`; optional `requestSnapshot`. `client/fluxiq-port.ts` implements it over
  `captureSnapshot`.
- `offline/start-view.ts`: now reads the newest view the client sent before the recording's first act of the environment.
  Never guessed: none found gives `undefined`.
- `offline/no-start-screen.ts` (new) and `offline/engine-acts.ts`: with no starting screen and no view fed, the step is
  refused (`environment.recording_has_no_start_screen`, rejected, nothing done) with a plain message saying the recording
  holds no screen its first step began on and that a new exploration or repair records one the engine can run.
- Docs: `docs/fluxnodes/guides/replay-and-offline-building.md` environment paragraph rewritten.

Client package `packages/client-gateway-websocket/src/environment-client/`: `createEnvironmentClient` and the test client
advertise `metadata.answersViewRequest: true` in their action capability and answer `server.capture_snapshot` of kind
`environment.view` with `client.state_update`. `request-kind.ts`, `request-capability.ts` (new, exported).

### Public API change for `@fluxiq/client-gateway-websocket` (for versions)

Additive, so a minor bump: two new exports (`ENVIRONMENT_VIEW_REQUEST_KIND`, `ENVIRONMENT_VIEW_REQUEST_CAPABILITY_KEY`), the
client hello's action capability metadata gains `answersViewRequest: true`, and both clients now react to
`server.capture_snapshot` of that kind. `fluxiq`: `ENVIRONMENT_COMMAND_VIEW_KEY` is removed from the internal
`framework/environments` barrel (not part of `fluxiq/automation`); c7's `metadata.environmentView` was never released.

## Commands run and observed results

- Red first (after editing the five existing tests to expect no `metadata` view): `npx vitest run src/framework/environments/dispatch src/framework/environments/evidence` printed `Test Files 3 failed | 9 passed (12)`, `Tests 8 failed | 59 passed (67)`.
- Client red first (hello metadata and snapshot tests): `npx vitest run src/environment-client src/environment-test-client` printed `Tests 4 failed | 78 passed (82)`. The new Core refresh tests (`views/tests/view-request.test.ts`) and `offline/tests/start-view.test.ts` were written after the code, so I did not see them red.
- Final, `packages/fluxiq`: `npx vitest run src/framework/environments src/runtime/environment-nodes` -> `Test Files 1 failed | 40 passed (41)`, `Tests 1 failed | 248 passed (249)`. The one failure is the test named in Outcome.
- Final, `packages/client-gateway-websocket`: `npx vitest run src/environment-client src/environment-test-client` -> `Test Files 10 passed (10)`, `Tests 82 passed (82)`.
- Typecheck: `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` in `packages/fluxiq` -> no output; `npx tsc --noEmit -p .` in `packages/client-gateway-websocket` -> no output.
- `grep -rn "environmentView\b" packages/*/src` (excluding the unrelated `environmentView*` function names) -> only the new test line that asserts no command holds `metadata.environmentView`.
- `node scripts/structure-audit.mjs` (Core root) -> my first run flagged four of my own files (a swallowed catch, a failure-as-empty catch, two `view-` prefix groups, one packed line); fixed. Last run: `1 violation(s)`, `packages/fluxiq/src/runtime/llm/evidence-loop/tests/authored-draft.test.ts: 843 lines exceeds the 800-line limit`, not my file.
- New test in `engine-in-fluxnode-runs.test.ts` ("records the screen each act started on in the run's own recording...") passes: each of the three acts began on the screen the client showed when asked (list, checkout, receipt, by digest), three `server.capture_snapshot` requests are in the trace, and no kiosk command holds `metadata.environmentView`. Provider call counts in the other four kiosk tests did not change and still pass (`EEEEEJ`, `EEEEEJRRRJ` not reached, see below).

## The failing test: not caused by this change

"repairs a second exploration's draft until both recordings, in two layouts, pass" expects the first engine run to fail both
recordings because the saved Flow's seeded steps buy a second ticket. Now the first run passes (`EEEEEJ`, `passed 2`), so
the repair turn never happens and `told` is empty. Cause I confirmed: another worker's uncommitted edit leaves "the known
start's steps this attempt never ran" out of the assembled Flow
(`answer-first/draft-assembly/known-start.ts` and `assembled.ts`, headed t1125). A debug run (deleted) called
`core.run_offline` after a second exploration and the engine covered steps 6 to 8 only, none of the seeded steps. That
makes the test's premise (the seeded steps buy twice) obsolete. The owner of `draft-assembly` must update or retire that
test; I did not touch it.

## Not verified

- The older-recording case end to end inside a FluxNode run. A real run cannot produce a recording with no starting screen now (the test client always answers). It is proved at the units: `start-view.test.ts` (reading, and nothing guessed) and the acts test (rejected with the plain message, nothing sent).
- **"Carry on" is weaker than the brief asks.** The refused step makes that recording `failed` in the engine's report with the plain reason in it, and `after-draft.ts` reads `failed` as a failure. A recording the engine should skip as not covered would need a change in lane c's engine (`answer-first/offline-engine/**`), which I must not touch. Say the word and I will write the exact change.
- Live browser or real socket: not run. The refresh uses the gateway's existing `server.capture_snapshot`; the web extension (`domain/`) and its client are untouched and do not say they answer, so Core never asks them (their recordings keep today's behaviour).
- Whether the Core trace-state engine delivers the recorded view updates as it replays: only the start view is read from the trace; later views still come from the recorded answers, as before.

## Open questions or contradictions found

1. **A client that says it answers but cannot send a view** (its screen fails the definition's check) never replies, and Core's wait for it ends only when the session leaves or the act's signal aborts. The live path (`runEnvironmentLiveCall`) has no signal to pass. I added no timeout (no caps). Root-cause options: the client answers with an error message Core can read, or the gateway gives the request its own timeout like a command has. Both are outside the files I own (`client-gateway/**`) or need a contract change.
2. **Per-act extra round trip.** Every act now waits for the client's screen first. It is also what makes the view recorded per act; the cost is one message per act.
3. `fluxiq` and the client package need their version bumps by the lead (minor for the client).

Outcome: Partial
Changed: packages/fluxiq/src/framework/environments/{targets/action-command.ts, targets/index.ts, targets/command-view-key.ts (deleted), views/{view-store,refreshed-client-session,answers-view-request,request-kind,request-capability,index}.ts, views/tests/view-request.test.ts, client/{port,fluxiq-port}.ts, dispatch/dispatcher.ts, evidence/run-node/live-call.ts, offline/{start-view,no-start-screen,engine-acts,index}.ts, offline/tests/{start-view,engine-in-fluxnode-runs,trace-state-domain}.test.ts, dispatch/tests/dispatcher.test.ts, evidence/tests/evidence-runtime.test.ts, evidence/run-node/tests/targets.test.ts, tests/{fake-client,kiosk-context}.ts}; packages/client-gateway-websocket/src/environment-client/{create-environment-client,index,request-kind,request-capability}.ts, environment-client/tests/{view-request,create-environment-client,reconciliation}.test.ts, environment-test-client/{create-test-environment-client.ts, tests/create-test-environment-client.test.ts}; docs/fluxnodes/guides/replay-and-offline-building.md
Validation: `npx vitest run src/framework/environments src/runtime/environment-nodes` -> 248 passed, 1 failed (obsolete premise, other worker's draft-assembly change); client `npx vitest run src/environment-client src/environment-test-client` -> 82 passed; both tsc -> clean
Not verified: older recording inside a FluxNode run; real socket/browser; engine reports it as failed, not skipped
Report: C:/Users/osrs_/FluxStuff/fxwork/t1125/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/t1125/h-starting-screen.md
Notes: Starting screen now comes from Core asking the client for its screen before each act (existing server.capture_snapshot, kind environment.view); client packages answer and advertise it. The one failing test is made obsolete by the concurrent known-start change.
