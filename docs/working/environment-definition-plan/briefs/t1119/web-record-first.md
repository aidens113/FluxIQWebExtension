# Brief t1119/web-record-first (worker): the web channel runs a lasting act only once its record is kept

**Goal.** Core's client package changed (built, dist current). Bring the extension's background channel in step. Read `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQ/packages/client-gateway-websocket/src/reconcile/{command-reconciliation,record-not-kept-error,may-act-unrecorded}.ts` and how `src/environment-client/create-environment-client.ts` uses them, then `apps/extension/src/background/connection/server-command-channel.ts` and `in-flight/web-reconciliation.ts` downstream.

**Build (lead's decisions):**
1. **Record first.** Today the channel runs every command even when `reconciliation.begin` fails. Change it: when `begin` throws and `clientGatewayMayActUnrecorded(error)` is false (a lasting act), the command is not carried out. It is answered `failed`, retryable, effect `unacted`, with a web code saying the record could not be kept. Build that result where the web's other outcome results are built, in the domain's words. Report the failure as now. A non-lasting act still runs.
2. **The envelope's session.** Each command is tagged with the session of the envelope it arrived on. Thread `message.sessionId` from where the channel receives the message through to `handleCommand` and into `begin`. Do not read the held session later: storage reads in between can see a reconnect.
3. **Acknowledgement.** Pass `acknowledge` into the reconciliation: send `client.commands_forgotten` with the ack as its payload. A failed send goes to `inFlightRecordFailed` and is never an unhandled rejection.
4. **Declarations.** Ignore a `server.outstanding_commands` whose payload `sessionId` differs from the envelope's.
5. **Tests**, in the `tests/` folder beside each subject, each failing on today's code:
   - a lasting act whose record write fails is answered failed and unacted and never carried out, while a non-lasting one runs;
   - a command is tagged with its envelope's session even when another session became held while it waited;
   - both acknowledgements are sent;
   - a mismatched declaration changes nothing.
6. **Docs.** Update `docs/architecture/extension-client.md` for these rules, current state only, in plain prose. No exploit steps: the repository is public.

**Owned (downstream `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQWebExtension`):** `apps/extension/src/background/connection/**`, `docs/architecture/extension-client.md`, plus any web domain result builder file under `domain/src/**` that the failed result needs (name it in your report).

**Must not touch:** all Core `packages/**`; `apps/extension/src/{panel,background/panel,background/automation-relay}/**`; `packages/test-runner/**`; working docs except your report; baselines, versions, git.

**Rules.**
- Follow the downstream `AGENTS.md` Engineering Structure: tests in `tests/`, one exported thing per file, barrels, and no spread into wire-contract values (`contract-spread`).
- Write files with the file tools only.
- No em dashes.

**Acceptance (from the downstream root; quote the output):**
- `node apps/extension/scripts/test-extension.mjs background/connection`
- `pnpm --filter @fluxiq-web-extension/extension check`
- `pnpm --filter @fluxiq-web-extension/domain check`. If it says Core's build is stale, run the rebuild command it prints in the Core root first.
- `node scripts/structure-audit.mjs`

**Report:** `docs/working/environment-definition-plan/reports/t1119/web-record-first.md`, then the return contract.
