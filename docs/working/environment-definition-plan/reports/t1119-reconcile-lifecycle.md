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

## Round 3: record first, acknowledgement, and edges (current behaviour)

This round supersedes round 2's late-result lifetime.

**Wire contract (written by the sub-supervisor before dispatch).** `client.commands_forgotten`, payload `ClientGatewayCommandsForgotten = { retired?: string[]; declarationSessionId?: string; reporting: string[] }`, in Core `packages/contracts/src/client-gateway/reconcile/forgotten.ts`. It is in the client message union.

| Worker | Tier | Brief | Outcome |
| --- | --- | --- | --- |
| core-forgotten-ack | worker-heavy | `briefs/t1119/core-forgotten-ack.md` | Done |
| client-record-first | worker-heavy | `briefs/t1119/client-record-first.md` | Done |
| web-record-first | worker (Sonnet) | `briefs/t1119/web-record-first.md` | Done |

### Client: a lasting act runs only once its record is kept (`packages/client-gateway-websocket`)

- **`begin` writes the received mark first, then the in-flight record.** If either write fails it throws `ClientGatewayRecordNotKeptError`.
  - `clientGatewayMayActUnrecorded(error)` is true only for an act that cannot last.
  - The environment client does not carry out a lasting act whose record was not kept. It answers `failed`, retryable, effect `unacted`, code `environment_client.record_not_kept`.
  - The web does the same with its domain result `webAutomationRecordNotKeptActionResult`. That result uses the existing code `web.transport.transient` (effect `unacted`, payload status `record_not_kept`), the same code the web already uses for an interrupted act that cannot last.
  - An act that cannot last still runs.
- **Defence in depth.** Stopping vouching for a session takes effect in memory at once. The stored session record is removed only after any pending write of that record settles, and `begin` does not wait on that write. Session bookkeeping moved to `reconcile/session-records.ts`.
- **Declarations.** A declaration is applied only when its session is open in this process. Both hosts take each message's session from its envelope, and each ignores a declaration whose payload session differs from the envelope's.
- **Session records stay bounded** against a Core that never declares. A record lasts while its session is open, while a mark or record is tagged with it, or while the latest applied declaration names it. Unreferenced records get one generation of grace at each ready of a new session. In the test, 50 reconnects leave at most two records.
- **Acknowledgement.** After applying a retirement or a declaration, the client sends `client.commands_forgotten`. It names the still-running commands as `reporting`. Any record left in flight is reported before the acknowledgement goes out.
- **API key.** `allowUnencryptedConnection` with an API key, on a plain address to another machine, is refused under `environment_client.insecure_url`. The message says the option is never allowed with an API key.

### Web (`apps/extension/src/background/connection/**`)

- The web follows the same record-first rule.
- Each command is tagged with its envelope's session. That session is threaded from `connection.ts` (a one-line change, outside the owned folder) through `handleCommand`.
- The acknowledgement is wired into the reconciliation.
- Mismatched declarations are ignored.
- `docs/architecture/extension-client.md` is updated.

### Core: what is kept of a closed command (`packages/fluxiq/src/client-gateway/service/command-history.ts`)

- A command whose answer Core took is dropped at once, for every client. A repeated answer to it is refused as `unknown_command`; `late-action-result.test.ts` was updated to match.
- A command Core gave up on keeps its late-result record until one of these happens:
  - its client acknowledges the retirement or declaration that covered it without naming it in `reporting`;
  - its late result is filed (one result per command);
  - its client has no session left in the registry.
- A declaration covers only the commands closed when it goes out. Marks are set just before each send, so an acknowledgement cannot get ahead of the mark it refers to.
- The command's first session no longer bounds anything. A late result on a live session is filed even after that first session was dropped.
- The constructor is `new ClientGatewayCommandHistory(now, { clientKnown })`. `told` became `retiring`. `forgotten(clientId, ack)` reads the acknowledgement all or nothing: a foreign client's ids, or a declaration session other than the sender's own, change nothing. A refused acknowledgement is audited as `command.forgotten_refused`.
- The acknowledgement is kept out of traces, like the bookkeeping it acknowledges.
- `docs/architecture/automation-studio/client-gateway.md` is updated.

### Round 3 acceptance (sub-supervisor's own runs, after all three workers)

