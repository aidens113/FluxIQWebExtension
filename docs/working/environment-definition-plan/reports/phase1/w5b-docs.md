# W5b docs: report

Worker: worker (Sonnet), task t1113, brief `briefs/phase1/w5b-docs.md`. CORE = `C:/Users/osrs_/FluxStuff/fxwork/t1113/!FluxIQ`.

## Outcome

Done. Two new documents and two index rows. All three acceptance checks pass.

## Docs changed (all under CORE)

- New `docs/architecture/environments.md`: definition and `runtime`, environment nodes on the wire, the attribute declarations, identity and ids (key, continuity, retirement, saved-side score), what the model sees (line format, folding, estimated token counts, `core.show_more`), actions through `core.run_node` and the refusals before the client, recording, `lasting`/`lastingAct` and permission, scope (not wired, lands with t1114), guidance, `words`, `result`, `registerEnvironment`, the host-module default export, `createEnvironmentClient` with `connection` and which credential kinds work, `createTestEnvironmentClient`, and settling as the client's `settled`.
- New `docs/fluxnodes/examples/android-environment.md`: marked as an example with no Android host built. Definition, host module, client, FluxNode spec on runtime `android`, what the model sees with `core.run_node` calls, and a provider-free test with the test client.
- `docs/architecture/README.md`: one row (Environments) in "Authored Architecture Docs".
- `docs/fluxnodes/README.md`: one row in its Examples list.

## Name-check list (exported from the package the docs import it from)

- `fluxiq/automation` (`packages/fluxiq/src/framework/automation-service/public/index.ts`): `defineEnvironment`, `environmentNodeId`, `EnvironmentDefinitionError`, `registerEnvironment`, `EnvironmentRegistrationError` (grep count 1 each on the file).
- `@fluxiq/client-gateway-websocket` (`src/index.ts` re-exports `environment-client/index.ts` and `environment-test-client/index.ts`): `createEnvironmentClient`, `createTestEnvironmentClient`, `environmentClientViewIssues`.
- `@fluxiq/contracts/environment-nodes`: `defineEnvironment` (definition barrel) and `ENVIRONMENT_DEFINITION_ERROR_CODES` (`definition/error/codes.ts`).
- `@fluxiq/sdk`: `FluxIQ` (`src/client/index.ts`), `defineFluxNode` (`src/define/define-fluxnode.ts`), `z` (`src/index.ts:9`). `zod` is used for the environment definition itself.
- Signatures checked against source: `EnvironmentClientOptions` (`connection`, `capture`, `perform`, `onPairing`), `EnvironmentActionOutcome`, `TestEnvironmentClientOptions`/`TestEnvironmentTransition` (`screens`, `start`, `on`; rule fields `action`, `from`, `target`, `params`, `to`, `data`, `error`), `attach({ send })`, `receive({ type, payload })`, `performed()`, `screen()`, `EnvironmentActionCall.nodes` (used by `lastingAct`), `defineFluxNode` fields (`scope.apps`, non-web `start`).
- Not exported from `fluxiq/automation`: `environmentScopeAllows` (only from `framework/environments`). The doc says so.

## Report versus code mismatches

- `contracts/.../definition/action/type.ts:4` comment still says an action "becomes the model tool"; under D2 it is a registered node run through `core.run_node`. The doc follows the code. The comment fix is W4b's open point and outside my paths.
- `FluxIQServerConnection` is still declared locally in `client-gateway-websocket/src/environment-client/server-connection.ts` (W7: the lead swaps it for the contracts import at integration). The doc uses the shape `{ url?, credential? }` only.
- `scope.start` and `environmentScopeAllows` have no caller outside tests; the doc says the FluxNode-start call lands with t1114. Grep of `framework/environments` for `scope.start` finds no use.
- `api-key` credential: type accepts it, `createEnvironmentClient` throws `environment_client.credential_unsupported` (W7 and code agree); the doc says so.
- Core's `core.run_node` description is web-worded (W4b); I documented only the environment-side behaviour.

## Checks and results

1. `cd CORE && node scripts/structure-audit.mjs` -> `structure-audit: passed (591 warning(s), 1747 baselined).` `git diff --stat -- .structure-baseline.json` printed nothing (no baseline growth).
2. Web-term grep (`-wiE page|site|url|dom|selector|click|browser|tab|scroll|element|xpath` and plurals) over both new docs -> only the `connection: { url: ... }` and "`connection` is `{ url?, ... }`" lines (environments.md 281 and 288, android-environment.md 114). A first pass also hit "This page describes"; reworded. No em dashes in either doc.
3. Name check as listed above.

## Not verified

- The code blocks in the Android example were not compiled or run. Names and signatures were read against source; the test sample (rule order, screens, refs) was reasoned from `create-test-environment-client.ts`, not executed.
- The model-view sample lines use made-up ids; formatting follows `line-text.ts` and `layout.ts` but was not rendered.
- Host module file in the example uses a built `.js` path: the loader imports it as an ES module; not run.
- Whether the new rows pass a docs-links check beyond what `structure-audit` ran.

## Open questions

- Core registers one environment per instance today (`environment.register.instance_taken`); the docs state that. Routing by runtime is phase 2.

```text
Outcome: Done
Changed: !FluxIQ/docs/architecture/environments.md (new), !FluxIQ/docs/fluxnodes/examples/android-environment.md (new), !FluxIQ/docs/architecture/README.md (1 row), !FluxIQ/docs/fluxnodes/README.md (1 row)
Validation: `node scripts/structure-audit.mjs` -> passed (591 warning(s), 1747 baselined), no baseline diff; web-term grep -> only the `url` field lines
Not verified: example code not compiled or run; model-view sample not rendered
Report: C:/Users/osrs_/FluxStuff/fxwork/t1113/!FluxIQWebExtension/docs/working/environment-definition-plan/reports/phase1/w5b-docs.md
Notes: scope.start/environmentScopeAllows not wired (t1114); api-key credential refused today; action/type.ts:4 comment stale (not mine)
```
