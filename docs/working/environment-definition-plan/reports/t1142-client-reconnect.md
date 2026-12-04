# t1142: a client that leaves and comes back mid-run is one client (worker report)

Stopped early on the coordinator's order (credits nearly out). **Partial: nothing here has been compiled or run.** The Core build passed before the later edits; no test and no `tsc` ran on any edit below. All paths are in Core, `C:/Users/osrs_/FluxStuff/fxwork/t1142/!FluxIQ/packages/fluxiq/src/`, unless said.

## Outcome

Partial. The admission no longer refuses a recording because its operations went to several sessions: it reads a proven line of sessions. The proof, the deliveries across the line and the paired-client reference on the claim record are written. The state engine's reading of the line (sights across the move, a lost answer read as the act's answer), every test, the end-to-end proof, the docs and all acceptance checks are not done.

## What I found

**How a trace names a client and its sessions.** The tap (`client-gateway/service/trace-tap/tap.ts`) gives each session an opaque reference per trace (`session-1`, `session-2`, in the order the trace met them). Per session it records `session.connected`, `session.claimed` (the first time the trace sends to it: `sessionId`, `clientId`, the public view with `view.metadata.domainId`, and `held`, what Core's view store already held), `session.disconnected` (with the reason) and, outbound, `server.session_ready`. A claim follows the client id, so a reconnected client's inbound messages are recorded before the trace sends it anything. `clientId` is whatever the client says in its hello, so it proves nothing. The paired identity is `trustedClientId` on the session (`resumeTrustedSession` in `service/lifecycle.ts` requires the token's trusted client, the same client id and the same declared domain; when the old session is still up it is disconnected with `SESSION_REPLACED` before the new one is made ready). The claim record did not carry it, and a test asserted the raw id stays out of the claim.

**Where the refusal was.** `servedSession` in `client-gateway/trace-matcher/trace-admission.ts`. Both readers go through that one admission: the strict matcher and the state engine (`client-gateway/trace-state/engine.ts`), which the offline engine runs.

**How a lost answer is recorded (read from code, not yet seen in a real recording).** Live, the command's wait runs out (`commands.ts` `answerNeverCame`), the client is asked on its own session or a ready session of the same client id, and the command is settled with `clientGatewayReconciledResult`. The trace then holds: `server.reconcile_command` outbound and `client.reconcile_result` inbound on the new session, and a `synthesized` record `{ outcome: "answer_never_came", reconcileState, waitMs, result }` where `result` is exactly what the run was told. Offline, the deadline delivery moves the trial clock, the trial gateway's own timeout asks the stand-in session, and the feed releases the recorded `client.reconcile_result` (`trace-matcher/recorded-feed.ts`). So with the line's deliveries joined, the existing reconcile path should replay as it is. What is missing is in `trace-state/recorded-calls.ts`: a call's answer is read only from `client.action_result`, so a lost-answer act has `answer: null`, reads as failed, and the walker gaps it `incomplete_capture`. This is true for one session too.

**Sights.** `recorded-calls.ts` keys what the client showed by session. So `before` of a call on the second session is already never the first session's view. But `after` of the last call on the first session is that session's last sight, which for a lost answer is the screen before the act, and `recording.ts` places the act by it. That is wrong for a line.

**A command is never sent live to a session with no view** (my reading of `environmentClientSession`, `framework/environments/views/client-session.ts`: it picks among ready sessions with a view). So "the second session sent none" should arise only from a capture gap. Not verified by a run.

## Design chosen

1. **Line of operation** (`trace-matcher/session-line.ts`, new). Sessions in the order commands went to them are one line only when the recording proves: each claim names the same paired client (`pairedClient`), the same `view.metadata.domainId`, each session has `session.disconnected` before the next opened (opened = `server.session_ready` on it, else its claim), and no operation went back to an earlier session. Otherwise refused `ambiguous_context` with the reason in plain words. One session, or none, is as before.
2. **Paired client on the claim** as the trace's own opaque reference (`client-1`, ...), minted per trace like session refs, so the raw trusted client id stays out of the claim and equality is all the proof needs.
3. **One stand-in session offline, the line flattened**: deliveries of every line session in recorded order. Not chosen: detaching and re-attaching the stand-in at the move (most faithful, but `EnvironmentSeededViewStore` would seed the new session with the start view, and it touches the trial lifecycle).
4. **The act record**: a call's answer is the first of its `client.action_result` or the `result` of its `answer_never_came` record.
5. **Line sights**: `before` stays per session; `after` of a call is what the session of the line's next command showed by then (null if it said nothing), and at the trace's end what the line's last session showed.

## What changed, file by file (none compiled)

Owned paths:
- `client-gateway/trace-matcher/session-line.ts` NEW. Written as in design 1, reading `pairedClient`. **Still to change:** it orders sessions from `operations` (`server.execute_action`) only. It must also count `server.reconcile_command`, read from `events`, or a run whose last act lost its answer has a one-session line and the reconcile answer on the second session is dropped.
- `client-gateway/trace-matcher/types.ts`: new `ClientGatewayTraceSessionLine`; the admission has `sessions: readonly string[]` in place of `sessionRef`; `claimedView` is the line's first session's.
- `client-gateway/trace-matcher/trace-admission.ts`: `servedSession` removed; uses the line; refuses with the line's words.
- `client-gateway/trace-matcher/recorded-deliveries.ts`: takes `sessions`; delivers inbound and artifacts of every line session.
- `client-gateway/trace-matcher/gap-reasons.ts` (comment), `index.ts` (barrel exports `./session-line.ts`).
- `client-gateway/trace-matcher/tests/admission-host-stream.test.ts`: `admission.sessions` in place of `sessionRef`.
- `framework/environments/offline/tests/reconnecting-kiosk-lane.ts` NEW: real gateway listener on port 0, real `createEnvironmentClient` over a tracked socket (`leave()`, `loseNextAnswerThenLeave()`), FluxNode API plus `@fluxiq/sdk`, scripted model. Never run.
- `framework/environments/offline/tests/client-reconnect.test.ts` NEW: **still a probe**, one test that dumps a two-session recording to `T1142_DUMP`. Replace with the proof tests.

Outside the brief's owned paths (needed, narrow; the lead should accept or redirect):
- `client-gateway/service/trace-tap/tap.ts`: `pairedRefs` map; `recordClaimedView` adds `pairedClient` when the session has a `trustedClientId`; `drop` clears the map; `sessionRef` and new `pairedRef` share a new module function `refOf`.
- `client-gateway/service/trace-tap/tests/session-claim.test.ts`: one expected line added, `pairedClient: "client-1"`. Other tests that `toEqual` a claim payload may need the same (`client-gateway/tests/trace-tap.test.ts`, `trace-replay/tests/replay-parity.test.ts`, `replay-claimed-session.test.ts`); not checked.

Not edited: `answer-first/offline-engine/{engine,world,check}.ts`, `answer-first/attempt/*`, `docs/**`, downstream source, `scripts/any-environment/**`.

## Exact next steps

1. In `session-line.ts`, order sessions from `events`: outbound `server.execute_action` and `server.reconcile_command`.
2. In `client-gateway/trace-state/recorded-calls.ts` (unowned, flag it): take the line (`admission.sessions`) from `engine.ts` `load`; set a call's answer from the `synthesized` `answer_never_came` record's `result` when no `client.action_result` came first; set `after` as in design 5.
3. Run fluxiq `tsc` through the heavy gate; fix what the `sessions` rename broke.
4. Run the probe (`client-reconnect.test.ts`) once and read the dump, to confirm: the second session gets a `session.claimed` with `pairedClient`; the order of `session.disconnected` and `server.session_ready`; that the synthesized record carries `result`; that `createEnvironmentClient` re-sends its view and answers reconcile after a reconnect.
5. Unit tests on real gateway recordings (`framework/environments/offline/tests/recorded-kiosk.ts` plus `pairClient` in `client-gateway/tests/trace-tap-support.ts`: disconnect, then `client.hello` with the token): one per rule, each failing with the rule out: two paired clients, overlap, a claim with no paired client, another domain, operations going back, deliveries from both sessions, `after` not carried over, lost answer read as the act's answer.
6. The brief's proof in `client-reconnect.test.ts`: explore with a drop before the first act, between acts, during a read, during a lasting act whose answer is lost (act made once; expect a 30 s wait, the default `commandTimeoutMs`); then three replays with 0 model calls, one with a drop.
7. Rule 5 (engine restarted mid-run): not looked at. FluxNode runs are kept in memory only; `sdk-restart-secret-inputs.test.ts` is the nearest existing test.
8. `docs/architecture/environments.md` and `docs/fluxnodes/guides/replay-and-offline-building.md`; then the three acceptance commands.

## Commands run and observed results

- `pnpm --filter @fluxiq/contracts --filter @fluxiq/sdk --filter fluxiq --filter @fluxiq/client-gateway-websocket build` through the heavy gate (`t1142-build`): exit 0, after about 35 minutes queued. It compiled the first admission edits; the tap, `pairedClient` and test edits came after it.
- The probe (`t1142-probe`) was still queued at the gate when I was stopped; I asked for it to be killed in my last step. If a `t1142-probe` ticket is still listed by `heavy-slot.mjs status`, it is dead.
- Nothing else ran.

## Not verified

Everything edited: no `tsc`, no vitest, no structure audit. Rules 3, 4 and 5 of the brief are untested. The lost-answer and sight findings are from reading code.

## Open questions or contradictions found

- The brief owns `client-gateway/{trace,trace-matcher,trace-replay}/**`, but the claim record is written in `service/trace-tap/` and the state engine's reading is in `trace-state/`. Both need edits.
- An existing test asserted the trusted client id never reaches the claim; I kept that true with an opaque reference. `pairing.approved` and `trust.revoked` lifecycle records already hold the raw id.
- "Where it holds none, say not covered": a mid-run stop with no engine gap comes out `failed` (`assertion_failure`), and any engine gap also makes the recording `failed` (`answer-first/offline-engine/recording-result.ts`). Only a run whose commands never reached the recording is `not_covered`. Saying `not_covered` mid-line needs a decision on where: `recording-result.ts` is owned, `offline-trial/state/evidence-result.ts` is not.
- One unverified security question is in `C:/Users/osrs_/FluxStuff/fxwork/held-security/t1142.md`.

```text
Outcome: Partial
Changed: Core packages/fluxiq/src/client-gateway/trace-matcher/{session-line.ts (new),types.ts,trace-admission.ts,recorded-deliveries.ts,gap-reasons.ts,index.ts,tests/admission-host-stream.test.ts}; client-gateway/service/trace-tap/{tap.ts,tests/session-claim.test.ts}; framework/environments/offline/tests/{reconnecting-kiosk-lane.ts,client-reconnect.test.ts} (new)
Validation: `pnpm --filter @fluxiq/contracts --filter @fluxiq/sdk --filter fluxiq --filter @fluxiq/client-gateway-websocket build` -> exit 0, before the later edits; tsc, vitest and the structure audit not run (stopped on the coordinator's order)
Not verified: every edit (uncompiled, untested); rules 3, 4, 5; docs not written
Report: docs/working/environment-definition-plan/reports/t1142-client-reconnect.md
Notes: Stopped early, credits. Design and exact next steps are in the report.
Two edits are outside the owned paths (trace-tap, and trace-state still to do).
```
