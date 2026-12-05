# t1142 Offline Engine Recording Inputs Report

## Outcome

Done. Fixed the offline state engine and recording pipeline in `C:/Users/osrs_/FluxStuff/fxwork/t1142/!FluxIQ` so each saved `AutomationStudioFlowRecording` stores and replays with its own recorded non-secret Flow inputs (`manifest.context.value.recordingInputs` and `recording.inputs`), falling back cleanly to current/candidate inputs only when a recording carries none, while keeping secret inputs memory-bound only. Both simulated harness situations (`lost-answer-not-twice` 14/14 and `engine-restart-during-run` 12/12), typechecking, structure-audit, `fluxiq:build`, and narrow Vitest (`parallel` + `real-sql`) passed.

## What Changed and Why

### Root Cause

1. When a candidate step used `$input` (e.g., Run 5 in `lost-answer-not-twice` drafting `amount: { "$input": "amount", "test": 9.75 }`), draft assembly compiled it into `{"$state": {"path": "amount", "fallback": 9.75}}`.
2. Saved `AutomationStudioFlowRecording` instances and their trace manifests did not record non-secret Flow inputs (`caller.inputs`).
3. `automationStudioAnswerFirstOfflineWorld` called `automationStudioRunGraphOptions` without `inputs`, `runAutomationStudioAnswerFirstOfflineEngine` passed `(source)` to `world(source)` without recording inputs, and `runAutomationStudioOfflineStateTrial` ran `ports.graphOptions` with empty `inputs`, causing `$state` to fall back to Run 5's `9.75` even when replaying Run 1's recording (`12.5`), producing `missing_transition at parameters.amount`.

### Changes (Core: `C:/Users/osrs_/FluxStuff/fxwork/t1142/!FluxIQ`)

- **Non-secret recording input sanitization & manifest storage (`runtime/recording/gateway-trace/`)**:
  - Added `attempt-recording/trace-inputs.ts` exporting `AutomationStudioGatewayTraceRecordingInputs` (`nonSecret`, `withoutRunSecrets`, `withContext`, `fromManifest`). Any key matching `automationStudioRunSecrets()`, any value containing a run secret or credential shape (`screenAutomationStudioGatewayTracePayload`), or any withheld/binding marker (`[withheld]`, `[withheld: secret]`, `[secret input: ...]`) is dropped before persisting and stripped from runtime `options.inputs` so non-secret inputs can never leak secrets in clear or shadow live in-memory `secrets` in `engine/automation/graph-run.ts`.
  - Updated `attempt-recording/closed-copy.ts`, `attempt-recording/joined-copy.ts`, `attempt-recording/recording.ts`, `attempt-recording/index.ts`, and `gateway-trace/index.ts` so non-secret inputs travel in `manifest.context.value.recordingInputs` (sealed by project content protection in SQLite trace stores) without mutating source/Lab trace stores and surviving carry-on joins.
- **Flow recordings carry & restore non-secret inputs (`service/flow-recordings/`)**:
  - Added `attempt-inputs.ts` (`automationStudioFlowRecordingNoteInputs`, `automationStudioFlowRecordingInputsOf`) associating sanitized caller inputs with an attempt's `AutomationStudioAnswerFirstOfflineInput`.
  - Updated `offline-input.ts` (`AutomationStudioFlowRecording.inputs?`), `trace-source.ts`, `attempt.ts`, `memory-store.ts`, `project-store.ts`, and `index.ts` so attempts capture non-secret inputs, store them in the sealed trace manifest, and populate `recording.inputs` on `list`, `ofAttempt`, `currentRecording()`, and `carriedOn` joins.
- **Offline engine & state trial input binding (`service/answer-first/offline-engine/`, `service/offline-trial/state/`)**:
  - Updated `offline-engine/executor.ts` and `offline-engine/check.ts` to capture sanitized `run.input.caller?.inputs` onto `offline` and pass `recording.inputs` to `offline-engine/world.ts` plus `fallbackInputs` (`currentInputs`) to `offline-engine/engine.ts`.
  - Updated `offline-engine/engine.ts` (`world(source, recording)`, `fallbackInputs`) and `offline-trial/state/run.ts` (`inputs`, `fallbackInputs`) to bind effective non-secret `options.inputs` per recording in priority order: explicit `recording.inputs` -> `manifest.context.value.recordingInputs` -> `fallbackInputs` -> `$state.fallback`, stripping any `automationStudioRunSecrets()` keys before merging beneath explicit `ports.graphOptions().inputs`.
