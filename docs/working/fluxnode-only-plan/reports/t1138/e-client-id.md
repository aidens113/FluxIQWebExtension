# t1138 e: createEnvironmentClient requires a clientId

## Outcome
Partial. Code, tests and docs are done and the vitest run passes. The package tsc and the Core structure audit were queued behind the heavy-slot gate for over an hour and never ran (see Not verified).

## What changed and why
A client with no `clientId` was approved again on every reconnect. `clientId` is now required in the type and checked at runtime.
- New `packages/client-gateway-websocket/src/environment-client/client-id.ts` (`environmentClientId`, exported from the barrel). It uses the gateway's own id rule (from `client-gateway/service/trust-issuance/validation.ts`): a non-empty string, at most 128 characters, no space at either end, no control characters. Otherwise it throws `EnvironmentClientError("environment_client.client_id_required", ...)` saying what the id is for, never showing the value.
- `create-environment-client.ts`: validates first, then uses the one value for the hello, the connection's `clientId()`, the storage key prefix and the recording event id. Every `?? environment.id` and `=== undefined` branch is gone.
- `types.ts`: `clientId: string`, with the comment rewritten (it said "A stable id").
- Tests: new `tests/client-id.test.ts` (missing, blank, empty, padded, non-string, too long, control character; the value is never shown; the same id in both hellos across a reconnect). `lane.ts` and `create-environment-client.test.ts` now pass `clientId: "kiosk-1"`. The storage-prefix constants in `record-first.test.ts` and `session-lifecycle.test.ts` changed to `fluxiq.environment.kiosk-1.` (they were the environment id before).
- Docs: `docs/architecture/environments.md` (example plus a required-`clientId` bullet), `docs/integrations/client-gateway-websocket.md` (example plus a paragraph), `docs/fluxnodes/guides/defining-an-environment.md` (no longer says a missing id is merely a problem). README quick start, `kiosk-client.mjs`, the Android example, `connecting-to-servers.md` and the package README already had `clientId` from t1136.
- Words for any client: `docs/README.md` (scraping link title is now "Reading a list, with a check"; the quick start line needed no change), `CONTRIBUTING.md` (web browser no longer first), `docs/operations/self-hosting.md` (extension wording).

## Commands run and observed results
- `vitest-groups --groups=parallel,real-sql src/environment-client src/environment-test-client src/tests` in client-gateway-websocket: first run 5 failures from the old prefix constants (fixed); second run "Test Files 13 passed (13), Tests 115 passed (115)".
- Red proof: temporarily replaced `environmentClientId(options.clientId)` with `options.clientId as string`; `tests/client-id.test.ts` printed "Failed Tests 7" (missing, blank, empty, padded, non-string, ...). Restored with sed; `grep` shows line 60 is `const clientId = environmentClientId(options.clientId);`.

## Not verified
- client-gateway-websocket tsc: queued as `t1138-e`, still "waiting for an earlier ticket" when I stopped. Not run.
- Core structure audit: not run. The new file has one export, and the new test is in `tests/`.
- `packages/fluxiq/src/tests/readme-quick-start.test.ts`: not run. The README and `kiosk-client.mjs` already carried `clientId`, so it should be unaffected.
- The restore of the red edit was never re-run through vitest after the passing run, only confirmed by grep.

## Open items
- `docs/architecture/environments.md` "Not yet wired" (scope `start` / `environmentScopeAllows`, near line 419 here): still present in this copy and in t1134's copy (line 505 and 519 there), and it is genuinely about task t1114, not the client. I left it. If the brief meant a different passage, say which.
- `environment-test-client` still has an optional `clientId` (a test harness, not `createEnvironmentClient`); left as is. Say if it should be required too.
- Downstream has no source caller of `createEnvironmentClient`; only working documents mention it, which I did not touch.
- t1134 also edits `docs/architecture/environments.md`, so my two small additions there may need a merge.
