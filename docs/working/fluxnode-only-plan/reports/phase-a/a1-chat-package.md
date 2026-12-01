# A1: Core chat package audit (read only)

Paths: CORE = `fxwork/t1114/!FluxIQ/packages`, EXT = `fxwork/t1114/!FluxIQWebExtension/apps/extension/src`. `UI` = `CORE/ui-components/src/chat`.
Everything below was read, nothing run.

## 1. Public exports and ports

Package `@fluxiq/ui-components` 0.18.0 (`ui-components/package.json`). Barrel `UI/index.ts:7-67`. Depends only on `fluxiq` (workspace); source imports only `fluxiq/ui` (61 imports: `ClientGatewayActivity`, `ActivityDisplay`, `activityActionOf`, `isInternalStep`, `stepRecovery`, ...) plus its own `model-access/`. No Node built-ins, no extension API (`README.md`).

| Export (UI/index.ts) | Kind |
| --- | --- |
| `createChatWidget(transport, options)` -> `ChatWidget` (`chat-widget.ts:119`) | mount |
| `createChatWindow`, `conversationLauncherLabel` (`window/`) | launcher/window |
| `createActivityFeed(deps,onChange)`, `threadRefreshWanted` (`feed/activity-feed.ts:65`) | activity feed |
| `createHoldControl/StopControl/HumannessControl`, `humannessWords` | run controls |
| `answerModel`, `createAnswerReader`, `createAnswerView`, `hasAnswerTurn` | answer turn |
| `buildChatStream`, `stepMessages`, `actionCard`, `cardWords`, `stepWords`, `createTurnClock`, `followedRunTarget`, `activityForTarget`, `CHAT_STEP_MESSAGE_LIMIT` (`stream/index.ts`) | stream models |
| `parseThreadList`, `sortThreadsForList`, `threadOptions`, `unansweredThreadCount`, `conversationDisplayTitle`, ... | thread list |
| `parseAssistantText`, `renderTextBlocks` | text format |
| `bindChatProjectNavigation`, `createProjectDraftOwner`, `createChatOwnerContext`, `emptyStateModel`, `isAtBottom`, `stepText` | misc |
| `export * from ports/` (`ports/index.ts`) | all port types below |

Ports (types a client supplies), all in `UI/ports/`:

| Port | Signature (one line) | Where |
| --- | --- | --- |
| `ChatTransport` | `{conversation, activity, runs, recordings?, models?, modelKeys?, changes?, results?, taskSettings?}` | transport.ts:174 |
| `ChatConversationPort` | `listThreads(q)`, `readThread(q)`, `send(ChatSend)`, `answer(ChatAnswer)`, opt `listAllThreads/newThread/renameThread/deleteThread`; all return `Promise<ChatResult<..>>` with Core records unchecked | transport.ts:90 |
| `ChatSend` | `{text, conversationId?, projectId?, subjectKind?, subjectId?, title?, onScreen?}` | transport.ts:48 |
| `ChatAnswer` | `{askId, kind, value?, projectId?, authorizationPin?, turn?}` | transport.ts:68 |
| `ChatActivityPort` | `read()`, `subscribe(l)`, opt `setOverlay` | transport.ts:130 |
| `ChatChangesPort` | `subscribe(l:({conversationId?})=>void)`, `complete?` (true = no polling) | transport.ts:121 |
| `ChatRunPort` | `stop({projectId,flowId?,runId?})`, `takeOver`, `handBack`, opt `openInstructions` | transport.ts:145 |
| `ChatRecordingsPort` | `list({page,pageSize})` | transport.ts:164 |
| `ChatModelsPort` / `ModelKeysPort` | `readKeys()` / key read+change (model-access) | transport.ts:169,181 |
| `ChatResultsPort` | `readThread`, `readAttempt`, `exportRows`, `runAgain`, opt `addBudgetAndCarryOn`, `reportsSpend?` | results.ts:177 |
| `ChatTaskSettingsPort` | `read(task)`, `setHumanness(req)` | task-settings.ts:29 |
| `ChatAskPort` | `present(ask)->ChatAskPresentation|null`, opt `reauthorize(req)` | ask.ts:79 |
| `ChatAttachmentPort` | host draws an attachment | attachment.ts:13 |
| `ChatOpenControlFactory`, `ChatHostStatus` | host's "Open FluxIQ" control; `{connected, ownerKey, projectId?, projectName?, recording}` | host.ts:9,22 |
| `ChatActivityState` | `{current, display, recent, history?, overlay, live}` of `ClientGatewayActivity` | activity-state.ts:14 |
| `ChatWidgetOptions` | `onConversation, contextLine, onExtract, openControl, onModelKeyAction, ownerKey, threads, chatBar, activity (shared feed), welcome, fallback, history, asks, attachments, turnMeta, pendingBanner, composer` | widget/options.ts |
| `leaseTransport(transport, valid)` (internal helper) | wraps every request so a stale owner gets `CONTEXT_CHANGED` | lease-transport.ts:28 |

