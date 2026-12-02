# Brief k-lead-extras (t1125, the lead's items A and B)

Tier: worker (Sonnet). Read `briefs/t1125/_rules.md` (this folder) first.

**A. SDK `allowUnencryptedConnection`.** The lead's phase B decision: the SDK refuses plain `http:`/`ws:` to a host other than this computer unless the caller passes `allowUnencryptedConnection: true`, and never with an API key (a clear error saying so), exactly as `createEnvironmentClient` already does in `packages/client-gateway-websocket/src/environment-client/` (read its check and reuse its words and rule; if the check can be shared through `@fluxiq/contracts/connection` without a new dependency, say so, but do not move it). Today the SDK accepts https anywhere and http only on loopback, with no option. Add the option to the SDK's connection options and the check, with tests both ways: refused without the option, allowed with it, refused with it plus an API key, loopback and https unchanged. Do NOT edit docs: `docs/fluxnodes/reference/sdk-connect.md` and `docs/fluxnodes/examples/connecting-to-servers.md` are being changed by another task; put the exact text to add in your report instead.

**B. Dead code.**
- `FluxIQAutomationStudioWebSocketClient` (the old recording facade, `packages/client-gateway-websocket/src/automation-studio.ts`) is still exported. Check every importer in both repositories (Core `packages`, `apps`, `scripts`; downstream `domain/src`, `apps/extension/src`, `packages`, `scripts`). Remove it if no production code uses it (tests that only test the facade go with it).
- `registerRecordingDomain`: downstream `domain/src/host.ts` and `domain/src/web-panel-host.ts` appear to call it, and Core `service.ts` and `framework/environments/register/register-environment.ts` mention it. Decide whether it is live. If live, leave it and say who calls it and for what. If dead, report the exact removal (those files are other lanes'), do not make it.
- The source comment that says `z` is exported from `fluxiq/automation`: find it, check what really exports `z` (the claim is it is re-exported from `@fluxiq/contracts/environment-nodes`), and correct the comment to the truth.

**Owned:** `packages/sdk/src/**` except `client/{run-types,finish-run,finish-pipeline-run}.ts` (lane a changed those; read only), `packages/client-gateway-websocket/src/automation-studio.ts`, its barrel export line and its own tests, the file holding the `z` comment.

**Must not touch:** `packages/client-gateway-websocket/src/environment-client/**` and `environment-test-client/**` (lane j1), Core `service.ts`, `framework/environments/**`, `domain/**`, docs, versions, baselines.

**Acceptance (quote command and output):**
- new SDK tests fail before and pass after; `npx vitest run` and `npx tsc --noEmit -p .` in `packages/sdk` -> pass;
- `packages/client-gateway-websocket`: `npx vitest run src/tests` and `npx tsc --noEmit -p .` -> pass (name failures in j1's folders, do not fix);
- grep both repositories for `FluxIQAutomationStudioWebSocketClient` -> no hits, or justified;
- Core structure audit -> no new violation.

**Report:** `docs/working/fluxnode-only-plan/reports/t1125/k-lead-extras.md`, with the public API changes for `@fluxiq/sdk` and `@fluxiq/client-gateway-websocket` (for versions) and the doc text for the lead.
