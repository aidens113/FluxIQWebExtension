# B8a: door and mode removal (t1114 phase B)

Worker: worker-heavy (Opus 5.5). Tree: Core `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ`. No git command that
changes anything was run (only `git status`, `git diff`, `git ls-tree`, `git show HEAD:<file>` to read or restore
files I had deleted myself).

## Outcome

Partial. Every program endpoint the brief names is gone, along with its handler, endpoint name, input schema, IAM
action, paired-client entry and panel-assistant tool. `generateFlowBootstrapAdaptation` now runs answer-first only,
and `AUTOMATION_STUDIO_AUTHORING_MODES` is `["answer-first"]`. I deleted the engine directories that the import graph
now shows unreachable: project build, offline-first, the candidate start hook, run-requests, the build request
handler, the recorded-trace session entry, candidate promotion and the candidate generation loop. I deleted or
trimmed the tests whose subject was removed.

These items are not done:
- **Shared candidate trial infrastructure stays.** `candidate-trial`, `subflow-trial`, `offline-trial`,
  `runtime/project-agents`, `runtime/flow-authoring/bootstrap/{candidate,subflow-candidate,site-reset,reset-*,offline-first}`
  are still imported by kept code (the answer-first offline engine, project parts, the conversation progress
  wording), so the brief's own rule ("prove each is unreachable") kept them. Details are under Open questions.
- **`runRuntimeSession` stays.** It has no production caller now. It is kept, with the older evidence-guided loop it
  reaches through the run repair's re-author, as the design's allow-list expects.
- **Two files I may not edit still break**, each with an exact fix below. In `packages/fluxiq`, the only type error
  left is in `public/index.ts`. The only structure-audit violation left is in `scripts/structure-audit/config.mjs`.

## What changed and why

### Endpoints removed (handler, `AUTOMATION_STUDIO_ENDPOINTS` name, IAM action, paired list, assistant tool)

These endpoints are gone:
- `generate-flow-bootstrap-adaptation`, `cancel-flow-bootstrap`, `get-flow-bootstrap-generation-readiness` and
  `get-flow-bootstrap-failure`: `programs/automation-studio/api/handlers/llm-generation.ts` was rewritten and keeps
  only `save-flow-generation-instruction`, which still has callers: the panel's `save-task-instruction.ts`, the
  assistant's `catalog/flows.ts`, `runtime-host.ts` and the chat's `describe.ts`. It also keeps registering
  `carry-on-task-attempt` and `run-task-again`.
  - The readiness endpoint still had a caller, the Lab's `flow-lane/creation/readiness.ts`. I removed it anyway: its
    contract names the deleted build endpoint (`generationEndpoint`) and the deleted candidate trial
    (`capabilities.candidateTrial`), and that Lab probe only gates candidate-mode creation.
- `start-runtime-session`, `run-runtime-session` and `cancel-runtime-session`: `handlers/runtime-execution.ts` keeps
  only the recorder and editor reads.
- `pause-runtime-session`, `resume-runtime-session` and `get-runtime-run-control`: I deleted
  `handlers/run-control.ts` and its registration in `handlers/register.ts`. The internal `service.runControl` and
  `instructionAuthority.resume`, which the FluxNode service uses, are untouched.
- `run-project-part`: removed from `handlers/project-parts.ts`. The internal part runner (`projectParts.run`,
  `core.run_part`) stays.
- `replay-policy-against-recording`: removed from `handlers/recordings.ts`, along with
  `AutomationStudioService.replayPolicyAgainstRecording` and `ReplayPolicyAgainstRecordingRequest`.

The supporting tables were updated to match:
- `api-contracts/automation/endpoints.ts`: the 12 names are removed.
- `server/program-route/program-route.ts`: the removed names are out of `PAIRED_CLIENT_ENDPOINTS`, and
  `narrowRunRuntimeSession`, `narrowRunProjectPart` and the run-mode constants are gone.
- `server/drain/program-start-refusal.ts`: the removed names are out of `STARTS_WORK`.
- `programs/_shared/assistant/consequence-overrides.ts`: the removed run entries are gone.

