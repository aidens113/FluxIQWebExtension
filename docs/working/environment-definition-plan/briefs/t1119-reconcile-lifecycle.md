# Brief: reconcile state that stays right across restarts on both sides

**Goal.** Since t1113, a client keeps what it needs to answer Core's reconcile questions until Core retires each command (`server.retire_commands`), with no count and no timer. Three gaps remain, and each is a root cause to fix, not cap:

1. **A wiped store still vouches.** `ClientGatewayCommandReconciliation.reachesBack` trusts the area's `durable` flag. The web marks `chrome.storage.session` durable because it survives a service-worker restart, but the browser empties it on close. After a browser restart the extension answers `not_seen` for a command it may have carried out, and Core retries it as a failure that did nothing, even when the act is lasting (send, pay, delete). That breaks the rule that a lasting act whose earlier attempt may have landed is never repeated.
2. **A Core restart loses retirements.** Owed retirements live only in Core's memory (`ClientGatewayCommandRetirement.owed`). After a restart, a client keeps those ids forever. On storage that lasts (a file on a device) that grows without end.
3. **An absent client's retirements stay in Core.** `owed` holds ids for a client that never returns until the gateway closes.

**Decisions (the lead's, build them):**
- **A store vouches only as far back as its own records.**
  - The client records each session it holds in the same storage area as its other reconcile records, one key per session.
  - It answers `not_seen` only for a command sent on a session that area recorded. For any other command it answers `unknown`, with whether its act can be lasting.
  - Remove the `durable` flag from `ClientGatewayStorageArea` and every caller (web included). A store reaches back exactly as far as what it holds, so a wiped or new store never vouches for the past.
- **Core declares what it may still ask about.**
  - When a client's session becomes ready, before any command on it, Core tells the client every earlier command id it may still ask about (and the sessions they were sent on), from its ledger as it stands then, durable or in memory.
  - The client forgets every record, id and session it holds from before that session that the declaration does not name. It never touches anything received on a session still open.
  - This replaces the owed-retirement map. `server.retire_commands` still goes to a live session as soon as a command closes. Nothing is kept for an absent client: the next declaration covers it.
- **Never forget anything Core may still ask about.** Where the declaration and a retirement race, keep the id.

**Trees.** Core `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQ`; downstream `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQWebExtension`; branch `task/t1119-reconcile-lifecycle` in both.

**Owned:**
- Core: `packages/contracts/src/client-gateway/{reconcile,message}/**` and `packages/contracts/src/tests/client-gateway.test.ts`.
- Core: `packages/client-gateway-websocket/src/{reconcile,storage-area,environment-client}/**` and the README.
- Core: `packages/fluxiq/src/client-gateway/service/{command-reconcile/**,commands.ts,sessions.ts}` and `client-gateway/tests/**`.
- Downstream: `apps/extension/src/background/connection/**`.
- Docs: `docs/architecture/automation-studio/client-gateway.md` and `docs/architecture/environments.md` in Core, and `docs/architecture/extension-client.md` downstream.

**Must not touch (t1114):** `runtime/conversations/**`, `framework/automation-service/service/fluxnode/**`, `server/fluxnode-api/**`, `programs/**`, `ui-components/src/chat/**`; downstream `apps/extension/src/{panel,background/panel,background/automation-relay}/**`, `packages/test-runner/**`. Also: working docs except reports, baselines, versions, git.

**Method.** First write tests that fail on today's code:
- a browser restart, where the area is emptied, then a question about a lasting act;
- a Core restart with an id owed;
- a client absent across many closes;
- a declaration racing a retirement.

Then the change. Wire protocol: keep contracts, the gateway, the client, the web's channel, tests and docs in step.

**Acceptance** (run each one and quote its output):
- contracts `vitest run`;
- client-gateway-websocket `vitest run src`;
- fluxiq `vitest run src/client-gateway src/framework/environments`;
- `pnpm --filter <pkg> check` for each changed package;
- downstream `node apps/extension/scripts/test-extension.mjs background/connection`, or the narrowest equivalent;
- domain check;
- both structure audits.

**Tiers.** You are a sub-supervisor: worker-heavy for the design and the Core and client side, worker for docs and the web channel, about three workers. Partition by file. Do not commit.

**Report** to `docs/working/environment-definition-plan/reports/t1119-reconcile-lifecycle.md`, with the return contract.
