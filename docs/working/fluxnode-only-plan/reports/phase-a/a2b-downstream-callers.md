# A2b: downstream callers of Core's build/run engine (t1114 phase A, read-only)

Trees read: `fxwork/t1114/!FluxIQWebExtension` (downstream) and `fxwork/t1114/!FluxIQ` (endpoint names). Paths are relative to the downstream tree; `TR` = `packages/test-runner/src`, `BG` = `apps/extension/src/background`. Method: grep of production code (tests excluded) for `/api/programs/automation-studio/<endpoint>`, `call("<endpoint>"`, `automationStudioCall(`, and imports of `fluxiq/automation*`, `fluxiq/runtime*`, `@fluxiq/sdk`. Line numbers are as grepped; a few "purpose" cells are inferred from the endpoint name.

Verdict: **only one downstream caller uses a FluxNode run** (`TR/fluxnode-host-proof`). Every extension, Lab and offline-experiment path builds or runs a Flow through the legacy Automation Studio program endpoints or in-process engine code.

## 1. Extension (BG), HTTP to `/api/programs/automation-studio/<endpoint>` via `callCoreProgram` (`BG/connection/core-api.ts:257-290`, pairing-token bearer)

| Caller (file:line) | Core endpoint | Purpose | FluxNode run? |
|---|---|---|---|
| `BG/panel/conversation-relay.ts:114,115,123` | `open-conversation` | Open the chat thread (chat is where builds start) | No |
| `BG/panel/conversation-relay.ts:120,128` | `append-turn` | Person's chat message; Core interprets it and starts build/explore/run (40 s limit, `core-api.ts:231`) | No |
| `BG/panel/conversation-relay.ts:139` | `answer-ask` | Answer a mid-build ask | No |
| `BG/panel/conversation-relay.ts:81,94,107` | `get-conversation`, `list-conversations` | Read thread | No (read) |
| `BG/automation-relay/automation-relay.ts:68` | `run-runtime-session` (`explore_and_adapt`) | Run a saved automation, may repair | No |
| `BG/automation-relay/automation-relay.ts:119` | `run-task-again` | Run again | No |
| `BG/automation-relay/automation-relay.ts:127` | `carry-on-task-attempt` | Carry on with added budget | No |
| `BG/automation-relay/parts-relay.ts:44` | `run-project-part` | Run a project part | No |
| `BG/panel/run-control.ts:41,42,54` | `cancel-flow-bootstrap`, `cancel-runtime-session` | Stop a build / run | No |
| `BG/panel/run-control.ts:64,70` | `pause-runtime-session`, `resume-runtime-session` | Pause / resume | No |
| `BG/panel/humanness-relay.ts:48,51` | `update-task-settings`, `update-flow-settings` | Pacing setting | No (config) |
| `BG/automation-relay/automation-relay.ts:81,91,92,98,103,110,114,139-166`; `parts-relay.ts:14,24,34`; `BG/diagnostics/recent-runs.ts:22`; `run-control.ts:44`; `BG/panel/panel-control.ts:120`; `BG/projects/projects-relay.ts:44` | `export-run-dataset`, `list-conversation-task-attempts`, `get-task-attempt`, `list-project-tasks`, `list-flow-subflows`, `rename-task`, `remove-task`, `list-flow-summaries`, `list-flow-runs`, `get-flow-run-detail`, `list-flow-adaptations`, `get-my-preferences`, `snapshot`, part list/get/save, `list-runtime-sessions`, `projects` | Reads and housekeeping around runs | No (reads) |
| `BG/capture-policy/capture-policy-source.ts:15` | `get-recording-capture-policy` | Recording policy read | No |
| `BG/connection/core-api.ts:44,58,69,97,151,178`; `BG/forget-delivery/forget-delivery.ts:23` | `/api/client-gateway/{first-project,automation-studio-context,snapshot,trace-artifacts,forget-pairing}`, `state-assets` | Pairing, active-project context, asset upload | No (client plumbing) |
| `BG/connection/gateway-session.ts:40,117`, `server-command-channel.ts` | WebSocket gateway `server.execute_action`, `server.revoked`, `server.pairing_required` | Host leg: Core sends acts to the extension | Host side of any FluxNode run; not a caller |

Panel code under `apps/extension/src/panel/chat/transport/ports/**` (e.g. `results/run-task-again.ts`, `results/carry-on-attempt.ts`) only forwards to the background rows above (not opened line by line).

## 2. Lab / test runner (TR), direct requests

All go through `ExistingFluxIQControl.automationStudioCall` (`TR/existing-fluxiq-control.ts:164-170`) or `HttpControl` (`TR/http-control/index.ts:124-169`), or Playwright route matching on the same URLs.

