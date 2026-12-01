# Report t1119/core-gateway (worker-heavy)

## Outcome

Done. Core now sends `server.outstanding_commands` when a session that answers reconcile becomes ready, before any command can reach it. The owed-retirement map is gone: a retirement goes at once to a live ready session or nowhere. Every acceptance check passes in my files. The structure audit exits 1, but only on two violations in `packages/client-gateway-websocket`, which the other worker is still editing.

## What changed and why

All paths are in the Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQ`.

- `packages/fluxiq/src/client-gateway/service/sessions.ts`: adds a **ready gate**.
  - `attachTrustedClient` marks a session that is becoming ready now. Both ready paths call it: the lifecycle resume and the trust grant (pairing or enrolment). Scoped sessions never do.
  - The installed gate runs exactly once per session. It runs on the first `requireReady` of that session or on `passReadyGate`, whichever comes first. It is removed before it runs, so it cannot run twice, and it is cleared when the session ends.
  - Every command path calls `requireReady` before it builds or sends anything: `executeAction`, durable `execute`/`sendChecked`, start/stop recording, snapshot, and managed-run bind. So no command can get ahead of the declaration.
  - This makes ordering safe without touching `lifecycle.ts`. That matters because lifecycle sets status `ready` before it sends `server.session_ready` and emits `session.ready`.
- `service/command-reconcile/declaration.ts` (new): `clientGatewayDeclareOutstandingCommands`.
  - It sends the declaration only to a session that answers reconcile.
  - The message goes onto the socket in the same turn as the caller.
  - It never throws. A failed send is dropped, so the client keeps everything it had.
  - It records the audit entry `command.outstanding_declared`.
  - It is exported from the barrel.
- `service/command-reconcile/retirement.ts`: `owed` and `flush` are removed. `retire` sends `server.retire_commands` now to a live ready session that answers reconcile. If there is none, or the send fails, nothing is kept. The `command.retired` audit record stays. It passes the ready gate first.
- `service/command-reconcile/reconciler.ts`: passes the ready gate before it sends a question, so a newly ready session hears its declaration first. The declaration names the open command being asked about.
- `service/commands.ts`:
  - It installs the gate (`declareOutstanding`). It also passes the gate on `session.ready`; this replaces the old `retirement.flush` listener.
  - A new `askable(commandId)` (open + route remembered) is now the only check on asking. It is shared by `reconcileWith` and the declaration, so the declaration names exactly what Core could ask about.
  - The declaration lists every askable command of the same client that was sent on another session, with that session's id.
  - I checked other paths for asking:
    - Durable commands are asked about only through `reconcileWith`.
    - A restarted Core has nothing open. Its ledger settles an already-claimed command from its record (`controller.reconciled`) and never asks the client or resends.
    - Every `server.reconcile_command` comes from `reconciler.ts`.
    - So nothing outside `open` can be asked about.
- `packages/contracts/src/client-gateway/reconcile/retire.ts`: doc only. It said an absent client hears retirements "on the next one it opens"; it now says Core keeps nothing and the declaration covers it.
- Tests:
  - `packages/fluxiq/src/client-gateway/tests/command-retirement.test.ts`: the old "owed on next session" test is replaced by the absent-client test, the silent-client test now also checks there is no declaration, and four new declaration tests are added.
  - `packages/contracts/src/tests/client-gateway.test.ts`: one case for the new message type.

## Commands run and observed results

**Tests written first.** On today's code, `npx vitest run src/client-gateway/tests/command-retirement.test.ts` printed `5 failed | 4 passed (9)`. The five failures:
- absent client: `expected [] to deeply equal [ { …(2) } ]`
- Core restart: same
- declaration racing a retirement: same
- reconnected-session ordering: `expected [ 'server.session_ready', …(1) ] to deeply equal [ 'server.session_ready', …(2) ]`
- newly-paired-session ordering: same

**After the change.** `9 passed (9)`, and 3 more runs each printed `9 passed (9)`.

**Gate check.** With `passReadyGate` taken out of `requireReady`, both ordering tests failed: `2 failed | 7 passed`. The gate was then restored.

**Acceptance:**
- `cd packages/contracts && npx vitest run`: `Test Files 150 passed (150)`, `Tests 1307 passed (1307)`.
- `cd packages/fluxiq && npx vitest run src/client-gateway src/framework/environments`: `Test Files 112 passed (112)`, `Tests 815 passed (815)`.
- `pnpm --filter @fluxiq/contracts check`: completed with no errors (`"step":"contracts:check"`). I ran it again after the `retire.ts` doc edit and it was clean again.
- `pnpm --filter fluxiq check`: completed with no errors (`"step":"fluxiq:check"`, 161668 ms).
- `node scripts/structure-audit.mjs`: exit 1, `2 violation(s) across 2 rule(s)`. Both are in `packages/client-gateway-websocket/src/reconcile/command-reconciliation.ts` (`failure-as-empty` at line 358, `swallowed-failure` at line 329). That is the other worker's file. My files show only advisory warnings: `commands.ts` is 502 lines with 31 methods (it was 462 lines with about 29), under the 800-line and 40-method limits.

## Not verified

- The contracts test cannot fail on today's code, because the type was already in place as the stable interface. It guards the shape only.
- The window where a trace sink dispatches a command during `trust-grant`'s `trace.lifecycle`, before `server.session_ready` is sent, is not tested. The gate still sends the declaration first in that case, but it would then go out before `server.session_ready`. The payload carries `sessionId`, so a client can read it either way.
- No live client was run against these changes; the websocket client is the other worker's.
- The full fluxiq suite and the downstream checks were not run.

## Open questions or contradictions found

1. **Trace recording.** `server.outstanding_commands` is not in `UNTRACED_OUTBOUND` in `service/trace-tap/tap.ts`, which is outside my ownership. So a traced live session that answers reconcile will record the declaration as an outbound event. No trace or replay test broke, but it should probably be untraced like `server.retire_commands`, since Core's outcomes never depend on it. The lead should decide and make the edit.
2. **Route memory limit.** `ClientGatewayCommandHistory.LIMIT = 512` (an existing limit, not something I added). An open command can lose its route once 512 later commands have been dispatched. Core then cannot ask about it, and the declaration correctly leaves it out, so the client may forget it. That is consistent, but it means the set Core can ask about is bounded by that limit and not by "open". Worth a look outside this brief.
3. **Retire target with two live sessions.** When a client has two live ready sessions (for example, approved by different people), a retirement goes to the first one found, not necessarily the session that carried the latest declaration. The client treats both as one store, so this is harmless only if the websocket client keeps one store per client. The other worker should confirm that.
