# Report t1119/core-client-index

## Outcome
Done.

## What changed and why
- `service/sessions.ts`: the registry counts sessions per client id (`perClient`) and remembers the id each held session was counted under (`countedAs`), so `hasClient` is constant time and a drop undoes its own count. Updated in `create`, `replace` (also handles a changed client id) and the prune. New `setClientId(session, clientId)` keeps the count right when a hello restates the id. `onGone` listeners now hear `(sessionId, clientId)`.
- `service/lifecycle.ts` (not on the owned list; one line, needed): `applyHello` calls `this.sessions.setClientId(...)` instead of assigning `session.clientId`, since that was the one place a held session's client id changes.
- `service/command-history.ts`: indexes kept closed commands by client (`closedByClient`) and the commands each session's declaration covers (`coveredBySession`). `sessionGone(sessionId, clientId)` unhooks that session's declarations, does one `clientKnown` check, and drops only that client's closed commands if it has no session left. `declared` and `forgotten` use the index. A private `drop` keeps the indexes in step on every delete. All rules unchanged.
- `service/commands.ts`: wiring passes the client id.
- Docs: one sentence added to `client-gateway.md` (two installations claiming one client id are not supported).
- Tests: `sessions.test.ts` (per-client count across create, restated id, disconnect, prune, gone listener args); `command-history.test.ts` (prune checks presence once and leaves other clients' commands; drop only when client has no session; index stays in step through intake, reopen, acknowledgement, session gone). Existing history test only changed to pass the client id to `sessionGone`.

## Commands run and observed results
- `npx vitest run src/client-gateway src/framework/environments` (first run): 113 files passed, 1 failed (my new test had a wrong assertion: another known client's commands are kept). Fixed.
- `npx vitest run src/client-gateway/service`: 53 files, 439 tests passed. Then `command-history.test.ts` alone after a formatting fix: 14 passed.
- `pnpm --filter fluxiq check`: ran 275 s, printed only the build-cache line, no tsc errors.
- `node scripts/structure-audit.mjs`: first run failed statement-packing in my test; after the fix "passed (592 warning(s), 1747 baselined)". `--rule docs-links`: "passed (0 warning(s), 0 baselined)".

## Not verified
- The full `src/client-gateway src/framework/environments` run was not repeated whole after the test fix (only the service directory and the one file). No timing measurement.

## Open questions or contradictions found
- `lifecycle.ts` was touched though outside the owned list; the `races.test.ts` still assigns `clientId` directly on a held session (bypasses the count; harmless there).
