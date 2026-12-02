# t1114 phase B: frozen interfaces (sub-supervisor, 2026-11-30)

Every phase B worker codes against these shapes. A change goes through the sub-supervisor. Core paths are relative to
`C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ/packages/fluxiq/src/`. `K/` = `framework/automation-service/service/fluxnode/`.
Design background: `../phase-a.md` (sections "Design" 1-11).

## I-1 Contracts (`packages/contracts/src/fluxnode/**`, lane B1)

- **Event `activity`.** Add `"activity"` to `FLUXNODE_RUN_EVENT_TYPES` and export `FLUXNODE_ACTIVITY_KINDS = ["thought","tool","step","check","ask","note","recovery","status","project"]`.
  The event shape is `{runId, seq, at, type:"activity", kind, title: shortText, status?: "started"|"succeeded"|"failed", ref?: id, detail?: personText, flowId?: id}`.
  It is a neutral projection of an activity row: the progress words a person reads. `step` events stay as they are.
- **Result.**
  - `resumeHandle` is also allowed for `stopped`.
  - New optional `waitingReason: "person"|"setup"`, present only with `waiting_for_person`. `setup` means a missing
    model key or similar, and `waitingFor` holds the words.
  - New optional `projectId: id` and `attemptId: id`.
- **Run request.**
  - New optional `context` (`fluxNodeRunContextSchema`, strict), refused with `pipeline`:
    `{ home?: {projectId: id}, conversationId?: id, confirmActs?: "at_start", evidence?: {recordingIds: id[] (1..20)}, processing?: jsonValue, interpretationSpend?: {usd, calls}, taskIdentity?: "spec"|"words", clientSessionId?: id, humanness?: 0..100 }`.
    None of it is in the spec hash.
  - New optional `addBudgetUsd: usd`, allowed only with `resumeHandle`.
- **Control.** `fluxNodeRunControlSchema = {action: "take_over"|"hand_back"}` (strict), and path `runs/{id}/control` in
  `http/paths.ts`.
- **Exports.** Everything is exported from the `fluxnode` barrel. Parsers follow the existing `parseWithZod` pattern.

## I-2 FluxNode service (`K/**`, lanes B2 and B3)

- **Caller.** `FluxNodeCaller` = the existing owner
  `| {principal:"person", policy:"FluxNodeRunner", via:"panel_session"|"paired_client", actorUserId: string, actorSessionId: string}`.
- **Ownership.** A person caller sees and controls only runs it started: `get`, `events`, `answer`, `stop`, `control`
  and `list` refuse another actor's run with `not_found`.
- **New method.** `FluxNodeService.control(caller, runId, {action})` maps to the run's take over / hand back.
- **Runtime selection.** `createFluxNodeService(source)` gains `runtimes?: Pick<AutomationStudioRuntimeBundles, "forRuntime">`.
  - Admission resolves `forRuntime(spec.runtime)`. With nothing registered it falls back to the bound domain, as
    today.
  - An unserved runtime is refused with `invalid_request`.
  - The view goes to the engine as `callerOptions.runtime` (I-3).
- **Run store.** Run records (request, caller, home, status, result, resume handle, idempotency key, event log) go
  through a `FluxNodeRunStore` port. There is an in-memory default, and a persistent implementation in the home
  project's database, so a restart keeps read-back, resume and carry on.
- **`context` (I-1) on `start`:**
  - `home` is the project the Flow lives in. Absent, it is the owner project "FluxNodes". In a home project there is
    one Flow per name, and an existing Flow found by the task's known-flow lookup is used.
  - `taskIdentity:"words"` means the attempt keys the task by words plus origin (no caller `taskKey`; see
    `answer-first/task-key/task-key.ts:18-22`), so a saved chat Flow replays with zero calls.
  - `confirmActs:"at_start"` asks the one permission question at start through the existing chat permission gate. It
    arrives as `person_needed{need:"confirm"}`, and `done` grants.
  - `conversationId` notes the thread (`answer-first/attempt-store/locator.ts` `noteConversation`).
  - `evidence.recordingIds` links recordings to the goal instruction.
  - `interpretationSpend` is folded into the purse.
  - `humanness`, when absent, is the person's stored level.
  - `clientSessionId` is the connected client the run acts in.
