# D2a-2: Lab flow lanes on FluxNode runs (t1114 phase B)

## Outcome

Partial. Within my paths, all four items are done:

- The Lab's judges now read a FluxNode run's evidence.
- Clone mode imports through `importFlow`.
- The direct build, review and candidate path is deleted, along with the runtime-session replay and the proposal-applying repair lane.
- The core-action probe stays, because it is a host probe.

The acceptance grep finds none of the four routes in my paths. Partial for three reasons:

1. **The package does not type-check as a whole yet.** About 15 files outside my paths still import what I removed. Some are held by t1109; others belong to no one in this brief (live-llm, saved-flow-replay, run-manifest, run-evaluation tests, offline-trial-experiment, lane-rules). The exact lines are listed below.
2. **`runLabFluxNodeAttempts` is not wired in yet.** It replaces the deleted build and repair lanes, but the code that would call it (`commands.ts`, `attempt-lane/**`, `run-scenario.ts`) is held or unowned.
3. **Core has no "run this Flow" request.** `flow: { flowId }` is not in Core's contracts or SDK in the sibling tree, so a Flow that is not a FluxNode's cannot be run. The Lab refuses such a Flow in words, in exactly one place.

## What changed and why

### The one door: `flow-lane/fluxnode-run/` (new files)
- `run-lab-flow-target.ts`: `runLabFlowTarget(sdk, {name, projectId, flowId}, {inputs, signal, onRunIdentified})`.
  - It starts the run with `startRun({name, inputs, context: {home: {projectId}, flowId}})`, follows it to `ended`, then reads `getRunEvidence`.
  - The SDK's `run` and `stream` cannot carry `context`, so `startRun` plus `follow` is the only way to run by name and bound to a Flow.
  - On abort it sends Stop and throws with `details.bounded: "abort"`. If Stop is refused, the refusal goes into `stopRefused`; it is never dropped.
  - A stream that closes before `ended` is reported as a fault.
  - Nothing caps the run.
- `flow-run-target.ts`: `labFlowRunTarget(flow)` reads `metadata.fluxNode.name`. This is where the gap lives: a Flow that is not a FluxNode's, or that belongs to a pipeline, is refused with `details.gap: "fluxnode.run_flow_by_id"`.
- `read-flow-run-target.ts`: reads the Flow with `get-flow`, checks that the project and Flow match, and returns the target.
- `execute-lab-flow-run.ts`: `executeLabFlowRun(sdk, {target, actionTypes, candidateOrder, ...})` returns a `PersistedFlowRunOutcome`. It replaces `executeRecordedFlowRun`.
- `evidence-types.ts`: `LabRunEvidence = Awaited<ReturnType<FluxIQ["getRunEvidence"]>>`. test-runner cannot depend on `@fluxiq/contracts` (its `package.json` is held), so the type comes from the SDK.

### Item 1: judges read evidence (`flow-lane/persisted-flow-run.ts`, `harness-recovery.ts`, `run-datasets.ts`, new `trail-actions.ts`)
- `persistedFlowRunOutcomeOf(evidence, {actionTypes, candidateOrder})` reads the attempt that the result names.
- **Actions:** taken from the session's `runDetail.actionAttempts`, through the unchanged per-attempt readers: failure, retry rung, readiness, target resolution, skip, state routing, bypass and extraction.
  - If the session kept no action records (an answer-first replay), the actions come from the attempt's `trail` instead (`trailActionsOf`): type from `did`, status from `framework.status` or `skipped`, failure from `framework.failure`.
  - If neither exists, the run is refused with Core's gap words. It is never read as an empty success.
