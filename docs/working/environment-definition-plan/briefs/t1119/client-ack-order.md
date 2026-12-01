# Brief t1119/client-ack-order (worker-heavy): an acknowledgement never overtakes a queued result

**Goal.** Today a client can send `client.commands_forgotten` live as soon as its new session is ready, while the outbox is still flushing a result queued during the previous session. The acknowledgement names only the commands still running, so Core drops the command and the queued result then arrives as `unknown_command`. Fix it at the root in the client package, with a defence in the reconciliation.

**Read:** `packages/client-gateway-websocket/src/connection/connection.ts` (`send`, `sendLive`, `flushQueue`), `src/outbox/**`, `src/reconcile/command-reconciliation.ts` (`retire`, `declared`, the acknowledgement), `src/environment-client/create-environment-client.ts`, and the contract comment in Core `packages/contracts/src/client-gateway/reconcile/forgotten.ts`.

**Build (lead's decisions):**
1. **Ordered send.** Add an ordered send to the connection, for example `sendAfterQueued(type, payload)`.
   - It always enqueues in the outbox, then flushes when a ready socket is up.
   - So the message goes out after every message queued before it, and never overtakes a flush that is under way.
   - Flushes must not run concurrently: serialise them, and make a flush that starts while another is running wait for it.
   - Plain `send` is unchanged for everything else.
   - The environment client sends `client.commands_forgotten` through the ordered send.
2. **Defence in the reconciliation.** A command whose result the outbox still holds counts as still reporting.
   - For a retirement acknowledgement: a retired id is in `reporting` when it is still running, or when `queuedResult(id)` holds a result.
   - For a declaration acknowledgement: before forgetting, check every id it is about to forget (kept answers, received marks, records reported as interrupted) with `queuedResult`. Name each one that is queued in `reporting`, along with the running ones.
   - Use only the existing `queuedResult` dependency.
   - Update the contract wording to match: change `forgotten.ts`'s "is not sent yet" to cover a result still queued. Wording only; keep the shape.
3. **Tests first, in neutral words, each failing on today's code:**
   - **reconcile/tests:**
     1. A result is queued while the socket was down and the command settled.
     2. Core gives up on the command and declares on a new session without naming it.
     3. Expect: the acknowledgement names the command in `reporting`, and an acknowledgement of a retirement of it names it too.
   - **connection/tests:** with a result queued and a flush under way, an ordered send reaches the socket after the queued result.
   - **environment-client/tests:** the acknowledgement goes out after a queued result.

**Owned (Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQ`):** `packages/client-gateway-websocket/src/{connection,outbox,reconcile,environment-client}/**`, `packages/client-gateway-websocket/README.md`, `packages/contracts/src/client-gateway/reconcile/forgotten.ts` (comment only), `docs/architecture/environments.md`.

**Must not touch:** `packages/fluxiq/**` (another worker), other contracts files, baselines, versions, git.

**Rules:**
- Core `AGENTS.md` Code Structure: 800-line files, 40-method classes, one export per file, barrels, `tests/` folders.
- Plain prose. No exploit steps (public repo).
- File tools only.
- No counts or timers.

**Acceptance (quote the output):**
- `cd packages/client-gateway-websocket && npx vitest run src`
- `pnpm --filter @fluxiq/contracts build` (comment change), then `pnpm --filter @fluxiq/client-gateway-websocket check` and `... build` (the web worker needs the dist)
- `node scripts/structure-audit.mjs` (Core root)

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQWebExtension/docs/working/environment-definition-plan/reports/t1119/client-ack-order.md`, then the return contract.