## 2. Stream models: what the chat renders, from what

| Chat surface | Wire source | Produced server-side |
| --- | --- | --- |
| Person/assistant turns, asks | `CoreTurn`/`CoreAsk` read by `parseThreadPage` (`conversation/core-thread.ts:33-64`) from `get-conversation` | conversation service (`framework/automation-service/service/conversation-requests/`) |
| Step messages and action cards (decision, repair, check, step, recovery, ask, note, action, project) | `ClientGatewayActivity` (`contracts/src/client-gateway/activity/activity.ts:35`; `detail.kind` thought/tool/step/check/ask/note, `step`, `status`, `agent`, `request`, `final`) -> `stepMessages` (`stream/step/messages.ts`) -> `buildChatStream` (`stream/stream-items.ts:38-62`) | Core activity hub (`runtime/activity/default-hub.ts`, `automationStudioActivityHub`); pushed over gateway `server.activity` |
| Live status line / work header | `ActivityDisplay` in `ChatActivityState.display` (`fluxiq/ui`) | derived client-side by `fluxiq/ui` activity-status |
| Answer turn (rows, verdict, spend, humanness, Run again, Carry on) | `ChatTaskOutcome` (`ports/results.ts:136`) from `ChatResultsPort.readThread/readAttempt` | Core task attempts (`taskOutcomes`, `list-conversation-task-attempts` endpoints.ts:182) |
| Thread list, unanswered count | `list-conversations` | conversation service |
| Re-read trigger | `ChatChangesPort` push (`server.conversation_changed`) | server |

Stream item kinds (`stream-items.ts:31`): `turn | step | answer`. Chat state is therefore two joined streams: persisted thread turns + gateway activity events, keyed by `activityId`/conversation, plus attempt outcomes.

## 3. Transport: what the chat sends

The package itself sends nothing; each port call is below. Core endpoint names: `api-contracts/automation/endpoints.ts:173-182`. Handlers: `CORE/fluxiq/src/programs/automation-studio/api/handlers/conversations.ts`.

