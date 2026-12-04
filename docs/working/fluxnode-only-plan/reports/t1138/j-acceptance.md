# t1138-j: acceptance run

## Outcome
Done. Every check green on the final code; no file edited. The stalled-provider failure did not reproduce (3 of 3 alone).

## What changed and why
Nothing. No test or source edits (so no audit baseline change).

## Commands run and observed results (each through heavy-slot)

| Command | Observed |
| --- | --- |
| Core build: contracts, sdk, fluxiq, client-gateway-websocket, ui-components | rc 0, all five "Done" |
| client-gateway-websocket `tsc --noEmit` | rc 0 |
| client-gateway-websocket `vitest run src/environment-client` | 9 files, 76 tests passed |
| contracts `vitest run src/fluxnode src/task-attempts` | 48 files, 327 passed |
| ui-components `vitest run src/secret-inputs src/chat src/screens/tasks` | 126 files, 861 passed |
| apps/web `vitest run` fluxnode-runs, runtime, flows/editor, runs | 26 files, 223 passed |
| fluxiq `stalled-provider.test.ts`, run 1 / 2 / 3 | 1 file, 4 tests passed each time |
| fluxiq README quick start (`src/tests/readme-quick-start.test.ts`, the shop example) | 1 file, 4 passed |
| fluxiq `tsc --noEmit` (8 GB) | rc 0 |
| downstream `test-domain.mjs` llm-evidence/node-run, llm-evidence/tests/tools, web-sessions, host-runtime, toggle-offline-proof, ten-scenario-offline-proof, judged-lasting-act | 748 tests, 748 pass, 0 fail; job-board proof: exploring 4 calls, offline engine 0, replay 0, already-saved replay 0 |
| `pnpm --filter @fluxiq-web-extension/domain check` | rc 0 |
| `test-extension.mjs` background/panel, panel/chat/transport, panel/tasks (worker i's tests) | 199 tests, 199 pass, 0 fail |
| apps/extension `pnpm check` | rc 0 |
| `structure-audit.mjs` Core (last, no edits since) | passed (458 warnings, 1321 baselined) |
| `structure-audit.mjs` downstream | passed (243 warnings, 524 baselined) |

Not re-run, since the supervisor report's earlier results stand and the brief did not list them: the large fluxiq parallel groups (runtime/llm etc.).

## Item 3: stalled-provider, traced
Alone it passed three times. Reading the test and code: the test calls the provider through the retry seam, then waits for `meta.json` with `while (!existsSync(metaPath) && Date.now() - started < DEADLINE_MS + 1_000)` and reads it. The adapter writes `meta.json` synchronously from its own catch (`step-log/model-step.ts` `finish`), triggered by `raceAutomationStudioProviderSignal` (`models/transport/signal-race.ts`), which rejects on abort. In the product that write follows the abort within the same event-loop turns, no timer involved, and `provider-retry` is unchanged on the branch.

Likely cause (inferred, not reproduced): a test-side race under load. The wait bound is wall-clock from `started`, not from when the outcome arrived. In the failing run the fluxiq parallel group ran 392 files at once; if the event loop was starved so the deadline timer fired late (past about 2.5 s from start), the loop condition is already false on entry, `readFileSync` runs before the adapter's catch wrote the step, giving ENOENT. The assertion `meta.ms < DEADLINE+1000` is the real product bound and is unaffected. I did not reproduce it under load and made no edit: a longer wait would be the forbidden fix, and the correct one (measure the margin on the product's own clock via `meta.ms`, and wait for the file without a wall bound, relying on the test timeout) is a judgement the lead should confirm. Unclear: whether the product itself could ever delay the write; I found no path for it.

## Not verified
Failure under load (not reproduced); the parallel fluxiq groups on the final build; no browser or live run.

## Open questions
Do you want the stalled test's wait changed as described above?
