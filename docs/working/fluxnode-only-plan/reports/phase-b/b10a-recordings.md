# B10a: Flow recordings and the two offline settings

## Outcome

Done, with gaps that need decisions outside this brief (listed at the end). Every answer-first attempt that
explores or repairs is now recorded and saved with its Flow while `recordings` is on, whatever
`FLUXIQ_CLIENT_GATEWAY_TRACE` says. The two settings resolve through one layered function. `service.ts` hands
the attempt its `offline` input.

One contradiction in frozen interface I-9 matters for B10b. A recording's `operations`
(`ClientGatewayTraceOperation[]`: action type, target and parameters only) cannot feed the state engine. The
engine needs the whole closed trace: the commands, the answers and the artifacts. I kept I-9 exactly as written
and added a reader of each recording's trace beside it (see "For B10b").

## What changed and why

Core paths are relative to `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ/packages/fluxiq/src/`.

### Recording each attempt (`runtime/recording/gateway-trace/**`)

- **Operations on each episode.** A new `operations-sink.ts` sits behind the screening sink. It keeps the
  screened operations of every `server.execute_action` the trace records. It reads JSON payloads only, as
  `trace-state/recorded-calls.ts` does. In `episodes.ts`, `open()` builds the chain as screening, then
  operations, then flushing, then the recorder. `open-episode.ts` now also exposes `store` (the store the
  trace is written to) and `operations()`. These additions apply to the Lab's episodes too. Nothing else about
  them changes.
- **New directory `attempt-recording/`:**
  - `recordings.ts`: `AutomationStudioGatewayTraceAttemptRecordings`.
    - `record(target, work)` works in two modes.
      - Lab tracing on: an exploration episode for the project is already open (the build's). The recording
        is that episode's trace, and nothing else is opened, so nothing is recorded twice.
      - Otherwise: the attempt runs as its own traced episode, into a memory store of its own. That store
        lives only as long as the recording is held, and nothing is persisted until the save.
    - `gatewaySource(lab)` returns the Lab's sink when one is open in the dispatching context, else the
      attempt's sink.
  - `recording.ts`: `AutomationStudioGatewayTraceAttemptRecording`.
    - `operations()` is synchronous.
    - `snapshot({asTraceId?, into?})` flushes the buffer and returns a closed trace.
  - `closed-copy.ts`: `automationStudioGatewayTraceClosedCopy`.
    - An open trace is copied as it stood at the last flush. The copy is cut before the first event that
      names an artifact the store does not hold yet, then closed `completed` with a detail saying it is a
      copy. Its losses are kept, so an incomplete trace never reads as complete.
    - `asTraceId` renames the trace in each event and in the manifest.
  - `process-recordings.ts`: the process's single instance. `index.ts`: the barrel.
  - `tests/scripted-gateway.ts` is test support. It drives a real `ClientGatewayService`, `RuntimeService` and
    the graph executor with a scripted client.
- **`wiring/context-schemas.ts`** gains `attemptRecording`, the manifest context schema for an attempt's own
  episode.
- **`environment.ts`**: the comment now says the variable no longer decides whether attempts are recorded.

### Flow recordings store (`framework/automation-service/service/flow-recordings/**`, new)

- **`offline-input.ts`** was written first and is verbatim I-9.
- **`project-store.ts`**: `AutomationStudioProjectFlowRecordings`, the project-database implementation of
  `AutomationStudioFlowRecordings`.
  - **Tables** (migration `0044_flow_recordings`, `schema.ts`):
    - `automation_flow_recordings`: `flow_id`, `recording_id`, `attempt_id`, `at_ms`, `route`, `place`;
    - `automation_flow_recording_notes`: `flow_id`, `recording_id`, `replaced_by`, `reason`, `at_ms`.
  - **The trace is the record.** `save` copies the recording's closed trace into the project's persisted
    gateway trace store under the recording's id. It goes through `AutomationStudioGatewayTraceProjectStore`
    over the service's own pool, sealed with the project content protection.
  - **Content-addressed storage** comes from that store. Event bodies are content-defined chunks stored once
    per project, so a page state two recordings share is stored once. The tests measure this.
  - **Operations** are read back from the trace in `list`, never stored beside it, so they stay sealed with
    it.
  - **`save`** is idempotent by recording id. A copy that fails part way is deleted before the error is
    raised.
  - **`replace`** works in this order:
    1. In one transaction, it deletes the old row and writes the note.
    2. It then deletes the old trace. The content sweep frees the bytes later.
    3. Replacing again by the same recording finishes the trace deletion. Replacing by a different recording,
       an unknown recording or an empty reason is refused.
  - **`notes`** lists the replacement notes.
- **`memory-store.ts`**: `AutomationStudioMemoryFlowRecordings`, with the same rules, for a service without
  project storage.
- **`of.ts`**: `automationStudioFlowRecordingsOf(owner)` returns the project store when the service adopted a
  pool (`AutomationStudioGatewayTraceServicePools`), else the memory store. There is one per service.
- **`trace-source.ts`**: `AutomationStudioFlowRecordingTraces`.
  - `attach` ties a recording to a reader of its trace through a WeakMap, so the reader is never shown.
  - `traceOf(recording, {asTraceId?, into?})` returns `{store, traceId}` closed, or `undefined` for a
    recording built elsewhere.
- **`attempt.ts`**: `automationStudioFlowRecordingAttempt(target, attempt)`, used by `service.ts`. It runs in
  these steps:
  1. It resolves the settings.
  2. With `recordings` off, the attempt runs with `currentRecording: () => undefined`, and nothing is
     recorded or saved.
  3. Otherwise the attempt runs inside `record(...)`. Its `currentRecording()` is the recording so far.
  4. After the attempt answers, it maps `answer.attempt.path` to a route (`route-of-path.ts`):
     - `explore` and `run_flow_then_explore` become `explore`;
     - `run_flow_then_repair` becomes `repair`;
     - `run_flow` becomes nothing, because it explored nothing.
  5. It saves the recording under the attempt's own `attemptId`.
- **Smaller files:**
  - `offline-field.ts` (`automationStudioAnswerFirstOfflineField`) returns `{ offline }`. `service.ts` spreads
    it into the attempt input, so the call typechecks before and after B10b adds `offline?`.
  - `recording-check.ts` validates the row fields.
  - `trace-operations.ts` reads operations from stored events.

### Settings (`framework/automation-service/service/offline-settings/**`, new)

- **`resolve.ts`**: `resolveAutomationStudioOfflineSettings(layers)`.
  - It takes the layers `server < workspace < project < client < fluxnode < run` above Core's default (on).
  - Each setting is decided by the highest layer that gives a boolean. It returns `{recordings,
    offlineEngine}`, each with `{value, setBy}`.
- **`panel-store.ts`**: `AutomationStudioOfflineSettingsPanelStore`. It holds the two fields for the workspace
  and for each project, with `workspace()`, `project(id)`, `setWorkspace(change)` and `setProject(id, change)`.
  A change value of `null` clears a setting, so the layers below decide it.
  - **Where it is stored.** It is backed by a workspace `Repository` that `programs/_shared/runtime.ts` opens
    as `new SQLiteRepository({ rootDir: paths.databases, kind: "automation.offline-settings" })`. Record ids
    are `offline-settings:workspace` and `offline-settings:project:<projectId>`. With no repository, the
    values live in memory.
  - **Why a new store** (the brief asked me to find the existing one):
    - Core has no general panel workspace or project settings store.
    - What exists: the secrets program's `ModelKeySettings` record (`programs/secret-keys/runtime/model-key-settings.ts`:
      model keys and the assistant allowance), per-person preferences (identity, humanness) and per-Flow
      settings metadata (`service/flow-settings/`). None of them holds workspace or project settings in
      general.
    - So I added the two fields in a store of their own, alongside the other workspace records.