- **Results.**
  - A `setup_needed` attempt ends `waiting_for_person` with `waitingReason:"setup"` and its words.
  - A person's Stop gets a resume handle.
  - `addBudgetUsd` raises the budget on resume.
  - A person caller's model calls are paid by that person:
    `caller:{actorUserId, actorSessionId}` to `generateFlowBootstrapAdaptation`.
- **Events (B3).** `K/events/` forwards every activity row on the run's project and flow as an `activity` event,
  besides today's `step`.

## I-3 Engine per-call runtime (`framework/automation-service/service.ts`, `service/flow-bootstrap-commands/contracts.ts`, lane B4)

- `AutomationStudioAnswerFirstCallerOptions` gains `runtime?: AutomationStudioRuntimeView` (`runtime/automation-runtimes/view.ts`).
- When `runtime` is present, the build reads `evidence`, `host`, `nodes` and `domainId` from it in place of the
  service's bound slots, for that call only. Absent, behaviour is unchanged.

## I-4 Registry (frozen with t1113)

- t1113's `registerEnvironment` creates the process's single registry, `fluxiq.runtimeBundles: AutomationStudioRuntimeBundles`,
  and fills it. t1114 only reads it, through `forRuntime`.
- Never create a second registry in production code. Tests use their own instance.
- The wiring line `runtimes: fluxiq.runtimeBundles` lands when t1113 merges.

## I-5 Conversation onto FluxNode (`runtime/conversations/**`, lane B6)

- **Port.** The conversation command context gains
  `fluxNodes: {start(request): Promise<{runId, name} | refusal>; get(runId)}`, already bound to the person caller.
- **Work commands.** `flow.createHere`, `flow.explore`, `flow.improve` and `run.execute` build a run request:
  - `spec` named `chat.<40 hex of the words key>`;
  - goal = the message verbatim;
  - start = `onScreen.pageUrl`;
  - scope = `{sites:[host], acts: declared}`;
  - `context` = `{home: person project, conversationId, confirmActs:"at_start", taskIdentity:"words", evidence, processing, interpretationSpend, humanness, clientSessionId}`.

  They answer the turn with `run: {runId, name}`.
- **No program port.** These commands no longer call `generate-flow-bootstrap-adaptation` or `run-runtime-session`
  through the program port.

## I-6 Chat wrapper (`packages/ui-components/src/chat/fluxnode/`, lane B7)

- **The port a client supplies:**
  ```ts
  type FluxNodeRunPort = {
    start(request): Promise<ChatResult<{ runId: string }>>;
    events(runId, after?): AsyncIterable<FluxNodeRunEventView>;
    answer(runId, eventId, answer: "done" | "declined", note?): Promise<ChatResult<void>>;
    stop(runId): Promise<ChatResult<void>>;
    control(runId, action: "take_over" | "hand_back"): Promise<ChatResult<void>>;
    read(runId): Promise<ChatResult<FluxNodeRunView>>;
  };
  ```
- **On `ChatTransport`.** It gains an optional `fluxNodes: FluxNodeRunPort`.
- **Mappers.** `fluxNodeActivities(events)` turns events into the activity rows `stepMessages` already renders.
  `fluxNodeOutcome(result)` turns a result into a `ChatTaskOutcome`.
- **Widget behaviour.** When a turn's answer carries `run.runId`, the widget follows that run's events. The answer
  card, Stop, Take over, Run again (`start({name})`) and Carry on (`start({resumeHandle, addBudgetUsd})`) go through
  the port.
- **View types.** They are local structural types in the package; it still imports only `fluxiq/ui`.

## I-7 Recordings and the offline engine (lanes B1 addendum, B3, B10a, B10b)

User rules (2026-11-30, both AGENTS.md files): every exploration and repair run's recording is saved with its Flow and used by the offline engine;
the offline engine runs the Flow against every recording of that Flow, the model fixes what fails and runs again until all pass or the purse,
Stop or loop detection ends it (no count of tries ends it); replaced recordings are deleted with the reason noted on the Flow; recordings and
the offline engine are both ON by default and a person or a FluxNode may turn either off.

