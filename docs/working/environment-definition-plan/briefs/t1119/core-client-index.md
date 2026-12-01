# Brief t1119/core-client-index (worker): a session prune costs only what it removes

**Goal.** In Core's client gateway, dropping an ended session from the registry calls the history's `sessionGone`. That checks every kept closed command, and for each one asks `sessions.hasClient`, which scans every session. At 10,000 kept commands and 1,500 sessions one prune takes about 17 ms. Make it cost only what it removes.

**Read:** `packages/fluxiq/src/client-gateway/service/command-history.ts`, `service/sessions.ts` (`hasClient`, `onGone`, `pruneEnded`, `create`, `replace`), and how `commands.ts` wires them.

**Build:**
1. **Sessions per client.** `ClientGatewaySessionRegistry` keeps a count of the sessions it holds per client id (live or ended-and-retained), updated wherever a session is added or dropped, so `hasClient` is constant time. Check every place that adds, replaces or deletes a session, including a session whose client id changes.
2. **What the gone hook says.** `onGone` listeners hear the dropped session's client id with its session id, so the history does not have to look it up.
3. **History index.** `ClientGatewayCommandHistory` indexes its kept closed commands by client id.
   - `sessionGone` checks presence once, for the dropped session's client, and drops only that client's closed commands when the client has no session left.
   - `declared(clientId, …)` and `forgotten(clientId, …)` use the index instead of scanning everything.
   - Keep every current rule exactly as it is. Read the file's header comment.
4. **Docs.** Add one sentence to `docs/architecture/automation-studio/client-gateway.md`, in the part about late results and acknowledgements: two installations claiming one client id are not supported.
5. **Tests**, in `service/tests/`:
   - the registry's per-client count stays right across create, replace, disconnect and prune;
   - a prune with many kept commands of other clients touches none of them;
   - the history's index agrees with its rules (the existing `command-history.test.ts` must still pass unchanged in meaning).

   A timing assertion is not required. Assert the work done instead, for example how many times `clientKnown` is called.

**Owned (Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQ`):** `packages/fluxiq/src/client-gateway/service/{command-history.ts,sessions.ts,commands.ts}`, `packages/fluxiq/src/client-gateway/{tests,service/tests}/**`, `docs/architecture/automation-studio/client-gateway.md`.

**Must not touch:** `packages/client-gateway-websocket/**`, `packages/contracts/**` (another worker), baselines, versions, git.

**Rules:**
- Follow Core `AGENTS.md` Code Structure.
- Plain prose, no exploit steps.
- Write files with the file tools only.

**Acceptance (quote the output):**
- `cd packages/fluxiq && npx vitest run src/client-gateway src/framework/environments`
- `pnpm --filter fluxiq check`
- `node scripts/structure-audit.mjs` and `--rule docs-links` (Core root)

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQWebExtension/docs/working/environment-definition-plan/reports/t1119/core-client-index.md`, then the return contract.
