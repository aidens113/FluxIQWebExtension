# B9a: panel chat as a FluxNode wrapper client, and the offline toggles

## Outcome
Done, with one caveat: the final vitest re-run after my last formatting edits was refused by the stale-dist guard (other lanes edited Core source after my rebuild). The full run before those edits passed.

## What changed and why
Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ/apps/web/src/features/`.

**Panel chat (`chat-widget/transport/`)**
- New `panel-fluxnode-port.ts`: `createPanelFluxNodePort(connect?)` is a `FluxNodeRunPort` made with `fluxNodeRunPortOverSdk`. It connects on first use through `FluxIQ.connect({url: window.location.origin, credential: {kind: "panel-session"}})` from `@fluxiq/sdk/client` (connect is async and sends nothing), keeps the connection, and retries it next call if it failed. A failed connect answers a plain failed `ChatResult` ("FluxIQ could not be reached from here. Try again."). `connectPanelFluxNodeClient` is the default connect.
- `options.ts`: new optional `fluxNodes` (tests pass a fake). `program-chat-transport.ts`: always supplies `fluxNodes` (the option, else the SDK-backed port), so a turn answering with `run.runId` is followed through the wrapper, and Run again / Carry on / answer card go through it.
- `run-port.ts` rewritten: Stop -> `fluxNodes.stop(runId)`, Take over / Hand back -> `fluxNodes.control(runId, ...)`. Still tells the panel (`commitRuntimeRunChanged`) after a success. A stop that names no run (a build by Flow, or "everything") is refused in words. The old routing through cancel-flow-bootstrap, cancel-runtime-session, list-runtime-sessions, pause|resume-runtime-session is gone from the feature.
- Not removed: the open-then-append / on-screen request building in `conversation-port.ts`. The package does not own conversation `send` (B7 left it with the client; B6 makes the answer carry `run`), so removing it would have been wrong. It stays a host port.
- Tests: `transport/tests/run-port.test.ts` (rewritten), `transport/tests/panel-fluxnode-port.test.ts` (fake SDK client: connect once and lazily, every call through the client, connect-failure and retry, the transport's `fluxNodes` and runs; plus a grep of the feature's source for `api/fluxnode` and the four removed doors, none found). In `tests/program-chat-transport.test.ts` the old "run port" describe (it asserted the removed doors) was deleted; in `tests/core-chat-transport.test.ts` the "stops a run Core holds" part was removed from the recordings test.

**Settings (`settings-page/`)**
- New `offline/`: `offline-settings-api.ts` (the panel's own `GET/POST /api/panel/offline-settings`; this is the panel configuration route, not the FluxNode API), `OfflineSettingsSection.tsx`, `index.ts`, `tests/OfflineSettingsSection.test.tsx`.
- Workspace toggles always; project toggles when a project is open (from the panel context), each with "Follow the workspace" to clear it to null. Words: "Both are on by default", plus a line each for "Save recordings" and "Run Flows offline". A refusal is shown in the route's own words and the value is left as it was.
- `ui/SettingsPage.tsx`: renders the section (passes `usePanelContext().context.projectId`).

Settings UI files touched: `settings-page/ui/SettingsPage.tsx`, `settings-page/offline/*`. No separate project settings page exists; the project pair shows on the Settings page for the open project.

## Commands run and observed results
- Stale-dist guard refused web vitest at first; rebuilt with `node scripts/build-cache/cli.mjs fluxiq:build ui-components:build sdk:build` (finished; fluxiq step reported not stamped because inputs changed while it ran, ui-components and sdk stored).
- `npx vitest run src/features/chat-widget src/features/settings-page/offline` -> `Test Files 22 passed (22), Tests 159 passed (159)` (before the last formatting edits).
- `pnpm --filter @fluxiq/web check` (run in apps/web) -> no tsc errors printed; step reported "not stamped, because inputs changed while it ran". An earlier run caught a duplicate export in `transport/index.ts` and an old test, both fixed; the clean run is the one after.
- `node scripts/structure-audit.mjs` -> initially three FAILs in my files (statement packing in two tests, a silent catch in `offline-settings-api.ts`); fixed. Re-run shows no FAIL in my paths; remaining warns: `chat-widget/transport/` 21 files (advisory, past 15; it was 20), `ChatDock.test.tsx` 451 lines (existing).
- After those fixes, `npx vitest run src/features/chat-widget/transport src/features/settings-page/offline` was refused again by the stale-dist guard (Core source changed by other lanes).

## Not verified
- The re-run of vitest after the formatting-only edits (above); the tests are unchanged in logic.
- Real browser: the SDK `connect` + panel-session cookie + same-origin check against the live `/api/fluxnode/v1` mount was not exercised; tests use a fake client. `FluxIQ` is cast to the structural `FluxNodeSdkClient`.
- Panel project toggles only appear while a project is open; the offline-settings route's JSON shape was read from its source, not called.
- A run started elsewhere (Studio) and shown in the chat activity can no longer be stopped from the chat unless the chat follows it; Stop with only a Flow or no run is refused in words.

## Open questions
- The conversation `send` still builds open-then-append requests in this directory; it moves only when B6 makes Core's conversation commands answer with `run`.
- `chat-widget/transport/` is over the advisory directory-file count; a `fluxnode/` subfolder (port + run port) would fix it, left because it would move files other tests import.
