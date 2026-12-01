# Report t1119/web-and-docs

## Outcome
Done. The web channel and three architecture docs follow the reconcile lifecycle. All acceptance checks pass.

## What changed and why
Downstream `apps/extension/src/background/connection/`:
- `in-flight/record-area.ts`, `in-flight/web-reconciliation.ts`: `durable` removed, comments rewritten (session storage is emptied on browser close, the store vouches only for sessions it recorded).
- `server-command-channel.ts`:
  - new `holdSession(id)`: ends the previously held session if different, then starts and awaits `reconciliation.sessionReady(id)`; a failure goes to `inFlightRecordFailed`, never an unhandled rejection. Used on every enveloped message and in `handleSessionReady`. The record write starts synchronously, so it is under way before a command on that session begins.
  - `sessionClosed()`: called from the gateway `close` event, only when the gateway is not `connected` (a stale socket's late close does not end the new session); calls `reconciliation.sessionEnded`.
  - handles `server.outstanding_commands` via `clientGatewayReadDeclaration` then `reconciliation.declared`; unreadable payload ignored.
  - `begin` now gets `sessionId: this.heldSession` (the session of the latest envelope; `handleCommand` does not receive the envelope, so the channel tracks it).
- `gateway-payloads.ts`: no server-message allow list there (it only shapes recording events); nothing to add. `ClientGatewayServerMessage` already includes the type.
- Tests: `in-flight/tests/reconcile-request.test.ts` (browser restart gives `unknown` with `lasting: true`; declaration forgets an undeclared id and keeps a named one; unreadable declaration forgets nothing; command tagged with its session; existing `not_seen` rows now record a session and name it; harness takes dep overrides); `in-flight/tests/web-reconciliation.test.ts` (`not_seen` row records the session).
- Docs: downstream `docs/architecture/extension-client.md`; Core `docs/architecture/environments.md` and `docs/architecture/automation-studio/client-gateway.md`. They describe `server.outstanding_commands`, how far a store vouches, retirements only to a live session with nothing kept for an absent client, and the begin-write-failure rule. No `durable` area flag remains in them.

## Commands run and observed results
- `node apps/extension/scripts/test-extension.mjs background/connection` -> `# tests 414 / # pass 414 / # fail 0`. A first run showed an "asynchronous activity after the test ended" warning from my tag test reaching the runtime router; fixed by stopping the action at `captureActionBoundary`, and the rerun printed no `# Error`.
- `pnpm --filter @fluxiq-web-extension/extension check` -> first refused (Core build stale from the other workers' contracts/fluxiq edits). I ran Core's own suggested `pnpm --filter @fluxiq/contracts --filter @fluxiq/sdk --filter fluxiq --filter @fluxiq/client-gateway-websocket --filter @fluxiq/ui-components build` (build output only, no source), then it passed (`extension:check` built, exit clean).
- `pnpm --filter @fluxiq-web-extension/domain check` -> passed (`domain:check` built).
- `node scripts/structure-audit.mjs` (downstream) -> `structure-audit: passed (267 warning(s), 579 baselined)`.
- `node scripts/structure-audit.mjs --rule docs-links` (Core) -> `structure-audit: passed (0 warning(s), 0 baselined)`.

## Not verified
- No live browser run (service-worker restart, real session storage, real socket close).
- The `close` handler path is not unit tested (tests stub the gateway without `on`).
- Core's trace tap: `server.outstanding_commands` is not in `UNTRACED_OUTBOUND` (core-gateway report, open question 1); not mine to edit.

## Open questions or contradictions found
- `heldSession` is the latest envelope's session, not the per-command envelope's, since `handleCommand` takes no envelope. Equal in practice (one socket).
- The begin-write-failure rule is implemented in Core (`stopVouching`); the channel only reports the failure and still runs the command, as before.