| Port call | Endpoint (Core program API) | Handler | Starts build/run? |
| --- | --- | --- | --- |
| `listThreads`, `listAllThreads` | `list-conversations` | conversations.ts:100-126 | no |
| `readThread` | `get-conversation` | conversations.ts:205-216 | no |
| `send` (first message) | `open-conversation` then `append-turn` | conversations.ts:147-158, 228-239 | see next row |
| `send` (into thread) | `append-turn` with `capabilities`+`onScreen`; shape `ConversationTurnAppendRequest` | `appendConversationTurnForRequest` (`conversation-requests/append-turn.ts:29-70`) | **YES.** With `capabilities` present Core interprets the text (`respondToPersonTurn`, known-task shortcut) and `startAutomationStudioConversationCommand` (append-turn.ts:62) executes a catalog command (`runtime/conversations/commands/catalog.ts`: `run.execute`, `flow.explore`, `flow.createHere`, `flow.improve`, ...) which starts the build/run. Answer: `{turn, response:{..., execution}, problem}` |
| `answer` | `answer-ask` (`{projectId, askId, kind, value, authorizationPin}`) | conversations.ts:245-259 -> `answerConversationAskForRequest`; can resume a parked task | resumes work only |
| `newThread` | `open-conversation` `fresh:true` | conversations.ts:147 | no |
| `renameThread`, `deleteThread` | `rename-conversation`, `delete-conversation` | endpoints.ts:175-176 | no (Core web only; extension omits) |
| `runs.stop` | `cancel-flow-bootstrap` (build) / `cancel-runtime-session` (run) | handlers/llm-generation.ts:20-29; handlers/runtime-execution.ts:34-47 | stops |
| `runs.takeOver` / `handBack` | `pause-runtime-session` (`takeControl`) / `resume-runtime-session` (`afterManualAction`) | handlers/run-control.ts:83 | control |
| `activity.read/subscribe` | gateway push `server.activity`; `read` is host-local state | `runtime/activity/default-hub.ts`; handlers/activity.ts | no |
| `changes.subscribe` | gateway `server.conversation_changed` | server | no |
| `results.readThread/readAttempt` | `taskOutcomes` / attempt read (EXT constant `AUTOMATION_PANEL_MESSAGES.taskOutcomes`) | answer-first attempt endpoints | no |
| `results.runAgain` | `run-task-again` | answer-first/run-again | **YES** (new attempt of a task) |
| `results.addBudgetAndCarryOn` | `carry-on-task-attempt` | answer-first | **YES** (continues an attempt) |
| `results.exportRows` | `runDetail` + `exportDataset` | run endpoints | no |
| `taskSettings.setHumanness/read` | `update-task-settings`, `list-project-tasks` | settings endpoints | no |
| `models/modelKeys` | model readiness / keys endpoints | secrets endpoints | no |
| `recordings.list` | `list-recordings` | recording endpoints | no |

Nothing in the package touches `/api/fluxnode/v1/*` (`contracts/src/fluxnode/http/paths.ts:23-31`). The chat's build/run start is the interpreted `append-turn` path, not a FluxNode run request.

## 4. Extension adapter (EXT/panel/chat, EXT/background/panel)

Ports implemented: `conversation`, `activity`, `changes`, `runs`, `recordings`, `models`, `modelKeys`, `results`, `taskSettings` (`transport/create-extension-chat-transport.ts:22-32`), plus `asks` (`asks/ask-port.ts:20`), shared activity source (`feed/shared-activity-feed.ts:34`), thread memory, welcome, host status. Each port forwards one `RUNTIME_MESSAGES` message to the background (`shared/constants.ts:39-83`), which relays to a Core endpoint by pairing token.

More than a port binding:

| Where | What it does | Kind |
| --- | --- | --- |
| `background/panel/conversation-relay.ts:110-131` | `send`: no thread -> `open-conversation` then `append-turn`, merges payloads | conversation logic |
| conversation-relay.ts:166-195, `chat-capabilities.ts` | builds `capabilities` (CHAT_CAPABILITIES + requested), always sent so Core interprets | request building |
| conversation-relay.ts:199-242 | `onScreen` assembly (flowId/subflowId/runId/recordingId, active tab `pageUrl` via `acceptedPageUrl`) | request building |
| conversation-relay.ts:70-108, 148-161 | list/get/list-all routing, project-subject id fill, `panel` subject mapping | routing |
| `background/panel/run-control.ts:41-70` | Stop: flowId -> `cancel-flow-bootstrap`; runId -> `cancel-runtime-session`; else lists active sessions and cancels (`ACTIVE_RUN_SCAN_LIMIT`) | engine/routing logic |
| `panel/chat/transport/ports/conversation.ts:61-91` | answer gated on user activation; `list-all`/`open` message building | policy |
| `panel/chat/transport/ports/results/results-port.ts:42-122` | holds finished runs from the activity feed (`createThreadOutcomes`, `held.add`), merges with Core attempts (`mergedOutcomes`), runAgain falls back to `runAutomation(flowId)` when no attempt exists (lines 98-114) | result logic |
| `results/outcome-of-run.ts:1-86`, `dataset-rows.ts:1-48` | builds a `ChatTaskOutcome` from `runDetail` + export; 50-row preview, column labelling; "unverified" label | engine/result logic |
| `results/read-core-outcomes.ts`, `read-task-outcome.ts` | parse `taskOutcomes` records into `ChatTaskOutcome` | contract parsing |
| `asks/present-ask.ts:1-147` | ask copy, button labels (Lab matches exact words), person_check handling, "no PIN here", assistant-ask refusal | extension-specific presentation |
| `asks/work-watch.ts` | tracks "working" from activity state | state logic |
| `task-settings/*` | humanness read via `list-project-tasks` + starting humanness | settings logic |
| `thread-memory/*` | remembers thread per window in `chrome.storage.session` | host port (legitimate) |

