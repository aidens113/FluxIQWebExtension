# t1119/client-record-first: a lasting act runs only once its record is kept

## Outcome

Done. All six build items are in place in `packages/client-gateway-websocket`, with tests written first. The new tests failed on the old code for the stated reasons (shown below). The package tests, typecheck, build and the structure audit pass for this package. The audit's one remaining failure is in `packages/fluxiq`, which the other worker is editing.

## What changed and why

Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQ`, all under `packages/client-gateway-websocket` unless noted.

1. **The mark is written first (the root cause).** `begin` used to write the in-flight record first and the received mark second. If the in-flight write failed, no mark was left. If removing the session record then failed, or a slow session-record write landed after the removal, a restarted client answered `not_seen` for a command the host may already have carried out. Now `begin` writes the received mark first, then the in-flight record. If either write fails, `begin` throws the new `ClientGatewayRecordNotKeptError` (code `client_gateway.record_not_kept`, with `commandId`, `lasting` and `cause`).
   - The new `clientGatewayMayActUnrecorded(error)` returns true only for that error when the act cannot last. Any other error returns false. The web worker can reuse this decision. Both are exported from the reconcile barrel and the package index.
   - Files: `src/reconcile/command-reconciliation.ts`, new `src/reconcile/record-not-kept-error.ts`, new `src/reconcile/may-act-unrecorded.ts`, `src/reconcile/index.ts`.
   - In the environment client (`src/environment-client/create-environment-client.ts`), `run` now goes through `beganRecorded`. When the record could not be kept and the act can last, `perform` is not called. The command is answered with the new `environmentRecordNotKeptResult`: `failed`, retryable, stage `dispatch`, effect `unacted`, code `environment_client.record_not_kept` (new `src/environment-client/command/result/record-not-kept.ts`, plus the result barrel). The host still hears the cause through `onError`. An act that cannot last still runs.
2. **`stopVouching` stays as defence in depth** and moved to a new collaborator, `src/reconcile/session-records.ts` (`ClientGatewaySessionRecords`), which now owns all session bookkeeping.
   - The session is marked `unvouched` in memory at once.
   - The stored session record is removed only after any pending write of it has settled. Pending writes are tracked in their own map, so a session that has ended still counts.
   - When a write is pending, `begin` does not wait for it: the removal is chained without awaiting it.
3. **Declarations need an open session.** `declared()` checks, when its turn comes, that its `sessionId` is open in this process. If not, it ignores the declaration whole and does not acknowledge it. It no longer records the session itself.
   - In the environment client, a declaration is ignored when its payload `sessionId` differs from the session its message came on. That session is the envelope's `sessionId`, or the held session when the envelope names none.
   - The old line that held the payload's session was removed. A payload naming another session could make that session held.
4. **Session records stay bounded.** A stored session record is needed while its session is open here, a kept mark or in-flight record is tagged with it, or the latest declaration applied here named it.
   - When a session new to this process becomes ready, a step that runs in turn with retirements and declarations drops records that are not needed and were already stored when the previous new session became ready. The previous list is taken before that session's own write, which gives one generation of grace.
   - `sessionReady` resolves once both the write and this step have settled, and rejects with the first failure.
5. **Acknowledgements.** There is a new optional dependency, `acknowledge(ack: ClientGatewayCommandsForgotten)`.
   - After `retire`: `{ retired: <deduplicated ids>, reporting: <those still running> }`.
   - After an applied declaration: `{ declarationSessionId, reporting: [...running] }`.
   - Both are sent inside the turn, after any record left in flight has been reported. A failed acknowledgement rejects `retire` or `declared`, and the environment client reports it through `onError`.
   - `EnvironmentCommandMemory` takes `acknowledge` as a required dependency (its only constructor is in `create-environment-client.ts`) and sends `client.commands_forgotten`.
6. **API-key message.** A plain non-loopback address with `allowUnencryptedConnection: true` and an API key is refused with code `environment_client.insecure_url`. The message begins "allowUnencryptedConnection is never allowed with an API key". I applied this only where the option would matter (a plain address to another machine), because the brief keeps the `insecure_url` code. The JSDoc in `src/environment-client/types.ts` was updated to match.

Tests (neutral words, beside each subject):
- New `src/reconcile/tests/record-first.test.ts`: write order; in-flight write failing while the session-record write is slow; in-flight write failing together with a failing removal; mark write failing while the session-record write is slow (`begin` settles before the write is released, and the record is gone afterwards); the error and the decision function.
- New `src/reconcile/tests/session-bounds.test.ts`: a declaration for a session never ready, or one that has ended, is ignored; both acknowledgements, including the ordering of a left-in-flight result before the acknowledgement; a failed acknowledgement rejects; 50 reconnects leave at most 2 session records; records named by a mark or in-flight record are kept; a record from an earlier process survives the first new session and is kept while the latest declaration names it; an unnamed record goes at the second new session and the answer becomes `unknown`.
- New `src/environment-client/tests/record-first.test.ts`: a lasting act is refused, a non-lasting act still runs, both acknowledgements, a mismatched envelope, a mismatched held session, and a matching envelope.
- `src/reconcile/tests/declaration.test.ts`: the last test is rewritten on purpose. A declaration before its session is ready used to record that session; now it is ignored and nothing is recorded.
- `src/environment-client/tests/server-url.test.ts`: one assertion added for the API-key message.
- `src/reconcile/tests/client.ts`: logs acknowledgements and the order of results and acknowledgements; new `acknowledgeFails` option.
- `src/environment-client/tests/lane.ts`: new `serverSaysOn` helper. It sends a message with an envelope `sessionId` by calling the fake socket's private `dispatch` through a cast, because `connection/tests/fake-socket.ts` is outside my paths.

Docs: `packages/client-gateway-websocket/README.md` (Command reconciliation section) and `docs/architecture/environments.md` (the option, "Recorded before it acts", "Acknowledgement", declaration gating, bounded session records).

## Commands run and observed results

- Baseline before edits: `cd packages/client-gateway-websocket && npx vitest run src` -> `Test Files 42 passed (42)`, `Tests 324 passed (324)`.
- New tests on the old code -> `Tests 21 failed | 19 passed (40)`. The key reasons were checked:
  - slow write and failing removal: expected `"state": "unknown"`, received `"state": "not_seen"`;
  - late write: the record that landed late was still there (`fluxiq.sessionHeld.wire.1` present);
  - write order: in-flight record written first;
  - error test: the constructor was undefined.
- After the changes: `npx vitest run src` -> `Test Files 45 passed (45)`, `Tests 346 passed (346)`. This was run again after the last code and doc edits, with the same result.
- `pnpm --filter @fluxiq/client-gateway-websocket check` -> no type errors. The last line was `{"build-cache":"build","step":"client-gateway-websocket:check","reason":"inputs changed: packages/client-gateway-websocket; ..."}`. Run twice, the second time after the last code edit.
- `pnpm --filter @fluxiq/client-gateway-websocket build` -> `{"build-cache":"build","step":"client-gateway-websocket:build",...,"stored in the shared store (333 file(s), 430474 bytes)"}`. `dist/reconcile/index.d.ts` exports `clientGatewayMayActUnrecorded` and `ClientGatewayRecordNotKeptError`, and `dist/environment-client/command/result/index.d.ts` exports `environmentRecordNotKeptResult`. Built after the last code edit.
- `node scripts/structure-audit.mjs` (Core root):
  - First run: 3 violations. Two were mine in `session-records.ts` (`failure-as-empty` at line 115, `swallowed-failure` at line 165), and I fixed both.
  - Final run: `structure-audit: 1 violation(s) across 1 rule(s)`. The only one is `FAIL [statement-packing] packages/fluxiq/src/client-gateway/service/command-history.ts ... line 174`, which is outside my paths.
  - Warnings for this package: `command-reconciliation.ts` has 412 lines (it was 427, already past the 400-line advisory). The `connection.ts` warnings were already there.

## Not verified

- No live browser or real socket run. Envelope `sessionId` handling was exercised only through the fake socket helper.
- The web host's use of `clientGatewayMayActUnrecorded` is not wired; that belongs to another worker.
- Core's side of `client.commands_forgotten` is not checked here (that is in `packages/fluxiq`).
- No full repository suites, only this package's tests.

## Open questions or contradictions found

- The statement-packing failure in `packages/fluxiq/src/client-gateway/service/command-history.ts` line 174 belongs to the other worker's in-progress edits, and it fails the audit as a whole.
- Item 6: I refuse only where the option would apply (a plain address to another machine), keeping `insecure_url`. If the lead wants the option refused with an API key for any address (wss or loopback too), that is a one-line change in `server-url.ts`. It would then need a different code than `insecure_url` to read sensibly.
- When the envelope names no session, the environment client compares the payload `sessionId` with the held session. This matches how `execute_action` falls back today, and it kept the existing tests, which send no envelope session, valid.
- `ClientGatewayCommandsForgotten.reporting` for a declaration lists every command running here, as the brief says. The contract comment says "among those Core may now forget", so it may include ids Core was not about to forget. That is harmless, but it is a slight difference.