- contracts `npx vitest run`: 150 files, 1308 passed.
- client-gateway-websocket `npx vitest run src`: 45 files, 346 passed.
- fluxiq `npx vitest run src/client-gateway src/framework/environments`: 114 files, 833 passed.
- `pnpm --filter @fluxiq/contracts check`, `pnpm --filter @fluxiq/client-gateway-websocket check`, `pnpm --filter fluxiq check`: all exit 0.
- Core `node scripts/structure-audit.mjs`: "passed (592 warning(s), 1747 baselined)". `--rule docs-links`: "passed (0 warning(s), 0 baselined)".
- Core libraries rebuild: exit 0.
- Downstream `node apps/extension/scripts/test-extension.mjs background/connection`: 420 tests, 420 pass, 0 fail.
- `pnpm --filter @fluxiq-web-extension/extension check`: exit 0. `pnpm --filter @fluxiq-web-extension/domain check`: exit 0.
- Downstream `node scripts/structure-audit.mjs`: "passed (267 warning(s), 579 baselined)".

### Still open

- **A client that does not answer reconcile questions** (an older build) never acknowledges anything. Commands Core gave up on for such a client are kept while the client is known to the registry. Commands whose answer Core took are dropped at once for every client.
- **Trace replay.** Leaving the acknowledgement out of traces means a replay can disagree with the live run in one case only: a client sends a result for a command it acknowledged without naming it in `reporting`, which a client following the contract never does.
- **Web failure code.** The web's refusal uses the existing `web.transport.transient` code rather than a new one.

## Round 4: acknowledgement ordering and prune cost (current behaviour)

| Worker | Tier | Brief | Outcome |
| --- | --- | --- | --- |
| client-ack-order | worker-heavy | `briefs/t1119/client-ack-order.md` | Done |
| core-client-index | worker (Sonnet) | `briefs/t1119/core-client-index.md` | Done |

**An acknowledgement never overtakes a queued result.**
- **Ordered send.** `FluxIQClientGatewayConnection.sendAfterQueued` always puts the message in the outbox and then flushes it on a ready socket, so it goes out after every message queued before it. Flushes run one at a time: one asked for during another waits for it.
  - The environment client sends `client.commands_forgotten` through it.
  - The web's own reconciliation does too (`server-command-channel.ts`, `ownReconciliation`). I made that edit myself, with a test showing both acknowledgements go through the ordered send, and the `extension-client.md` wording.
- **Defence.** The reconciliation lists in `reporting` every covered or retired id whose result the outbox still holds (`queuedResult`), as well as every one still running.
  - The contract comment in `forgotten.ts` now says this. Its shape is unchanged.

**A session prune costs only what it removes.**
- The registry counts sessions per client: a `perClient` count, kept right through create, replace, a hello that restates the client id (`setClientId`, one line in `lifecycle.ts`) and prune. `hasClient` is therefore constant time.
- `onGone` passes the client id along with the session id.
- The history indexes kept closed commands by client and by declaring session.
  - `sessionGone` looks only at the dropped session's client.
  - `declared` and `forgotten` use the index.
- `client-gateway.md` now says, in one sentence, that two installations claiming one client id are not supported.

**Round 4 acceptance (sub-supervisor's own runs):**
- contracts `npx vitest run`: 150 files, 1308 passed.
- client-gateway-websocket `npx vitest run src`: 46 files, 353 passed.
- fluxiq `npx vitest run src/client-gateway src/framework/environments`: 114 files, 837 passed.
- `pnpm --filter @fluxiq/contracts check`, `pnpm --filter @fluxiq/client-gateway-websocket check`, `pnpm --filter fluxiq check`: all exit 0.
- Core `node scripts/structure-audit.mjs`: "passed (592 warning(s), 1747 baselined)". `--rule docs-links`: "passed (0 warning(s), 0 baselined)".
- Core libraries rebuild: exit 0.
- Downstream `node apps/extension/scripts/test-extension.mjs background/connection`: 421 tests, 421 pass, 0 fail.
- `pnpm --filter @fluxiq-web-extension/extension check`: exit 0. `pnpm --filter @fluxiq-web-extension/domain check`: exit 0.
- Downstream `node scripts/structure-audit.mjs`: "passed (267 warning(s), 579 baselined)".