Pure host bindings (keep): `activity.ts`, `changes.ts`, `recordings.ts`, `models.ts`, `runs.ts` (message forwarding), `thread-memory`, `settings/on-page-status-*`, `host-status.ts`, `owner-context.ts`.

## 5. Core panel

Yes. `apps/web/src/features/chat-widget/ChatWidget.tsx:98` calls `createChatWidget(transport, ...)`; `ProgramChatWidget.tsx:67` builds the transport with `createProgramChatTransport(api: ProgramCommandTransport, ...)` (`transport/program-chat-transport.ts:28-37`). Transport is the panel's program API (`api.post("list-conversations" | "open-conversation" | "append-turn" | ...)`, e.g. `transport/conversation-port.ts:38-123`), the same endpoints as the extension via gateway relay. Core panel composes a `panel` port (`panel-conversation-port.ts`) and `composed-conversation-port.ts` for panel-assistant threads. It duplicates, in `apps/web`, the same open-then-append and on-screen logic the extension has in the background: two client-side copies of conversation/request-building. `ChatDock.tsx` uses `createChatWindow`.

## 6. Gap list: making it a FluxNode wrapper

FluxNode run events (`contracts/src/fluxnode/run/event.ts:14-72`): `step{flowId,stepId,label,state:started|succeeded|retrying|failed|skipped,attempt?}`, `person_needed{eventId,need:sign_in|human_check|confirm|other,reason,waitUntil?}`, `check_needed`, `transform_needed` (SDK-only callbacks), `cost{cost,budgetUsd}`, `ended{result}`. Request: `fluxNodeRunRequestSchema` (`run/request.ts`: spec|name|resumeHandle|pipeline + inputs, overrides, idempotencyKey). Result: `achieved|budget_out|stopped|waiting_for_person` (`run/result.ts`). HTTP: `POST runs`, `GET runs/{id}/events` (SSE), `POST runs/{id}/answers`, `POST runs/{id}/stop`. Server step source: `fluxnode/events/step-events.ts:15-29` only forwards `detail.kind` step|tool rows with a label, dropping thought, check, ask, note, project, recovery, skipped, status, agent, request.

Compatibility of existing components with FluxNode events:

| Chat component | With FluxNode events |
| --- | --- |
| Composer, thread list, thread view, turn rendering, text format | unchanged (turns are local/persisted, no run events) |
| Step message list / action cards | **mapping needed**: `stepMessages` consumes `ClientGatewayActivity`. A `step` event maps to a synthetic activity (`detail.kind:"step"`, `title=label`, `status` from state, `ref=stepId`; `retrying`->failed + `attempt`, `skipped`->`detail.skipped`). Decision text, repair, check, thought rows have no FluxNode event: the wrapper loses reasons unless the event contract gains a `thought`/`note` event |
| Ask cards | **mapping needed**: `person_needed` -> `CoreAsk`-like with `ask.id=eventId`; answer goes to `POST runs/{id}/answers` (`person_answer`: done|declined), not `answer-ask`. `ChatAskPort.present` can own this; ChatAnswer needs a `runId` |
| Stop / Take over / Hand back | Stop maps to `POST runs/{id}/stop`; Take over / Hand back (pause/resume runtime session) have **no FluxNode equivalent** |
| Work header, live status line (`ActivityDisplay`) | needs mapping: `cost` + step state to `ActivityDisplay`; no `status` (waiting on model/page/pace) events |
| Answer turn (`ChatTaskOutcome`, rows, verdict, spend, humanness, Run again, Carry on) | **mapping needed**: from `ended.result` (`outputs`, `verdict`, `cost`, `datasets`, `resumeHandle`, `waitingFor`). Run again = new run request; Carry on = run with `resumeHandle` (budget_out). Attempt provenance/acts/loop counts (`ChatAttemptAct`, `ChatAttemptLoopCount`) have no FluxNode source |
| Model keys card, recordings attach, onExtract | host/Core features, outside FluxNode events |

