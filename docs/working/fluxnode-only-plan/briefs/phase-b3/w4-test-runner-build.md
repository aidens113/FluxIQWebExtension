# Brief: make the test runner build on t1114, and run its tests

**Goal.** `packages/test-runner` no longer builds on t1114's branch. `tsc` reports TS2305 in two files:
- `src/cli.ts:16` imports `assertCreatedFlowVerificationReady`, `assertLabModelResetOnlyApplies`, `createdFlowTrialsCandidates`, `labCandidateTrialFixtureReset` and `labCandidateTrialReadiness` from `./flow-lane/index.js`;
- `src/commands.ts:3` imports `LAB_ANSWER_FIRST_AUTHORING_MODE`, `LAB_AUTHORING_MODE_FLAG`, `labAuthoringModeValue` and `labAuthorsAnswerFirst` from `./live-llm/index.js`.

t1114 removed those, along with the candidate and authoring-mode paths. They were left because a paused lane (t1109) holds edits to these files. `dev` must build, so finish the change here; t1109 rebases onto it later.

**Worktree.** `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension`, branch `task/t1114-fluxnode-only`. Core's libraries are current; never touch mtimes.

**Read:** in `docs/working/fluxnode-only-plan/reports/phase-b/`, the files `laba-created-lane.md`, `labb-attempt-lane.md`, `d2b-lab-experiments.md` and `d2c-lab-cleanup.md`. Each section that lists lines "for the lead after t1109" names the exact changes:
- `cli.ts:16, 169-175, 184, 172-173`;
- `commands.ts:3`, the `--authoring-mode` lines `234-263`, `286-287`, `:40` and `:195`;
- `package.json` export lines 8, 10 and 14 (keep 9);
- the `lab attempt` wiring to `runLabFluxNodeAttempts` in `continuation.ts` and `live/attempt/session.ts`;
- `run-attempt-command.ts`'s `withoutAuthoringMode` shim, removed afterwards.

**Do:**
- Make those changes, so every Lab command runs FluxNode runs and nothing names a removed path.
- The CLI keeps every command that still has a FluxNode equivalent. A command that only drove a removed mode is removed, with the reason given in your report and in the CLI's help text if it lists commands.
- Then make the package build, and run its tests.

**Owned:** `packages/test-runner/src/{cli.ts,commands.ts,run-attempt-command.ts}`, `continuation.ts`, `live/attempt/session.ts` (wherever they are under `packages/test-runner/src`), `packages/test-runner/package.json` (exports only), and the tests beside them.

**Must not touch:** anything outside `packages/test-runner`, git, working docs except your report. Write files with the file tools only.

**Acceptance** (quote each command and its output):
- `cd packages/test-runner && node ../../scripts/build-cache/cli.mjs test-runner:build` exits 0;
- `node --test "dist/**/*.test.js"` in `packages/test-runner` reports `# fail 0`, or names each failure with its cause;
- `node scripts/structure-audit.mjs` passes, with the engine-entry rule at zero.

**Report** to `docs/working/fluxnode-only-plan/reports/phase-b3/w4-test-runner-build.md`. End with the return contract.