- **Status:** comes from the FluxNode ending. Only `achieved` counts as succeeded; `stopped` is `cancelled`; `budget_out` and `waiting_for_person` are `failed`.
- **resultVerification:** the session's if it kept one, otherwise the run's `verdict.label`.
- **Recovery:** `harnessRecoveryOf(runDetail, parse)` replaces the second control read. It uses the control client's own parser, now exported as `parseExistingRunDetail`, and only calls it when a recovery was recorded.
- **Datasets:** `evidenceRunDatasets` reads every row from the evidence and checks the count against Core's.
- **New `fluxNode` member** on the outcome: run id, status, route (a repair inside the run shows here as `run_flow_then_repair`), path, `modelCalls`, `usd`, `actionsFrom`, `verdict`, `offline` and `gaps`.
- **Removed:** the read-back wait (`terminal-run-wait.ts`), `PersistedFlowRunControl`, `persistedFlowLlmRunFields` and `unsettled`. The `ended` event replaces the wait.
- **Kept for now:** `PersistedFlowLlmExecution` and `liveFlowAdaptationModeOf`, documented as kept only for `live-llm/`.
- **Other evidence readers:**
  - `existing-flow-run.ts` keeps its exported signature and connects the SDK over the control's panel session; a test can pass `bounds.sdk`. It refuses a run that did not achieve, or that has an unrecovered failure. Expected actions are judged by `assertFlowActions` over `outcome.actions`. Cancellation is confirmed with `stop` plus `getRun`. It returns `detail`, `actions` and `events` parsed from the evidence, plus `fluxNodeRunId` and `outcome`.
  - `creation/answer/`: `readStoredRows(run: LabRunEvidence)` reads the evidence's datasets. `judgeAttemptAnswer` takes `run?` instead of `build?`. `liveAnswerStage` no longer takes `control`, `projectId`, `domainId` or `bounds`.
- **Control client (`existing-fluxiq-control.ts`):** the seven engine-door methods are deleted: `generateFlowBootstrapAdaptation`, `approve`/`apply`/`reject`/`revertFlowAdaptation`, `startPersistedFlow` and `runPersistedFlow`. So are `FlowBootstrapGenerationEnvelope` and `recordProviderFailuresTo`, whose only recorder was the direct build. It now exports `parseExistingRunDetail`, `parseExistingRunActions` and `parseExistingRunEvents`, and imports `skipped-attempt.js` directly so there is no import cycle through the barrel.

### Item 2: clone mode (`isolated-flow-importer.ts`)
- `importExportedFlowIntoIsolatedDestination(sdk, {flow, destinationProjectId, name?})` calls `importFlow(flow, {home, replace: false})`.
- It refuses an export with no saved steps, and an import that:
  - lands outside the destination;
  - finds the name already registered there (`created: false`);
  - reuses the source Flow id;
  - comes back with a `stepsDigest` different from the export's.
- The result carries `name`, `specHash`, `stepsDigest`, `sourceFlowId` and `attested`.
- `createRunOwnedCloneProject` stays. `createRunOwnedCloneFlowId` and the ClonePackage import are deleted, because Core assigns the Flow id.

### Item 3: deletions (39 files) and their consumers in my paths
- **Deleted:**
  - `creation/{build-proposal, review-proposal, candidate-outcome, blank-flow, lane, candidate-draft, snapshot}.ts`;
  - `creation/chat/{build-from-chat, build-deadline, chat-record}.ts`;
  - `replay/` (the provider-free replay through runtime-session);
  - `repair/{apply-repair, prove-repair, replay-repair, run-repair-lane}.ts`, which approved and applied proposals through `review-flow-adaptation`;
  - `terminal-run-wait.ts`;
  - all of their tests and test helpers.
- **Kept in `repair/`:** `failed-judgement`, `lane-failure` (now owns the `LiveRepairLaneFailure` type) and `lane-summary`.
- **Chat stage:** `creation/chat/chat-fluxnode-run.ts` (`followChatFluxNodeRun`) types the message, finds the FluxNode run that began after Send (`listRuns`), follows it to `ended` and reads its evidence.
- **Chat-build prover:** `extension-chat-check/prove/chat-build.ts` now proves that a chat message becomes a FluxNode run. With no model key, that run must end `waiting_for_person`, `waitingReason: "setup"`, with words, and no result. The legacy create-here and "key is locked" checks are gone; they contradicted the 2026-11-14 rule that a connected client has model access.
- **Small fixes:** `creation/permission-point.ts` defines its own question type. `run-flow-lane.ts` was already retired (it refuses), so `FlowLaneControl = RecordingProposalControl`.