The `packages/contracts` inputs and the generated catalogs were updated:
- `packages/contracts/src/program-api/automation-studio/runs/runtime-sessions.ts` keeps only the list and get
  inputs.
- `flows/build.ts` and its test were deleted, and the `flows/index.ts` barrel updated. `runs/tests/runs.test.ts` was
  updated.
- I regenerated the catalogs with their own switches: `FLUXIQ_REGENERATE_IAM_CATALOG=1` (which rewrote
  `packages/contracts/src/iam/actions.generated.ts` and `platform/iam/catalog/generated/read-only-actions.generated.ts`)
  and `FLUXIQ_REGENERATE_ASSISTANT_TOOLS=1` (which rewrote `assistant-tools.generated.json`). None of the removed
  names is left in any of them.

### Modes removed

- `flows/authoring/model/authoring-mode/authoring-mode.ts`:
  - The only mode is `answer-first`.
  - `FLUXIQ_AUTHORING_MODE` is still read, so an old value refuses: unset, blank or `answer-first` passes, and
    anything else throws.
  - `build-authoring-mode.ts` and its test were deleted, and the test was rewritten.
- `framework/automation-service/service.ts`:
  - The public `generateFlowBootstrapAdaptation` always sets `authoringMode: "answer-first", evidenceGuided: true`
    and runs one attempt.
  - The `candidate`/`project` branch of the internal build is gone, as are the site-reset and project ledgers, the
    `prepareCandidateStart` option and field, and `replayPolicyAgainstRecording`.
  - The readiness method drops the candidate-trial field.
  - The internal build keeps its older evidence-guided loop only for the re-author `generate` port inside
    `runRuntimeSession`.
- `flow-bootstrap-commands/generation/request.ts`:
  - Accepts only `authoringMode: "answer-first"`, or none for that internal re-author.
  - Refuses an answer-first `extend`. FluxNode never sends one; a Flow is improved by a run of its FluxNode (D7).
- `flow-bootstrap-commands/contracts.ts`: `authoringMode?: "answer-first"`. `...ResultFor<Input>` is now always the
  whole result union.
- `flow-bootstrap-commands/generation/readiness.ts`: the `candidateTrial` field is dropped.
- `runtime/flow-authoring/bootstrap/action-permissions.ts`: the `project` and `legacy` checks are gone. The
  unanswered-instruction line is said only when no mode is set (the re-author loop).

### Engine code deleted (proven unreachable by import graph)

The method was a scratch script (`b8a-reach.mjs`) that walks static imports, `export from` and `import()` from every
`package.json` export and the `bin`. Its baseline had 33 unreachable files. After the cuts it was still 33, with no
new orphans. Each directory's outside importers were also checked with ripgrep over the import statements.

Deleted:
- `framework/automation-service/service/project-build/` (24 source files, plus tests),
  `project-build-notes/` and `project-build-toggles/`. Once the trial environment type moved to trial-ports, nothing
  outside them imported them.
- `framework/automation-service/service/offline-first/`, which held `FLUXIQ_OFFLINE_TRIALS`. Its installation was
  read only by project-build.
- `runtime/flow-authoring/candidate-start-hook/`, which held `FLUXIQ_CANDIDATE_START_URL`.
- In the trace host, `runtime/recording/gateway-trace/wiring/start-hook.ts` and
  `offline-trial-session-view.ts`. `startHook` and `installOfflineTrials` were removed from `host.ts`, `types.ts`
  and `index.ts`, and the call was removed from `programs/_shared/runtime.ts`.
- `framework/automation-service/service/run-requests/`.
- `framework/automation-service/service/flow-bootstrap-requests/{generate,sanitized-generation,readiness}.ts` and
  their tests. `bounded-identifier.ts` stays because `handlers/task/**` and `handlers/project-parts.ts` import it.
- `framework/automation-service/service/recorded-trace-session/session.ts`
  (`runAutomationStudioRecordedTraceSession`). `lifecycle.ts` and `contracts.ts` stay because
  `offline-trial/matcher-session.ts` uses them.
- `framework/automation-service/service/trial-ports/{whole-ports,service-ports}.ts`.
  `AutomationStudioServiceTrialEnvironment` now lives in `trial-ports/environment.ts`, with no start hook.
  `answer-first/flow-run/engine-of.ts` uses it.
