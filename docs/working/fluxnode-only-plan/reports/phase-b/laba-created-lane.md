# LabA: created-Flow lane and live-llm settlement on FluxNode runs (t1114 phase B)

## Outcome

Partial, by one dependency outside my paths. Everything in my paths is done and typechecks. The test-runner
package now fails `tsc` in exactly two held files, `cli.ts` and `commands.ts` (9 errors), because they import
names I removed: the candidate-trial readiness and the authoring-mode flag. The lines to change are listed under
"Open questions". Five test files that load `commands.ts` cannot run until it is fixed. With a scratch shim for
that one import line, all five pass.

## What changed and why

### The created-Flow lane (`flow-lane/creation/lane/`, new; `readiness.ts` and its test deleted)
- **`runCreatedFlowLane(input)`**: the first FluxNode run starts in one of two ways.
  - From the chat (`followChatFluxNodeRun`, after `authorizeChat` installs the key and selects the project).
  - Test-only, `direct-api`: the Lab defines its own FluxNode, `labFluxNode` named `lab.<task>.<run>`, and runs
    it through `runLabFluxNodeAttempts`. Still never a pass.
- **After the first run:**
  - The run is settled (`settleRun(evidence, "first")`).
  - A run that ended `waiting_for_person` with `waitingReason: "setup"` fails as `environment.missing`, code
    `lab.fluxnode_waiting_for_setup` (`run-ending.ts`).
  - A permission wait is judged against the task's declared point with the existing
    `readCreatedFlowPermissionAsks` and `judgeCreatedFlowPermissionStop`. At the declared point it is a stop;
    anywhere else it fails as `permission.required`. The `askFirst` rule and the grant-at-the-point check are kept.
  - The answer is scored with `judgeAttemptAnswer({ run: evidence })` before any reset.
  - A run that saved no Flow (not achieved, or `draftKept` set) returns `answerOnly` when its answer is right or
    excused, and fails as `lab.fluxnode_no_saved_flow` when there is no answer stage.
- **The saved Flow:**
  - Its graph is read (`readSavedFlowGraph`). A Flow with no action nodes reads as `no_action_nodes`, and its
    own-page check is then not judged.
  - Then come `laterAttempts` runs of the saved Flow (`runLaterAttempt`: `startFlowRun` through `runLabFlowTarget`,
    with the fixture reset and `prepareFlowPage("playback")` before each).
  - Each later run's continuation is proven: `exportFlow({ flowId, home })` before and after, the same id,
    version and digest, `path === "replayed"`, and `startedFrom.stepsDigest` where Core names it. Its model calls
    are Core's count.
- **Judging:** with `persistedFlowRunOutcomeOf`, `judgeCreatedFlowDataset`, `judgeCreatedFlowOracles` and
  `flowLaneObservation`. The lane publishes once (the last later run, or the first that failed), then asserts in
  this order:
  1. continuation (`lab.continuation_broken`);
  2. own page;
  3. stopped early;
  4. expected failure;
  5. oracles;
  6. the answer's hard rule.
- **What `run-scenario.ts` passes:** `laterAttempts = 1 + (--replays ?? 0)`, which is the judged whole run plus
  the deterministic runs. There are no limits on calls or steps.
- **Snapshots:** `snapshot.ts` writes `flow-lane.json` with `first`, `laterAttempts`, the graph fields and the
  same run, oracle, extraction and `actions` fields as before. The incomplete document keeps `build`
  (`{outcome: <first run's status>, runId}`) and `review: null`, so `selectLaneObservation` reads it unchanged.

### One settlement (`live-llm/`)
- **`LiveLlmRun.settleFluxNodeRun(evidence, "first" | "later", { control, projectId }, bundle, publish)`.** This
  one method replaces `settleBuild`, `settleRepair`, `buildAuthorizer` and `repairAuthorizer`. It reads:
  - the run's `cost` and `attempts[].spend` (new `fluxnode-usage.ts`);
  - the Flow purse through `get-flow-spend`, named by the evidence's Flow;
  - the step-log rows.
- **Write before check.** It writes `live-llm.json`, which lists every run in `fluxNodeRuns`, and publishes, all
  before any check.
- **The checks:**
  - Each run is held to the caps on Core's own count.
  - Any step-log call on another provider or model fails.
  - The first run must have reached a provider, unless it is waiting for setup.
  - A later run is held to the scenario's declaration.
