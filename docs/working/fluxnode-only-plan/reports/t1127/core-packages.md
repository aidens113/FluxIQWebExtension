# t1127 core-packages report

## Outcome
Done. All files below are in the Core tree `fxwork/t1127/!FluxIQ`.

## What changed and why
- `packages/sdk/README.md`: the one client library for any server, Node and browser entries; environment-neutral (android) examples; replay as the headline with links to the replay guide, `sdk-connect.md` and `connecting-to-servers.md`; a "Building a client" pointer; the pipeline example is now a complete program; CLI table kept.
- `packages/fluxiq/README.md`: the engine, started with `fluxiq dev` (flags checked in `dev-arguments.ts`), used only through FluxNodes; environments through `defineEnvironment` and `registerEnvironment`, host module via `FLUXIQ_HOST_MODULE`; no `FluxIQ.create` shown.
- `packages/contracts/README.md`: headlines `/fluxnode`, `/connection`, `/environment-nodes`; says client-gateway is wire detail.
- `packages/client-gateway-websocket/README.md`: rewritten and shortened (308 to about 150 lines). Now the transport under the SDK; `createEnvironmentClient` and `createTestEnvironmentClient` examples; `allowUnencryptedConnection` exactly as common.md; the outbox, reconciliation, lease and session-pick text condensed to bullets. Recording facade text removed.
- `packages/ui-components/README.md`: leads with the chat as a FluxNode-run wrapper (`fluxNodeRunPortOverSdk`); port table as built in `src/chat/ports`; thread list and humanness shortened; theme kept shorter (contrast table dropped, claim kept); the two failing TS blocks fixed (humanness commit returns `ChatResult`); PIN dialog wording replaced by "confirm dialog".
- `CONTRIBUTING.md`: one paragraph says FluxNodes are the only way in and environments plug in through `defineEnvironment`.
- `apps/web/e2e/README.md`: removed a task id; "Automation Studio projects" now "panel projects".
- `patches/README.md`: removed a link to a working document.
- `packages/cloud/README.md`, `deploy/cloud/README.md`, `SECURITY.md`: swept, no contradiction, unchanged.

## Differences from the inventory and the code
- `FluxIQAutomationStudioWebSocketClient` (a recording facade) is STILL exported by `client-gateway-websocket/src/index.ts` (`automation-studio.ts`). The README no longer mentions it, but the code still has it; a code owner may want it removed.
- `fluxiq/automation` and `defineEnvironment`'s own source comment say `z` comes from `fluxiq/automation`, but it is not exported there. Examples import `z` from `@fluxiq/contracts/environment-nodes`. The android example doc (not mine) still imports `z` from `fluxiq/automation`; it will fail to typecheck.
- The engine README says `fluxiq dev` serves ports 3000 and 4777 (default per `dev-arguments.ts`).
- `createEnvironmentClient` refuses the `api-key` credential today; the README says so.

## Commands run and observed results
`node .../doc-examples/check-docs.mjs core-packages packages/sdk/README.md packages/fluxiq/README.md packages/contracts/README.md packages/client-gateway-websocket/README.md packages/ui-components/README.md packages/cloud/README.md apps/web/e2e/README.md deploy/cloud/README.md patches/README.md CONTRIBUTING.md SECURITY.md`
last two lines:
```
blocks checked: 12; skipped (nocheck): 0
typecheck: PASS
```
Also: Grep for em dashes and task ids over my files, no matches. Every `github.com/aidens113/FluxIQ/blob/main/...` link target exists in the tree (including `connecting-to-servers.md`, written by another worker); the one relative link (`deploy/cloud/README.md` to the operator guide) exists.

## nocheck blocks
None.

## Places describing the two changing things
- Run ending status: `packages/sdk/README.md` (list "achieved, budget_out, stopped or waiting_for_person") and `packages/fluxiq/README.md` / `packages/sdk/README.md` examples that test `run.status === "achieved"`. `packages/ui-components/README.md` mentions the achieved, waiting-on-setup and Carry on endings.
- Starting screen recording: none; `client-gateway-websocket/README.md` does not describe it.

## Not verified
Links on github.com resolve only once the branch is on `main`; checked against the working tree instead. `fluxiq dev --help` flag list was read from source, not run.

## Open questions
- Remove or keep the exported recording facade in `client-gateway-websocket`?
- Fix the stale `fluxiq/automation` `z` comment and `android-environment.md` import.