Concrete changes:

1. Add a FluxNode run port beside (not inside) `ChatConversationPort`: `startRun(request: FluxNodeRunRequest)`, `events(runId, afterSeq)` (async iterable or subscribe), `answer(runId, eventId, answer)`, `stop(runId)`, `resume(handle)`, mirroring `/api/fluxnode/v1/runs*` and `@fluxiq/sdk` `FluxIQ` client (`sdk/src/client/fluxiq.ts`, `follow-run.ts`, `execute-run.ts`). It is a transport the client supplies, preserving the "package knows no transport" rule.
2. Send path: `ChatSend` becomes a message turn plus a run request. Needs a decision on where "message -> FluxNode spec/pipeline/name" happens (interpretation is the server lane; client side only builds `{name|spec, inputs, correlationId=conversationId, idempotencyKey=turnId}`). Remove `capabilities`/`onScreen` request building from both client copies (EXT conversation-relay.ts:166-242, `apps/web/.../transport/with-on-screen.ts`) once the run request carries `inputs`.
3. Add an event-to-view mapper in `stream/` (`fluxNodeEventActivities(events)` -> `ClientGatewayActivity[]`) so `stepMessages`/`buildChatStream` render unchanged, or add a native `FluxNodeRunEvent` branch to `ChatStreamItem` (`stream-items.ts:31`). First is the smaller change; the second removes the gateway-activity dependency.
4. Replace `ChatActivityPort`/`ChatActivityState` (`ClientGatewayActivity` push) with run-event subscription state: `ChatActivityState.current/display/recent/history` derive from the run's events plus `cost`.
5. Results: add mapper `ended.result` -> `ChatTaskOutcome`; drop EXT `outcome-of-run.ts`/`dataset-rows.ts`/`results-port.ts` held-run logic in favour of one package mapper. `runAgain/addBudgetAndCarryOn` become run requests.
6. Event gaps to close in Core (other lane or contract change): no thought/decision/check/note/recovery/skipped/agent/status events (step-events.ts forwards step and tool rows only); no pause/take-over; `step` has no `row`/loop pass field; no persisted attempts (provenance, acts).
7. Move shared logic into the package so each client supplies only transport + host ports: open-then-append, answer-gating, Stop routing (EXT run-control.ts), ask presentation defaults (`present-ask.ts`), outcome building. Core panel `apps/web/.../transport/*` shrinks the same way.

Dependency rules to keep (`scripts/structure-audit/config.mjs:215-229`): `ui-components/src` may import only `fluxiq/ui` (and `@fluxiq/contracts` types via it) and itself; it is exempt from the DOM-words rule but is inside `domainWordingPaths`, so no web-domain sentences; no Node built-ins, no browser-extension API; `fluxiq` must never import it. Importing `@fluxiq/contracts/fluxnode` is not in the current import set (only `fluxiq/ui`); the FluxNode event/request types would need either re-export through `fluxiq/ui` or an explicit allowance, and `@fluxiq/sdk` is Node-oriented so its transport should stay in the client, not the package.

## Not verified
Exact line of each handler beyond those cited; contents of `answer-first` attempt endpoints (names only); whether `@fluxiq/contracts` is importable from ui-components under its tsconfig (not checked); runtime behavior of any path.