- **Kept:**
  - `chatBuildAuthorizer`, the key install, used by the attempt lane too;
  - `assertChatBuildable`, with its wording updated;
  - `describe`, `usage`, `redactionLiterals`, `providerRequestBounds`, `assertLane` and `expectProviderCalls`.
- **Added:** `fluxNodeBudgetUsd` and `describeTask`. `describeTask` replaces `describeRepair`.
- **Deleted:**
  - `build-usage.ts` and its test;
  - `canonical-judge-spend.test.ts`, which tested build plus repair settlement only;
  - `authoring-mode-env.ts` and its test.
- **Authoring mode:** Core takes only `answer-first`. `environment.ts` now sets `FLUXIQ_AUTHORING_MODE` to Core's
  `AUTOMATION_STUDIO_AUTHORING_MODE_DEFAULT` and drops an inherited value. It no longer gives any Core the
  candidate start hook. `TopologyPaths.candidateTrialFixtureReset` is removed.
- **`cost-ceiling-env.ts`.** The named-budget rule was keyed on `--authoring-mode answer-first`, which `lab attempt`
  required. It is now keyed on the `attempt` command word, so behaviour is unchanged:
  - a `lab attempt` that names `--llm-max-cost-usd` with nothing configured is held to that amount;
  - a `lab run` above the $5 Claude default is still refused (`max-cost-within-ceiling.test` unchanged).

### Other owned files
- `run-scenario.ts`:
  - the created branch is rewritten onto `runCreatedFlowLane`, over `connectPanelSessionSdk(control)`;
  - `proveRepair` and `runLiveRepairLane` are gone, and so is the candidate fixture-reset option to `startTopology`;
  - the `direct-api` message is updated, and `modelResetOnly` is documented as having no effect. It is kept
    because held `cli.ts` passes it.
- `run-scenario/chat-build/chat-entry.ts`: the picture moment type gains `"started"`. Its entry type comes from
  the new `CreatedFlowLaneEntry`.
- `run-scenario/clone-target/export-run-clone-package.ts`:
  - it exports by Flow, `exportFlow({ flowId, home })`, from the clone package's source project and Flow;
  - the `metadata.fluxNode.name` reader and the `fluxnode.export_flow_by_id` gap are removed;
  - an export naming another Flow is still refused.
- Tests:
  - new: `lane/tests/run-created-flow-lane.test.ts` (11 tests), `live-llm/tests/fluxnode-evidence.ts`;
  - rewritten: `live-llm-run.test.ts`, `call-rows.test.ts` and `answer-first-ceiling.test.ts`;
  - adjusted: `tests/environment.test.ts` (one answer-first test replaces the two candidate-hook tests) and
    `tests/cli-llm.test.ts` (the `--authoring-mode` arguments removed).

## Commands run and observed results
- **Builds (environmental, before checking):**
  - `node ../../scripts/build-cache/cli.mjs domain:build browser-host:build`: exit 2. domain's `tsc` printed 6
    errors, all in `domain/src/runtime/llm-evidence/**` (Core no longer exports
    `AutomationStudioRuntimeTargetOverrideEvidenceValidation` / `...FailedAction`), so browser-host never ran.
  - `node ../../scripts/build-cache/cli.mjs browser-host:build`: stored 116 files.
  - `node ../../scripts/build-cache/cli.mjs test-evidence:build`: stored 22 files.
  - domain's failed build had stopped before its own last step, so I ran that step,
    `node scripts/rewrite-dist-specifiers.mjs`: printed `3473 specifier(s) in 1125 file(s) under dist`.
- **`npx tsc -p tsconfig.json --noEmit` (test-runner), last run:** exit 2, 14 lines. None are in my paths:
  - 5 in `domain/dist/runtime/llm-evidence/**`, the domain errors above;
  - 5 in `src/cli.ts:16`;
  - 4 in `src/commands.ts:3`.
- **Tests, run without bundling:**
  - Every test-runner source was transpiled one to one with esbuild into a scratch `laba-dist/` at `dist/` depth
    (bundling broke module-relative paths). It printed `transpiled 1382 file(s); errors 0`.
  - `node --test` over 71 files (all of `flow-lane/creation/**/tests`, `live-llm/tests`, `chat-build`,
    `clone-target`, `tests/environment`, `run-evaluation/tests/runner-wiring`, `saved-flow-replay/**/tests` and
    `fluxnode-run/tests`) printed `# tests 381 # pass 375 # fail 6`.
    - 5 files fail to load with `SyntaxError: ... './live-llm/index.js' does not provide an export named
      'LAB_ANSWER_FIRST_AUTHORING_MODE'`, from held `commands.js:3`: `recorded-evidence/demonstration/options`,
      `saved-flow-replay/provider/{free-accounting, key-preservation}` and
      `saved-flow-replay/{replay-saved-flow, replay-tracing}`.
    - 1 is `live-launch-default-mode.test`: `actual 'project'`, `expected 'answer-first'`. It is not mine;
      see Open questions.
  - With line 3 of the scratch `commands.js` replaced by local constants, those five files printed
    `# tests 21 # pass 21 # fail 0`.
  - `laba-dist/` was then deleted.