- `framework/automation-service/service/candidate-trial/promotion.ts` and
  `flow-bootstrap-commands/candidate-generation.ts`, whose only caller was the removed service branch.
- `api-contracts/automation/adaptation.ts`: removed the readiness contract (type, constant, parser) and the
  `GenerateFlowBootstrapAdaptation{Request,Response,FailureDiagnostic}` types.
- `framework/automation-service/index.ts`: removed the exports of the candidate start hook, offline-first,
  single-subflow rebuild, whole-trial ports, `AutomationStudioCandidateTrialPorts` and
  `AUTOMATION_STUDIO_PROJECT_BUILD_MAX_DURATION_MS`. No downstream production code used them; I grepped the
  extension repository.

### Tests

**Deleted because their subject is a removed door or mode:**
- Handler tests: `handlers/tests/{runtime-execution,cancel-build,cancel-runtime-session,run-control,llm-permission}.test.ts`,
  `trace/tests/run-control.test.ts` and `assistant/tests/run-control-assistant.test.ts`.
- `programs/_shared/tests/{candidate-start-hook,offline-trial-installation}.test.ts`.
- `flow-bootstrap-commands/tests/candidate-*.test.ts` (7 files), `applied-judged-trial.test.ts` and
  `candidate-generation-site-reset.test.ts`.
- `service/tests/provider-unavailable-authoring-modes.test.ts`, `candidate-trial/tests/promotion.test.ts`,
  `answer-first/run-acts/tests/double-act.test.ts` (built through candidate mode),
  `trial-ports/tests/{whole-ports,service-ports}.test.ts` and `api-contracts/automation/tests/adaptation.test.ts`.
- `tests/deepseek-bootstrap/` (a legacy-build harness), `gateway-trace/wiring/tests/offline-trial-session-view.test.ts`,
  `runtime/llm/evidence-loop/tests/request-prefix.test.ts` and `runtime/llm/prior-nodes/tests/service-wiring.test.ts`.
- `tests/service-bootstrap/tests/`: accounting, catalog, cost-ceiling, extend, flow-call-limit, judged-build,
  permission-ask, permission, person-needed, plan-parameters, provider-unavailable, rejections,
  state-digest-and-trace, unfinished-build and unreadable-replies.
- `tests/service-authoring/tests/` (all four), and `tests/domain-hooks/tests/domain-hooks-through-a-build.test.ts`.

**Trimmed** to the tests that still pass and test kept behaviour:
- `tests/service-bootstrap/tests/`: generation (readiness expectation updated), creation-spend (the two re-author
  cases kept), domain-instructions and incomplete-draft.
- `service-cancellation`, `service-bootstrap-flow-size`, `action-batch/tests/service-wiring` and
  `refuted-result/tests/reauthor-service`.
- `handlers/tests/{llm-generation,saved-trace-answers,domain-scope}.test.ts`, `project-parts/tests/project-parts.test.ts`,
  `assistant/tests/{llm-generation-assistant,runtime-execution-assistant}.test.ts` and
  `panel-assistant/tests/consent-attacks.test.ts` (its synthetic run endpoint now declares `consequence: "per-call"`).
- `answer-first/tests/endings/tests/pre-model.test.ts`: dropped the old-mode comparisons.
- `service/tests/{instruction-authority,trial-episodes}.test.ts`, `project-parts/tests/draft-to-flow.test.ts` and
  `loop-limits/tests/project-build-duration.test.ts`.
- `gateway-trace/wiring/tests/{host,episode-wiring}.test.ts`, `bootstrap/tests/action-permissions{,-witness-notes}.test.ts`
  (the project-mode cases are gone), and the mode literals dropped from `site-reset-{build,irreversible}`,
  `action-batch/permission-wiring` and `supervisor-fixture`.

How the legacy-build tests were sorted: I ran them under the new code (vitest JSON) and removed the ones that failed
because the public build now runs answer-first. Load timeouts were told apart by rerunning alone:
`reauthor-service`'s run-repair cases pass alone, and so does the answer-first wiring case. `activity-control-hook.test.ts`
moved to `tests/host-runtime/tests/` because its group would have been a single file.

