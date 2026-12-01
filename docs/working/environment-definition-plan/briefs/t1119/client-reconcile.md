# Brief t1119/client-reconcile (worker-heavy): a client store vouches only as far back as its own records

**Goal.** A wiped store (a browser restart empties session storage) must never answer `not_seen`, and a client must forget what Core will never ask about. Read the parent brief `../t1119-reconcile-lifecycle.md` (Decisions) first, then `src/reconcile/command-reconciliation.ts`, `src/storage-area/area.ts`, `src/environment-client/command/memory.ts`, `src/environment-client/create-environment-client.ts`.

**Stable interfaces.** Wire: `server.outstanding_commands` with `ClientGatewayOutstandingCommands = { sessionId; commands: { commandId; sessionId }[] }` (Core `packages/contracts/src/client-gateway/reconcile/outstanding.ts`, built; read its comment). Public API another worker (the web channel) codes against, keep these names exactly:
- `ClientGatewayStorageArea` has no `durable`; `ClientGatewayCommandReconciliationDeps` has no `durable`.
- `reconciliation.sessionReady(sessionId): Promise<void>` records the session in the same area as the other records, one key per session, and marks it open in this process.
- `reconciliation.sessionEnded(sessionId): void` the session this client held has closed.
- `reconciliation.declared(declaration: ClientGatewayOutstandingCommands): Promise<void>` applies Core's declaration.
- `reconciliation.begin(command: { commandId; actionType; parameters?; sessionId? }, place?)` tags what it keeps with the session the command came on.

**Build:**
1. `reachesBack`: `not_seen` only for a command whose `sessionId` the area holds a session record for; anything else is `unknown` with `lasting` from the client's own rule. A new or wiped area vouches for nothing before its first recorded session.
2. `declared`: forget every seen id, kept answer, `not_seen` refusal and session record from before the declaring session that the declaration does not name. Never touch anything received on the declaring session or on a session open in this process when the declaring session became ready. A leftover in-flight record is reported as interrupted before it goes, as `retire` does, never dropped silently. A value from an older build with no session tag counts as from before. Where `declared` and `retire` race, keep the id; never forget anything Core may still ask about.
3. Remove `durable` everywhere in the package (storage-area, reconcile, environment-client, README) and wire the environment client: record session on ready, end it on disconnect, handle `server.outstanding_commands`, tag commands with their session.

**Tests first (must fail on today's code), in the `tests/` folder beside each subject:** a browser restart (area emptied, new client) then Core asks about a lasting act sent on the earlier session: `unknown`, `lasting: true`, never `not_seen`; an area holding the session record and no mark: `not_seen`; a Core restart (declaration naming nothing) forgets the owed id, session and answer; a client absent across many closes then a declaration; a declaration racing a retirement and a command arriving mid-declaration; the environment client end to end.

**Owned (Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQ`):** `packages/client-gateway-websocket/src/{reconcile,storage-area,environment-client}/**` and `packages/client-gateway-websocket/README.md`.

**Must not touch:** `packages/contracts/**`, `packages/fluxiq/**` (another worker), every other client-gateway-websocket directory (if `host-lease/` or `connection/` uses `durable`, report it, do not edit), docs, baselines, versions, git.

**Rules.** Core `AGENTS.md` Code Structure (one exported thing per file, barrels, `tests/` folders, file and class limits). Plain prose comments, no exploit steps (public repo). File tools only, never shell redirects or `sed -i`. No counts or timers.

**Acceptance (run each, quote output):**
- `cd packages/client-gateway-websocket && npx vitest run src`
- `pnpm --filter @fluxiq/client-gateway-websocket check` then `pnpm --filter @fluxiq/client-gateway-websocket build` (the web worker needs the dist)
- `node scripts/structure-audit.mjs` (Core root)

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQWebExtension/docs/working/environment-definition-plan/reports/t1119/client-reconcile.md`, then the return contract.