- **`binding.ts`**: `AutomationStudioOfflineSettingsBinding.bind(owner, {server, panel})` and `.of(owner)`,
  held per service in a WeakMap, as `AutomationStudioPersonHumanness` does.
- **`caller-layers.ts`**: `AutomationStudioOfflineSettingsCallerLayers.within({client, fluxnode, run}, work)`, an
  async-context frame for the caller's layers.
- **`for-project.ts`**: `automationStudioOfflineSettingsFor(owner, projectId)` combines the binding, the panel
  layers and the caller frame.
- Smaller files: `values.ts`, `layers.ts`, `change.ts`, `index.ts`.

### Wiring

- **`framework/automation-service/service.ts`**, wiring only, at the answer-first call site:
  - The attempt now runs through `automationStudioFlowRecordingAttempt({ owner: this, projectId, flowId, buildId,
    place: startLocation ?? "", traceStateDomain: this.slots.nodes?.getTargetHooks(this.slots.evidence?.domainId)?.traceStateDomain }, async (offline) => runAutomationStudioAnswerFirstAttempt({ ...automationStudioAnswerFirstOfflineField(offline), ...unchanged }))`.
  - `traceStateDomain` comes from the hook that B10 added through `bindTraceStateDomain`.
- **`programs/_shared/runtime.ts`:**
  - The gateway is now always handed
    `trace: automationStudioGatewayTraceAttemptRecordings.gatewaySource(gatewayTrace.source)`.
  - New runtime option `offlineSettings` sets the server layer.
  - `AutomationStudioOfflineSettingsBinding.bind(automationStudio, {server, panel})` is called beside the
    humanness binding.
  - The tracing comments are updated.