### Docs

- `docs/architecture/automation-studio/llm-flow-bootstrap.md`: rewrote the authoring-mode passage (answer-first is
  the only mode, and it lists what was removed), and marked the `project` section and the readiness endpoint as
  history.
- `docs/architecture/automation-studio.md`: added removal notes before the build endpoint passage and the build
  cancellation and Stop section, and corrected the saved-trace endpoint list and the run-caller sentence.
- `docs/architecture/automation-studio/client-gateway.md`: corrected the paired-client list (stop and hold now go
  through the FluxNode API), removed the run-narrowing bullets, and added a note that the conversation work commands
  start FluxNode runs.
- `docs/architecture/automation-studio/persistence.md` and `subflow-library.md`: corrected the run and part
  endpoints.
- `docs/architecture/package-boundaries.md`: new migration note, "FluxNodes are the only door into the build and run
  engine".
- I did not edit working documents (`docs/working/**`): they are history and shared.

## Commands run and observed results

- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc --noEmit -p tsconfig.json` in `packages/fluxiq`, three runs:
  - First: 189 errors.
  - Second: 8 errors.
  - Final: **1 error**, `src/framework/automation-service/public/index.ts(10,10): error TS2724 ... no exported member
    named 'runAutomationStudioRecordedTraceSession'`. That file is not mine; the fix is item 1 below.
- `npx tsc --noEmit -p tsconfig.json` in `packages/contracts`: exit 0.
- `npx vitest run src/program-api src/iam` in `packages/contracts`: 28 files, 152 tests passed.
- `FLUXIQ_REGENERATE_IAM_CATALOG=1 npx vitest run src/platform/iam/catalog/tests/live-registry.test.ts`: 3 passed,
  catalog written.
- `FLUXIQ_REGENERATE_ASSISTANT_TOOLS=1 npx vitest run src/programs/_shared/assistant/tests/generated-module.test.ts`:
  2 passed, catalog written.
- Gate tests (`bootstrap/tests/action-permissions*`, `site-reset-*`, `action-batch/permission-wiring`,
  `project-agents/supervisor/tests`): 5 failed and 297 passed. The 5 failures were project-mode cases, which I
  removed.
- `npx vitest run src/framework/automation-service/tests/refuted-result/tests/reauthor-service.test.ts` alone:
  8 passed, 1 failed (the concurrent public-generation case, which I removed).
- `npx vitest run src/framework/automation-service/tests/host-runtime src/runtime/llm/action-batch/tests/service-wiring.test.ts`:
  3 files, 7 tests passed.
- `node scripts/structure-audit.mjs`: 1 violation, `[web-vocabulary] domainReadingExceptions` names the deleted
  `runtime/flow-authoring/candidate-start-hook/from-environment.ts`. The file it lists is gone, and the config is not
  mine. It also says "11 baseline entries can be lowered".
- Grep of `packages/fluxiq/src` (tests and `*.generated.*` excluded) for the removed endpoint names, the deleted
  exports and the mode literals `authoringMode: "candidate"|"project"|"legacy"`. The hits left are:
  - `public/index.ts:10`, the export I may not edit;
  - `service/recorded-trace-session/index.ts:2`, a comment recording the removal;
  - `runtime/llm/evidence-progress/stall-redirect.ts:148`, an evidence-message field `authoringMode: "candidate"`
    that the old candidate loop's stall redirect still emits. It is not the build mode, and it sits in shared loop
    code.

  Nothing outside the FluxNode service and answer-first calls `generateFlowBootstrapAdaptation`.
- The final vitest over every directory I changed, plus `answer-first` and `runtime/conversations`: see the
  addendum.

## Not verified

- `apps/web` and the extension repository were not type-checked or run; their breakages are listed below from grep.
- No live or browser run.
- Whether the shared trial infrastructure that stays (listed below) is truly dead at symbol level: that needs a
  symbol-level analysis, not the file-level graph used here.

## Open questions or contradictions found

### Files others must fix (I may not edit them)

1. `packages/fluxiq/src/framework/automation-service/public/index.ts`: delete line 10,
   `export { runAutomationStudioRecordedTraceSession } from "../service/recorded-trace-session/index.ts";`. Line 11's
   type export still resolves; drop it too when narrowing.
2. `scripts/structure-audit/config.mjs`: delete the `domainReadingExceptions` entry for
   `packages/fluxiq/src/runtime/flow-authoring/candidate-start-hook/from-environment.ts`. Then run
   `pnpm structure:baseline`, since 11 entries can be lowered.
3. `packages/fluxiq/src/framework/automation-service/service/fluxnode/` (B13) has comments that point at the deleted
   `../../flow-bootstrap-requests/generate.ts`: `callers/model-caller.ts:2`, `run-context/admission.ts:5`,
   `run-context/attempt-request.ts:2` and `run-context/conversation-note.ts:2`. These are comments only.
4. `packages/fluxiq/src/programs/automation-studio/api/handlers/task/attempt-carry-on.ts`: its doc comment mentions
   `../llm-generation.ts`'s shared `_generation`. `registerCarryOnTaskAttemptEndpoint` is now called with one
   argument. Its `boundedIdentifier` import still resolves.
5. `apps/web/src/app/api/programs/[programId]/[endpoint]/tests/`:
   - `route.test.ts` mirrors `PAIRED_CLIENT_ENDPOINTS`, its classifications and the `run-runtime-session` narrowing
     (lines 48-52, 69, 77, 98-102, 119, 127, 137, 243, 533, 618-645). Remove the removed endpoints and their cases.
   - `route-drain.test.ts:49,60,65` uses `start-runtime-session`/`cancel-runtime-session`. Use `append-turn` as the
     work-starting endpoint.
   - `route-domain-gate.test.ts:60-68,194` uses `run-runtime-session`/`pause-runtime-session`.
6. `apps/web/src/lib/workspaces/presentation/tests/fixture.ts:13`: its readiness mock may still return
   `candidateTrial`. That is harmless, but the field no longer exists.
7. Extension Lab (`!FluxIQWebExtension/packages/test-runner`):
   - `flow-lane/creation/readiness.ts:53,144,165-168` imports `AUTOMATION_STUDIO_FLOW_BOOTSTRAP_GENERATION_READINESS`,
     `parseAutomationStudioFlowBootstrapGenerationReadiness` and `AUTOMATION_STUDIO_ENDPOINTS.getFlowBootstrapGenerationReadiness`.
     Remove the candidate-trial readiness probe and its test `flow-lane/creation/tests/readiness.test.ts`.
   - `attempt-lane/preflight/permission-probe.ts:27` and `site-challenge/prove-site-challenge.ts:123` call
     `cancel-flow-bootstrap`. Stop the FluxNode run instead.
   - `demo-workspace/panel-run.ts:104,121`, `ui-e2e/topology.ts:31-37,447`, `ui-e2e/assertions/runtime-debug.ts:32`,
     `test-contracts/src/evaluation.ts:71` and `live-llm/live-llm-run.ts:215` name `run-runtime-session` or
     `generate-flow-bootstrap-adaptation`.
   - `live-llm/authoring-mode-env.ts` and `environment.ts` (`labCandidateStartHookEnvironment`, `FLUXIQ_CANDIDATE_START_URL`)
     set values Core now refuses (a non-answer-first `FLUXIQ_AUTHORING_MODE`) or ignores (the start hook).
8. `packages/ui-components/src/chat/controls/hold-control.ts:16`: its doc comment says Take over is Core's
   `pause-runtime-session`. It is now the FluxNode run control (`runs/{id}/control`, `take_over`). This is a comment
   only.
9. B13's `answer-first/flow-run/tests/flow-run.test.ts` passed `prepareCandidateStart` in the first tsc. It no longer
   shows in the second, so it appears already fixed.

### Engine code left in place, and why

**Reachable from kept code.** The import statements in kept code still reach these:
- `service/candidate-trial/`: the trial runner, executed steps and landed acts. Used by `answer-first/flow-run/steps-ran.ts`,
  `answer-first/offline-engine/*`, `offline-trial/state/*` and `project-parts/run/*`.
- `service/subflow-trial/`: used by `offline-trial/{contracts,subflow-run}.ts`.
- `service/offline-trial/`: the offline engine itself.
- `service/candidate-failure/`: used by `runtime/conversations/commands/progress.ts` (B6) and `runtime/project-agents/dispatch/ending.ts`.
- `service/project-build-ending/`: used by `runtime/conversations/commands/progress.ts` (B6) and
  `runtime/project-agents/supervisor/left-on-target.ts`.
- `service/candidate-drafts/`: the answer-first draft store.
- `runtime/project-agents/`: its `host-resources/` is used by trial-ports, runtime-session, the CLI and runtime.ts;
  the supervisor and dispatch now appear dead only at symbol level.
- `runtime/flow-authoring/bootstrap/{candidate,subflow-candidate,site-reset,reset-*,offline-first,subflow-submit-then}`:
  their types are used by project-parts, offline-trial, `runtime/answer-first/act-record/mergers/from/project-ledger.ts`
  and others.

**Dead in production, kept per the design's allow-list.** `runRuntimeSession` has no production caller now that the
doors are gone. It is kept, together with `service/runtime-adaptation/`, `runtime/adaptation/recovery/` and the
internal legacy evidence-guided loop it reaches through the re-author.

Retiring both groups is a follow-up that needs a symbol-level pass, and possibly the lead's call on
`runRuntimeSession`.

### Coverage note

The legacy evidence-guided loop is now covered only by the re-author tests (`refuted-result/`), the two re-author
cases in `creation-spend.test.ts`, and the `tests/service-bootstrap/tests/{harness,apply-graph-index,older-record-apply}` tests.

## Addendum: final vitest run

**The command.** `npx vitest run src/programs/automation-studio/api src/programs/_shared src/server/program-route
src/server/drain src/framework/automation-service/service/answer-first src/runtime/conversations
src/framework/automation-service/service/{trial-ports,flow-bootstrap-commands,candidate-trial,offline-trial,project-parts,tests}
src/framework/automation-service/tests/{service-bootstrap,refuted-result} src/runtime/flow-authoring/bootstrap/tests
src/runtime/recording/gateway-trace src/runtime/loop-limits src/runtime/llm/action-batch src/flows/authoring/model/authoring-mode
src/api-contracts src/platform/iam src/runtime/adaptation/durable-behavior --reporter=json`.

**The result:** 4040 tests, 4015 passed, 24 failed.

**14 of the failures were mine** (tests that still named removed endpoints or modes). I fixed them and reran them
alone: `npx vitest run src/server/drain src/server/program-route .../endpoint-consequence.test.ts .../generation-request.test.ts
.../trial-ports .../instruction-led-service.test.ts .../pre-model.test.ts` gave 21 files and 211 tests, all passed.
The 14 were:
- `drain/program-start-refusal` (1);
- `program-route` (7: the allowlist, plus the run and part narrowing cases, now deleted);
- `endpoint-consequence` (1);
- `generation-request` (2, rewritten for answer-first only);
- `trial-ports/environment` (1);
- `instruction-led-service` (1, the `run-runtime-session` case, deleted);
- `pre-model` (1).

**10 failures are not mine.** The cause is in other lanes' uncommitted work:
- `programs/automation-studio/api/panel-assistant/tests/{register,project-chat}.test.ts` (6): each expects the old
  em-dash wording (`**Title** — why.`). `runtime/conversations/assistant/loop/step-words.ts` now writes
  `**Title**: why.`, and that file is modified in the working tree; it is B6's area.
- `programs/automation-studio/api/tests/task-attempt-wiring.test.ts` (4): the carry-on cases expect the old payload
  (`{ attemptId, budgetUsd }`) and a stubbed `generateFlowBootstrapAdaptation`. The carry-on handler (`handlers/task/**`)
  and `conversation-requests` now start a FluxNode run (B6/B13); this test needs moving onto that port by its owner.

**Machine load.** Earlier timeouts under load were told apart by rerunning alone: `reauthor-service` gave 8 passed
(after removing its public-generation case), and `action-batch/service-wiring` (answer-first) passed.

**Final structure audit.** `node scripts/structure-audit.mjs` reports 1 violation, the `domainReadingExceptions`
entry for the deleted candidate start hook (item 2 under Open questions), and "11 baseline entries can be lowered".
