# Recording Project-Access Enforcement Report (`t1151`)

## Outcome
Done. Closed the fail-open recording `projectId` authorization gap on `client.start_recording` (and related client recording lifecycle handlers) across `packages/fluxiq/src/runtime/recording/client-gateway/**` in `C:/Users/osrs_/FluxStuff/fxwork/t1151/!FluxIQ`.

## What changed and why

### Root causes closed
1. **Unchecked fallback when no context provider was wired (`bridge.ts`):** `AutomationStudioClientGatewayBridge.resolveClientRecordingContext` previously returned `{ ok: true, projectId: request.projectId }` whenever `this.clientRecordingContextProvider` was undefined and `request.projectId` was truthy, allowing any connected client to target an arbitrary `projectId`.
2. **Client override in `openClientRecording` (`bridge.ts`):** `const projectId = input.projectId ?? context.projectId;` previously overrode the context provider's authorized `context.projectId` whenever `input.projectId` was non-nullish (including blank strings `""`).
3. **Unchecked `projectId` passthrough in local owner mode (`owner-project-context.ts`):** `ownerProjectRecordingContext(home)` previously returned `{ ok: true, projectId: request.projectId ?? await home() }`, blindly accepting any `request.projectId` without verifying it matched the owner's recording home project (`home()`).
4. **Secondary `projectId` bypasses in `bridge.ts`:**
   - Idempotent retry handling (`open?.recordingId === input.recordingId`) ignored mismatching or invalid `input.projectId`.
   - `storeClientMessage` (`client.recording_entry`) preferred `event.message.payload.projectId` and `event.message.payload.recordingId` over the active owned recording.
   - `stopRecordingFromClient` allowed `input.projectId ?? active?.projectId` when an active recording was open, potentially bypassing `this.owners.made(...)` on a spoofed `projectId`.
   - `startRecordingFromClient` stored unvalidated `input.projectId` into `closedRecordings` on failure.

### Files changed and added (all in `C:/Users/osrs_/FluxStuff/fxwork/t1151/!FluxIQ`)
- [requested-project-id.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1151/!FluxIQ/packages/fluxiq/src/runtime/recording/client-gateway/requested-project-id.ts) (new): Added `parseRequestedProjectId(value)` to treat `undefined`/`null` as omitted and reject empty, whitespace-only, or non-string `projectId` values with `recording.project_context_mismatch`.
- [resolve-recording-context.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1151/!FluxIQ/packages/fluxiq/src/runtime/recording/client-gateway/resolve-recording-context.ts) (new): Extracted `ClientRecordingContext`, `ClientRecordingContextProvider`, and `resolveClientRecordingContext(...)` to fail closed whenever:
  - no `provider` is wired (whether `request.projectId` is supplied or omitted -> `recording.project_required`),
  - `request.projectId` is non-string/blank (`recording.project_context_mismatch`),
  - the `provider` throws or returns empty/invalid output (`recording.project_required`),
  - the `provider` refuses, or
  - `request.projectId` is supplied and differs from the provider's authorized `resolved.projectId` (`recording.project_context_mismatch`, never disclosing the authorized `projectId`).
- [owner-project-context.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1151/!FluxIQ/packages/fluxiq/src/runtime/recording/client-gateway/owner-project-context.ts): Updated `ownerProjectRecordingContext(home)` to validate `request.projectId`, resolve `home()` fail closed, return `homeProjectId` when omitted/`null` or matching, and refuse any mismatching `projectId` with `recording.project_context_mismatch` without disclosing `homeProjectId`.
- [bridge.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1151/!FluxIQ/packages/fluxiq/src/runtime/recording/client-gateway/bridge.ts):
  - Re-exported `ClientRecordingContext` and `ClientRecordingContextProvider` from `./resolve-recording-context.ts`.
  - Delegated `openClientRecording` context resolution to `resolveClientRecordingContext` and changed `projectId` assignment to strictly use `context.projectId`.
  - Refused mismatched/invalid `projectId` on `client.start_recording` idempotent retries, `client.stop_recording` against an active recording (keeping `this.owners.made` for non-active stops), and `startRecordingFromClient` `finally` closed-recording memory.
  - Required `client.recording_entry` messages to match `active.recordingId` and `active.projectId` (or omit `projectId`), discarding mismatches.
