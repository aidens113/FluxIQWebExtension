# t1145 / recording-sdk: WE-1 and WE-2 (recording joins the SDK)

## Outcome

Done. A client made with `createEnvironmentClient` can now start and stop a recording. It hears every start and stop, including ones Core makes from the panel. It records a person's act only into the recording that is going, and refuses the act when none is. A stopped recording comes back finished and described, with its id. A FluxNode run through `@fluxiq/sdk` takes that id as evidence with `context.evidence.recordingIds`. The harness situation `recording` passes all 10 rows: run 1 explores with the recording as evidence and the model is shown it; runs 2 to 4 replay with other inputs and 0 model calls. No row is `pending`.

## What changed and why

### Public surface (client library `@fluxiq/client-gateway-websocket`, `environment-client`)

```ts
type EnvironmentRecording = { recordingId: string; description?: string }; // description absent for one Core started from the panel
// EnvironmentClientOptions
onRecording?(recording: EnvironmentRecording | undefined): void;      // every start (the recording) and stop (undefined), whoever asked
// EnvironmentClient
startRecording(description: string): Promise<EnvironmentRecording>;  // answers once Core started it
stopRecording(): Promise<EnvironmentRecording>;                     // answers once Core finished it: the id is usable as evidence at once
recording(): EnvironmentRecording | undefined;                      // the recording going now
```

- `emit` (from `record(emit)`) now sends `recordingId` of the recording going. With none going, it rejects with `environment_client.not_recording` ("No recording is going, so the person's act was not recorded. Start one with startRecording first.") and sends nothing.
- `startRecording` errors:
  - `environment_client.recording_description_required` for an empty description. Core checks the length.
  - `environment_client.recording_busy` while a recording is going, starting or stopping.
  - `environment_client.recording_refused` when Core refuses. The error quotes Core's code and words.
- `stopRecording` rejects with `environment_client.not_recording` when nothing is going.
- `stop()` of the client rejects anything still waiting with `environment_client.stopped`.
- No clock ends a wait. A start or stop that is still waiting is sent again when the session comes back. Core answers a repeated start or stop the same way and does nothing twice.
- The client makes the recording id: `recording.<time36>.<n>.<random>`. It matches the evidence id pattern `^[A-Za-z0-9._:-]{1,128}$`.

### No new SDK member

`@fluxiq/sdk` already accepts `context?: FluxNodeRunContext` on `run`/`startRun`, and that type includes `evidence.recordingIds`. Point (c) of WE-2 therefore needed no SDK code. Points (a) and (b) belong in the client library, because only a connected client's session can own a recording. That gives the smallest coherent surface.

### Wire messages (all existing types; no protocol change)

- Client to Core: `client.start_recording {recordingId, description, domainId}` and `client.stop_recording {recordingId}`.
- Core to client:
  - `server.start_recording {recordingId, projectId?, domainId?}` acknowledges a start, or announces a start from the panel.
  - `server.stop_recording {recordingId}` is sent once the recording is finished. It is now sent for a client's own Stop too. It is not sent when a newer recording of the client opened meanwhile, which that word would otherwise seem to stop.
  - `server.error {code, message, metadata: {recordingId}}`: every refusal of a client's start or stop now names the recording.
- New refusal codes:
  - `recording.not_open_here`: "This client has no recording X to stop.", in the same words whether or not X exists.
  - `recording.stop_failed`: the client is told, then the error propagates to the gateway's own handling.

### Auth rule

- Same pairing and trust as every client session, and the same as SDK run calls, which go over the SDK's existing server connection.
- A client may stop only a recording it made. Ownership is checked against its open recording, or against `metadata.clientRecordingOwner` (the owner key, `trusted:<id>` or `session:<id>`). That key is written after the client's own metadata, so a client cannot set it. A Core-started recording on a client also gets the mark, so that client may stop it.
- Project isolation:
  - A local engine (IAM profile `local` only) installs `ownerProjectRecordingContext`. A start that names no project then goes into the FluxNodes owner project. A host that serves people installs its own provider; the web host's is unchanged.
  - Admission (`fluxnode/run-context/admission.ts`) accepts evidence without `context.home` only from the owner caller, and only for recordings in the FluxNodes project that are finished and described.
  - A person's evidence still needs a home ("Your recordings given as evidence belong to a project you may use: name it as context.home.").
  - With a home, evidence must be in that home, as before.

### Why this is the only path

- The client controls the recording over its existing gateway session, which is the same socket `createEnvironmentClient` already holds.
- The run takes the recording through the FluxNode HTTP API via `@fluxiq/sdk` (`context.evidence`).
- Nothing calls the panel's studio API, and no second build or run path was added.
- For a run with no home, the owner path now writes the ids as `linkedRecordingIds` on the Flow's goal instruction (`owner-flows.ts`), which the build already reads. A home run uses its generation goal, as before.

### Files

- Client library, `packages/client-gateway-websocket/src/environment-client/`:
  - New: `recording/{recording,sender,state,index}.ts` and `tests/recording.test.ts` (8 tests).
  - Edited: `create-environment-client.ts`, `types.ts`, `index.ts`, and `tests/create-environment-client.test.ts` (emit tests now start a recording first).