- **Unit tests**:
  - Added `service/answer-first/offline-engine/tests/recording-inputs.test.ts` proving a candidate Flow with `$state` (`$input`) passes against an earlier recording with a different non-secret input (`lamps-run-1` vs `chairs-run-5`), falls back to `fallbackInputs` only when a recording carries no inputs, and never persists run secrets or credential-shaped values in clear.
  - Added `service/flow-recordings/tests/attempt-inputs.test.ts` (`@fluxiq-test-group real-sql`) proving sealed SQLite persistence via `ProjectFlowRecordings`, carry-on preservation across `joinedCopy`, and secret exclusion in stored manifests/events.

## Commands Run and Observed Results

All commands ran in `C:/Users/osrs_/FluxStuff/fxwork/t1142/!FluxIQ` (or `packages/fluxiq` for Vitest) after the final edit:

1. Typecheck & structure audit:
   - `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1142/!FluxIQ` -> `typecheck-changed: 114 file(s) in 1 project(s), 0 error(s), 16.1 s` (exit 0)
   - `node scripts/structure-audit.mjs` -> `structure-audit: passed (477 warning(s), 1138 baselined).` (exit 0)
2. Narrow Vitest (gated via `heavy-slot.mjs`):
   - `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1142-vitest --need-gb 4 -- node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/runtime/recording/gateway-trace src/framework/automation-service/service/flow-recordings src/framework/automation-service/service/answer-first/offline-engine src/framework/automation-service/service/offline-trial src/framework/automation-service/service/fluxnode/tests/secret-inputs.test.ts`
   - Observed: `parallel`: 26 test files passed, 142 tests passed; `real-sql`: 7 test files passed, 25 tests passed; `[vitest-groups] all groups passed: parallel, real-sql` (exit 0).
3. Package build (gated via `heavy-slot.mjs`):
   - `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1142-build --need-gb 4 -- node scripts/build-cache/cli.mjs fluxiq:build` -> `{"build-cache":"build","step":"fluxiq:build","reason":"inputs changed: packages/fluxiq; stored in the shared store (21607 file(s), 40764223 bytes, pruned 1 old entry)","ms":267817,"source":"command"}` (exit 0).
4. Harness situations (gated via `heavy-slot.mjs`, `--model simulated`):
   - `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1142-lost --need-gb 4 -- node scripts/any-environment/run.mjs --situation lost-answer-not-twice --model simulated --out scripts/any-environment/runs/t1142-lost-v4` -> `14 row(s): 14 passed, 0 failed, 0 pending.` (exit 0; Run 5 `replay, answer lost` achieved in 6 decision model calls, oracle `ok`, `pass`).
   - `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1142-restart --need-gb 4 -- node scripts/any-environment/run.mjs --situation engine-restart-during-run --model simulated --out scripts/any-environment/runs/t1142-restart-v2` -> `12 row(s): 12 passed, 0 failed, 0 pending.` (exit 0).

## Not Verified

- Full repository Vitest suite outside the changed directories and `fluxnode/tests/secret-inputs.test.ts` (per narrow-check requirement).
- Full `pnpm check` across sibling packages beyond `fluxiq:build`, `typecheck-changed.mjs`, and `structure-audit.mjs`.
- Live LLM models, browser extension builds, and real browser sessions (not authorized for this worker).

## Open Questions or Contradictions Found

- None blocking. Note within owned-file boundaries (`service.ts` and `service/answer-first/attempt/**` untouched): attempts record non-secret `caller.inputs` onto `offline` as soon as execution enters rounds (`offline-engine/executor.ts`) or `offline-engine/check.ts`; if a hypothetical future caller creates a `"part"` recording from `flowStage` before ever entering rounds or `check`, its saved recording will carry no `inputs` and the offline engine will cleanly fall back to `fallbackInputs` (passing `target.inputs` directly from `service.ts` to `automationStudioFlowRecordingAttempt` is an optional non-breaking hook already added if ever desired).
