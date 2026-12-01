# Brief t1119/core-forgotten-ack (worker-heavy): Core keeps a closed command only while something may still come back

**Goal.** Core's command history (`packages/fluxiq/src/client-gateway/service/command-history.ts`) keeps a closed command's late-result record by session lifetime. Two faults follow: a late result sent on a live session is refused when the command's first session was dropped by the registry while the command was open; and closed commands pile up for as long as a session lives. Re-key the record on what may still come back, using a new acknowledgement from the client. Read `command-history.ts`, `commands.ts`, `sessions.ts`, `inbound.ts`, `command-reconcile/{retirement,declaration}.ts`, `trace-tap/tap.ts` first.

**Stable interface (written, built; do not change its shape):** `client.commands_forgotten`, payload `ClientGatewayCommandsForgotten = { retired?: string[]; declarationSessionId?: string; reporting: string[] }` in `packages/contracts/src/client-gateway/reconcile/forgotten.ts` (read its comment).

**Rules to build (lead's decisions):**
1. A command whose answer Core took (`closed(..., "settled")`) is dropped at once, for every client, reconcile or not; a duplicate late copy of it is then `unknown_command`.
2. A command Core gave up on (timed out, uncertain, closed) keeps its late-result record until: its client acknowledges the retirement that named it (`retired`) or a declaration that covered it (`declarationSessionId`, equal to the sender's session) without naming it in `reporting`; or, when named, its late result is filed; or its client has no session left in the registry at all. A late result filed for a closed command drops it (one result per command).
3. A declaration covers the closed commands of that client as they stand when it goes out (mark them with that session). A command that closes after the declaration went out is not dropped by that declaration's acknowledgement (its retirement covers it).
4. Never key the record on the first session's lifetime: a command closed after its first session was dropped is kept while its client is still known. Remove the `sessionKnown` delete in `closed()`. Give the history its client-presence check through an options object as its second constructor argument, for example `new ClientGatewayCommandHistory(now, { clientKnown })`, default "known".
5. The route (askable while open) is unchanged.
6. Read `client.commands_forgotten` all or nothing (a malformed payload, a foreign client's ids, or a `declarationSessionId` other than the sender's session changes nothing). Route it from `inbound.ts`. It is bookkeeping nothing answers: keep it out of traces like `server.retire_commands`, if the tap records inbound bookkeeping.

**Tests first (neutral words, each failing on today's code)** in `client-gateway/tests/` and `service/tests/command-history.test.ts`:
- a settled command is dropped at once (update `late-action-result.test.ts`'s repeated-answer case to expect it refused);
- an acknowledgement drops unnamed ids and keeps a named one until its result arrives;
- a declaration acknowledgement drops what that declaration covered but not a command that closed after it;
- a late result on a live session after the first session was dropped is still filed;
- many gave-up commands on one live session of a reconciling client are dropped once acknowledged;
- a client with no session left loses its records.

**Owned (Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQ`):** `packages/fluxiq/src/client-gateway/service/{command-history.ts,commands.ts,sessions.ts,inbound.ts,command-reconcile/**,trace-tap/**}`, `packages/fluxiq/src/client-gateway/{tests,service/tests}/**`, `packages/contracts/src/tests/client-gateway.test.ts`, `docs/architecture/automation-studio/client-gateway.md`.

**Must not touch:** `packages/client-gateway-websocket/**` (another worker), `packages/contracts/src/client-gateway/**` (fixed), `runtime/conversations/**`, `framework/automation-service/service/fluxnode/**`, `server/fluxnode-api/**`, `programs/**`, `ui-components/src/chat/**`, baselines, versions, git.

**Rules.** Core `AGENTS.md` Code Structure (file and class limits, one export per file, barrels, `tests/`). Plain prose comments, no exploit steps (public repo). File tools only, no shell redirects or `sed -i`. No counts or timers.

**Acceptance (quote output):** `cd packages/fluxiq && npx vitest run src/client-gateway src/framework/environments`; `cd packages/contracts && npx vitest run`; `pnpm --filter fluxiq check`; `node scripts/structure-audit.mjs` and `--rule docs-links` (Core root).

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1119/!FluxIQWebExtension/docs/working/environment-definition-plan/reports/t1119/core-forgotten-ack.md`, then the return contract.