### Item 4: `core-action-probe/`
Kept, with a header note. `execute-client-action` sends one host command through the gateway: no Flow, no model, no build, run or repair. It is the recorder's raw-act route approved in D7, a probe of the host transport and not an engine door. `http-control`'s `executeClientAction` stays for it.

## Commands run and observed results
- `npx tsc -p tsconfig.json --noEmit` (test-runner): exit 2, 117 lines. In my paths, the only errors are the pre-existing unbuilt `@fluxiq-web-extension/domain/node` imports and their implicit-any knock-ons (`publishable-step-value.ts`, `creation/authored-nodes.ts`, `creation/secrets.ts`, `declared-secrets.ts`, `declared-uploads.ts` and two tests). The errors in other files are listed under "Lines the lead must change".
- Tests: the package's `pnpm test` needs a full `tsc` build, which fails on others' files. Instead I bundled each test with esbuild (`domain/node_modules/esbuild`, with workspace packages resolved to their sources) into `test-runner/node_modules/.cache/d2a2-*` (removed afterwards) and ran `node --test`.
  - All `*.test.ts` under flow-lane, http-control, core-action-probe and extension-chat-check, plus `src/tests/{existing-flow-run, existing-fluxiq-control, isolated-flow-importer}.test.ts`: 79 of 81 bundled. The run printed `# tests 484`, `# pass 473`, `# fail 10`.
  - All 10 failures were `Scenario Lab build is missing` or `Cannot find module .../apps/scenario-lab/dist/server.js`.
  - After `pnpm run build` in `apps/scenario-lab` (build-cache: `scenario-lab:build` stored 1133 files), the affected files reran: `judgement.test` printed `# tests 8 # pass 8 # fail 0` (bundled at the same depth as `dist/`, because it locates the repository from its own path), and `declared-uploads` plus `reset-scenario-lab` printed `# tests 22 # pass 22 # fail 0`.
  - Of my new tests, `persisted-flow-run.test` first had 1 failure, mine: the fixture summary lacked fields the parser needs. After the fix it printed `# tests 15 # pass 15`. `run-lab-flow-target`, `existing-flow-run`, `isolated-flow-importer` and `chat-build` passed inside the full run.
  - 2 tests do not bundle, because non-owned modules they pull in import removed names: `creation/recorded-evidence/demonstration/tests/options.test.ts` (via `live-llm` and `withSettledBuild`) and `extension-chat-check/tests/realistic-scenario-guard.test.ts` (via `withSettledBuild` and `run-scenario/clone-target` / `createRunOwnedCloneFlowId`).
- `node scripts/structure-audit.mjs`: the first run had 18 FAILs, 14 of them mine (`as never`, failure-as-empty, deep imports past the `fluxnode-run` barrel, statement packing, two swallowed `stop` failures). All 14 are fixed. The rerun printed `structure-audit: 4 violation(s) across 2 rule(s)`, none in my files: 3 `docs-links` in `b12-keys-iam-cli.md` and 1 `imports` in `src/commands.ts` (held).
- `grep -rnaE "generate-flow-bootstrap-adaptation|run-runtime-session|start-runtime-session|review-flow-adaptation"` over my paths (including `existing-fluxiq-control/` and my three `src/tests` files): no output, exit 1.

## Not verified
- No live run, Lab run, browser, provider, panel or real Core. Every SDK and evidence path is tested against stand-ins.
- That `attempts[].runDetail` in the evidence is exactly `get-flow-run-detail`'s `runDetail` (Core's `getFlowRunDetail`). I read Core's code; no real Core was run.
- That a web answer-first replay's `trail` steps carry `framework.status` and `failure` in the shape `trailActionsOf` reads. B13 says the trail is empty in the library lane and expected on the web; neither is exercised.
- That the panel session's cookie and origin pass the FluxNode mount for `startRun`, `follow`, `getRunEvidence`, `importFlow` and `listRuns`. The apps/web IAM rows for `runEvidence` and `flowImport` are still B13's open item 1.
- `chat-fluxnode-run`'s assumption that the chat's run is the newest run after Send that was not there before. If another run starts in the same window, it could be picked by mistake.

## Open questions or contradictions found
Gaps where the evidence or SDK lacks something a check needs. Each check is kept; the gap is named.

