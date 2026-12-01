# LabC: panel UI suites on the FluxNode run calls (t1114 phase B)

## Outcome
Done for the owned paths. No browser was run, as briefed.

## What changed and why
- New `demo-workspace/fluxnode-run-calls.ts` (+ `tests/fluxnode-run-calls.test.ts`, exported from the barrel): pure helpers for the calls the panel makes now. `panelRunCall(method, url)` classifies `POST /api/fluxnode/v1/runs` (start), `GET runs/{id}`, `runs/{id}/events`, `runs/{id}/evidence`, `POST runs/{id}/control` and `runs/{id}/stop`. `isPanelRunStart`, `panelRunPath`, `panelRunStateOf` (reads the run state body: `state`, `achieved` = success) and `startRequestsModelRun` (a start is provider-free only with `options.budgetUsd: 0`, which is what the panel's "No LLM intervention" run sends; unreadable body counts as a model run).
- `demo-workspace/panel-run.ts`: `waitForPanelRunResponse` now waits for the run start, not for `run-runtime-session`. New `waitForPanelRunEnding` polls `GET runs/{id}` through the panel page's cookie session until the run has ended (the start answers `running` at once). `runDemoFlowFromPanel` reads the start body as a run state, waits for the ending, and maps `achieved` to `"succeeded"` so its three callers keep their meaning; the diagnostic carries `fluxNodeState` and the run's message.
- `demo-workspace/diagnosis-ui.ts`: `runDiagnosisFromPanel` reads `runId` and `state` from the start body; the caller still reads the ending from Core's run detail as before.
- `ui-e2e/topology.ts`: provider-free lane blocks a `POST /api/fluxnode/v1/runs` that lets the model take part (counted as `fluxnode-runs:model-run`); the `generate-flow-bootstrap-adaptation` block and the `runIntent` check are gone, with the old `requestsModelRun`.
- `ui-e2e/assertions/runtime-debug.ts`: the refresh watch observes the run start via `isPanelRunStart`.
- `demo-workspace/tests/diagnosis-ui.test.ts`: dropped the test that read the deleted adaptation lanes (`adaptation-lane.ts`, `exploration-adaptation.ts`); comment updated.
- Left as is: `review-flow-adaptation`, `update-flow-settings`, `review-recording-flow-proposal` waits (`ui-e2e/assertions/adaptations.ts`, `demo-llm-create-ui/panel-interaction.ts`, `diagnosis-ui.ts`, `provisioning.ts`). They are not in the panel's removed-endpoint list and Core's panel still serves them.

## Commands run and observed results
- `tsc -p packages/test-runner/tsconfig.json --noEmit`: 209 lines total; in my paths only errors caused by `@fluxiq-web-extension/domain/node` lacking exports (WEB_LLM_*, WEB_PLAN_HANDLE_ISSUE_CODES; stale domain build) and two implicit-any follow-ons in `demo-llm-create-ui/tests/failure-sanitizer.test.ts` (328, 329). None in the files I edited or added. Others are flow-lane/live-llm/recorded-attempt-replay/run-scenario (worker A's and held areas) and `offline-*`.
- esbuild + `node --test`: `fluxnode-run-calls.test` 4/4 pass; `diagnosis-ui.test` 2/2 pass. `ui-e2e/tests/topology.test.ts` and `suite.test.ts` do not bundle: `live-llm/live-llm-run.ts` imports `withSettledBuild` that `flow-lane/index.ts` no longer exports (worker A's unit), so they were not run.
- `node scripts/structure-audit.mjs`: 5 violations, none in my paths (docs-links in b12 report, `commands.ts` import, `existing-fluxiq-control.ts` restricted reference). My first draft tripped `failure-as-empty` and a `panel-` prefix rule; fixed (file renamed `fluxnode-run-calls.ts`, no swallowed catches).
- Removed-route grep over ui-e2e, demo-workspace, demo-llm-create-ui (12 removed endpoints, candidate-trial, authoring-mode, `runtimeSession`, `runIntent`): no matches.

## Not verified
- No browser run. `waitForPanelRunEnding` assumes `page.request.get` with the panel session cookie is accepted by `GET /api/fluxnode/v1/runs/{id}` (SDK uses the `panel-session` credential on the same origin; not exercised).
- Whether the panel's "No LLM intervention" run really posts `budgetUsd: 0` was read from `FlowRunView.tsx`, not observed.
- topology/suite tests blocked as above.

## Open questions or contradictions
- `ui-e2e/assertions/runtime-debug-facts.ts` and `control-waits.ts` still use the old run statuses (`succeeded`/`cancelled`) via `control.getRunDetail`; that client is outside my paths.
- `configureFirstLiveDiagnosisViaUi` keeps its `"adaptation"` run parameter though no adaptation lane remains; harmless, left.