| Caller (file:line) | Core endpoint / API | Purpose | FluxNode run? |
|---|---|---|---|
| `TR/flow-lane/creation/build-proposal.ts:390` via `TR/existing-fluxiq-control.ts:320-332` | `generate-flow-bootstrap-adaptation` (`evidenceGuided`, `authoringMode` candidate/project) | Build proposal / candidate generation | No |
| `TR/recorded-attempt-replay/capture/command.ts:61` | `generate-flow-bootstrap-adaptation` | Capture a build for replay | No |
| `TR/demo-llm-create-ui/explore-proposal-ui.ts:316`, `TR/demo-workspace/bound-exploration.ts:44`, `exploration-checkpoints.ts:264`, `TR/demo-llm-create-ui/build-flow-ui.ts:54` | `generate-flow-bootstrap-adaptation` (panel UI intercept) | Demo-workspace exploration and build | No |
| `TR/demo-llm-create-ui/generation-readiness.ts:7,24`; `TR/flow-lane/creation/readiness.ts:53,165` | `get-flow-bootstrap-generation-readiness` | Gate before a build | No (read) |
| `TR/extension-chat-check/run-chat-check.ts:180`; `.../prove/approved-client/revoke-probe.ts:11` | `append-turn` | Drive a chat build; revoked-client probe | No |
| `TR/extension-chat-check/core-recording-proxy.ts:30` | proxy of `/api/programs/automation-studio/*` | Observes `open-conversation`, `append-turn`, `answer-ask` | No (observer) |
| `TR/flow-lane/creation/chat/build-from-chat.ts:181-237`; `TR/run-scenario/chat-build/chat-entry.ts:125` | `get-conversation` (build driven by the extension chat UI) | Chat-started build, reads the draft | No |
| `TR/flow-lane/creation/candidate-outcome.ts:116-195`; `existing-fluxiq-control.ts:276-342` | `list/get-flow-adaptation`, `review-flow-adaptation` | Review and promote candidate drafts | No |
| `existing-fluxiq-control.ts:388` (`startPersistedFlow`); callers `TR/existing-flow-run.ts:86`, `TR/flow-lane/persisted-flow-run.ts:408` | `start-runtime-session` | Run a saved Flow | No |
| `existing-fluxiq-control.ts:404` (`runPersistedFlow`); callers `existing-flow-run.ts:88`, `persisted-flow-run.ts:417,480`; `TR/run-scenario.ts:383` | `run-runtime-session` | Run / replay / repair a saved Flow | No |
| `existing-fluxiq-control.ts:419`; `TR/attempt-lane/preflight/permission-probe.ts:27`; `.../site-challenge/prove-site-challenge.ts:123` | `cancel-runtime-session`, `cancel-flow-bootstrap` | Cancel | No |
| `TR/demo-workspace/panel-run.ts:121`, `exploration-adaptation.ts:195-273`, `TR/ui-e2e/assertions/runtime-debug.ts:32` | `run-runtime-session` (UI intercept), `generate-flow-bootstrap-adaptation` forbidden | Demo / ui-e2e run and adaptation checks | No |
| `TR/http-control/index.ts:124-139`; `TR/coordinator.ts:177`; `TR/isolated-flow-importer.ts:26-55`; `TR/run-scenario/chat-build/creation/project.ts:16` | `create-project`, `create-flow`, `save-flow`, `get-flow` | Flow-lane creation and import | No (setup) |
| `TR/http-control/index.ts:165`; `TR/core-action-probe/prove-core-action-round-trip.ts:94`; `TR/perturbations/check/run-perturbation-check.ts:128` | `execute-client-action` | Direct act dispatch | No |
| `existing-fluxiq-control.ts:212-466` | `list-flow-summaries`, `get-flow`, `get-graph-viewport`, `list-flow-subflows`, `get-flow-router`, `apply-graph-patch`, `migrate-legacy-flow-representation`, `inspect-flow-dependencies`, `get-flow-run-detail`, `get-flow-spend`, `list-flow-runs/actions/events` | Reads and graph edits around runs | No |

## 3. In-process imports of Core engine code (production)

