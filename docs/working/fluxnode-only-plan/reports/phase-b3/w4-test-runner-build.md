# W4: test runner builds on t1114

## Outcome
Done for the build and tests. One part of the brief's wiring list was not done and is explained below.

## What changed and why
- `src/cli.ts`: dropped the candidate-trial imports and block (`assertCreatedFlowVerificationReady`, `assertLabModelResetOnlyApplies`, `createdFlowTrialsCandidates`, `labCandidateTrialFixtureReset`, `labCandidateTrialReadiness`, `candidateTrial` in the dry-run JSON, `modelResetOnly` to `runScenario`). Removed the `recorded-replay`, `recorded-capture` and `recovery-matrix` branches and their imports.
- `src/commands.ts`: removed the authoring-mode import, flag, check and `authoringMode` field on `attempt`. `lab attempt` no longer needs `--authoring-mode`, and `--authoring-mode` is now an unknown option everywhere. Removed `--model-reset-only` (parser, type, creation options, usage text). Removed the `recorded-replay`, `recorded-capture` and `recovery-matrix` commands and fixed the usage text.
- Commands removed, and why: `recorded-replay` and `recorded-capture` drove the in-process bootstrap-adaptation build entry (their stubs already answered "removed"). `recovery-matrix` ran candidate scripts through the removed bootstrap acceptor (stub answered "removed"); the offline engine over a Flow's recordings owns that proof. `--model-reset-only` only chose how candidate trials reset, and Core has no trials. Kept: `recorded-read`, `offline-preflight`, `fluxnode-host`, `attempt`, `run`, `matrix`, `bench`, `replay`, `interactive`, `auth`, `clone-cache`, `inspect`, `flow-chart`, `compare`.
- `src/attempt-lane/live/run-attempt-command.ts`: removed the `withoutAuthoringMode` shim; the live side passes `argv` through.
- `packages/test-runner/package.json`: removed exports `./demo-llm-adaptation-readiness`, `./demo-llm-exploration-request`, `./panel-golden-path` (kept `./demo-llm-attestation`). A grep found no importers.
- Tests: `attempt-lane/tests/lab-attempt-command.test.ts` and `tests/commands.test.ts` drop the flag and the removed commands and assert they are refused; `tests/coordinator-existing.test.ts` now expects Core's one mode (a stale `project` value cannot choose one); `tests/cli-llm.test.ts` regex follows LabA's reworded refusal ("cannot reach the run the chat starts").

## Commands run and observed results
- `npx tsc -p tsconfig.json --noEmit` before: 9 TS2305 errors (cli.ts:16 x5, commands.ts:3 x4), as the brief says.
- `cd packages/test-runner && node ../../scripts/build-cache/cli.mjs test-runner:build` -> `{"build-cache":"build","step":"test-runner:build","reason":"inputs changed: packages/test-runner; stored in the shared store (2764 file(s), 7039652 bytes)","ms":40589,"source":"command"}`, exit 0 (first run also exit 0).
- `node --test "dist/**/*.test.js"` (first full run): `# tests 2482 # pass 2475 # fail 2 # skipped 5`. The two failures were `cli-llm` (message wording change from LabA) and `coordinator-existing` (expected `project` mode). Both fixed in tests as above.
- After the fix, rebuild then `node --test dist/tests/cli-llm.test.js dist/tests/coordinator-existing.test.js dist/tests/commands.test.js dist/attempt-lane/tests/lab-attempt-command.test.js` -> `# tests 70 # pass 70 # fail 0`.
- `node scripts/structure-audit.mjs` -> `structure-audit: passed (245 warning(s), 524 baselined)`; no violations, no engine-entry output; "11 baseline entries can be lowered" (lead runs `pnpm structure:baseline`).

## Not verified
- The full test run was not repeated end to end after the two test fixes; only the four affected files were re-run (70 pass). Everything else was in the first run's 2475 passes.
- No live, browser, panel or provider run.
- The `lab attempt` wiring to `runLabFluxNodeAttempts` (continuation.ts, session.ts) was not rewritten. Reason: it compiles and names no removed path; the attempt lane reads Core's `get-task-attempt` and `list-conversation-task-attempts` routes, which still exist in Core, and it starts from the real chat. Replacing that with SDK-run series is a design change to the lane's live driver, larger than a build fix. Lead to decide if it is wanted.

## Open questions or contradictions found
- Now orphaned, outside my owned paths, ready to delete: `src/recovery-matrix/` (whole dir) and `src/recorded-attempt-replay/removed-commands.ts` plus its export line in `src/recorded-attempt-replay/index.ts:11`. Nothing imports them now.
- `modelResetOnly` remains as an optional input in `src/run-scenario.ts:90` (documented as having no effect) and a comment at `src/coordinator.ts:38`; nothing passes it now. Remove with those files' owners.
- `--direct-api-build` is kept: the created-Flow lane still supports it as the test-only SDK entry.