- **Settings.** `recordings: boolean` and `offlineEngine: boolean`, default true.
  - They are added to FluxNode spec options (`packages/contracts/src/fluxnode/spec/options.ts`), so they work per spec
    and per run through the request's `options`. They are not in the spec hash.
  - One resolver, `resolveAutomationStudioOfflineSettings(layers)`, lives at
    `packages/fluxiq/src/framework/automation-service/service/offline-settings/resolve.ts`.
  - Layers, lowest first: Core default (on); server global (a value the server was started with, passed in at
    construction); panel workspace; panel project; client (the SDK connect options' `settings`, sent on each run as
    request `context.clientSettings`); FluxNode spec options; run options.
  - It returns `{recordings: {value, setBy}, offlineEngine: {value, setBy}}`, where `setBy` is
    `"default"|"server"|"workspace"|"project"|"client"|"fluxnode"|"run"`.
  - No environment variable, authoring mode or code path turns them off. Remove any such switch.
  - Phase E later absorbs this function into a general settings registry.
- **Recording.** The product records a per-attempt gateway trace for every attempt that explores or repairs, while
  `recordings` is on. This is the same gateway trace the Lab's exploration arm records, independent of
  `FLUXIQ_CLIENT_GATEWAY_TRACE`.
  - After the attempt, the trace is saved with its Flow in the home project's store, through the existing payload
    screening. Identical states are stored once (content-addressed). Nothing is written to the repository.
  - Store port `AutomationStudioFlowRecordings`, at `framework/automation-service/service/flow-recordings/`:
    - `list(projectId, flowId)` returns `FlowRecording[]`, each `{recordingId, attemptId, at, route: "explore"|"repair", place, operations}`;
    - `save(projectId, flowId, recording)`;
    - `replace(projectId, flowId, oldRecordingId, newRecordingId, reason)` deletes the old recording and notes the
      reason on the Flow;
    - `notes(projectId, flowId)`.
- **Offline engine (B10b).** After `saveDraft`, on every route that explored or repaired, with `offlineEngine` on:
  - Run the Flow through `runAutomationStudioOfflineStateTrial` against every counted recording of the Flow. The judge
    port calls no model. Simulated datasets go to a throwaway sink. It never acts live and makes zero provider calls.
  - The result is per recording and per step: passed, failed with the reason, data out, not covered. It is presented
    within the current-view allowance.
  - On failures, a repair round is told the gaps, the model edits the draft, and the engine runs again. This repeats
    until every counted recording passes or the purse, Stop or loop detection ends it.
  - The result goes into the attempt's `simulation` slot.
  - **Model tool.** It is offered on every client and environment. Its description is generic: it runs the Flow, or a
    range of its steps, offline against the Flow's recordings. It returns the same per-step outcome and costs nothing
    beyond the call that invoked it. The model can also mark a recording as replaced through it.
  - **Failure semantics:**
    - When on, recordings exist, and the engine cannot run them, the run fails with the cause.
    - When off, or there is nothing to run on, the run carries on and its events and result say so plainly.
    - A saved Flow that runs to its end with nothing to repair skips the engine.
- **Activity and events.** The attempt emits activity rows `detail.kind: "offline"`, with
  `phase: "started"|"ended"`, `scope: "after_draft"|"tool"`, and `outcome?: {passed, failed, notCovered, verdict}` or
  `note?` (why it did not run).
  - B1 adds `"offline"` to the client-gateway activity detail kinds
    (`packages/contracts/src/client-gateway/activity/activity.ts:58`).
  - B1 adds FluxNode run event `offline` = `{runId, seq, at, type:"offline", phase, scope, outcome?, note?}`.
  - B3 maps the rows to that event.
  - The run result gains `offline?: {ran: boolean, verdict?, passed, failed, notCovered, note?, settings: {recordings:{value,setBy}, offlineEngine:{value,setBy}}}`.
  - The wrapper's view model exposes `mode: "live"|"offline"`, with no styling.

## I-8 Server connection (lane B11; frozen with the lead and t1113)

- **The shared type**, in `packages/contracts/src/connection/`:
  `FluxIQServerConnection = { url?: string; credential?: { kind: "api-key"; key: string } | { kind: "paired-client"; token: string } | { kind: "panel-session" } }`.
  An omitted `url` means the local engine (open mode, loopback).
- **`FluxIQ.connect`** (`@fluxiq/sdk`) accepts it. The client entry imports nothing from `process`, `fs` or `os`.
  Node conveniences (`FLUXIQ_KEY`, the key file, the profile, `~/.fluxiq`) resolve to `api-key` behind a Node-only
  entry. Connect options also take `settings?: {recordings?, offlineEngine?}` (I-7, client layer).
