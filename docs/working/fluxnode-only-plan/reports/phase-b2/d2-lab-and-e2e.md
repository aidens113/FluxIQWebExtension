# Report d2: e2e cancel specs, Lab readers and the audit violation (t1114 phase B2)

## Outcome
Done. All four items landed; one honest limit on item 1 (below).

## What changed and why
1. `apps/extension/e2e/cancellation/tests/cancel-build.spec.ts` and `cancel-run.spec.ts` rewritten. They no longer name any removed Core endpoint or method. The real side panel's Stop now reaches FluxNode's API through the SDK: a build subject (no run named) lists running runs (`GET runs?state=running`) then `POST runs/{id}/stop`; a run subject stops exactly that run without listing. New shared helper `cancellation/tests/support/{stand-in-fluxnode,index}.ts` is a stand-in FluxNode server (gateway socket plus the two paths) with a slow step, a later step and a late result. Each spec keeps what it proved: Stop reaches the run, the later step never starts, a late result is not kept, saved state is unchanged, Stop hides, the ending text shows.
   Limit: Core's own run is not used (its FluxNode test harness is not exported), so Core-side "ends stopped with what it had" is proven only by Core's `fluxnode-runs.test.ts`; the specs say so in their comments. Specs were not run (no browser launched, as briefed).
2. `flow-lane/persisted-flow-run.ts` `persistedFlowRunOutcomeOf` now reads `attempts[].flowRuns[].runDetail` first (the newest, preferring the one whose `sessionRunId` is the attempt's), and falls back to `attempts[].runDetail`, then `trail`, as before. A Flow run with no action attempts falls back too. Tests added beside it (`flow-lane/tests/persisted-flow-run.test.ts`, 2 tests; `tests/support/evidence.ts` gained a `flowRuns` option).
3. `scripts/lab/live-guards/live-launch.mjs`: default authoring mode constant and header comment now `answer-first`. Tests that pinned `project` as the default updated (`live-launch.test.mjs`, `admit-live-run.test.mjs`); tests naming modes explicitly (`rules.test.mjs` etc.) left alone. `live-llm/authoring-mode-env.ts` does not exist in this tree, nothing to list.
4. `packages/test-runner/src/commands.ts` line 4 only:
   - was: `import { parseRecoveryMatrixCommand, type RecoveryMatrixCommand } from "./recovery-matrix/command.js";`
   - now: `import { parseRecoveryMatrixCommand, type RecoveryMatrixCommand } from "./recovery-matrix/index.js";`
   `recovery-matrix/index.ts` already exported `./command.js`, so no change there.

## Commands run and observed results
- `node scripts/structure-audit.mjs` -> `2 violation(s) across 1 rule(s)`: both `[imports]` in `domain/src/runtime/llm-evidence/target/{equivalence,override}.ts` (another worker's files, domain edits were in flight). The `commands.ts` violation is gone; my new helper's statement-packing failure was fixed and no longer reports. Engine-entry rule: not listed.
- `node --test scripts/lab/live-guards/tests/*.test.mjs` -> `# tests 64 # pass 64 # fail 0`.
- `tsc -p packages/test-runner/tsconfig.json --noEmit` -> 153 lines of errors, none in `persisted-flow-run.ts`, `flow-lane/tests/*`, `recovery-matrix`. All unrelated: `domain/dist/index.d.ts` missing extensions (domain unbuilt), `commands.ts(3,...)` missing `live-llm` exports and `cli.ts(16,...)` missing flow-lane exports (t1109's), `webLlmShownPageText` missing from domain. (One of mine, `Array.findLast` not in lib, was found by this run and fixed.)
- New tests: emitted the project with `tsc --outDir <scratch inside the package>` (errors elsewhere do not block emit), then `node --test .../flow-lane/tests/persisted-flow-run.test.js` -> `# tests 17 # pass 17 # fail 0` (includes the 2 new). Scratch dir removed.
- `tsc -p apps/extension/tsconfig.test.json --noEmit` (covers `e2e/**`) -> 9 lines of output, 0 mention `e2e/cancellation`.

## Not verified
- The two Playwright specs have not been run in a browser. In particular, that the stand-in's SDK-parsed responses (list, stopped state) satisfy the SDK's zod schemas, and that the chat shows "Build stopped"/"Run cancelled" from the stand-in's final activity, are unexercised.
- Full `pnpm check`/test sweep not run.

## Open questions or contradictions found
- Whether a build-subject Stop should stop every running run (current panel behaviour via `stopRun` with no runId) is existing product behaviour, which the build spec now encodes.
- If a real-Core variant of these specs is wanted, Core would need to export a FluxNode test lane.
