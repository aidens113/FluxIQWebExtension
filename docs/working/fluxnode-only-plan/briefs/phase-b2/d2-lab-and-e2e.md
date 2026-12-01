# Brief d2: e2e cancel specs, Lab readers and the audit violation (t1114 phase B2)

Tier: worker. Downstream tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension`; Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ` (built; read only).

**Goal.**
1. `apps/extension/e2e/cancellation/tests/{cancel-build,cancel-run}.spec.ts` still name removed Core endpoints and methods (`cancel-runtime-session`, `cancel-flow-bootstrap`, `run-runtime-session`, `generate-flow-bootstrap-adaptation`, `generateFlowBootstrapAdaptation`). Rewrite them to start and stop FluxNode runs (a person's Stop on a FluxNode run; see Core `packages/fluxiq/src/framework/automation-service/service/fluxnode/` and `@fluxiq/sdk`'s client `startRun`/`control`), keeping what each proves. They are Playwright specs: make them compile (`pnpm --filter @fluxiq-web-extension/extension test:e2e:build` or its `tsc` step); do not launch a browser.
2. `packages/test-runner/src/flow-lane/persisted-flow-run.ts` `persistedFlowRunOutcomeOf` reads `attempts[].runDetail`, then `trail`. Read evidence `attempts[].flowRuns[].{runDetail, actions}` first (Core FluxNode evidence read, B13 wave 4), falling back as today; add tests beside it.
3. `scripts/lab/live-guards/live-launch.mjs` (and its header comment) still says the product's default authoring mode is `project`; the only mode now is `answer-first`. Correct the constant and wording, and any test that pinned `project`.
4. `packages/test-runner/src/commands.ts:4` imports `./recovery-matrix/command.js` past the directory's barrel, the one downstream structure-audit violation. Import from the directory's index (add the export to `recovery-matrix/index.ts` if missing). Change only that import line in `commands.ts`: t1109 holds edits to the rest of that file and will rebase onto yours. Record the exact line(s) you changed in the report.

**Owned:** the two cancel specs (and their `cancellation/` helpers if they only serve them), `flow-lane/persisted-flow-run.ts` and its `tests/`, `scripts/lab/live-guards/live-launch.mjs` and its tests, `commands.ts` line 4 only, `recovery-matrix/index.ts`.

**Must not touch (t1109 holds them):** the rest of `commands.ts`, `cli.ts`, test-runner `package.json`, `continuation.ts`, `live/attempt/session.ts`, `run-attempt-command.ts`, `live-llm/authoring-mode-env.ts` (list it if it still says `project`). Also `apps/extension/src/background/connection/**`, `domain/src/**`, Core, versions, baselines, git (never run mutating git), working docs other than your report.

**Rules:** file tools only for writes (no shell redirects, no `sed -i`). Both repositories are public: write no exploit steps or descriptions of past weaknesses.

**Acceptance (quote each command and its output):**
- `node scripts/structure-audit.mjs` -> 0 violations, engine-entry rule at zero;
- `node --test scripts/lab/live-guards/tests/*.test.mjs` (or the narrower files you touched) -> pass;
- test-runner: `tsc -p packages/test-runner/tsconfig.json --noEmit` -> no errors in your files (domain dist may be unbuilt; another worker fixes `domain:build`; list unrelated errors), and your new tests run (`node --test` on the built file, or describe why they could not run);
- the extension's e2e `tsc` -> no errors in the two specs.

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/phase-b2/d2-lab-and-e2e.md`. End with the return contract.
