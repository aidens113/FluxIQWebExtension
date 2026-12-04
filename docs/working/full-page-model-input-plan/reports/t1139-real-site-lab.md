# t1139 real-site Lab: report (round 2, checked)

## Outcome
Done. The runner typechecks, its tests and the Lab tests pass, the structure audit passes, and the dry run prints `status: ready` with `providerCallCount: 0`. No live run, model call or browser was started.

## What changed and why (round 2)
- `packages/test-runner/src/trace-parity/tests/gateway-session.ts`: Core's `dev` now requires `lasting` on every `ClientGatewayActionCommand`. The press action says `lasting: true`, the wait action `lasting: false`. Not t1139's code; it broke the typecheck after the dev merge.
- `scripts/lab/live-guards/live-launch.mjs`: `realTaskOf` caught every failure and returned null (audit rule failure-as-empty). It now reads the file with `parseRealSiteTask` (the parser the scenario guard and the runner use) and lets the error propagate, so a launch is never ledgered under a made-up name.
- `scripts/lab/live-guards/tests/live-launch.test.mjs`: the test's task file is now a valid one.
- `packages/test-runner/src/attempt-lane/live/run-real-attempt-command.ts`: one packed line split (audit rule statement-packing).
- `pnpm install --frozen-lockfile` was needed first (the dev merge added a `domain` dependency link; without it `@fluxiq/contracts/*` did not resolve).

## Commands run and observed results (each through the heavy gate)
1. `pnpm --filter @fluxiq-web-extension/test-runner check` -> first run failed (8 TS2307 on `@fluxiq/contracts/*`, missing link); after install, 2 TS2345 (`lasting` missing); after the fix and again after the later edits, clean (exit 0).
2. `pnpm --filter @fluxiq-web-extension/test-runner build`, then the test-contracts, test-evidence and scenario-lab builds, then `node --test` on `real-site-review`, `attempt-series`, `commands`, `network-guard` -> 75 tests, 75 pass, 0 fail. (The first attempt failed with ERR_MODULE_NOT_FOUND because test-contracts was not built.)
3. `node --test "scripts/lab/**/tests/*.test.mjs"` -> 278 tests, 277 pass, 0 fail, before and after the fixes (the live-launch test failed once with the incomplete task file and passes now).
4. `node scripts/structure-audit.mjs` -> first run 2 FAIL (the two above); then "structure-audit: passed (243 warning(s), 524 baselined)". `.structure-baseline.json` was not touched.
5. `pnpm lab real-attempt --task-file packages/test-runner/real-site-tasks/eldorado-osrs-mining.json --live-llm --llm-model claude-sonnet-5-5 --dry-run` -> `{"status":"ready","providerCallCount":0,"lane":"real-attempt","entry":"chat","task":"eldorado-osrs-mining","startUrl":"https://www.eldorado.gg/","readOnly":true,"attempts":4,...}` with model `claude-sonnet-5-5`, authoring mode `answer-first`. The Lab prelude rebuilt the extension and test-runner first. The dry-run code returns before any browser or provider is used, and no chrome process was running afterwards.

## Open questions answered
- Idle fixture: still started, deliberately. The shared topology always starts a fixture and `startTopology` serves other commands; removing it would change them. It is idle and local.
- Public name resolving to a private address: not closed, and not closable at the guard. The guard sees URLs; a DNS lookup at route time is a second resolution the browser does not share (it resolves again), so it would give false assurance. The boundary stays what `network-guard.ts` states: `publicWeb` belongs to one command and the browser holds no key. If the user wants it closed, the fix is at the browser's resolver (host-resolver rules), a separate task.

## Not verified
- The 75 runner tests ran before the final one-line split in `run-real-attempt-command.ts`; the typecheck and the full Lab tests ran after it.
- Any live behaviour: real-site navigation in the extension, `openSidePanel` on an external origin, and whether a `permission` wait stops the proof.
- The unused `liveSide` argument shape was not tidied.
- A `WARN Failed to create bin ... fluxiq-lab` appeared during `pnpm install` (dist was empty at that moment); not investigated.

## Next step
The lead commits this unit. The live launch is the dry-run command without `--dry-run`, plus `--llm-max-cost-usd N`, only when the user lifts the hold.
