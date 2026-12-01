# Report: t1119 reconcile lifecycle (sub-supervisor)

## Outcome

Done. All three gaps are fixed at their cause, and the lead's mid-task addition (`allowUnencryptedConnection`) is built. Every acceptance check was re-run by the sub-supervisor and passes. Nothing is committed.

- **A wiped store no longer vouches.** The `durable` flag is gone from `ClientGatewayStorageArea`, the reconciliation deps and the web. A client records each session it holds in the same storage area as its marks (`fluxiq.sessionHeld.<id>`) and answers `not_seen` only for a command sent on a session that area recorded. After a browser restart the emptied area answers `unknown`, with `lasting` from the client's own rule.
- **Core declares what it may still ask about.** The new `server.outstanding_commands` message carries `{ sessionId, commands: { commandId, sessionId }[] }`. Core sends it to a session that answers reconcile as the session becomes ready, before any command reaches it. It names exactly the commands `reconcileWith` could still ask about. The client forgets everything from before that session that the declaration does not name, and never touches anything received on a session it held open then.
- **The owed-retirement map is removed.** A retirement goes at once to a live ready session, or to nobody. Nothing is kept for an absent client, so a Core restart loses nothing that matters.

## Workers

| Label | Tier | Brief | Outcome | What I verified |
| --- | --- | --- | --- | --- |
| core-gateway | worker-heavy | `briefs/t1119/core-gateway.md` | Done | Read the diff of `sessions.ts`, `commands.ts`, `retirement.ts`, `declaration.ts` and `reconciler.ts`. Re-ran the contracts and fluxiq tests and `fluxiq check`. |
| client-reconcile | worker-heavy | `briefs/t1119/client-reconcile.md` | Done | Read `command-reconciliation.ts`, `declaration.ts` and `held-sessions.ts`. Found the begin-write gap (below) and closed it. Re-ran tests, check, build and the audit. |
| web-and-docs | worker | `briefs/t1119/web-and-docs.md` | Done | Read the web channel diff. Re-ran the connection tests, the extension and domain checks, both audits and docs-links. Checked the changed docs for em dashes and leftover `durable` mentions (none). |

Worker reports are in `reports/t1119/`.

## Integration changes I made

- **Wire contract, fixed before dispatch:** Core `packages/contracts/src/client-gateway/reconcile/outstanding.ts` (new), its barrel, and the server message union. Contracts dist rebuilt.
- **A failed `begin` write stops vouching** (`client-gateway-websocket/src/reconcile/command-reconciliation.ts`).
  - The gap: both hosts still carry a command out when its record cannot be written. Under the new rule, a later question would then get `not_seen` for an act that ran, which breaks "a lasting act that may have landed is never repeated".
  - The fix: when `begin` fails, that command's session is no longer vouched for. In this process that is at once (`unvouched`); after a restart it holds once its stored session record is removed.
  - A command that names no session stops vouching for every open session and every recorded one (`held-sessions.ts` gains `openSessions()`).
  - `unvouched` is let go only by a declaration that drops the session.
  - Two tests in `reconcile/tests/session-reach.test.ts`: one session, and no session.
- **Lead's addition, `allowUnencryptedConnection`:**
  - Code: `environment-client/server-url.ts`, `types.ts` and `create-environment-client.ts`. `ws:` or `http:` to a host other than this machine is allowed only with `allowUnencryptedConnection: true`, never with an API key. Every other scheme is still refused.
  - Tests: two new cases in `environment-client/tests/server-url.test.ts`.
  - Docs: Core `docs/architecture/environments.md` says the token then crosses the network in clear, so the option is for a trusted local network only.

## Commands run and observed results (sub-supervisor's own runs)

- Core `packages/contracts`, `npx vitest run`: 150 files, 1307 tests passed.
- Core `packages/client-gateway-websocket`, `npx vitest run src`: 42 files, 324 tests passed.
- Core `packages/fluxiq`, `npx vitest run src/client-gateway src/framework/environments`: 112 files, 815 tests passed.
- `pnpm --filter @fluxiq/contracts check`: reused a matching stamp, no errors.
- `pnpm --filter @fluxiq/client-gateway-websocket check`: exit 0. `... build`: exit 0.
- `pnpm --filter fluxiq check`: exit 0.
- Core `node scripts/structure-audit.mjs`: passed (592 warnings, 1747 baselined).
  - An earlier run failed `failure-as-empty` on my first version of the no-session fix. I fixed the cause rather than baselining it.
- Core `node scripts/structure-audit.mjs --rule docs-links`: passed (0 warnings).
- Downstream `node apps/extension/scripts/test-extension.mjs background/connection`: 414 tests, 414 passed, 0 failed (re-run after the last Core rebuild).
- `pnpm --filter @fluxiq-web-extension/extension check`: exit 0.
- `pnpm --filter @fluxiq-web-extension/domain check`: exit 0 ("Core's build ... is current with its source").
- Downstream `node scripts/structure-audit.mjs`: passed (267 warnings, 579 baselined).