- [owner-project-context.test.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1151/!FluxIQ/packages/fluxiq/src/runtime/recording/client-gateway/tests/owner-project-context.test.ts): Updated unit tests to verify home-project acceptance/omission and fail-closed refusal on foreign, blank/non-string, or missing/throwing `home()`.
- [resolve-recording-context.test.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1151/!FluxIQ/packages/fluxiq/src/runtime/recording/client-gateway/tests/resolve-recording-context.test.ts) (new): Unit tests covering `parseRequestedProjectId` and `resolveClientRecordingContext` across missing-provider, denied-provider, mismatching lax-provider, throwing/empty provider, matching named project, and omitted project cases.
- [recording-project-access.test.ts](file:///C:/Users/osrs_/FluxStuff/fxwork/t1151/!FluxIQ/packages/fluxiq/src/runtime/recording/client-gateway/tests/recording-project-access.test.ts) (new, `real-sql`): Integration tests through real `ClientGatewayService`, `AutomationStudioService`, and `AutomationStudioClientGatewayBridge` proving all requirements:
  - `(a)` cross-tenant/denied named `projectId` refused (both when provider denies and when a lax provider ignores `request.projectId`), plus blank `""` `projectId` refused,
  - `(b)` arbitrary `projectId` refused when no context provider is wired, and foreign `projectId` refused under `ownerProjectRecordingContext`,
  - `(c)` client naming its own authorized (or home) project succeeds while still invoking the provider,
  - `(d)` omitting `projectId` uses its authorized (or home) project, and `client.stop_recording` / `client.recording_entry` retain caller-ownership and spoof protection.

## Commands run and observed results (after final edits)
1. `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1151/!FluxIQ`
   - Observed: exited 0 (`typecheck-changed: 7 file(s) in 1 project(s), 0 error(s), 14.1 s`).
2. `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1151-vitest --need-gb 4 -- pnpm --dir C:/Users/osrs_/FluxStuff/fxwork/t1151/!FluxIQ/packages/fluxiq test -- src/runtime/recording/client-gateway`
   - Observed: exited 0; `parallel`: 5 test files, 24 tests passed (`owner-project-context.test.ts` 5, `resolve-recording-context.test.ts` 6, `client-recording-write-order.test.ts` 6, `description.test.ts` 2, `bridge-scoped-session.test.ts` 5); `real-sql`: 7 test files, 45 tests passed (`recording-project-access.test.ts` 3, `bridge.test.ts` 25, `bridge-restart.test.ts` 4, `bridge-secrets.test.ts` 1, `late-action-result.test.ts` 2, `client-recording-control.test.ts` 5, `deep-state-update.test.ts` 5). Total: 12 files, 69/69 tests passed.
3. `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1151-build --need-gb 4 -- pnpm --dir C:/Users/osrs_/FluxStuff/fxwork/t1151/!FluxIQ --filter fluxiq build`
   - Observed: exited 0 (`{"build-cache":"build","step":"fluxiq:build","reason":"inputs changed: packages/fluxiq; stored in the shared store (21659 file(s), 40862834 bytes, pruned 5 old entries)","ms":310006,"source":"command"}`).
4. `Set-Location C:/Users/osrs_/FluxStuff/fxwork/t1151/!FluxIQ; node scripts/any-environment/run.mjs --situation recording --model simulated --out scripts/any-environment/runs/t1151-recording`
   - Observed: exited 0 (`10 row(s): 10 passed, 0 failed, 0 pending. Folder: C:\Users\osrs_\FluxStuff\fxwork\t1151\!FluxIQ\scripts\any-environment\runs\t1151-recording`).
5. `Set-Location C:/Users/osrs_/FluxStuff/fxwork/t1151/!FluxIQ; node scripts/structure-audit.mjs`
   - Observed: exited 0 (`structure-audit: passed (477 warning(s), 1138 baselined).`).

## Not verified
- Full monorepo Vitest suites outside `packages/fluxiq/src/runtime/recording/client-gateway` were not run (kept narrow per brief).
- `apps/web` tests/build (`apps/web/src/lib/fluxiq.ts` wires `owner.recordingContextProvider`) were not executed.
- Live browser / live model flows were not run (prohibited by brief).

## Open questions or contradictions found
- **Two unowned tests in `packages/fluxiq/src/framework/tests/` (resolved by lead):**
  - `packages/fluxiq/src/framework/tests/environment-fluxnode-parity.test.ts`
  - `packages/fluxiq/src/framework/tests/environment-model-text-guard.test.ts`
  Both sent `client.start_recording` with a separately created non-home `project.id` in local mode and failed as expected under fail-closed `ownerProjectRecordingContext`. The lead updated both to use `fluxiq.programs.fluxNodes.recordingHome()` (omitting `projectId` in parity and passing the authorized home `projectId` in model-text-guard), re-ran `typecheck-changed.mjs` (`9 file(s), 0 error(s)`) and `vitest-groups.mjs --groups=real-sql` over both files (`2 passed (2), 6 passed (6)`).