1. **No `flow: { flowId }` run request** in Core's contracts or SDK. Existing mode, the recording lane and saved-Flow replay can only run a Flow that is a FluxNode's (`metadata.fluxNode.name`). One line in `flow-run-target.ts` changes once Core adds the request.
2. **SDK `run` and `stream` take no `context`** (`home`, `flowId`). That is why the Lab uses `startRun` plus `follow`, which answers no `check`, `transform` or `person_needed` event. A Lab FluxNode with a program-side `check` run by name would wait. `runLabFluxNodeAttempts` (D2a) uses `run`, so it is unaffected.
3. **Trail steps carry no node id, retry rung, readiness or target resolution.** For an answer-first replay, `assertFlowActions` matches only where Core's `did` equals the expected action word. Recovery attribution reads every trail step as the Flow's own step, with no rung. Needed: `nodeId` and `actionType` (the output dispatched) on each trail step, or action records on the replay's session.
4. **An evidence dataset carries no stored schema**, only `schemaDigest` inside `summary`. Null is restored for a field another row has; a field no row has cannot be restored. Needed: the schema's field ids on `FluxNodeEvidenceDataset`.
5. **Recovery on a session-less attempt** reads `attempted: false`. The repair is visible only as `outcome.fluxNode.route`. `RunHarnessRecovery` has no FluxNode-route field, so the test-contracts owner decides whether it should gain one.
6. **`readFlowState`** (Flow revision and digest read) was in the deleted `repair/apply-repair.ts`, and `saved-flow-replay/replay-saved-flow.ts:23` imports it. Restore it from HEAD into its own file if the replay port keeps it.
7. **`run-flow-lane.ts`** keeps many unused imports from before its retirement. I left them alone, since they are not mine to clean beyond the run door.

## Lines the lead must change (held by t1109, or outside both lists)
- `src/run-scenario.ts`:
  - `:54`: drop `CreatedFlowLaneEvidence`, `createdFlowLaneSnapshot`, `runLiveRepairLane`, `runCreatedFlowLane`, `LiveRepairLaneInput` and `ProveLiveRepairControl`. Run the created-Flow lane with `runLabFluxNodeAttempts(await connectPanelSessionSdk(control), labFluxNode({...}), {attempts})` and judge with `persistedFlowRunOutcomeOf(await sdk.getRunEvidence(attempt.runId))` and `judgeAttemptAnswer({..., run: evidence})`.
  - `:258`: delete `recordProviderFailuresTo` (and the provider-failure log at `:158` and `:755` if nothing else records to it).
  - `:364`: the repair lane goes. A repair is attempt 2 or later with route `run_flow_then_repair`, proven by the next attempt's continuation.
  - `:383` and `:401`: unchanged signature, but `executeExistingPersistedFlow` now refuses Flows that are not a FluxNode's.
  - `:434`: `recordFailedJudgement(seen => runCreatedFlowLane(...))` becomes the FluxNode series.
  - `:446`: `liveAnswerStage({...})` no longer takes `control`, `projectId`, `domainId` or `bounds`.
- `src/run-scenario/chat-build/chat-entry.ts:14`: `CreatedFlowLaneEntry` is gone. Use `CreatedFlowChat` and `followChatFluxNodeRun`.
- `src/run-scenario/clone-target/import-clone-destination.ts:6` and `:51`, and its test at `:86`:
  1. On the source: `exportFlow(name)` through `connectLabSdk({url: source, credential})`.
  2. `createRunOwnedCloneProject` (unchanged).
  3. `importExportedFlowIntoIsolatedDestination(destSdk, {flow, destinationProjectId})`.
  4. Run by name with `context.home`: `readLabFlowRunTarget`, then `executeLabFlowRun`.
  The result has no `contentHash`; use `stepsDigest`.
