# B1b contracts addendum: recordings, offline engine, client settings (t1114 phase B)

## Outcome
Done. All additions are additive; CRLF and one export per file kept.

## What changed (Core, packages/contracts/src)
- `fluxnode/spec/options.ts`: options `recordings` and `offlineEngine` (optional booleans on input); `FluxNodeResolvedOptions` has both as required booleans, default true; overrides win over declared. `spec/hash.ts` already hashes only `fluxNodeSpecIdentity` (no options), unchanged, now covered by a test.
- `fluxnode/run/context.ts`: `clientSettings?: {recordings?, offlineEngine?}` (strict).
- `fluxnode/run/offline/` (new, with barrel): `FLUXNODE_OFFLINE_PHASES`/`FluxNodeOfflinePhase`, `FLUXNODE_OFFLINE_SCOPES`/`FluxNodeOfflineScope`, `fluxNodeOfflineOutcomeSchema`/`FluxNodeOfflineOutcome`, `fluxNodeRunOfflineSchema`/`FluxNodeRunOffline`.
- `fluxnode/run/setting-sources.ts`: `FLUXNODE_SETTING_SOURCES`, `FluxNodeSettingSource` (default, server, workspace, project, client, fluxnode, run).
- `fluxnode/run/event.ts`: `offline` event {phase, scope, outcome?, note?}; `"offline"` added to `FLUXNODE_RUN_EVENT_TYPES`.
- `fluxnode/run/result.ts`: optional `offline`.
- `client-gateway/activity/offline.ts`: `ClientGatewayActivityOffline`; `activity.ts` detail kind union gains `"offline"` and optional `detail.offline`; barrel exports it. Existing kinds unchanged. (Phase/scope/outcome/note live in the nested `offline` object on the detail.)
- Barrels: `fluxnode/run/index.ts`, `client-gateway/activity/index.ts`.
- Tests: new `fluxnode/spec/tests/offline-options.test.ts`, `fluxnode/run/tests/offline.test.ts`, `client-gateway/activity/tests/offline.test.ts`; `spec/tests/options.test.ts` updated for the new defaults.

## Commands run
- `cd packages/contracts && npx vitest run src/fluxnode src/client-gateway` -> 37 files, 214 tests passed.
- `pnpm --filter @fluxiq/contracts check` -> clean (tsc, no errors).
- `pnpm --filter @fluxiq/contracts build` -> succeeded (contracts:build, 2077 files).
- `node scripts/structure-audit.mjs` -> first run flagged my 4 `offline-*` files (naming prefix rule); moved to `run/offline/`; rerun shows no FAIL lines (grep for FAIL/violation empty). Remaining output is pre-existing warnings in other packages, not touched.

## Not verified
Build was last run before a final line-ending normalisation (content identical); check and tests were rerun after it. Downstream consumers (fluxiq package, extension) not compiled against the new required resolved-option fields: any code constructing `FluxNodeResolvedOptions` literally must add `recordings` and `offlineEngine`.

## Open questions
None.