| File:line | Import / call | Purpose | FluxNode run? |
|---|---|---|---|
| `TR/recorded-attempt-replay/product-runtime.ts:4,73-87` | `createAutomationStudioAnthropicProvider`, `createAutomationStudioAnthropicPanelCommandModel`, `runAutomationStudioRecordedTraceSession`, `host.service.generateFlowBootstrapAdaptation`, `host.service.conversations.bindModel` | In-process Core service replays a recorded build | No |
| `TR/recorded-attempt-replay/capture/host-module.ts:3,24` | `createAutomationStudioAnthropicProvider` | Host module for recorded capture | No |
| `TR/recorded-attempt-replay/read-oracle/collect.ts:20-25` | `automationStudioAnswerFirst{TaskProcessing,RowSink,ResultFeed}` | Re-runs answer-first processing as an oracle | No |
| `TR/offline-trial-experiment/run/run-offline-experiment-trial.ts:79` | `runAutomationStudioOfflineCandidateTrial` | Offline candidate trial | No |
| `TR/offline-trial-experiment/state-rule/engine/replay.ts:164` | `runAutomationStudioOfflineStateTrial` | Offline state trial | No |
| `TR/offline-trial-experiment/run/offline-trial/ports.ts:13-27`, `host.ts:21-57` | `AutomationStudioService`, `automationStudioServiceWholeTrialPorts`, `automationStudioGatewayTraceServiceStore` | In-process service for whole-trial ports | No |
| `TR/offline-trial-experiment/rebuild/rebuild-candidate.ts:19`, `script-extract-nodes.ts:12`; `TR/recovery-matrix/compile/compile-flow-script.ts:20,78-80`, `web-node-runtime.ts:7,17` | `automationStudioProjectSingleSubflowRebuild`, `acceptAutomationStudioFlowBootstrapResult`, `validateAutomationStudioFlowBootstrapPlan`, `bindAutomationStudioNativeNodeRuntime`, `service.createFlow`, `AutomationStudioNativeNodeRuntime` | Rebuild / compile a bootstrap result in-process | No |
| `TR/loop-replay/{replay-run,loops-caught,read-steps}.ts` | `automationStudioLlmLoop*` | Replays Core's loop detector on recorded steps | No |
| `TR/offline-trial-experiment/**`, `TR/trace-inspection/*`, `TR/trace-parity/*`, `TR/recorded-attempt-replay/read-oracle/discover.ts` | `AutomationStudioProjectDatabasePool`, `...GatewayTraceStore`, `...RunDatasetStore` | Read Core's stores directly (couples to internals) | n/a |
| `TR/flow-lane/creation/*`, `TR/live-llm/*-env.ts`, `TR/environment.ts:4`, `TR/flow-lane/terminal-run-wait.ts:22` | Core parsers, env names, retry constants | Contracts only | n/a |
| `domain/src/host.ts:2,24` | `AutomationStudioNativeNodeRuntime`, `fluxiq.programs.automationStudio.bindNativeNodeRuntime` | Web-automation host registers its node runtime: the host module a FluxNode host loads | Yes by role (stays) |
| `domain/src/runtime/**` (`adapter.ts:23`, `host-runtime.ts:91`, `llm-evidence/node-run/**`, `retries/dispatch.ts:63`), `output-nodes/**`, `recording/**`, `io/gateway-output-dispatcher.ts:5`, `client/*` | `fluxiq/runtime`, `fluxiq/automation` types and helpers | Downstream implementation of the engine's host port, not a caller of build/run | Yes by role (stays) |
| `apps/extension/src/content/**`; `panel/chat/asks/{present-ask,takes-pin}.ts` | type-only imports, `fluxiq/automation/action-permissions` phrase tables | Types and wording | n/a |

No downstream production file imports `fluxiq/automation-studio` or a server/service factory directly; the only in-process service use is `product-runtime.ts` and `offline-trial/*` through the `fluxiq/automation` barrel.

## 4. Callers that already use FluxNode runs

Only `TR/fluxnode-host-proof/` (CLI `lab fluxnode-host`: `TR/cli.ts:100`, `TR/commands.ts:76`; Lab entry `scripts/lab/provider-free-run.mjs:25`, `scripts/lab/run-lab.mjs:213`; guard `scripts/lab/scenario-guard/lab-scenario-refusal.mjs:28-35`; Core build `scripts/worktree/core-build.mjs`). How: `run-fluxnode-host-proof.ts:5,69-86` imports `FluxIQ, defineFluxNode, z` from `@fluxiq/sdk`; `FluxIQ.connect({url: engine.apiUrl})`, `defineFluxNode({runtime:"web-automation", goal, start, scope, outputs, check, options})`, `sdk.run(node, {}, {signal})`, `sdk.exportFlow(name)` to prove a later attempt runs the saved Flow with zero model decisions. `engine.ts` (`startProofEngine`) starts a Core engine process; `proof-host-module.ts:3,16` loads the host with a scripted Anthropic provider. It is provider-free (scripted), not used for real Lab runs. No extension or other production code uses the SDK or a FluxNode endpoint.

