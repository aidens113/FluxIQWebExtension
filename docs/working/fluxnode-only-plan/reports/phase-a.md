# Phase A report: FluxNode-only audit and design (t1114)

Sub-supervisor report, 2026-11-30. Read-only phase: no source edits, no git, no builds, no tests, no runs.
Trees read: Core `fxwork/t1114/!FluxIQ` (HEAD `5206f4085`), downstream `fxwork/t1114/!FluxIQWebExtension` (HEAD `5beeb75e8`).
Core paths are relative to `packages/fluxiq/src/` unless they start `packages/`, `apps/` or `scripts/`.
`S/` = `framework/automation-service/service/`, `K/` = `S/fluxnode/`, `AF/` = `S/answer-first/`.
Worker reports, with more detail and line evidence, are in `reports/phase-a/` (a1, a2, a2b, a3, a4).

## Outcome

Partial, awaiting approval. The four findings are complete and spot-checked against the code. The design, the open
decisions with recommendations, and the phase B lanes are below. Phase B needs the lead's approval of the decisions,
mainly D1, D2 and D5.

## Headline

1. **The engine has one real entry.** Everything that builds, trials, repairs or replays goes through
   `service.generateFlowBootstrapAdaptation` (`framework/automation-service/service.ts:1483`). Saved-Flow runs go
   through `runRuntimeSession` (`service.ts:2435`) and `projectParts.run`. FluxNode reaches the engine only through
   the first, always in answer-first mode (`K/run-fluxnode.ts:123-126`, verified). There are 9 other production doors
   (table in finding 2).
2. **The FluxNode API cannot serve the extension or the panel today** (my own finding, verified):
   - The API is open-mode only. It is loopback only and refuses any request carrying `Origin`
     (`server/fluxnode-api/check-open-mode-guards.ts:17-30`). The extension's service worker and the panel page both
     send `Origin`.
   - The caller is a fixed owner: `FluxNodeCaller = {principal:"owner", policy:"FluxNodeRunner", via:"open_mode"}`
     (`K/fluxnode-service.ts:28-32`). The model caller is `fluxnode.owner` (`K/create-fluxnode-service.ts:67`).
   - The FluxNode service is created only by the headless CLI (`server/cli/run-command.ts:66`, `run-dev.ts:76-77`).
     The panel app (`apps/web`) has no `/api/fluxnode` route and creates no FluxNode service, and the extension pairs
     to the panel app.
   So the first piece of phase B is a FluxNode service in the panel's process, behind the panel session and the
   paired-client token, acting as the person.
3. **The framework draft already runs in the default path.** The path map was wrong about this.
   `runtime/llm/evidence-loop.ts:173` composes the draft after every call that lands. Every Answer First round passes
   `draft:{…}` (`AF/attempt/round.ts:124-139`), and the model only edits it through `amend_draft`. Verified at
   `evidence-loop.ts:170-180`.
4. **No offline simulation runs in Answer First.**
   - The simulation that matches the user's 2026-11-03 rule (`S/offline-trial/state/run.ts:49`) says "Wired into no
     live path" (`:10`, verified). Only the web Lab experiment calls it.
   - Product tracing is off by default, so there is no recording to simulate against.
   - The contract's `simulation` slot (`packages/contracts/src/task-attempts/task-attempt.ts:57-71`) is never filled.
5. **`AutomationStudioRuntimeBundles` has no production instance and no consumer at all**, and
   `AutomationStudioRuntimeView` is unused (grep, verified). The service binds one domain per process through its slots
   (`service.ts:390-391,428,522-524`; `domainReadings` at `:1483` reads `this.ioRuntime?.domainId`).

## Finding 1: the chat package today (A1, verified in part)

- **Package.** `@fluxiq/ui-components` chat. Its barrel is `packages/ui-components/src/chat/index.ts:7-67`. It imports
  only `fluxiq/ui`, and the audit pins that (`scripts/structure-audit/config.mjs:215-229`).
- **Ports.** The client supplies `ChatTransport` = `{conversation, activity, runs, recordings?, models?, modelKeys?,
  changes?, results?, taskSettings?}` (`ports/transport.ts:174`). It also supplies `ChatAskPort` (`ports/ask.ts:79`),
  `ChatAttachmentPort`, the host status and the open control.
- **What it renders, from two joined streams:**
  - persisted thread turns, from `get-conversation` (`conversation/core-thread.ts:33-64`);
  - gateway activity (`ClientGatewayActivity`, pushed as `server.activity`). `stepMessages` and `buildChatStream`
    turn it into step messages and cards (`stream/stream-items.ts:31,38-62`).