## Not verified

- No live browser run: a real browser restart and service-worker restart were not exercised.
- The web path from the gateway `close` event to `sessionEnded` has no unit test.
- The environment client's restart tests were never observed failing on the original code; the worker reasoned the failure instead.
- Full suites were not run, per the twice-a-day rule.

## Open questions for the lead

1. **Trace tap: decided by the lead and built (round 2 below).**
2. **History limit: decided by the lead and built (round 2 below).**
3. **Declaration before `session_ready`.** On the trust-grant path, a command dispatched in the moment between "ready" and `server.session_ready` lets the declaration go out first. The client handles this: `declared` records the session before it forgets anything.
4. **Web session tagging.** The web tags each command with the session it holds now (the latest envelope's), because `handleCommand` gets no envelope. A wrong tag can only make the client keep an id longer, never answer a wrong `not_seen`.
5. **Connection type placeholder.** `FluxIQServerConnection` in `environment-client/server-connection.ts` is still the stand-in declaration for t1114's frozen contract.

## Round 2: the lead's two decisions (built by the sub-supervisor, no workers)

**1. Bookkeeping is never traced.** `server.outstanding_commands` joins `server.retire_commands` in `UNTRACED_OUTBOUND` (Core `packages/fluxiq/src/client-gateway/service/trace-tap/tap.ts`).
- New test in `client-gateway/tests/trace-tap.test.ts`. A traced episode pairs a client that answers reconcile and settles one command. The trace records the action, but neither the declaration nor the retirement.
- The test failed before the change: the trace held one `server.outstanding_commands` event.
- `docs/architecture/automation-studio/client-gateway.md` now says both messages are never recorded.

**2. The 512-command cap on Core's command history is gone.** Its two readers have different needs, so each now has its own lifetime rule (`service/command-history.ts`):
- **The route** is what `askable` and the declaration read. It lasts exactly while the command is open, and `route()` answers nothing once the command is closed. Every open command is askable and declared, however many there are.
- **The late-result record** is what `intake` and `onLateActionResult` read for the run's evidence. It lasts while the client may still send a result:
  - When the client is told a command is settled (a retirement that went out, or a declaration that leaves it out), a command whose answer Core took is dropped at once.
  - A command Core gave up on (timed out, uncertain, closed) is kept until the session it was told on is gone for good. That telling can still draw one answer on the same session: the report of a record the client left in flight.
  - A command whose client was never told is kept until the session it went to is gone for good. This covers a client that does not answer reconcile, or never came back.
  - "Gone for good" means the session registry drops the ended session under its existing retention setting, through a new `ClientGatewaySessionRegistry.onGone` in `sessions.ts`.
  - A command that closes after its session is already gone is dropped as it closes, so nothing can be stranded.
- **Wiring:**
  - `commands.ts` feeds `told` from `ClientGatewayCommandRetirement`, using a new optional `told` dependency called after a successful send.
  - It feeds `declared` from the declaration, through a new optional `told` dependency on `clientGatewayDeclareOutstandingCommands`.
  - It feeds `sessionGone` from `onGone`.
- **Tests, written first:**
  - `command-retirement.test.ts` has a new case with 600 open commands: the oldest is declared and asked about. It failed before the change ("expected [ Array(512) ] to have a length of 600 but got 512").
  - `service/tests/command-history.test.ts`: the old cap test is replaced by five lifecycle cases (2,000 open routes kept, route only while open, told-settled dropped, gave-up kept until the telling session is gone, declaration telling, never-told and closes-after-gone).
- **Docs:** `client-gateway.md` drops "remembers its last 512 commands" and states these rules instead.
- **What is still bounded by something other than what is open:** a gave-up command on a client's live session stays until that session ends and the registry drops it. On one long-lived session, timed-out and uncertain commands therefore accumulate for the life of the session. Commands whose answer Core took do not. Ending this sooner would need an acknowledgement from the client, which is a protocol change outside this brief.

**Round 2 acceptance (sub-supervisor's own runs):**
- contracts `npx vitest run`: 150 files, 1307 passed.
- client-gateway-websocket `npx vitest run src`: 42 files, 324 passed.
- fluxiq `npx vitest run src/client-gateway src/framework/environments`: 112 files, 821 passed.
- `pnpm --filter @fluxiq/contracts check`, `pnpm --filter @fluxiq/client-gateway-websocket check`, `pnpm --filter fluxiq check`: all exit 0.
- Core `node scripts/structure-audit.mjs`: "passed (592 warning(s), 1747 baselined)". `--rule docs-links`: "passed (0 warning(s), 0 baselined)".
- Downstream `node scripts/structure-audit.mjs`: "passed (267 warning(s), 579 baselined)".
- Downstream connection tests and the extension and domain checks: see the return contract. The first run of the two checks exited 1 only because Core's dist was stale ("Core's build ... is not current with its source"); Core's libraries were rebuilt and both were run again.
