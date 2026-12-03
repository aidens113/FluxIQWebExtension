# Report: t1137-e9-trace

## Outcome
Partial. The edits are done and the guard test and structure audit pass. The two test-runner test files could not be run, because the package could not be built in this worktree (Core's build is stale and a worker may not rebuild it).

## What changed and why
- `packages/test-runner/src/environment.ts`: removed `FLUXIQ_CLIENT_GATEWAY_TRACE`. Added `labServerSettingsPath(allocation)` (`<runRoot>/fluxiq.settings.json`) and `writeLabServerSettings(allocation, { tracing })`, which writes `{ "version": 1, "settings": { "server": { "gatewayTrace": <tracing !== false> } } }` and nothing else. `buildFluxIQEnvironment` sets `FLUXIQ_SETTINGS_FILE` to that path after the inherited environment, so a launcher's own file or value cannot switch tracing off (D11). It stays pure (no file writes), because many tests call it with fake relative allocations.
- `packages/test-runner/src/coordinator.ts` and `demo-workspace/core-process.ts` (the only two callers): call `writeLabServerSettings` immediately before building the Core environment. The coordinator passes `options.tracing`.
- `scripts/lab/live-guards/launch-settings.mjs`: removed the reading of the old variable. `--no-tracing`, `--recordings`, `FLUXIQ_RECORDINGS` and the offline pair are unchanged, so the guard still refuses a launch that turns the offline pair off.
- Tests: `tests/environment.test.ts` (writes the file in a temp dir, checks true/true/false content, the `FLUXIQ_SETTINGS_FILE` path, and that an inherited file does not win), `tests/coordinator-existing.test.ts` (new helper `isolatedCoreSettings` reads the file at spawn time, since the run folder is removed afterwards; checks all three tracing cases), `scripts/lab/live-guards/tests/rules.test.mjs` (drops the old variable; the server-set case now uses `FLUXIQ_RECORDINGS`).
- No docs outside `docs/working` named the variable.

## Commands run and observed results
- `grep FLUXIQ_CLIENT_GATEWAY_TRACE` (Grep tool, excluding node_modules, dist, .script-build, docs/working) after the edits -> no match remaining in source, tests or docs (the earlier three negative assertions were removed to meet "no mention remains").
- `node --test scripts/lab/live-guards/tests/rules.test.mjs` -> `# tests 9 # pass 9 # fail 0`. (Run before the last removal of one assertion line; the removal only deleted a line.)
- `node scripts/structure-audit.mjs` (through heavy-slot, label t1137-e9c) -> `structure-audit: passed (243 warning(s), 524 baselined).`
- `pnpm --filter @fluxiq-web-extension/test-runner build` (through heavy-slot) -> failed in `core-build.mjs`: "FluxIQ Core's build at ...\fxwork\t1137\!FluxIQ is not current with its source. Stale: ... ui-components:build: inputs changed: packages/fluxiq, packages/fluxiq/dist." It asks for a Core library rebuild. Same failure for `@fluxiq-web-extension/test-contracts build`. I did not rebuild Core (brief: change nothing there).
- Fallback `npx tsc -p tsconfig.json` in `packages/test-runner` (through heavy-slot) -> 67 errors, all from unbuilt workspace packages (`TS2307` for `@fluxiq-web-extension/domain/node`, `browser-host/reaper`, implicit-any cascades); none in `environment.ts`, `coordinator.ts`, `core-process.ts` or the three test files. It still emitted `dist/`.
- `node --test dist/tests/environment.test.js dist/tests/coordinator-existing.test.js` -> both files fail to load: `ERR_MODULE_NOT_FOUND ... @fluxiq-web-extension/test-contracts/dist/index.js` (not built). So the new assertions have not run.

## Not verified
- The updated `environment.test.ts` and `coordinator-existing.test.ts` have not been executed. Needs Core's libraries rebuilt in the t1137 Core worktree (the command in the error message above), then `pnpm --filter @fluxiq-web-extension/test-runner build` and `node --test` on the two compiled files.
- No live Core was started with the settings file, so that Core accepts `{version:1, settings:{server:{gatewayTrace}}}` was checked only against Core's `parse.test.ts` example and schema source, not by running it.
- `packages/test-runner/dist/` (untracked, ignored) now holds a partial tsc emit; the proper build's `clean-dist` will replace it.

## Open questions or contradictions found
- The first heavy-slot queue entry of mine (label t1137-e9) was stuck behind other teams for a long time; I could not tell which of two background copies would run, so a later `t1137-e9` duplicate was refused by the gate. No background process of mine remains.
- t1131 touches no file I edited (checked its `git status --porcelain`; `commands.ts` untouched).