- **`node scripts/structure-audit.mjs`:**
  - First run: 6 violations, one of them mine (`statement-packing` in my lane test), which I fixed.
  - Last run: `structure-audit: 5 violation(s) across 3 rule(s)`, none in my files: 3 `docs-links` in
    `b12-keys-iam-cli.md`, `imports` in held `commands.ts`, and `restricted-references` in
    `existing-fluxiq-control.ts:315`.
  - Only advisory in my files: `run-scenario.ts` at 782 lines (was 797).
- **The removed-route grep**
  (`generate-flow-bootstrap-adaptation|run-runtime-session|start-runtime-session|cancel-flow-bootstrap|run-task-again|carry-on-task-attempt|authoring-mode`)
  over `run-scenario.ts`, `run-scenario/chat-build`, `run-scenario/clone-target`, `live-llm`,
  `flow-lane/creation`, `environment.ts`, `tests/environment.test.ts` and `tests/cli-llm.test.ts`: no output,
  exit 1.

## Not verified
- No live, Lab, browser, provider or panel run. Every SDK, Core read and evidence path is exercised only against
  stand-ins.
- `tests/cli-llm.test.ts` was not run: it drives the CLI, which does not compile until `cli.ts` and `commands.ts`
  change.
- The real web shape of a later run's evidence. `persistedFlowRunOutcomeOf` (`flow-lane/persisted-flow-run.ts`,
  not mine) reads `attempts[].runDetail` and then `trail`. It does not read B13 wave 4's `flowRuns`, where a
  replay's action records now live. If a web replay's session and trail are both empty, the lane's judgement
  throws `action.dispatch` ("kept no action record and no trail step").
- That an answer-first Flow's document really holds no graph action nodes. The lane handles both cases. With
  none, the extraction's `extractNodes` is raised to the step count, as `judge-answer.ts` already does, and
  `graphRead: "no_action_nodes"` says why.
- The chat's run is found as the newest run that was not listed before Send. This is the existing
  `followChatFluxNodeRun` behaviour, unchanged.
- Fixture reset before each later run: kept from the old lane's playback, which reset before its judged run.
  Under "reset as rarely as possible" the lead may prefer judging later runs against the recorded before-state
  instead.

## Open questions or contradictions found
1. **Held `src/cli.ts`:**
   - line 16: drop `assertCreatedFlowVerificationReady`, `assertLabModelResetOnlyApplies`,
     `createdFlowTrialsCandidates`, `labCandidateTrialFixtureReset` and `labCandidateTrialReadiness`;
   - lines 169-175: delete the candidate-trial refusal and `candidateTrial`;
   - line 184: drop `...(candidateTrial ? { candidateTrial } : {})`;
   - `--model-reset-only` now does nothing: Core has no trials.
2. **Held `src/commands.ts`:**
   - line 3: the four authoring-mode imports are gone;
   - lines 234-235: `lab attempt` must stop requiring `--authoring-mode answer-first`, since there is one mode;
   - lines 239, 243, 263 and 286-287: drop `LAB_AUTHORING_MODE_FLAG` from the LLM option list and the
     `labAuthoringModeValue(args)` check;
   - `AttemptCommand.authoringMode` can go, or become the constant `"answer-first"`.
   - The `attempt-lane` tests (worker B) still pass `--authoring-mode answer-first`.
3. **`scripts/lab/live-guards/live-launch.mjs`** (not mine) still restates the default mode as `project`. Core's
   default is `answer-first`, so `live-launch-default-mode.test` fails. It failed before this change too.
4. **`flow-lane/persisted-flow-run.ts`** should read `attempts[].flowRuns[].{runDetail, actions}` (B13 wave 4) for
   a replay's per-step facts before falling back to the trail.
5. **domain `src/runtime/llm-evidence/**`** does not compile against current Core (6 errors), so `domain:build`
   fails and is not stamped. Its dist exists only because I ran its own specifier-rewrite step.