- **No hand-written fetch.** The chat wrapper, the panel chat and the extension reach the FluxNode API only through
  the SDK client.
- **The B5 mount accepts all three credential kinds.** A panel session must pass the same-origin CSRF check.

## I-9 Attempt offline input (B10a creates the file first; B10b consumes)

- **File.** B10a creates `packages/fluxiq/src/framework/automation-service/service/flow-recordings/offline-input.ts`
  first thing, verbatim in shape:

```ts
export type AutomationStudioOfflineSettingLayer = "default" | "server" | "workspace" | "project" | "client" | "fluxnode" | "run";
export type AutomationStudioOfflineSettingsResolved = {
  recordings: { value: boolean; setBy: AutomationStudioOfflineSettingLayer };
  offlineEngine: { value: boolean; setBy: AutomationStudioOfflineSettingLayer };
};
export type AutomationStudioFlowRecording = {
  recordingId: string; attemptId: string; at: number; route: "explore" | "repair"; place: string;
  operations: readonly ClientGatewayTraceOperation[]; // screened, as stored
};
export type AutomationStudioFlowRecordings = {
  list(projectId: string, flowId: string): Promise<readonly AutomationStudioFlowRecording[]>;
  save(projectId: string, flowId: string, recording: AutomationStudioFlowRecording): Promise<void>;
  replace(projectId: string, flowId: string, oldRecordingId: string, newRecordingId: string, reason: string): Promise<void>; // deletes old, notes reason
  notes(projectId: string, flowId: string): Promise<readonly { recordingId: string; replacedBy: string; reason: string; at: number }[]>;
};
export type AutomationStudioAnswerFirstOfflineInput = {
  settings: AutomationStudioOfflineSettingsResolved;
  recordings: AutomationStudioFlowRecordings;
  currentRecording(): AutomationStudioFlowRecording | undefined; // this attempt's trace so far, screened
  traceStateDomain: ClientGatewayTraceStateDomain | undefined;
};
```

- **Plumbing.** The answer-first attempt's input (`AF/attempt/run-attempt.ts`) gains `offline?: AutomationStudioAnswerFirstOfflineInput`.
  B10b adds the field; B10a passes the value from `service.ts`.
- **When `offline` is absent** (only possible in old tests), the engine reports "not run: no offline input", plainly,
  as a note.

## I-10 Wave 3 bindings (sub-supervisor, 2026-11-30)

- **Recording traces.** I-9 gains `AutomationStudioFlowRecordingTraces.traceOf(recording) -> {store, traceId}`, in
  `service/flow-recordings/trace-source.ts` (B10a). The offline engine reads whole traces through it.
- **Conversation port (B6 defines, B5 binds).** `service.conversations.bindFluxNodes(port)`, with
  `port: AutomationStudioConversationFluxNodes = { start(caller: FluxNodeCaller, request: FluxNodeRunRequest): Promise<FluxNodeServiceAnswer<{runId, name}>>; get(caller, runId) }`.
  It is defined in `runtime/conversations/` (B6). `programs/_shared/runtime.ts` binds it to the process's one
  FluxNode service (B5).
  - The command context builds the person caller from the turn's actor:
    `{principal:"person", policy:"FluxNodeRunner", via, actorUserId, actorSessionId}`.
- **Settings layers.** The FluxNode service wraps its engine call in
  `AutomationStudioOfflineSettingsCallerLayers.within({client: context.clientSettings, fluxnode: spec.options, run: request.options}, ...)`
  (B2 follow-up). The run result's `offline.settings` carries the resolved values.
- **SDK adapter.** The wrapper's `FluxNodeRunPort` is implemented over an object structurally typed like
  `@fluxiq/sdk/client`'s `FluxIQ` (`startRun`, `follow`, `answer`, `stop`, `control`, `getRun`, `resume`). The
  package adds no SDK dependency; clients pass their SDK client in.
- **Act-class table (T2).** The act-class-to-permission-consequence table (`fluxnode/caller-options.ts:29`) is
  exported from `service/fluxnode/index.ts`.
- **Environment scope (T1, t1113).** At admission, after `forRuntime(spec.runtime)`, call `environmentScopeAllows(environment, view, scope)`
  from `framework/environments/scope/` and the environment's `scope.start` check. Both fail closed with a plain
  cause. The call site is built against the signature now (t1113 is not on dev); tests use a local stub.