- Core runtime, `packages/fluxiq/src/runtime/recording/client-gateway/`:
  - `bridge.ts`: owner check, repeated-start acknowledgement, finish acknowledgement, and refusal metadata.
  - New `recording-owners.ts` (`ClientRecordingOwners`: key, mark, `made`, `tellFinished`).
  - New `owner-project-context.ts`.
  - New `empty-client-state.ts` and `discarded-message.ts`, moved out of `bridge.ts` unchanged so it stays under 800 lines.
  - `index.ts`.
  - Tests: new `client-recording-control.test.ts` (5) and `owner-project-context.test.ts` (2); `description.test.ts` now expects the metadata.
- FluxNode service, `packages/fluxiq/src/framework/automation-service/service/fluxnode/`:
  - `run-context/admission.ts` (+ test): `ownerProject()` in the source.
  - `owner-flows.ts`: links the evidence ids. New `tests/owner-flows-evidence.test.ts`.
  - `create-fluxnode-service.ts` and `fluxnode-service.ts`: `recordingHome?()`, in-process.
- Wiring: `packages/fluxiq/src/programs/_shared/runtime.ts` installs the local provider (two lines). This is outside the FluxNode route folder; I read it as "the route registration they need".
- Harness:
  - `scripts/any-environment/lib/world-client.mjs`: ops `recording.start|stop|heard`.
  - `lib/stage.mjs`: `stage.client.startRecording/stopRecording/recordingsHeard`.
  - `situations/recording.mjs`: rewritten to 10 rows.
- Docs:
  - `docs/fluxnodes/guides/defining-an-environment.md`: new "6. Record what a person does".
  - `docs/fluxnodes/guides/runs-and-people.md`: the evidence row.
  - `docs/architecture/automation-studio/client-gateway.md`: start/stop rules, local provider, client library.

## Commands run and observed results

All heavy steps ran through `heavy-slot.mjs run t1145-rec`.

- In `packages/client-gateway-websocket`: `npx vitest run src/environment-client && tsc --noEmit -p tsconfig.json`. Result: 11 files, 95 tests passed; TSC_OK. Run twice; the second run followed the renames.
- In `packages/fluxiq`: `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/runtime/recording/client-gateway src/.../fluxnode/run-context src/.../fluxnode/tests/owner-flows-evidence.test.ts src/.../fluxnode/tests/home-projects.test.ts`.
  - First run: 35 passed in the parallel group. The real-sql group had 4 failures, all in my new `client-recording-control.test.ts`. Its test helper looked up the pairing by a `clientId` field the snapshot does not have. I fixed the helper to use `requestedBySessionId`, and the file then passed 5 of 5.
  - After the bridge refactor, `... src/runtime/recording/client-gateway`: 4 files, 15 passed, plus 6 files, 42 passed.
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p tsconfig.json` (fluxiq): exit 0 with no errors, before and after the refactor.
- `node scripts/build-cache/cli.mjs contracts:build sdk:build fluxiq:build client-gateway-websocket:build`: exit 0. fluxiq and ws were rebuilt; contracts and sdk were reused.
- `node scripts/any-environment/run.mjs --situation recording --out scripts/any-environment/runs/t1145-rec-1` (and `-2` after the refactor): "10 row(s): 10 passed, 0 failed, 0 pending."
  - Run 1: achieved, explored, 8 calls.
  - Runs 2 to 4: achieved, replayed, 0 calls, with other texts.
  - Run 1's `model/0001-decision/request.json` carries `supplementaryRecordings[0]` with the description.
  - The model is the harness's default `simulated` one.
- `node scripts/structure-audit.mjs`:
  - First run: 4 violations in my files (an unregistered bound `DESCRIPTION_MAX`, failure-as-empty, `bridge.ts` at 848 lines, and the `recording-` prefix).
  - All were fixed. The client-side length bound was removed because Core enforces it. The lookups now propagate their errors. Owners and helpers were split out. The files were renamed.
  - Second run: "structure-audit: passed (474 warning(s), 1279 baselined)".

## Not verified

- No live model and no browser. The web extension's own recording was not exercised; its server-stop handling is a no-op when idle, which I read but did not run.
- After an engine restart, a client's repeated Stop with no project is looked up in the repository and in the project its own memory names, so it can be refused with `not_open_here`. No test covers a restart.
- `recording.stop_failed` has no test that forces finalization to fail.
- The sdk and contracts packages were not changed, so I did not typecheck them.

## Open questions or contradictions found

1. **The model sees a defined environment's recording only as its description.** In run 1, `supplementaryRecordings[0]` has `steps: []` and `withheldSteps: 3`. `instruction-led/recording-steps.ts` fails closed without a `recordedStepReader`, and nothing derives one from a `defineEnvironment` environment's recording mapper or its model-visible attributes. That reader belongs in `framework/environments/**` (another worker's, and `register/**` is must-not-touch), so I did not build it. It deserves a defect of its own.
2. `scripts/any-environment/README.md` (stage.client table) is not mine. It should list `startRecording`, `stopRecording` and `recordingsHeard`.
3. Editing `programs/_shared/runtime.ts` stretches "route registration". The supervisor should confirm it.
