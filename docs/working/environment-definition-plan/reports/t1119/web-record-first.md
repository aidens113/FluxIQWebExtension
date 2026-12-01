# t1119/web-record-first report

## Outcome
Done. The web channel now runs a lasting act only once its record is kept; the other three rules are in too.

## What changed and why
- `apps/extension/src/background/connection/server-command-channel.ts`: `begin` failure on an act where `clientGatewayMayActUnrecorded` is false is answered with the new failed/retryable/unacted result and not carried out (`refuseUnrecorded`; sent, then settled, then released, as Core's environment client does). A non-lasting act still runs. The failure is still reported through `inFlightRecordFailed`. `handleCommand` takes the envelope's session as a third argument and tags `begin` with it (falls back to the held session read on entry, before any await). `server.outstanding_commands` is applied only when its payload `sessionId` equals the envelope's `sessionId`. The channel's own reconciliation passes `acknowledge` (`client.commands_forgotten`); a send failure propagates into the existing `.catch(inFlightRecordFailed)` of retire/declared.
- `connection/in-flight/web-reconciliation.ts`: accepts and forwards `acknowledge`.
- `connection/gateway-session.ts`: `onCommand` handler gets `sessionId` (the envelope's), passed for execute_action and evaluate_facts.
- `apps/extension/src/background/connection.ts` (OUTSIDE the owned glob, one line): `onCommand` forwards `sessionId` to `handleCommand`. Needed to thread the envelope session; flag for the lead.
- Domain (new): `domain/src/client/reconcile/record-not-kept-result.ts` (`webAutomationRecordNotKeptActionResult`), exported from `reconcile/index.ts`, test `reconcile/tests/record-not-kept-result.test.ts`. It reuses the existing code `web.transport.transient` (retryable, effect forced `unacted`), the same way the not-seen result does, with payload `status: "record_not_kept"`. I did not add a new failure code: that touches the closed code table, its test and the failure taxonomy doc, outside this brief. Say if you want a dedicated code.
- Tests: `apps/extension/src/background/connection/in-flight/tests/record-first.test.ts` (6 rows: lasting act refused and non-lasting runs; envelope session tag under a session change while waiting; both acks from injected and the channel's own reconciliation; failed ack send reported; declaration without matching envelope session changes nothing).
- Docs: `docs/architecture/extension-client.md`, one paragraph "The record comes first".

## Commands run and observed results
- `node apps/extension/scripts/test-extension.mjs background/connection` -> `# tests 420, pass 420, fail 0` (rows 73-78 are the new ones).
- Core stale, so ran in Core root: `pnpm --filter @fluxiq/contracts --filter @fluxiq/sdk --filter fluxiq --filter @fluxiq/client-gateway-websocket --filter @fluxiq/ui-components build` -> exit 0 (fluxiq:build took 613 s).
- `pnpm --filter @fluxiq-web-extension/extension check` -> "core-build: ... current", domain:build, browser-host:build, extension:check all built, no error.
- `pnpm --filter @fluxiq-web-extension/domain check` -> domain:check built, no error.
- `node scripts/structure-audit.mjs` -> `structure-audit: passed (267 warning(s), 579 baselined)`.

## Not verified
- I did not confirm the new rows fail on the old code by running them against it; the reasoning: old code ignored the third argument (tagged the held session), ran every command after a failed `begin`, sent no ack from the channel's own reconciliation, and processed a declaration with no matching envelope.
- The new domain test was compiled by `domain check` but the domain test suite itself was not run.
- No live browser check.

## Open questions or contradictions
- Dedicated failure code vs reuse of `web.transport.transient` (above).
- A `server.outstanding_commands` envelope without a `sessionId` is now ignored (treated as not matching).
- `connection.ts` edit outside the owned paths.