## 5. One-line FluxNode replacement per caller

| Caller group | Replacement |
|---|---|
| Extension chat `open-conversation` / `append-turn` / `answer-ask` | A chat turn asking for work becomes a FluxNode run request; the thread and asks stay as the run's conversation (needs Core's chat-to-run mapping, see open questions). |
| `run-runtime-session`, `run-task-again`, `carry-on-task-attempt`, `run-project-part` (automation-relay) | Re-run the same FluxNode (its saved Flow) with the added budget; a part runs as its own node. |
| `cancel-*`, `pause/resume-runtime-session` | FluxNode run cancel / pause / resume by run id. |
| Reads (`list-*`, `get-*`, `export-run-dataset`) | Read the FluxNode run's result and flow export, or keep as read-only reads Core owns. |
| `generate-flow-bootstrap-adaptation` in Lab (build-proposal, existing-fluxiq-control, recorded capture, demo UI intercepts) | A FluxNode run with goal, start and scope; the first run is the build, later runs continue the saved Flow; candidate/project mode becomes a run option. |
| `start/run-runtime-session` in Lab (`persisted-flow-run.ts`, `existing-flow-run.ts`, `run-scenario.ts:383`) | `sdk.run(node)` on the node that owns the saved Flow, as in `run-fluxnode-host-proof.ts:86`. |
| `append-turn` in extension-chat-check | Keep only as the chat-UI driver if the extension still sends turns; otherwise assert on the FluxNode run the chat starts. |
| `create-project`, `create-flow`, `save-flow`, isolated-flow-importer | Remove: the Lab names a node rather than pre-creating a project and flow. |
| `execute-client-action` (http-control, core-action-probe, perturbations) | A FluxNode run scoped to one act, or a host-leg probe through the client gateway. |
| `review-flow-adaptation`, adaptation reads, candidate-outcome | Remove, or fold into the run outcome. |
| In-process `product-runtime.ts`, offline-trial experiment (`runAutomationStudioOffline*Trial`, service ports, `projectSingleSubflowRebuild`), `recovery-matrix/compile/*`, `loop-replay/*` | Remove or rebuild on a FluxNode run against a recorded/scripted model; most diagnose the legacy bootstrap/candidate machinery and are likely obsolete once it goes. |
| Direct store readers (`ProjectDatabasePool`, `GatewayTraceStore`) in trace-inspection/parity/offline | Read the FluxNode run's recorded evidence, or remove with the legacy path. |
| `domain/src/host.ts`, `domain/src/runtime/**`, `output-nodes/**`, `recording/**` | Keep: it is the host module a FluxNode host loads (the proof's path). Only the legacy `bindNativeNodeRuntime` registration may need to move to the FluxNode host-module API. |
| `BG/connection/**` pairing, `client-gateway/*`, state assets, gateway session | Keep: client plumbing and host leg. |

## 6. Tests and e2e callers (summary)

| Area | Files touching Core endpoints / engine APIs | Note |
|---|---|---|
| `packages/test-runner/src/**/tests/` | about 40 files (`flow-lane/tests` 13, `live-llm/tests` 7, `src/tests` 5, `flow-lane/creation/tests` 5, `flow-lane/repair/tests` 3, `http-control/tests` 2, others 1-2) | Stub `automationStudioCall`; move with their subjects |
| `domain/src/tests` | 3 | In-process `AutomationStudioService` fixtures |
| `apps/extension/e2e` | 2 | Browser e2e through the Lab |
| Broader grep (`api/programs`, `automationStudioCall`, `AutomationStudioService`) over all test/spec files | 69 files | Approximate; includes the rows above |

## 7. Not verified / open questions

- Not opened line by line: `apps/extension/src/panel/chat/transport/ports/**`, `TR/live-llm/*`, `TR/run-scenario/*`, `TR/flow-lane/repair/*`, `TR/person-simulation/*`; classified from import lists and endpoint-string greps. A caller using a computed endpoint string (`automationStudioCall(endpoint)` with a variable) would not show in the grep. `TR/existing-fluxiq-control.ts` made grep report "Binary file matches"; its lines came from an `-a` pass and could miss a call.
- FluxNode endpoint names for the replacements were not confirmed (that is A2a); rows say "FluxNode run" generically.
- The extension has no SDK dependency; how a paired extension authenticates a FluxNode run (pairing token vs SDK session) was not investigated.
- Whether the chat-to-run mapping lives in Core or the extension is a design choice, not decided here.
- `scripts/` only launches the test-runner CLI; no direct Core calls found beyond the `fluxnode-host` plumbing and `core-build.mjs`.
