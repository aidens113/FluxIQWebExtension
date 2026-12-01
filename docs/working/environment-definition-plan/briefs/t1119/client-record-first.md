# Brief t1119/client-record-first (worker-heavy): a lasting act runs only once its record is kept

**Goal.** In `packages/client-gateway-websocket`, a client can carry out a lasting act whose received mark or in-flight record could not be written, and a later restart can then answer `not_seen` for it. Fix that at its root, add the client's acknowledgement of retirements and declarations, and tidy three edges. Read `src/reconcile/{command-reconciliation,declaration,held-sessions,seen-store}.ts`, `src/environment-client/{create-environment-client,server-url,types}.ts`, `src/environment-client/command/memory.ts`.

**Stable interface (written, built):** `client.commands_forgotten`, `ClientGatewayCommandsForgotten = { retired?; declarationSessionId?; reporting }` in Core `packages/contracts/src/client-gateway/reconcile/forgotten.ts` (read its comment).

**Build (lead's decisions):**
1. `begin` writes the received mark first, then the in-flight record; either failing makes `begin` throw. A host carries out a lasting act (`commits` true) only after `begin` resolved; when it throws, the host does not act and answers the command `failed`, retryable, effect `unacted` (a code saying the record could not be kept). A non-lasting act may still proceed. Do this in the environment client; keep the decision easy for the web host to reuse (another worker wires the web).
2. `stopVouching` stays as defence in depth: `unvouched` at once in memory, and the stored session record is forgotten only after any pending write of that session's record settles (chain it; `begin` must not wait on a stuck write).
3. `declared()` applies a declaration only when its `sessionId` is a session open in this process (`sessionReady` called, not ended); otherwise it is ignored whole. The environment client takes each message's session from its envelope and ignores a declaration whose payload `sessionId` differs from the envelope's.
4. Session records stay bounded against a Core that never declares: a stored session record lasts while the session is open here, a mark or in-flight record is tagged with it, or the latest declaration applied here named it. At each `sessionReady` of a session new to this process, drop stored records that need nothing and were already stored at the previous such `sessionReady` (one generation of grace, so a declaration right after a ready can still protect a session it names). Dropping only ever turns `not_seen` into `unknown`.
5. Acknowledge: new optional dep `acknowledge(ack: ClientGatewayCommandsForgotten): Promise<void>`. After `retire(ids)` applied: `{ retired: ids, reporting: those still running here }`. After a declaration applied: `{ declarationSessionId, reporting: every command running here }`. Records left in flight are reported before the acknowledgement. Its failure propagates to the host, which reports it. Wire the environment client to send `client.commands_forgotten`.
6. `allowUnencryptedConnection` with an API key: refuse with a message that says this option is never allowed with an API key (keep the `environment_client.insecure_url` code).

**Tests first (neutral words, failing on today's code), beside each subject:** a failed record write for a lasting act on a slow session-record write and on a failing removal never yields `not_seen` after a restart; the environment client refuses a lasting act whose record failed and still runs a non-lasting one; a declaration for a session not open here, or with a mismatched envelope, changes nothing; 50 reconnects with no declaration keep at most two unreferenced session records; both acknowledgements; the API-key message.

**Owned (Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQ`):** `packages/client-gateway-websocket/src/{reconcile,storage-area,environment-client}/**`, `packages/client-gateway-websocket/README.md`, `docs/architecture/environments.md`.

**Must not touch:** `packages/fluxiq/**`, `packages/contracts/**` (another worker or fixed), other client-gateway-websocket directories, baselines, versions, git.

**Rules.** Core `AGENTS.md` Code Structure; the class-size limit is 40 methods (move pieces out by responsibility if needed). Plain prose, no exploit steps. File tools only. No counts or timers.

**Acceptance (quote output):** `cd packages/client-gateway-websocket && npx vitest run src`; `pnpm --filter @fluxiq/client-gateway-websocket check`, then `... build` (the web worker needs the dist); `node scripts/structure-audit.mjs` (Core root).

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQWebExtension/docs/working/environment-definition-plan/reports/t1119/client-record-first.md`, then the return contract.