### Switches (work item 4)

- **`FLUXIQ_CLIENT_GATEWAY_TRACE`** (`runtime/recording/gateway-trace/environment.ts`, `from-environment.ts`):
  - **Before:** off meant no capture source at all, so no attempt could be recorded.
  - **Now:** it no longer governs attempt recordings. The gateway always has the attempt source.
  - **Kept** as the Lab's switch for persisting every build, trial and run episode. Removing it would make
    every product deployment persist every run's trace.
- **`FLUXIQ_OFFLINE_TRIALS`** (`service/offline-first/installation.ts`) governs only candidate-mode P6, which is
  installed only with Lab tracing on. Untouched, as the brief says.
- **Nothing else.** A search of `packages/fluxiq/src` for `FLUXIQ_*` variables naming offline, record, simulate,
  trace or replay found only these two, plus `FLUXIQ_BUILD_PROGRESS_TRACE` (a progress log) and
  `FLUXIQ_RECORDINGS_DIR` (a path).
- **Authoring mode:** answer-first is the default, and recording does not depend on any mode flag inside it.

## For B10b

- **Engine source.** Call `await AutomationStudioFlowRecordingTraces.traceOf(recording)` on each recording from
  `offline.recordings.list(...)` and from `offline.currentRecording()`. Pass the `{store, traceId}` it returns as
  `runAutomationStudioOfflineStateTrial`'s `source`. It is closed and admitted for matching: the tests check
  `admitClientGatewayTraceForMatching(...).refusal === null` and the operation counts.
- **`currentRecording()` before the attempt ends:**
  - Its `attemptId` is the build id and its `route` is `"explore"`, because only the attempt knows its own id
    and route until it ends.
  - Spread your own values over it if you need them. `attach` is keyed by the object, so call `traceOf` on the
    object `currentRecording()` returned, not on a spread copy.
- **Barrel import.** Your `answer-first/attempt/offline-engine/engine.ts` imports
  `../../../flow-recordings/offline-input.ts`, which the structure audit flags. Import from
  `flow-recordings/index.ts` instead: its value imports do not lead back into answer-first.
- **Replacing a recording.** A recording that `replace` names as the replacement does not need to be saved
  yet. The current attempt's recording is saved only when the attempt ends.

## Commands run and observed results

All commands were run in `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ`.

- **New and gateway-trace tests:** `npx vitest run src/framework/automation-service/service/offline-settings
  src/framework/automation-service/service/flow-recordings src/runtime/recording/gateway-trace` (packages/fluxiq),
  last run after every edit: `Test Files 16 passed (16)`, `Tests 102 passed (102)`.
  - The new files are `attempt-recording/tests/recordings.test.ts` (3 tests), `flow-recordings/tests/attempt.test.ts`
    (6 tests, real-sql), `flow-recordings/tests/memory-store.test.ts` (1) and `offline-settings/tests/resolve.test.ts`
    (8).
  - The existing gateway-trace suites (episodes, screening sink, host, gateway-tap episodes T02/T03, host
    protection, service store and the others) all pass.
  - An earlier run had one failure in my own test, `refuses anything but true, false or null`. Its cause:
    `setProject` threw synchronously from a promise-returning method. I made the store methods `async`, and
    the test passes.
- **Brief tests, all in `attempt.test.ts` unless named:**
  - "recording saved after an explore attempt", through a real gateway and project SQLite.
  - "dedupe": the same recording saved twice keeps one row. Two recordings that share a 100 KB page state show
    `sharedChunks > 0`, and the chunk-set stored bytes are less than the sum.
  - "replace deletes and notes": the old row and its trace are gone (`readManifest` is `undefined`), the note
    is written, and the refusals behave as described.
  - "settings layering incl. setBy": `resolve.test.ts`, covering every layer in order, the two settings
    decided apart, the panel store and the caller frame.
  - "recordings off -> nothing saved": `currentRecording()` is `undefined`, `list` is `[]`, and `setBy` is
    `project`.
- **Typecheck:** `pnpm --filter fluxiq check`, last run: exit 2. The errors are in other lanes' files:
  - `answer-first/attempt/offline-engine/tests/offline-fixture.ts(56,111)` TS2322 (B10b);
  - `src/server/fluxnode-api/tests/fake-fluxnode-service.ts(51,3)` TS2322 (`control` missing; the FluxNode lane).

  One error in my file, `offline-settings/tests/resolve.test.ts(24,183)` (`recordings: undefined` under
  `exactOptionalPropertyTypes`), was fixed by allowing `undefined` in `AutomationStudioOfflineSettingValues`.
  A direct `tsc --noEmit -p .` then showed no errors in any of my files. (The first run also showed
  `fluxnode/create-fluxnode-service.ts` errors, which had gone by the second run.)