- **Answer turn.** It is built from `ChatTaskOutcome`, read through `ChatResultsPort` (`ports/results.ts:136,177`).
- **Transport.** Work starts in three places:
  - `append-turn` with `capabilities`, which Core interprets: `conversation-requests/append-turn.ts:62` then
    `runtime/conversations/commands/*`;
  - `run-task-again`;
  - `carry-on-task-attempt`.

  Stop, take over and hand back use `cancel-flow-bootstrap`, `cancel-runtime-session`, `pause-runtime-session` and
  `resume-runtime-session`. Nothing in the package touches `/api/fluxnode/v1`.
- **Extension adapter.** `apps/extension/src/panel/chat`, with `background/panel`. It implements every port, but also
  holds logic that belongs in the package:
  - open-then-append, the `capabilities` build and the `onScreen` build (`background/panel/conversation-relay.ts:110-242`);
  - Stop routing (`background/panel/run-control.ts:41-70`);
  - held-run results and outcome building (`panel/chat/transport/ports/results/*`);
  - ask presentation (`asks/present-ask.ts`).
- **Core panel.** It mounts the same package (`apps/web/src/features/chat-widget/ChatWidget.tsx:98`) through its own
  program-API transport (`transport/program-chat-transport.ts:28-37`). That is a second copy of open-then-append and
  on-screen.
- **Gap to a FluxNode wrapper.**
  - A run port mirroring `/runs`, `/runs/{id}/events`, `/answers` and `/stop`.
  - An event-to-activity mapper, so `stepMessages` renders unchanged.
  - A result-to-outcome mapper.
  - The shared client logic moved into the package.
  - The FluxNode event stream itself is too thin. `K/events/step-events.ts:15-29` forwards only `step` and `tool`
    activity (verified), so thoughts, checks, notes, recovery and status are lost. There is no take over or hand back.

## Finding 2: production doors other than the FluxNode service (A2, A2b; spot-checked)

| # | Door | Handler | Engine | Callers | FluxNode replacement |
|---|---|---|---|---|---|
| 1 | `generate-flow-bootstrap-adaptation` | `programs/automation-studio/api/handlers/llm-generation.ts:73` -> `S/flow-bootstrap-requests/generate.ts:132` | build, any mode | Panel Build/Explore `apps/web/src/features/automation-studio/authoring/BlankFlowAuthoringPanel.tsx:156`, `ImproveFlowPanel.tsx:98`; panel assistant `.../capabilities/catalog/flows.ts:77,93,124`; chat `runtime/conversations/commands/build.ts:187,247` (verified); Lab `test-runner/src/flow-lane/creation/build-proposal.ts:390`, `recorded-attempt-replay/capture/command.ts:61`, demo-workspace intercepts | A FluxNode run. Delete the endpoint and `S/flow-bootstrap-requests/` |
| 2 | `run-runtime-session` | `handlers/runtime-execution.ts:52` -> `S/run-requests/run-session.ts:84` | `runRuntimeSession` (repair with `explore_and_adapt`) | Panel `features/flows/editor/use-run.ts:29`, `FlowRunView.tsx:209,244`; assistant `catalog/running.ts:44`; chat `commands/run-flow.ts:71` (verified); extension `background/automation-relay/automation-relay.ts:68`, `shared/protocol.ts:386`; Lab `existing-fluxiq-control.ts:404`, `run-scenario.ts:383` | A FluxNode run of the Flow's FluxNode (replay, plus repair in the same attempt) |
| 3 | `start-runtime-session` | `runtime-execution.ts:16` | queue only | Panel fallback `FlowRunView.tsx:236`; assistant; Lab `existing-fluxiq-control.ts:388` | Remove; the run record is the queue |
| 4 | `run-task-again` | `handlers/task/attempt-run-again.ts:28` -> `AF/run-again/run-again.ts:37` | via 1 | Extension `automation-relay.ts:119`; paired list | A new run by name, with a fresh act scope |
| 5 | `carry-on-task-attempt` | `handlers/task/attempt-carry-on.ts:32` -> `AF/carry-on/carry-on.ts:25` | via 1 | Extension `automation-relay.ts:127` | `resumeHandle` with added budget; needs a handle for `stopped` and persistence |
| 6 | `append-turn` (chat commands) | `handlers/conversations.ts:228` | calls 1 and 2 through `context.port.call` | Extension `conversation-relay.ts:120,128`; panel chat; Lab `extension-chat-check/run-chat-check.ts:180` | Stays as the conversation surface; its work commands call `FluxNodeService.start` |
| 7 | `run-project-part` | `handlers/project-parts.ts:67` | `projectParts.run` | Extension `background/automation-relay/parts-relay.ts:44` only | Remove the endpoint and relay (parts are retiring); internal build use stays |
| 8 | `cancel-flow-bootstrap`, `cancel-runtime-session`, `pause/resume-runtime-session`, `get-runtime-run-control` | `llm-generation.ts:20`, `runtime-execution.ts:34`, `run-control.ts:62,83,103` | control | Panel `chat-widget/transport/run-port.ts`, extension `background/panel/run-control.ts`, Lab | `POST runs/{id}/stop` plus a new run control (take over / hand back) |
| 9 | `replay-policy-against-recording` | `handlers/recordings.ts:536` | `replayPolicyAgainstRecording` `service.ts:1145` | none | Dead; remove |

