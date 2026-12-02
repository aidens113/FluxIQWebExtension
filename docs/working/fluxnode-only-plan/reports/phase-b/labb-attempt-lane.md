# LabB: attempt lane off removed Core routes (t1114 phase B)

## Outcome
Done for my paths. The brief's `run-attempt-command.ts` is `src/attempt-lane/live/run-attempt-command.ts`. `offline-trial-experiment/cli.ts` was already clean except one comment.

## What changed and why
- `attempt-lane/preflight/permission-probe.ts`: the probe's meaning is unchanged (denied start permission leaves no lasting act). It now connects `connectPanelSessionSdk(session.control)` and snapshots `listRuns` before sending. After the denial it requires exactly one new FluxNode run, reads `getRun(runId).state === "running"` as `wasActiveWhenCancelled`, and calls `sdk.stop(runId, ...)`. This replaces `cancel-flow-bootstrap` and the new-Flow count. The artifact gains `runState`.
- `attempt-lane/preflight/site-challenge/prove-site-challenge.ts`: same pattern. Every run that began after Send is stopped with `sdk.stop`, best effort as before. The `cancel-flow-bootstrap` call is gone.
- `attempt-lane/preflight/scripted-session.ts`: drops `--authoring-mode answer-first` from the Core args.
- `attempt-lane/live/run-attempt-command.ts`: the scripted side drops `--authoring-mode`. The live side filters `--authoring-mode VALUE` out of `argv`, because the held `commands.ts` still requires the flag and `argv` would pass it to Core (`withoutAuthoringMode`). The dry-run JSON no longer reports `authoringMode`, and `recordedModelSide` is no longer given it.
- `recorded-attempt-replay/model-side.ts`: the `authoringMode` input and `--authoring-mode` arg are removed.
- `offline-trial-experiment/cli.ts`: one comment reworded, so the removed-name grep is clean.
- No candidate start-hook values existed in my files. `environment.ts:162,186` is worker A's.
- `attempt-lane/tests/lab-attempt-command.test.ts` is left unchanged. It tests `parseLabCommand` in the held `commands.ts`, which still requires `--authoring-mode answer-first` and returns `authoringMode`. Editing the test now would fail against it.

## Commands run and observed results
- `npx tsc -p tsconfig.json --noEmit` (test-runner): 215 `error TS` lines in total. In my paths: none in `attempt-lane/preflight/**`, `attempt-lane/live/run-attempt-command.ts`, `recorded-attempt-replay/model-side.ts` or `offline-trial-experiment/cli.ts`. The only matches under `recorded-attempt-replay/` are other files (read-oracle, read-parity) failing on the unbuilt `@fluxiq-web-extension/domain/node` (environmental).
- esbuild (with workspace packages aliased to sources) + node: `save-probe.test` bundled and ran, `# tests 2 # pass 2 # fail 0`.
  - `preflight/tests/{evidence, probe-graph}.test` and `attempt-lane/tests/lab-attempt-command.test` could not run. Their bundles pull in `live-llm`, `environment.ts` and `readiness.ts` (worker A's, still importing removed Core exports), plus an unbuilt `domain/dist` and native/playwright modules. I stubbed those and the runs still failed on `playwright-core` and a missing native bindings file. These tests don't touch my edits.
- `node scripts/structure-audit.mjs`: `9 violation(s) across 5 rule(s)`. None in my paths: they are `docs-links` in `b12-keys-iam-cli.md`, `failure-as-empty` and `naming` in `demo-workspace/`, `imports` in held `commands.ts`, and `restricted-references` in `existing-fluxiq-control.ts:315` (not mine).
- Removed-route grep (`cancel-flow-bootstrap|candidate-trial|AUTHORING_MODE|CANDIDATE_START_HOOK|get-candidate-trial-readiness|generate-flow-bootstrap-adaptation|run-runtime-session|start-runtime-session|review-flow-adaptation`) over `live/run-attempt-command.ts`, `preflight/`, `offline-trial-experiment/cli.ts` and `recorded-attempt-replay/model-side.ts`: no output after the comment fix. (It matched the one comment before the fix.)

## Not verified
- No live or scripted browser run of either probe. `sdk.stop`, `listRuns` and `getRun` were not exercised against a real Core.
- That the chat's task becomes exactly one new FluxNode run by the time the denial is read. If the run starts late, the probe throws `preflight_permission_task_flow_unproved`.
- That a denied permission leaves the run `running` or `waiting_for_person`. I record the state before Stop rather than assuming it.
- `lab-attempt-command.test.ts`, `evidence.test` and `probe-graph.test` were not run.

## Open questions or lines the lead must change in held files
- `src/commands.ts:234-250` and `:262-263,:286`: remove `LAB_AUTHORING_MODE_FLAG` / `labAuthorsAnswerFirst`, the `authoringMode` field (`:40`), and `--authoring-mode answer-first` from the usage text (`:195`). Once done, `lab-attempt-command.test.ts` (11 lines mention `--authoring-mode` or `authoringMode`) must drop the flag and the `/--authoring-mode answer-first/` assertions at `:48,49`. `withoutAuthoringMode` in `run-attempt-command.ts` can then be deleted.
- `src/cli.ts:172-173`: `assertLabModelResetOnlyApplies({ authoringMode: live?.coreAuthoringMode })` and the candidate comment go with worker A's removal of authoring mode in `live-llm/`.
- Session code in the held `attempt-lane/live/attempt/session.ts` and `continuation.ts` is as D2a-2 follow-up 1 describes (not touched here).