- **Structure audit:** `node scripts/structure-audit.mjs` gave `153 violation(s) across 6 rule(s)`. None is in
  my files: a grep of the output for `flow-recordings`, `offline-settings`, `attempt-recording`,
  `operations-sink`, `_shared/runtime.ts`, `episodes`, `open-episode` and `context-schemas` finds only:
  - B10b's `answer-first/attempt/offline-engine/engine.ts` import;
  - `warn [file-lines] programs/_shared/runtime.ts: 646 lines`, advisory. It was 628 lines before, already
    past the 400 threshold.

  An earlier run flagged 7 of my imports that reached past a barrel, and 2 `as never` casts in my test. I
  fixed all of them. The remaining violations are other lanes': import cycles through
  `service/index.ts -> fluxnode -> answer-first`, fluxnode `failure-as-empty`, the `offline-engine` depth, and
  statement packing.
- **Answer-first tests that go through `service.ts`:** 68 files under `service/answer-first` that call
  `generateFlowBootstrapAdaptation` or use `tests/later-attempts.ts` and `tests/fake-library.ts`. Result:
  `Test Files 2 failed | 66 passed (68)`, `Tests 3 failed | 447 passed (450)`. I traced all three failures, and
  none comes from this change:
  - **`tests/endings/tests/stalls.test.ts` > "a provider silent then back…":** "expected [ …(6) ] to have a
    length of 3 but got 6". B10's report already records this exact failure as pre-existing.
  - **`apply-proven/tests/apply-proven.test.ts`, two tests:** `annotateAutomationStudioRunDetailWithRuntimeLlm is not a
    function`. This is a module-evaluation cycle the audit reports. `runtime/adaptation/recovery/annotation/annotate.ts`
    imports `framework/automation-service/service/index.ts`, which now reaches `fluxnode/run-fluxnode.ts` and
    then `answer-first/...` and `runtime-session/in/run-repair.ts`, back to `annotate`. That is the FluxNode
    lane's new edge.
  - **Why none of my code is in that cycle:** a value-import closure from each of my barrels
    (`flow-recordings`, `offline-settings`, `attempt-recording`) reaches neither answer-first nor
    `service/index.ts` nor `service.ts`.

## Not verified

- **Live browser behaviour.** In the product, during an attempt, every action command now carries the gateway
  trace stamp (`metadata.trace = { artifacts: true, scope }`), as it does in the Lab. A client is then asked to
  upload trace artifacts for those commands. I did not test this with the real extension: its upload cost and
  behaviour outside the Lab are unmeasured.
- **The Lab path end to end.** In the Lab, the recording is the build's episode, and the save copies it again
  under the recording id. I proved this only with an in-memory host, not with a Lab run.
- **Whether a real web attempt's recording replays cleanly** through `webTraceStateDomain` in the state engine.
  The tests use a scripted fixture domain and check admission only.
- **The full answer-first suite and Core's whole vitest run.** Only the service-driven subset above was run.

## Open questions or contradictions found

1. **I-9 `operations` cannot feed the engine** (see the top). I added `AutomationStudioFlowRecordingTraces.traceOf`
   and kept I-9 as written. Should I-9 name it?
2. **Only answer-first attempts are recorded.** In the default configuration an extend (improve) build runs in
   `candidate` mode (A3), and candidate and project builds do not go through this path. The user's rule says
   "ANY further exploration runs/repair runs", so those builds are not covered yet.
3. **Attempts that throw save nothing:** setup needed with nothing tried, and a Stop that throws rather than
   answers. A save that fails propagates as the generate call's error and is not swallowed. The lead should
   decide whether a stopped attempt's partial exploration should still be kept.
4. **The panel cannot set the settings yet.** No HTTP route, IAM action or panel UI sets
   `setWorkspace`/`setProject`. That needs a lane that owns `programs/automation-studio/api` and `apps/web`.
5. **The client, FluxNode and run layers** reach the resolver only if the FluxNode service wraps its generate
   call in `AutomationStudioOfflineSettingsCallerLayers.within({client: context.clientSettings, fluxnode:
   spec.options, run: request.options}, ...)`. That service is not wired here (B2/B3 own `fluxnode/**`).
6. **No host passes the server layer yet.** `GlobalProgramRuntimeOptions.offlineSettings` exists, but no CLI
   flag or `apps/web` host sets it.
7. **An attempt's own episode records no control events** (ask answers, HTTP run control). The Lab's episodes
   do. The engine reads commands and answers, so I did not add them.