- **In-process doors:**
  - `fluxiq/automation` exports the `AutomationStudioService` class.
  - `runAutomationStudioRecordedTraceSession` is exported at `framework/automation-service/public/index.ts:10` and has
    no production caller.
  - Downstream, `apps/extension/e2e/site-reset/project-build.ts:28` uses the class.
  - The Lab uses it in `test-runner/src/recorded-attempt-replay/product-runtime.ts:73-87` and
    `offline-trial-experiment/**` (`runAutomationStudioOffline{Candidate,State}Trial`, whole-trial ports).
- **Not doors:**
  - `review-flow-adaptation` (Flow version edits);
  - `execute-client-action` (the recorder's raw act, `handlers/client-gateway.ts:121`);
  - `test-flow-map-route-condition` (pure).

  These are in decision D7.
- **Modes.** `legacy`, `candidate` and `project` lose every production caller once door 1 goes. Improve (`mode:"extend"`)
  currently becomes `candidate` (`flows/authoring/model/authoring-mode/build-authoring-mode.ts:19`).
- **Downstream already on FluxNode.** Only `test-runner/src/fluxnode-host-proof` uses it, through `@fluxiq/sdk` against
  the headless engine.

## Finding 3: simulation trace (A3, verified at the key lines)

- **Default attempt.** `AF/attempt/run-attempt.ts:89` runs either:
  - the staged saved-Flow run: live, no model, judged or accepted on record (`AF/attempt/flow-stage.ts`,
    `AF/completion/replay-stands.ts`); or
  - evidence-loop rounds (`AF/attempt/rounds.ts`, `round.ts:160`).

  It ends in `AF/attempt/ending.ts`:
  - `saveDraft` saves a candidate draft (`:62`);
  - task memory is written (`:69-70`);
  - `applyProven` writes the person's Flow only after a proven whole run (`:71`).
- **Framework draft: built and in the default path.** It is `runtime/flow-authoring/draft/compose/compose.ts:1-38`, run
  from `evidence-loop.ts:173`. Two comments still describe the model as author: `AF/attempt/round.ts:2` and
  `AF/attempt/draft-save.ts:1`.
- **Simulation: three implementations, none reached by Answer First.**
  - A: P6 offline-first, `S/offline-first/whole.ts:27`. Candidate and project builds only. It replays a live *trial*,
    not the exploration, and pays a judge.
  - B: the state-engine simulation, `S/offline-trial/state/run.ts:49`. This is the user's rule. It is pure, calls no
    model, and is wired nowhere.
  - C: the recorded-trace session, `S/recorded-trace-session/session.ts:6`. Lab only.
- **Recordings exist only when tracing is on.** That is `FLUXIQ_CLIENT_GATEWAY_TRACE`, off in the product
  (`runtime/recording/gateway-trace/environment.ts:1-7`).
- **Environment.** B's Core side is neutral behind `ClientGatewayTraceStateDomain`
  (`client-gateway/trace-state/types.ts:64-77`). Its only implementation is downstream `webTraceStateDomain`
  (`domain/src/runtime/offline-reads/state-domain/web-trace-state-domain.ts:14`), not reachable through
  `getTargetHooks` (`runtime/native-nodes/native-node-runtime.ts:102`).
- **What brings it into the default path for every client:** design section 7.

## Finding 4: chat-only behaviours mapped to FluxNode (A4, verified at the key lines)

| Behaviour | Today | FluxNode today | Design (section 3) |
|---|---|---|---|
| Message interpretation | `runtime/conversations/instructions/interpret.ts`; goal = the message verbatim, start = `onScreen.pageUrl` (`commands/build.ts:245-246`) | none | Stays server-side; a work decision becomes a synthesized spec plus `FluxNodeService.start` |
| Known-task zero-call shortcut | `instructions/known-task.ts:46-69` (nine named misses) -> `get-task-known-flow` -> `AF/route/known-flow.ts:7-11`, key `AF/task-key/task-key.ts:18-22` (verified) | `runs {name}` replays with no model | Keep the nine misses. A message-origin run keeps the words-plus-origin task key (D2), so the existing memory and Flow are found unchanged |
| One permission question at start | `AF/chat-permission/start.ts:1-14`, held grants `held-grants.ts` | standing grant `scope.acts`; the person sink grants on `done` (`K/events/person-sink.ts:1-10`) | Run option `confirmActs:"at_start"` turns on the existing start gate. The ask arrives as `person_needed{need:"confirm"}`; the answer goes to `runs/{id}/answers` |
| Thread read-back | `noteConversation` (`generate.ts:125-126`, `AF/attempt-store/locator.ts:79-85`) | none | Run option `conversationId`; the service notes it and links the run on the thread |
| Run again | `AF/run-again/run-again.ts:37-54` (refuses while a stopped attempt holds a lasting act; double-press claim) | new run by name | `runs {name}` with an `idempotencyKey` per press; move the lasting-act refusal into FluxNode run admission |
| Carry on | `AF/carry-on/carry-on.ts`, survives restart | `resumeHandle` for `budget_out` and `waiting_for_person` only, in memory (`K/run-registry.ts:1-11`, verified) | Handle also for `stopped`; added `budgetUsd` allowed on resume; persisted runs |
| Humanness | person's stored level, `S/person-humanness/person-humanness.ts:25-29` | `options.humanness`; caller is the owner, so the person's level is never read | Person principal, so the service reads the person's level when `options.humanness` is absent |
| Attached recording | `attachedRecordingId`, linked on the goal (`commands/create-here.ts:63-84`) | none | Run option `evidence:{recordingIds}`, outside identity |
| Setup-needed | `AF/setup/setup-needed.ts:28-35` | swallowed: only `status==="answered"` is kept (`K/run-fluxnode.ts:127`, verified) | `waiting_for_person` with a `setup` reason and the words |
| Stop | `cancel-flow-bootstrap` by project and flow | `runs/{id}/stop` (`K/run-fluxnode.ts:121,141-145`) | The wrapper holds the `runId` |
| Progress words | activity `note` (`AF/attempt/say.ts:5-7`) | dropped (`K/events/step-events.ts:20`) | One `activity` run event (section 2) |
| Budget | interpretation cost folded into the purse (`generate.ts:99-104`) | `options.budgetUsd` | The service subtracts the interpretation cost it was given |

- **The two doors differ in:** goal; start; scope; check (judge only, or typed check plus judge); key (words plus
  origin, or `caller` + name + spec hash, `K/caller-key.ts:9-13`); Flow home (the person's project, or the owner
  project "FluxNodes", `K/owner-flows.ts:25-26`); persistence (on-disk attempts, or in-memory runs).

## Design

### 1. One entry

- `FluxNodeService.start` is the only caller of `generateFlowBootstrapAdaptation`, and runs no longer use
  `runRuntimeSession` at all.
- Every client reaches it through the FluxNode API:
  - the SDK and the CLI in open mode, unchanged;
  - the panel and paired clients through a new authenticated mount (section 5);
  - Core's own conversation service in process, as a FluxNode client.
- Answer First is the only authoring mode. `legacy`, `candidate` and `project` are deleted with their dirs
  (`S/candidate-*`, `S/project-build*`, `S/offline-first`), after D7.

### 2. Contracts (`packages/contracts/src/fluxnode/**`, all additive)

- **Caller.** `FluxNodeCaller` gains `{principal:"person", actorUserId, actorSessionId,
  via:"panel_session"|"paired_client"}`. Open mode stays `owner`.
- **Run request `options`, all outside the spec hash:**
  - `home?: {projectId}`, where the Flow lives;
  - `conversationId?`;
  - `confirmActs?: "at_start"`;
  - `evidence?: {recordingIds}`;
  - `processing?`;
  - `interpretationSpend?: {usd, calls}`;
  - `taskIdentity?: "spec" | "words"` (D2).
- **Resume.** A resume may add `budgetUsd`.
- **Events.** A new `activity` event `{kind: thought|tool|step|check|ask|note|recovery|status, title, status?, ref?,
  attempt?, detail?}`. It is a neutral projection of `ClientGatewayActivity`, so the chat renders every row it renders
  today and an SDK sees the same progress words. `step` stays for compatibility.
- **Result.**
  - `waiting_for_person` gains reason `setup` with words;
  - `stopped` gets a `resumeHandle`;
  - `ended.result` carries `projectId`, `flowId` and `attemptId`, so the wrapper can read the attempt outcome.
- **Control.** A new `POST runs/{id}/control {action:"take_over"|"hand_back"}`, mapped to the existing
  `runControl.pause` and `instructionAuthority.resume`.

### 3. Spec synthesis from a message (server, Core conversation service)

- **When.** The interpreter's work decisions (`flow.createHere`, `flow.explore`, `flow.improve`, `run.execute`) stop
  calling the program port. They build a FluxNode run request:
  - `name = chat.<40 hex of the words key>` (valid under `packages/contracts/src/fluxnode/flow/fluxnode-name.ts:11`);
  - `runtime` = the environment of the client that sent the turn;
  - `goal` = the message as written (inputs none);
  - `start` = `onScreen.pageUrl`;
  - `scope = {sites:[host], acts: declared classes}`;
  - no `outputs` unless the message asks for a shape;
  - options `{home: person's project, conversationId, confirmActs:"at_start", evidence, processing,
    interpretationSpend, taskIdentity:"words", humanness from the turn}`.
- **Start.** The conversation service calls `FluxNodeService.start(personCaller, request)` and answers the turn with
  `{turn, run:{runId, name}}`.
- **"Run" of a saved Flow.** It runs the Flow's registered FluxNode by name. A chat-made Flow that was never
  registered is registered on the fly from its goal instruction and the task memory's `startLocation`.
- **Known-task shortcut.** It keeps its nine misses. A hit is the same `start` by name and costs zero model calls,
  because the task key and Flow are unchanged (section 4).

### 4. Task identity, Flow placement and continuity (decisions D2, D3)

- **Words identity.** With `taskIdentity:"words"`, `fluxNodeCallerOptions` (`K/caller-options.ts:61`) passes no
  `taskKey`. `AF/attempt/opening.ts:74` then computes today's chat key, `task.sha256([folded words, origin])`. Every
  chat-saved Flow and its task memory, in the person's project, are found as now. No backfill, no alias, no adopt.
- **Placement.** Registration gains a home project: `K/owner-flows.ts` becomes per-home.
  - Message-origin FluxNodes live in the person's project, one Flow per name, with the spec hash recorded but not
    splitting Flows.
  - If the known-flow lookup finds the task's Flow, registration binds to it.
  - SDK FluxNodes keep the owner project and name-plus-hash Flows.
- **Scope.** Since identity is words, `scope.acts` can carry the person's grant without orphaning a Flow, so no
  `grantActs` option is needed. This simplifies A4's proposal, which assumed spec identity.

### 5. Persistence and the authenticated mount (D4, D5)

- **Run store.** A new `K/run-store/` replaces the in-memory map in `K/run-registry.ts`. It holds run records (request,
  caller, home, status, result, resume handle, idempotency key) and the run's event log, in the home project's
  database, so read-back, carry on and resume survive a restart.
- **Panel mount.** The panel process creates one FluxNode service beside the Automation Studio service (where the
  program runtime is built, `programs/_shared/runtime.ts`).
  - Mount `/api/fluxnode/v1/*` in `apps/web` as an app route.
  - Accept the panel session and paired-client tokens (`apps/web/src/lib/app-route-iam/paired-client-route-actor.ts`,
    permissions `programs.write` and `runtime.control`) as the person.
  - The open-mode loopback mount stays for headless.
  - The person's key pays (`caller:{actorUserId, actorSessionId}`, as `generate.ts:139` does).
- **Which browser acts.** A chat run must act in the person's own connected browser. How the chat door picks the
  client session today was not traced: phase B lane B2 traces it first and carries it as run option `clientSessionId`.

### 6. Runtime selection

- `createFluxNodeService` takes `runtimes: Pick<AutomationStudioRuntimeBundles, "forRuntime">` in place of
  `domainId`. It uses only `register` and `forRuntime` from t1113.
- Admission resolves `forRuntime(spec.runtime)`. When nothing serves the runtime it refuses with `invalid_request`
  ("no environment serves runtime X") and replaces the equality checks (`K/create-fluxnode-service.ts:200,207,217`;
  `K/run-fluxnode.ts:75`).
- The view goes to the engine as caller option `runtime`. In `service.ts` the slot reads (`nativeNodeRuntime`,
  `llmEvidenceRuntime`, `hostRuntime`, `ioRuntime.domainId` at `:1483` and in the internal build) prefer the per-call
  view.
- `forRuntime` falls back to the process's bound domain, so one-domain hosts behave as today. The process holds one
  registry, built where the program runtime is built and filled by t1113's `registerEnvironment`.

### 7. Simulation in the default path (A3, D8)

- **Hook.** In `AF/attempt/ending.ts`, after `saveDraft` (`:62`) on a `build` or `repair` route:
  - run `runAutomationStudioOfflineStateTrial` unchanged, with a judge port that calls no model;
  - write `simulation:{verdict, flags}` into the existing slot;
  - never touch `steps`, `stepsDigest`, `label` or `provenWhole`, so the zero-call replay stands;
  - skip on `use` when the Flow ran to its end.
- **Domain.** An optional `traceStateDomain` on the domain target hooks; the web domain fills it with
  `webTraceStateDomain`.
- **Recording source.** An adapter from the attempt's own call trail (`AF/attempt/call-chain.ts`) to trace operations,
  so every client and environment gets it without product tracing. That is recommendation D8.
- **Later (phase 2 of this feature).** A failed simulation starts one round told the gaps, spending model calls only.
- **Comments.** Fix the two stale comments (`round.ts:2`, `draft-save.ts:1`).

### 8. The wrapper's TypeScript API (`packages/ui-components/src/chat/fluxnode/`)

```ts
// What a client supplies: transport only.
export type FluxNodeRunPort = {
  start(request: ChatRunStart): Promise<ChatResult<{ runId: string }>>;        // POST runs (or the turn's run)
  events(runId: string, after?: number): AsyncIterable<FluxNodeRunEventView>;  // GET runs/{id}/events (SSE)
  answer(runId: string, eventId: string, answer: "done" | "declined", note?: string): Promise<ChatResult<void>>;
  stop(runId: string): Promise<ChatResult<void>>;
  control(runId: string, action: "take_over" | "hand_back"): Promise<ChatResult<void>>;
  read(runId: string): Promise<ChatResult<FluxNodeRunView>>;                    // persisted record for read-back
};
// ChatTransport gains `fluxNodes: FluxNodeRunPort`; activity/runs/results ports shrink to host-only reads.
export function createFluxNodeChat(transport: ChatTransport, options: ChatWidgetOptions): ChatWidget; // = createChatWidget, run-driven
export function fluxNodeActivities(events: readonly FluxNodeRunEventView[]): ClientGatewayActivityView[]; // -> stepMessages unchanged
export function fluxNodeOutcome(result: FluxNodeRunResultView, attempt?: unknown): ChatTaskOutcome;      // answer turn
```

- **Send.** `ChatSend` goes to `conversation.send`. Core's answer carries `run.runId`, and the widget follows
  `fluxNodes.events(runId)`.
- **Controls.**
  - ask cards: `person_needed` maps to an ask, answered through `fluxNodes.answer`;
  - Stop: `fluxNodes.stop`;
  - Take over: `fluxNodes.control`;
  - Run again: `fluxNodes.start({name})`;
  - Carry on: `fluxNodes.start({resumeHandle, budgetUsd})`.
- **Types.** The package imports FluxNode wire types through `fluxiq/ui` re-exports, keeping its single-import rule.
  The views are local structural types.
- **Moves into the package:** open-then-append, Stop routing, the outcome builder and the ask presentation defaults.
  The extension and the panel keep only transport and host ports.

### 9. Enforcement

- **The rule.** Use the existing `restricted-references` rule (`scripts/structure-audit/rules/restricted-references.mjs`;
  Core config `restrictedReferences: []` at `scripts/structure-audit/config.mjs:333`). One entry, "engine entry":
  - `names: [/^generateFlowBootstrapAdaptation$/, /^runRuntimeSession$/, /^startRuntimeSession$/]`;
  - `strings` for the removed endpoint names;
  - `allow: ["packages/fluxiq/src/framework/automation-service/service/fluxnode", "packages/fluxiq/src/framework/automation-service/service.ts"]`.
- **Tests.** The rule reads tests too. About 30 test files call `generateFlowBootstrapAdaptation`, so add a per-entry
  `tests: false` option to the rule. Change it in Core first; downstream mirrors it.
- **Downstream.** Add the same entry to downstream `scripts/structure-audit/config.mjs` for the endpoint strings and
  the in-process names.
- **Narrow `fluxiq/automation`** so the engine methods are not public API: export a narrowed service type to hosts.
  This is the in-process half the audit cannot see.
- **Baseline.** It must stay empty. The rule lands only after the doors go, and baselines are not ours to touch.

### 10. Removal list (after their callers move)

- **Endpoints:** `generate-flow-bootstrap-adaptation`, `run-runtime-session`, `start-runtime-session`,
  `run-task-again`, `carry-on-task-attempt`, `run-project-part`, `replay-policy-against-recording`,
  `cancel-flow-bootstrap`, `cancel-runtime-session`, `pause/resume-runtime-session`, `get-runtime-run-control`. Remove
  each from `handlers/*`, `api-contracts/automation/endpoints.ts` and `PAIRED_CLIENT_ENDPOINTS`
  (`server/program-route/program-route.ts:105-195`).
- **Service code:** `S/flow-bootstrap-requests/`, `S/run-requests/`, `S/recorded-trace-session/` and its public export.
  The legacy, candidate and project modes go with their dirs, after D7.
- **Extension:**
  - `background/automation-relay/{automation-relay,parts-relay}.ts` run actions;
  - `background/panel/run-control.ts` routing;
  - `panel/chat/transport/ports/results/{outcome-of-run,dataset-rows,results-port}` held-run logic.
- **Lab:** every direct engine request in `test-runner/src` moves to SDK FluxNode runs, or goes (D9).

### 11. Migration order

1. Contracts (additive).
2. FluxNode service:
   - person caller;
   - home project;
   - words identity;
   - run store;
   - setup outcome;
   - activity event;
   - stopped resume;
   - control;
   - runtime selection.
3. The panel process creates the FluxNode service, and the authenticated mount is added.
4. Core conversation commands, run again and carry on move onto `FluxNodeService.start`.
5. The wrapper in `ui-components`, the panel chat transport and the extension adapter.
6. Panel buttons and the panel assistant catalog move onto FluxNode runs.
7. Lab callers.
8. Door removal, mode removal, export narrowing, the rule with an empty baseline.
9. Simulation hook. This runs in parallel with steps 4-7: separate files.

Verification follows the plan's phase C: provider-free, on a ten-scenario fixture.

## Phase B lanes (partitioned by file; serial where noted)

| Lane | Tier | Owns | Depends on |
|---|---|---|---|
| B1 contracts | worker (Sonnet) | `packages/contracts/src/fluxnode/**` (never `environment-nodes*`) | none |
| B2 FluxNode service | worker-heavy (Opus) | `K/**` except `K/events/` (new `K/run-store/`) | B1 |
| B3 events | worker (Sonnet) | `K/events/**` | B1; parallel with B2 |
| B4 runtime view in the service | worker-heavy | `framework/automation-service/service.ts`, `S/flow-bootstrap-commands/contracts.ts` | B1. Serial with B8 on `service.ts` |
| B5 authenticated mount | worker-heavy | `server/fluxnode-api/**`, `apps/web/src/app/api/fluxnode/**`, `programs/_shared/runtime.ts` | B2 |
| B6 conversation onto FluxNode | worker-heavy | `runtime/conversations/**`, `AF/run-again/`, `AF/carry-on/`, `programs/automation-studio/api/handlers/task/**` | B2, B5 |
| B7 wrapper | worker (Sonnet) | `packages/ui-components/src/chat/**` | B1 |
| B8 removal and rule | worker (Sonnet) | handlers, `api-contracts/automation/endpoints.ts`, `server/program-route/program-route.ts`, `S/flow-bootstrap-requests/`, `S/run-requests/`, public exports, `scripts/structure-audit/rules/restricted-references.mjs`, Core `config.mjs` | after B6, B9, B10, D1-D3 |
| B9 panel | worker (Sonnet) | `apps/web/src/features/**` (chat-widget transport, authoring, flows editor, runtime view, assistant catalog) | B5, B7 |
| B10 simulation | worker-heavy | `AF/attempt/ending.ts`, new `AF/attempt/simulate.ts`, `AF/attempt/round.ts` and `draft-save.ts` comments, the target-hooks type in `runtime/native-nodes/`; downstream `domain/src/host.ts` hook fill | none (separate files) |
| D1 extension adapter | worker (Sonnet) | `apps/extension/src/panel/chat/**`, `apps/extension/src/background/{panel,automation-relay}/**`, `shared/protocol.ts`, `shared/constants.ts` | B5, B7 |
| D2 Lab | worker (Sonnet) ×2, split `flow-lane/`+`existing-fluxiq-control.ts`+`run-scenario*` / `demo-*`+`recorded-attempt-replay/`+`offline-trial-experiment/` | `packages/test-runner/src/**` | B5, D9 |
| D3 downstream rule | worker-light | downstream `scripts/structure-audit/config.mjs` (+ mirrored rule copy) | B8 |

None of these lanes touches t1113's areas: `environment-nodes*`, `runtime/environment-nodes/`, the environments area,
`target-matching/` and the gateway environment helpers.

**Possible conflicts with t1113:** B4 (`service.ts`) and B10 (the target-hooks type) may conflict if t1113 edits them.
The lead should confirm with t1113.

## Open decisions with my recommendation

- **D1. Where a message becomes a spec.** Recommend server-side, in Core's conversation service, which already holds
  the interpreter, the nine shortcut misses and the thread. It calls `FluxNodeService.start` in process and answers
  the turn with the `runId`.
  - The client wrapper then follows, answers and stops the run through the FluxNode API.
  - This satisfies "only the FluxNode service calls the engine": the conversation service is a FluxNode client.
  - Alternative: the client posts `runs` itself after an interpret call. It costs two round trips and leaves a
    dropped-client gap between them.
- **D2. Task identity of message-made FluxNodes.** Recommend `taskIdentity:"words"`, which keeps today's key.
  Already-saved chat Flows replay with zero calls and need no migration.
  - A4's alternative (a `chat.<key>` name, plus a `legacyTaskId` alias, plus `adopt` and a backfill) is heavier and
    riskier.
  - Consequence: two identity spaces stay. They are the ones that exist today, chosen by origin, never by client type,
    so any client's chat behaves the same.
- **D3. Where Flows live.** Recommend per-registration home projects. Message-made FluxNodes live in the person's
  project; SDK FluxNodes keep the "FluxNodes" owner project.
- **D4. Run persistence.** Recommend the home project's database (run record plus event log) over a separate JSON
  store, so runs sit with their attempts.
- **D5. Authentication.** Recommend the panel session and paired-client tokens act as the person on an `apps/web`
  mount (the user's 2026-11-14 rule: a connected client has model access). Open mode stays for headless loopback.
- **D6. Take over / hand back.** Recommend adding run control to the FluxNode API instead of dropping the feature.
- **D7. Improve, and applying a proposed change.**
  - Improve: recommend a FluxNode run of the Flow's FluxNode with the added words saved as an instruction, on the
    repair route. Then delete the candidate, project and legacy modes.
  - `review-flow-adaptation`: recommend it stays as Flow version management. It runs nothing, so it is outside the
    rule.
- **D8. Simulation recording source.** Recommend the trail adapter, which is neutral for every client, over turning
  product tracing on (storage and secret screening).
- **D9. Lab in-process experiments.**
  - Recommend moving every Lab build and run onto SDK FluxNode runs, as `fluxnode-host-proof` does.
  - Delete `recorded-attempt-replay/product-runtime.ts` and the offline-trial-experiment's in-process candidate
    trials, which exercise the deleted modes.
  - Keep read-only diagnostics (`loop-replay`, trace readers) that never call the engine entry.
- **D10. `run-project-part`.** Recommend removing it (extension-only caller; parts are retiring).

## Per-worker summary

| Worker | Tier | Brief | Outcome | What I verified |
|---|---|---|---|---|
| A1 chat package | worker (Sonnet) | finding 1 | Done | The ui-components import rule; `step-events.ts:15-29` drops non-step rows; the extension relay holds request building |
| A2 Core doors | worker (Sonnet) | finding 2, Core | Done | `run-fluxnode.ts:123` is the only FluxNode engine call; `commands/build.ts:187,247`, `run-flow.ts:71` |
| A2b downstream callers | worker (Sonnet) | finding 2, downstream | Done (approximate test counts) | Accepted for the table; tests counted approximately |
| A3 simulation | worker-heavy (Opus) | finding 3 | Done | `evidence-loop.ts:170-180`; `offline-trial/state/run.ts:5-10` "Wired into no live path" |
| A4 chat behaviours | worker (Sonnet) | finding 4 | Done | `task-key.ts:18-33`; `owner-flows.ts:25`; `run-registry.ts:1-11`; `caller-options.ts:61`; `opening.ts:74`. Replaced its continuity proposal with words identity (D2) after reading the key code |

No escalations or retries.

**My own additions:**
- the FluxNode API is open-mode and loopback only;
- the caller is fixed to the owner;
- no FluxNode service runs in the panel process;
- the runtime registry has no instance and no consumer;
- the person sink already grants a permission on `done`;
- `restricted-references` fits the enforcement rule.

## Commands run

Read-only `grep`, `sed`, `ls` and `head` over both t1114 trees (each result is cited above). No builds, tests, git or
runs.

## Not verified

- How the chat door picks which connected browser acts. This is lane B5/B6's first step.
- Whether `fluxiq/ui` can re-export the FluxNode wire types without an audit change.
- Whether B's simulation verdict is reliable on real Answer First trails.
- The `legacy` mode's internals.
- Every conversation command beyond build, run-flow, apply and discard-change.
- The extension's computed endpoint strings. A2b's grep could miss a call built from a variable.
- Whether t1113 edits `service.ts` or the target-hooks type.