- `src/attempt-lane/preflight/run.ts:4` and `:32`: `buildCreatedFlowFromChat(control, panel, {...})` becomes `followChatFluxNodeRun(await connectPanelSessionSdk(control), {panelInput, type, shows}, {instruction})`.
- `src/commands.ts` and `src/attempt-lane/**`: wire `lab attempt --attempts N` to `runLabFluxNodeAttempts` (D2a's open item).
- `src/lane-rules/permission-stop.ts:1`: `CreatedFlowLanePermissionStop` is gone. Use `CreatedFlowPermissionStop`.
- `src/live-llm/{build-usage.ts:7, live-llm-run.ts:14}` and their tests (`build-usage`, `call-rows`, `canonical-judge-spend`, `live-llm-run`): `CreatedFlowBuild`, `CreatedFlowBuildStep`, `CreatedFlowBuildLlm`, `CreatedFlowSettledBuild`, `withSettledBuild` and `settledBuildOf` are gone. Read spend from `outcome.fluxNode` (`modelCalls`, `usd`) or the evidence's `attempts[].spend`.
- `src/saved-flow-replay/run-flow.ts:1` and `:12`, plus its test at `:4`: `executeProviderFreeReplayRun(control, ...)` becomes `executeLabFlowRun(sdk, {target: await readLabFlowRunTarget(control, scope), ...})`, then check `outcome.fluxNode.modelCalls === 0`. Also `replay-saved-flow.ts:23` (`readFlowState`, open question 6).
- `src/run-manifest/create-run-manifest.ts:120-121`: `IsolatedCloneImportResult.contentHash` becomes `stepsDigest`.
- Add `fluxNode` to the outcome fixtures in `src/offline-trial-experiment/oracle/oracle-verdict.ts:27`, `src/run-evaluation/permission-stop/tests/permission-stop.test.ts:12` and `src/run-evaluation/tests/single-run-evaluation.test.ts:93,146`.
- `src/tests/clone-pipeline.test.ts:6,38`: tests `clone-source-exporter` plus the old importer. It moves with clone mode to `exportFlow` and `importFlow`.
- Not caused by this lane: `fluxnode-host-proof/{engine.ts:65, proof-launcher.ts:1}` and the `@fluxiq-web-extension/domain/node` and `browser-host` build errors.

## Follow-up (2026-12-01): wider ownership, and Core's `flow: {flowId}`

### Outcome
Partial. The `flow: {flowId}` gap is closed, and every mechanical caller is fixed: clone mode end to end, the permission-stop rule, the run manifest, the outcome fixtures, saved-Flow replay, the preflight chat stage, and the provider-failure recorder. Three pieces are not done, and I stopped rather than ship half of them:
1. **The created-Flow lane in `run-scenario.ts`** (`:54` imports, the lane at about `:424-472`), plus `run-scenario/chat-build/chat-entry.ts`.
2. **The `live-llm/` build and repair settlement:** `live-llm-run.ts`, `build-usage.ts`, and the tests `build-usage`, `call-rows`, `canonical-judge-spend` and `live-llm-run`.
3. **Wiring `lab attempt` to `runLabFluxNodeAttempts`, and the `testing-facility.md` update.**

Item 1 needs item 2: the old lane's build, repair and settlement hooks are what `live-llm` provides. A correct port is one unit: a FluxNode created-Flow lane that runs the task through `followChatFluxNodeRun` or `runLabFluxNodeAttempts`, judges with `persistedFlowRunOutcomeOf`, `judgeCreatedFlowDataset`, `judgeAttemptAnswer` (`run:`) and the oracles, and writes a new `flow-lane.json` snapshot. It also needs `live-llm` to settle one FluxNode run from its evidence (`cost`, `attempts[].spend`, the Flow purse via `get-flow-spend`) in place of `settleBuild`, `settleRepair`, `buildAuthorizer` and `repairAuthorizer`. `chatBuildAuthorizer`, which installs the run's key, stays. I didn't start that rewrite, so nothing in it is half-edited.

### What changed
- **`flow-run-target.ts`.** The `fluxnode.run_flow_by_id` gap is gone. `LabFlowRunTarget` is now `{projectId, flowId, start?}`.
  - `runLabFlowTarget` calls `sdk.startFlowRun(flowId, projectId, {inputs, start?})`; `LabFlowRunSdk` is `startFlowRun | follow | stop | getRunEvidence`.
  - `read-flow-run-target.ts` (the metadata reader) is deleted.
  - `existing-flow-run.ts` runs any existing Flow as itself.
  - The B13 SDK changes are not used yet: `follow` still answers no events, and `run`/`stream` don't carry context.
- **Clone mode, end to end.**
  - `run-scenario/clone-target/export-run-clone-package.ts` still exports the clone package. The package is still what the source hash, the dependency verdict and the source-unchanged check use. It now also exports the source FluxNode's Flow with `sdk.exportFlow(name)`, over a source panel session. `name` comes from the source Flow's `metadata.fluxNode.name`.
  - A source Flow that is no FluxNode's is refused, `details.gap: "fluxnode.export_flow_by_id"`, because Core exports by FluxNode name only. An export of a different Flow id is refused too.
  - `import-clone-destination.ts` checks the node definitions, creates the run-owned project, then calls `importExportedFlowIntoIsolatedDestination` through the destination's panel session. `snapshots/clone-import.json` now carries `name`, `specHash`, `stepsDigest` and `sourceFlowId`.
  - `run-scenario.ts` passes `cloneState.fluxNodeExport`. `CloneRunState` gains `fluxNodeExport`. The manifest's `destinationContentHash` is now the clone's `stepsDigest`, because Core assigns the Flow id and the steps are the clone's identity.
- **`run-scenario.ts`:** `recordProviderFailuresTo`, the provider-failure log and its sidecar write are removed; nothing records to them since the direct build went.
- **`lane-rules/permission-stop.ts`:** now built on `CreatedFlowPermissionStop`.
- **Outcome fixtures:** `fluxNode` added in `oracle-verdict.ts` (a datasets-only verdict, which says in its gaps that no run was read), `permission-stop.test.ts` and `single-run-evaluation.test.ts` (two places).
- **`saved-flow-replay/run-flow.ts`:** `runProviderFreeReplayFlow(session, ...)` is now `executeLabFlowRun` with `startFlowRun`. Model calls are Core's own count (`outcome.fluxNode.modelCalls`).
- **`readFlowState`:** a reads-only Flow-document hash, restored as `flow-lane/flow-state/read-flow-state.ts` with a barrel. It got its own directory because `flow-lane/` had hit the 25-file limit.
- **`attempt-lane/preflight/run.ts`:** the `chat_start` stage follows the FluxNode run the chat starts. It passes when the run ended and has a Flow.
- **Tests updated:** `run-lab-flow-target`, `existing-flow-run`, `import-clone-destination` (rewritten against a stand-in `importFlow`), `clone-pipeline` (export plus `importFlow`), and `saved-flow-replay/run-flow`.
- **Route-name samples in tests changed:** `facility-failure` now uses `/api/fluxnode/v1/runs` (it fits `FACILITY_FAILURE_ENDPOINT_PATTERN`), the `provider-failure` tests use the route sample `"fluxnode-runs"`, and `clone-source-exporter`'s forbidden list drops `run-runtime-session` and adds `runs`.

### Commands run and observed results
- `npx tsc -p tsconfig.json --noEmit` (test-runner), run before the `flow-state` move (the run after it is noted at the end): errors outside the environmental unbuilt `domain/node` and `browser-host` dists, and outside held files, are only these:
  - the created-lane and live-llm unit: `run-scenario.ts:54` and `:445`, `run-scenario/chat-build/chat-entry.ts:14`, `live-llm/{build-usage.ts:7, live-llm-run.ts:14}` and the four live-llm tests;
  - `fluxnode-host-proof/engine.ts:65`, not this lane's.
  - `preflight/run.ts:4` and `export-run-clone-package.ts:60` were listed too; both are fixed since. I did not build domain or browser-host.
- esbuild plus `node --test` over the files this round touched (fluxnode-run, clone-target, saved-flow-replay, facility-failure, provider-failure, run-evaluation, the offline-trial oracle, `src/tests/{existing-flow-run, existing-fluxiq-control, isolated-flow-importer, clone-pipeline, clone-source-exporter}`, persisted-flow-run, lane-observation):
  - 35 bundled. The run printed `# tests 214`, `# pass 212`, `# fail 2`.
  - Both failures were the bundle-depth Scenario Lab path in `oracle-verdict.test`. Rebundled at `dist` depth: `# tests 2 # pass 2 # fail 0`.
  - 8 test files don't bundle because they import through `live-llm` or `run-scenario.ts`: `saved-flow-replay/{provider/tests/free-accounting, provider/tests/key-preservation, tests/provider-absence, receipt-error, replay-browser, replay-saved-flow, replay-tracing}`, and `run-evaluation/tests/runner-wiring`.
- `tsc` rerun after the `flow-state` move and the preflight and clone fixes: what remains is exactly the created-lane and live-llm unit (`run-scenario.ts:54,445`, `chat-entry.ts:14`, `live-llm/build-usage.ts:7`, `live-llm/live-llm-run.ts:14`, and the four live-llm tests), plus `fluxnode-host-proof/engine.ts:65`.
- `node scripts/structure-audit.mjs`: one new violation of mine appeared (`flow-lane/` had 26 source files) and I fixed it with the `flow-state/` directory. The rerun printed `structure-audit: 4 violation(s) across 2 rule(s)`: 3 `docs-links` in `b12-keys-iam-cli.md` and 1 `imports` in held `commands.ts`. None are mine.
- The legacy-route grep over all of `test-runner/src`, excluding held files, still finds:
  - `live-llm/live-llm-run.ts:215`, a comment that goes with the live-llm rewrite;
  - `demo-llm-create-ui/panel-interaction.ts:54`;
  - `demo-workspace/panel-run.ts:104,121`;
  - `ui-e2e/assertions/adaptations.ts:33`, `ui-e2e/assertions/runtime-debug.ts:32` and `ui-e2e/topology.ts:31,34,37,447`.

### Decision needed: the panel suites
`ui-e2e/**`, `demo-workspace/panel-run.ts` and `demo-llm-create-ui/` don't call Core's engine. They drive Core's own panel in a browser and wait for the panel's network calls to `review-flow-adaptation`, `run-runtime-session` and `generate-flow-bootstrap-adaptation`. The routes go when Core's panel stops calling them, and Core's apps/web is changing those views in its working tree. Deleting the suites now would remove the only end-to-end panel coverage, so I left them. Decide whether they are retired with Core's panel change, or re-pointed at the FluxNode run paths (`/api/fluxnode/v1/runs`) once the panel uses them.

### Lines the lead must change in held files (after t1109)
- `src/commands.ts`: the `lab attempt` command builds `labFluxNode({ name: <task id plus run token>, goal: request.task.instruction, start: scenarioStartUrl(origin, scenario), host: new URL(origin).host, budgetUsd })` and calls `runLabFluxNodeAttempts(await connectPanelSessionSdk(control), node, { attempts })`. It then judges each attempt with `persistedFlowRunOutcomeOf(await sdk.getRunEvidence(attempt.runId))`, plus `judgeAttemptAnswer({ ..., run: evidence })`.
- `src/attempt-lane/continuation.ts`: the continuation proof becomes the series' own `attempt.continuation === "proven"` (same saved `flowId`, `flowVersion` and `stepsDigest`, and `path === "replayed"`), with `attempt.modelCalls` as the count.
- `src/attempt-lane/live/attempt/session.ts`: the attempt's run is found with `followChatFluxNodeRun` (chat entry) or comes from `runLabFluxNodeAttempts`, never the deleted chat build.
- I did not read these three held files, so I can't give exact line numbers in them.

### Not verified
No live, Lab, browser, provider, panel or real-Core run. `startFlowRun` and `exportFlow` were exercised only against stand-ins. That `exportFlow(name)` on a source server finds a FluxNode registered in a home project, not the owner project, is not checked. `testing-facility.md` is not edited.

## Follow-up 2 (2026-12-01): not started; needs splitting across fresh workers

### Outcome
Blocked on capacity, not on a missing decision. This worker's context is heavily used after three rounds, and follow-up 2 spans the coupled created-lane and live-llm rewrite plus 27 leftover files. A partial pass would land half-edited files, so I changed no code this round. Two facts are checked:

- **Clone export (item 4): not landed.** `packages/sdk` `exportFlow` is still `exportFlow(name, { specHash?, pin?, proposal?, home? })`, with `home` new but no `flowId` (`src/client/fluxiq.ts:228`, `dist/client/fluxiq.d.ts:91`). The `fluxnode.export_flow_by_id` gap stays until B13 lands it.
- **Files that still name removed endpoints or modes,** from a grep over `test-runner/src` and `test-contracts/src` for `cancel-flow-bootstrap`, `candidate-trial`, `authoring-mode`, `FLUXIQ_AUTHORING_MODE`, `get-candidate-trial-readiness` and the four legacy routes, excluding held files:
  - `test-contracts/src/evaluation.ts`;
  - `attempt-lane/{live/run-attempt-command.ts, preflight/permission-probe.ts, preflight/scripted-session.ts, preflight/site-challenge/prove-site-challenge.ts, tests/lab-attempt-command.test.ts}`;
  - `demo-llm-create-ui/panel-interaction.ts` and `demo-workspace/panel-run.ts`;
  - `environment.ts`;
  - `flow-lane/creation/readiness.ts`;
  - `live-llm/{authoring-mode-env.ts, cost-ceiling-env.ts, index.ts, live-llm-plan.ts, live-llm-run.ts, tests/answer-first-ceiling.test.ts, tests/authoring-mode-env.test.ts}`;
  - `offline-trial-experiment/cli.ts`;
  - `recorded-attempt-replay/model-side.ts`;
  - `run-scenario.ts`;
  - `tests/{cli-llm, commands, coordinator-existing, environment}.test.ts`;
  - `ui-e2e/{assertions/adaptations.ts, assertions/runtime-debug.ts, topology.ts}`.

### Proposed split (disjoint files; A first, B to D in parallel with it)
- **A. Created lane and live-llm, one unit, serial.** Owns `run-scenario.ts`, `run-scenario/chat-build/**`, `live-llm/**` (including authoring-mode-env and cost-ceiling-env), `flow-lane/creation/**` (a new FluxNode created lane and snapshot; drop `readiness.ts` and its test), `environment.ts`, `tests/{environment, cli-llm}.test.ts`, `run-evaluation/tests/runner-wiring.test.ts` and `saved-flow-replay/**/tests` (they bundle through live-llm).
  - Contract: the lane runs via `followChatFluxNodeRun` (chat) or `runLabFluxNodeAttempts`, and judges with `persistedFlowRunOutcomeOf`, `judgeCreatedFlowDataset`, `judgeAttemptAnswer({run})` and the oracles.
  - The settlement is one `settleFluxNodeRun(evidence, ...)` from `evidence.cost`, `attempts[].spend` and `get-flow-spend`. `chatBuildAuthorizer` (key install) stays.
  - A missing key is the run ending `waiting_for_person` with `waitingReason: "setup"`.
- **B. Attempt lane, outside held files.** Owns `attempt-lane/{live/run-attempt-command.ts, preflight/**, tests/lab-attempt-command.test.ts}`, `offline-trial-experiment/cli.ts` and `recorded-attempt-replay/model-side.ts`. Replace `cancel-flow-bootstrap` with `sdk.stop(runId)`, and remove authoring-mode and candidate start-hook values. It needs A's removal of `live-llm/authoring-mode-env` first, or should treat that module as owned by A and coordinate.
- **C. Panel suites.** Owns `ui-e2e/**`, `demo-workspace/**` and `demo-llm-create-ui/**`. Re-point the network waits at the panel's real FluxNode calls (`/api/fluxnode/v1/runs`, `runs/{id}/events`, `runs/{id}/evidence`). That worker must first read which calls Core's apps/web panel now makes (its working tree changed `runtime/run-commands.ts`, `runtime-host.ts` and `chat-widget/transport/*`).
- **D. test-contracts.** Owns `packages/test-contracts/**`. Remove the removed endpoint names from `src/evaluation.ts`, and fix anything that reads them, coordinating with C and A. Run test-contracts' own tests.
- **Lead:** `testing-facility.md` after A to D land (it should describe what exists), and the held-file wiring once t1109 releases `commands.ts`, `continuation.ts` and `live/attempt/session.ts`. Follow-up 1 above describes that wiring.
