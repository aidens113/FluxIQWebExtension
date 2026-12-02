# D2b Lab experiments and e2e site-reset (t1114 phase B)

## Outcome

Partial. Every in-process use of Core's build and run engine in my paths is gone (deleted, or reduced to a read-only
reader). Nothing was ported to an SDK FluxNode run: every in-process experiment I found measured only the removed
candidate, project or legacy modes, so D9's "or delete" applied each time (reasons per module below). Deleting them leaves
dangling references in files I may not touch; the exact lines are listed for the lead. Verification numbers are at the end.

## What changed and why, per module

| Module | Verdict | Why |
|---|---|---|
| `apps/extension/e2e/site-reset/**` (62 files) | Deleted | Every spec built through `service.generateFlowBootstrapAdaptation({authoringMode:"project"})` in a hosted in-process service with a scripted provider (`project-build.ts`, `installed-build.ts`). It measured project-mode authoring, the site-reset ledger and judged-change trials of that mode. No FluxNode counterpart exists to port to. |
| `recorded-attempt-replay/product-runtime.ts`, `command.ts`, `capture/**`, `position.ts`, `store-digest.ts` | Deleted | Replayed or captured a recorded bootstrap-adaptation build through an in-process service (`runAutomationStudioRecordedTraceSession`, `generateFlowBootstrapAdaptation`). The offline engine (Core B10) now replays a Flow's recordings. |
| `recorded-attempt-replay` kept | Kept | `admit`, `cursor`, `raw-server`, `read-artifact`, `read-step-logs`, `model-side` (used by `attempt-lane`), `read-parity`, `read-oracle`. `read-parity/source.ts` no longer opens an in-process FluxIQ host: new `read-parity/open-trace-store.ts` opens Core's trace store read-only (pool plus `AutomationStudioProjectGatewayTraceStore`, as `read-oracle/discover.ts` already did). |
| `recorded-attempt-replay/removed-commands.ts` (new) | Entry kept honest | `cli.ts` imports `runRecordedReplayCommand` and `runRecordedCaptureCommand`. They now return `{status:"removed_in_process_build_entry"}` and `{complete:false,...}`, so the command exits 1 and says why. This is the one place that is not stub-free; it exists only because `cli.ts` is t1109's. |
| `offline-trial-experiment/**` | Cut to read-only tools | Deleted: `rebuild/` (rebuilds a candidate through `acceptAutomationStudioFlowBootstrapResult`), `run/offline-trial/` (in-process `FluxIQ.create` host, `AutomationStudioService` whole-trial ports), `run/run-offline-experiment-trial.ts` and its helpers (`runAutomationStudioOfflineCandidateTrial`), `state-rule/**` (`runAutomationStudioOfflineStateTrial`; simulation belongs to Core's offline engine), survey, session, request, tier-1 derivability, the trial CLI. Kept: `oracle/` (judges recorded datasets, used by `read-oracle`), `reads/` and `tier2/` (the changed-read gate over recorded snapshots), `run/fresh-store-copy.ts`. `cli.ts` now serves only `reads`. |
| `recovery-matrix/**` | Deleted except `command.ts` | Hand-authored candidate scripts saved through the bootstrap acceptor, validator and adaptation approve/apply. Pure removed-mode measurement. `recovery-matrix/removed.ts` keeps `recoveryMatrixStatus` and `runRecoveryMatrix` for `cli.ts`; it reports one failed case (`removed_candidate_script_matrix`), exit 1. |
| `demo-llm-create-ui` | Cut | Deleted `build-flow-ui`, `explore-proposal-ui`, `apply-proposal-ui` (panel intercepts of `generate-flow-bootstrap-adaptation`), `adaptation-lifecycle`, `applied-binding`, `exploration-failure-evidence`, `generation-readiness` (gate of the removed door) and their tests, plus `provider-free-commands.test.ts` (reads scripts of removed lanes). Kept limits, Settings form, failure readers, `exactVirtualizedHierarchyObject`. |
| `demo-workspace` | Cut | Deleted `adaptation-lane`, `adaptation-ui`, `adapting-run/`, `bound-exploration`, `creation-lanes`, `exploration-adaptation`, `exploration-checkpoints` (adaptation review/apply and `run-runtime-session` intercepts). Kept preparation, recording, provisioning, diagnosis, `panel-run.ts` (it only observes the panel's own run response). |
| `perturbations/check/**` | Deleted | Drove one committing act through `execute-client-action` with a hand-built session. The fault injectors (`start-run-perturbation`, relay drop, worker stop, etc.) stay: `run-scenario/perturbation-lifecycle.ts` uses them in real runs. |
| `core-action-probe/**` | Kept, flagged | Sends one `web.dom.extract` through `execute-client-action` as a gateway round-trip probe. Its caller is `run-scenario.ts:475` (not mine). It is not a build or run engine entry, but it is a direct act through a door the plan calls removed (item 2). Lead decision with the run-scenario owner: delete the call at `run-scenario.ts:64,475` and then the module, or replace the probe with a FluxNode run's first act. |
| `loop-replay`, `trace-inspection`, `trace-parity`, `extension-chat-check` | Kept | Read-only diagnostics. I grepped them for `FluxIQ.create`, `.service.`, `.programs.` and every engine entry name: none. They import only trace-store and loop-detector functions and types. `extension-chat-check` still posts `append-turn` (`run-chat-check.ts:180`, `revoke-probe.ts:11`) and observes it through `core-recording-proxy`. That is the conversation door the extension itself uses, not a build or run entry, so I left it; the lead should confirm that reading against D9. |

## Lines the lead must change after t1109 (files I may not edit)

- `packages/test-runner/src/cli.ts:2,45-49,62-65` and `commands.ts` (the `recorded-replay` and `recorded-capture` parsers): delete both commands; then delete `recorded-attempt-replay/removed-commands.ts` and its export line in `recorded-attempt-replay/index.ts`.
- `cli.ts:23,105-114` and `commands.ts:4,47,181,195`: delete `recovery-matrix`; then delete `recovery-matrix/` entirely.
- Files that import the names I removed (tsc errors, all new, none in my paths):
  - `src/panel-golden-path/lane.ts:7-12` imports six removed demo-workspace lanes (`runBoundDemoLlmExplorationApplyCheckpoint`, `runBoundDemoLlmExplorationFlow`, `runDemoLlmExplorationAdaptationApply/Proposal/Validation`, `runDemoLlmExplorationCheckpoint`). The whole panel-golden-path lane drives the removed adaptation flow: delete it.
  - `src/demo-llm-exploration-adaptation.ts:6` (`TargetProposalStructure`), `src/tests/demo-workspace.test.ts:6` (`boundExplorationRunStages`, `explorationFlowName`, `resolveExplorationFlowNameForRecovery`). The root `src/demo-llm-{creation,adaptation*,exploration-*}.ts` and their `src/tests/*` belong to the same removed adaptation lanes and should go with them, plus `scripts/run-demo-llm-creation*.mjs`, the `demo:llm:*` entries in the root `package.json`, and the `./demo-llm-*` exports in `packages/test-runner/package.json`.
- `apps/extension/e2e/content/tests/part-run/tests/{left-behind,part-run,pinned-calls}-job-board.spec.ts` import `projectBuild`, `startInstalledBuild`, `bindScriptedProvider`, etc. from the deleted `site-reset`. They are the same in-process project builds: delete them. `content/tests/created-identity/tests/site-reset-subject.spec.ts` imports Core's `runtime/flow-authoring/bootstrap/site-reset` modules: check whether those exist.
- `.structure-baseline.json` and `scripts/structure-audit/config.mjs:338` (names `offline-trial-experiment/`): re-baseline with `pnpm structure:baseline` after the above.
- `docs/architecture/testing-facility.md:766,3116` describe `lab recovery-matrix`; the site-reset and recorded-replay sections need the same edit.
- `apps/extension/e2e/playwright.config.ts:4` comment mentions "site-reset specs"; harmless.

## Commands run and observed results

See the "Verification" section below.

## Not verified

- No test was run on the SDK path: nothing was ported, so no new provider-free tests were written. The behaviours that remain have their existing tests.
- Whole-tree `tsc` has 89 baseline errors in this checkout that are environmental (the `domain` and `browser-host` workspace packages are not built, so `@fluxiq-web-extension/domain/node` and `browser-host` do not resolve). I could not make them clean.
- I did not run the remaining node:test files that import `@fluxiq-web-extension/domain/node` for the same reason.

## Open questions or contradictions

- Brief item 1 asks to port where "the experiment still measures something the product has". I found none: candidate trials, tier-1 corrections, the recovery matrix and the in-process site-reset specs all exercise the removed modes. The one thing worth keeping is "does the saved Flow's recovery ladder hold under a fault", which the offline engine over a Flow's recordings now owns. If the lead wants that kept as a Lab experiment, it needs a fresh brief against the SDK and Core's offline engine.
- `core-action-probe` and `extension-chat-check`'s `append-turn` use: see the table. The lead's reading of D9 decides.

## Verification

- `pnpm --filter @fluxiq-web-extension/test-runner exec tsc -p tsconfig.json --noEmit`: baseline before my edits 89 errors; after 81. In my paths: none besides the environmental `@fluxiq-web-extension/domain/node` and `browser-host` unresolved-module errors that were already there (plus their implicit-any knock-ons). New errors from my deletions, all in files I may not edit: `src/demo-llm-exploration-adaptation.ts:6`, `src/panel-golden-path/lane.ts:7-12` (six), `src/tests/demo-workspace.test.ts:6` (three). Pre-existing and not mine: `flow-lane/creation/candidate-outcome.ts:39`, `flow-lane/creation/chat/tests/build-from-chat.test.ts:4`, `fluxnode-host-proof/engine.ts:65`. The `cli.ts` type errors my first stubs caused are fixed.
- Tests: there is no vitest in this package; tests are `node --test` over built `dist`. A full `pnpm build` was not possible (workspace and Core dists absent here), so I emitted to a temporary directory and ran the tests under my paths: 79 tests, 43 pass, 36 fail, all 36 with `ERR_MODULE_NOT_FOUND` for `@fluxiq-web-extension/domain`, `test-contracts`, `test-evidence` or Core's `fluxiq/dist/...` (not built in this tree). No assertion failure was seen; the temporary directory was removed.
- `node scripts/structure-audit.mjs`: 3 violations, none new from my changes in substance: two are in `apps/extension/src/background/panel/fluxnode-run/` (not mine); one is `packages/test-runner/src/commands.ts` importing `./recovery-matrix/command.js` instead of the barrel (t1109's file; the import was already there, and `recovery-matrix/index.ts` still exports `command.js`, so the lead's cleanup removes it).
