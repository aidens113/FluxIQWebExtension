# Brief t1119/web-and-docs (worker): the web channel and the docs follow the reconcile lifecycle

**Goal.** Core's client package changed (built, dist current): a client store vouches only for sessions it recorded, and Core declares on each ready session what it may still ask about. Bring the extension's background channel and three architecture docs in step. Read the parent brief `../t1119-reconcile-lifecycle.md` (Decisions), then the worker reports `../../reports/t1119/client-reconcile.md` and `../../reports/t1119/core-gateway.md` (Current behaviour), then `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQ/packages/client-gateway-websocket/src/reconcile/command-reconciliation.ts` and `.../reconcile/read-declaration.ts`.

**Web channel (downstream `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQWebExtension/apps/extension/src/background/connection/`):**
1. Remove `durable` from `in-flight/record-area.ts` and `in-flight/web-reconciliation.ts`, and rewrite their comments: session storage is emptied when the browser closes, so the store vouches only for sessions it recorded itself.
2. `server-command-channel.ts`: `reconciliation.sessionReady(id)` now returns a promise; await it where the session becomes ready (`handleSessionReady`) and route failures to `inFlightRecordFailed`, never an unhandled rejection. Call `reconciliation.sessionEnded(id)` when the socket for that session closes or the session is replaced (find where the channel learns that). Handle `server.outstanding_commands`: read the payload with `clientGatewayReadDeclaration` and pass it to `reconciliation.declared`; a malformed payload is ignored. Pass `sessionId: message.sessionId` (the envelope's) into `reconciliation.begin` for every command.
3. If the web has a server message allow list or type guard (e.g. `gateway-payloads.ts`), add `server.outstanding_commands` to it.
4. Tests in the `tests/` folder beside each subject: browser restart (fresh area) then a reconcile question about a lasting act on the earlier session answers `unknown` with `lasting: true`; `server.outstanding_commands` makes the channel forget an undeclared id; a command is tagged with its session.

**Docs (rewrite the reconcile parts in plain prose, current state only, no exploit steps; both repositories are public):** Core `docs/architecture/automation-studio/client-gateway.md` and `docs/architecture/environments.md`; downstream `docs/architecture/extension-client.md`. Describe `server.outstanding_commands`, how far a store vouches, that retirements go only to a live session and nothing is kept for an absent client, and the begin-write-failure rule (a session on which a command could not be recorded is no longer vouched for). Remove every mention of the `durable` area flag.

**Owned:** downstream `apps/extension/src/background/connection/**`, `docs/architecture/extension-client.md`; Core `docs/architecture/automation-studio/client-gateway.md`, `docs/architecture/environments.md`.

**Must not touch:** all Core `packages/**`; downstream `apps/extension/src/{panel,background/panel,background/automation-relay}/**`, `packages/test-runner/**`, `domain/**`; working docs except your report; baselines, versions, git.

**Rules.** Downstream `AGENTS.md` Engineering Structure (tests in `tests/`, one exported thing per file, barrels; `contract-spread`: no spread into wire-contract values). File tools only, never shell redirects or `sed -i`. Plain prose, no em dashes in comments or docs.

**Acceptance (run each from the downstream root unless noted; quote output):**
- `node apps/extension/scripts/test-extension.mjs background/connection`
- `pnpm --filter @fluxiq-web-extension/extension check` (or the package's typecheck script if named differently)
- `pnpm --filter @fluxiq-web-extension/domain check`
- `node scripts/structure-audit.mjs` (downstream) and `node scripts/structure-audit.mjs --rule docs-links` (Core root)

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQWebExtension/docs/working/environment-definition-plan/reports/t1119/web-and-docs.md`, then the return contract.
