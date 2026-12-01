# Brief t1119/core-gateway (worker-heavy): Core declares what it may still ask about

**Goal.** Core restart and an absent client must not leave a client holding command ids forever. Replace the owed-retirement map with a declaration sent when a session becomes ready. Read the parent brief `../t1119-reconcile-lifecycle.md` (Decisions) first.

**Stable interface (already written, do not change its shape):** `server.outstanding_commands`, payload `ClientGatewayOutstandingCommands = { sessionId; commands: { commandId; sessionId }[] }` in Core `packages/contracts/src/client-gateway/reconcile/outstanding.ts`, in the server message union. Contracts dist is built.

**Build:**
1. When a session that answers reconcile (`clientGatewaySessionAnswersReconcile`) becomes ready, and before any command is sent on it, send it `server.outstanding_commands`: `sessionId` = that session; `commands` = every earlier command of that client Core may still ask about, with the session each went on, from its ledger as it stands then (durable or in memory). It must be exactly the set `reconcileWith` in `commands.ts` could still ask about; check whether any other path (durable ledger, a restarted Core) can ask about a command outside `open`, and include it if so. Prove ordering: no command on that session reaches the transport before the declaration (session.ready is emitted after `server.session_ready` is sent in `lifecycle.ts`, and `requireReady` passes before that: guard it inside your owned files).
2. `ClientGatewayCommandRetirement`: remove `owed`. `retire` sends `server.retire_commands` at once to a live ready session of the client that answers reconcile; with none, or on a send failure, nothing is kept (the next declaration covers it). Keep the audit record.
3. A declaration racing a retirement keeps the id (a command open when the declaration is read is named; its retirement follows on the same session).

**Tests first (must fail on today's code), in `packages/fluxiq/src/client-gateway/tests/` (extend `command-retirement.test.ts` or add a file):** a Core restart (fresh gateway) with an id that was owed: the client's next session hears a declaration that does not name it; a client absent across many closes: Core holds nothing for it and its return hears only still-open ids; a declaration racing a retirement; the declaration precedes any command on the new session. Add a contracts test case in `packages/contracts/src/tests/client-gateway.test.ts` for the new message type.

**Owned (Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQ`):** `packages/contracts/src/client-gateway/{reconcile,message}/**`, `packages/contracts/src/tests/client-gateway.test.ts`, `packages/fluxiq/src/client-gateway/service/{command-reconcile/**,commands.ts,sessions.ts}`, `packages/fluxiq/src/client-gateway/tests/**`.

**Must not touch:** `packages/client-gateway-websocket/**` (another worker), `lifecycle.ts` and every other file outside Owned, `runtime/conversations/**`, `framework/automation-service/service/fluxnode/**`, `server/fluxnode-api/**`, `programs/**`, `ui-components/src/chat/**`, docs, baselines, versions, git. If ordering truly needs `lifecycle.ts`, stop and say so.

**Rules.** Core `AGENTS.md` Code Structure: one exported thing per file, barrels, tests in `tests/`, 800-line files, 40-method classes. Comments in plain prose, no exploit steps (public repo). Write files with file tools only, never shell redirects or `sed -i`. Fix root causes; no counts or timers.

**Acceptance (run each, quote output in your report):**
- `cd packages/contracts && npx vitest run`
- `cd packages/fluxiq && npx vitest run src/client-gateway src/framework/environments`
- `pnpm --filter @fluxiq/contracts check` and `pnpm --filter fluxiq check` (from Core root)
- `node scripts/structure-audit.mjs` (Core root)

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQWebExtension/docs/working/environment-definition-plan/reports/t1119/core-gateway.md`, then the return contract.
