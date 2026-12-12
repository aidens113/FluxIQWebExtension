# Report: Priority #1 — Remote Recording Lifecycle on FluxNode HTTP API & `@fluxiq/sdk`

**Outcome:** Done

## What changed and why

Implemented the remote recording lifecycle (`startRecording`, `stopRecording`, `describeRecording`, `listRecordings`, `deleteRecordings`) end-to-end across `@fluxiq/contracts`, Core (`fluxiq`), IAM catalog / web parity (`apps/web`), and `@fluxiq/sdk` inside `C:\Users\osrs_\FluxStuff\fxwork\t1196\!FluxIQ`:

1. **Contracts (`packages/contracts/src/fluxnode/http/`)**
   - `paths.ts`: added `recordings` (`GET /recordings`), `recordingsStart` (`POST /recordings/start`), `recordingsStop` (`POST /recordings/stop`), `recordingDescribe` (`POST /recordings/{recordingId}/describe`), and `recordingsDelete` (`POST /recordings/delete`) to `FLUXNODE_API_PATHS` and `FLUXNODE_API_METHODS`, and extended `fluxNodeApiPath` to encode `{recordingId}`.
   - `recordings.ts` and `index.ts`: added and re-exported strict Zod schemas and types (`fluxNodeRecordingSchema`, `FluxNodeRecordingStatus`, `FluxNodeRecording`, `fluxNodeStartRecordingRequestSchema`, `fluxNodeStartRecordingResponseSchema`, `fluxNodeStopRecordingRequestSchema`, `fluxNodeStopRecordingResponseSchema`, `fluxNodeDescribeRecordingRequestSchema`, `fluxNodeDescribeRecordingResponseSchema`, `fluxNodeListRecordingsQuerySchema`, `fluxNodeListRecordingsResponseSchema`, `fluxNodeDeleteRecordingsRequestSchema`, `fluxNodeDeleteRecordingsResponseSchema`) with environment-neutral terminology (zero web words).
   - `tests/api.test.ts` and `tests/recordings.test.ts`: added path interpolation and schema validation coverage.

2. **Core service (`packages/fluxiq/src/framework/automation-service/service/fluxnode/` & `packages/fluxiq/src/programs/_shared/runtime.ts`)**
   - `fluxnode-service.ts` and `create-fluxnode-service.ts`: added `clientGateway` and `clientGatewayBridge` to `FluxNodeServiceSource` and exposed `startRecording`, `stopRecording`, `describeRecording`, `listRecordings`, and `deleteRecordings` on `FluxNodeService`.
   - `recordings/` (`index.ts`, `control.ts`, `manage.ts`, `recording-view.ts`, `session-target.ts`, `tests/recordings.test.ts`):
     - Fail-closed target resolution: `person` callers can target only `ready`, non-scoped, non-managed-host sessions matching `caller.actorUserId` and vouched by `clientGateway.vouchesForClient(...)`; multiple ambiguous sessions are refused with `invalid_request` unless disambiguated; caller `sessionId`/`clientId` pairing uses `paired_client` caller session context when omitted.
     - Fail-closed project isolation: `fluxNodeHomeRefusal` gates explicit `home` projects and authorized enumeration for unhomed requests (`listRecordings`, `describeRecording`, `deleteRecordings`), failing closed on `internal` access errors and filtering strictly on `recording.metadata?.projectId` so in-memory `AutomationStudioService` session state never leaks across projects. Open-mode owner callers default unhomed/unfocused starts to `ownerProjectId()` (`recordingHome`).
   - `programs/_shared/runtime.ts`: wired `clientGateway` and `clientGatewayBridge: automationStudioClientGateway` into `createFluxNodeService(...)`.

3. **HTTP API, IAM catalog & Web parity (`packages/fluxiq/src/server/fluxnode-api/`, `packages/fluxiq/src/platform/iam/catalog/`, `packages/contracts/src/iam/`, `apps/web/`)**
   - `route-fluxnode-path.ts` and `answer-fluxnode-call.ts`: added `recordingId?: string` on `FluxNodeRoute`, routed all 5 recording endpoints, validated `{recordingId}` with `fluxNodeFieldSchemas.id`, parsed queries with `withQuery` and bodies with `withBody` (`emptyIsObject: true` for `recordingsStop`).
   - `tests/fake-fluxnode-service.ts`, `tests/api-handler.test.ts`, and `tests/recordings-sdk.test.ts`: added recording handlers to `createFakeFluxNodeService`, handler coverage for all 5 endpoints and error/405 paths, and a `real-sql` end-to-end test driving `@fluxiq/sdk` against `fluxNodeApiHandler` + `createFluxNodeService`.
   - `platform/iam/catalog/app-route-actions.ts`: registered `studio:ListFluxNodeRecordings` (`programs.read`) and `studio:StartFluxNodeRecording`, `studio:StopFluxNodeRecording`, `studio:DescribeFluxNodeRecording`, `studio:DeleteFluxNodeRecordings` (`runtime.control`), then regenerated `packages/contracts/src/iam/actions.generated.ts`, `packages/fluxiq/src/platform/iam/catalog/generated/read-only-actions.generated.ts`, and `packages/fluxiq/src/platform/iam/catalog/generated/destructive-actions.generated.ts` via `FLUXIQ_REGENERATE_IAM_CATALOG=1`.
   - `apps/web/src/lib/app-route-iam/contracts.ts`, `apps/web/src/app/api/tests/app-route-fixture.ts`, `apps/web/src/app/api/tests/app-route-calls.ts`, and `apps/web/src/app/api/tests/app-route-iam-parity.test.ts`: added IAM contracts, service stubs, route calls, and parity expectations for all 5 endpoints.

4. **SDK (`packages/sdk/src/client/`)**
   - `recording-types.ts`, `fluxiq.ts`, and `index.ts`: added `startRecording`, `stopRecording`, `describeRecording`, `listRecordings`, and `deleteRecordings` to browser-safe `FluxIQ` (translating `home?: string` to `{ home: { projectId } }` / `?home=...`), and exported option/contract types on both `@fluxiq/sdk/client` and `@fluxiq/sdk`.
   - `tests/recordings.test.ts`: verified wire paths, query params, bodies, `FluxNodeApiError` propagation, and type parity across `@fluxiq/sdk/client` and `@fluxiq/sdk`.

## Commands run and observed results

All builds, typechecks, and vitest suites ran in `C:\Users\osrs_\FluxStuff\fxwork\t1196\!FluxIQ` via `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1196-w1 -- ...`:

- `pnpm --filter @fluxiq/contracts --filter fluxiq --filter @fluxiq/sdk build` -> exit 0 (`contracts:build`, `sdk:build`, `fluxiq:build` all succeeded).
- `pnpm --filter @fluxiq/contracts exec vitest run src/fluxnode` -> exit 0 (`Test Files 40 passed (40)`, `Tests 237 passed (237)`).
- `pnpm --filter @fluxiq/sdk exec vitest run src/client` -> exit 0 (`Test Files 10 passed (10)`, `Tests 71 passed (71)`).
- `pnpm --filter @fluxiq/web exec vitest run src/lib/app-route-iam src/app/api/tests/app-route-iam-parity.test.ts` -> exit 0 (`Test Files 3 passed (3)`, `Tests 95 passed (95)`).
- `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/server/fluxnode-api src/framework/automation-service/service/fluxnode/recordings src/platform/iam/catalog src/runtime/llm/provider-task/tests/no-web-words.test.ts` (in `packages/fluxiq`) -> exit 0 (`[vitest-groups] all groups passed: parallel, real-sql`: `parallel` `8 passed (8)`, `76 passed (76)` including `api-handler.test.ts` (38), `live-registry.test.ts` (3), `no-web-words.test.ts` (2); `real-sql` `7 passed (7)`, `19 passed (19)` including `recordings.test.ts` (3) and `recordings-sdk.test.ts` (1)).
- `node scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1196/!FluxIQ` -> exit 0 (`typecheck-changed: 40 file(s) in 5 project(s), 0 error(s), 44.1 s`).
- `node scripts/structure-audit.mjs` -> exit 0 (`structure-audit: passed (482 warning(s), 1113 baselined).`).

Also ran earlier (before adding the targeted-only `task-428` pass) across the entire `src/framework/automation-service/service/fluxnode` directory:
- `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/server/fluxnode-api src/framework/automation-service/service/fluxnode src/platform/iam/catalog src/runtime/llm/provider-task/tests/no-web-words.test.ts` -> exit 1 (`parallel`: `42 passed (42)`, `252 passed (252)`; `real-sql`: `58 passed (59)`, `304 passed (317)`, with 1 failing file: `src/framework/automation-service/service/fluxnode/tests/failing-model/tests/last-decisions.test.ts`, 13 Flow-repair assertions receiving `status: "failed"` where `"budget_out"` was expected).

## Not verified

- Full workspace test suites (`pnpm test` across all packages, `apps/web` routes outside IAM contracts/parity, `apps/web` production build, and `packages/sdk/src/node` full test directory beyond `recordings-sdk.test.ts`).
- Browser-runtime bundler smoke test of `@fluxiq/sdk/client` inside a real browser/extension bundle (`!FluxIQWebExtension` was not modified or tested here).
- Root cause of the 13 failing assertions in `src/framework/automation-service/service/fluxnode/tests/failing-model/tests/last-decisions.test.ts` (unrelated Flow-repair offline-proof test file in the shared `t1196` worktree).

## Open questions or contradictions

- Note: `packages/contracts/src/fluxnode/http/recordings.ts` triggers a `structure-audit` advisory `warn` (`[exported-values] ... 11 exported values is past the 8-value advisory threshold`) because all request/response schemas live in `recordings.ts` as specified; `packages/sdk/src/client/fluxiq.ts` also carries an advisory `warn` (`28 methods` past the 25-method advisory threshold). Zero `structure-audit` failures exist.
- Note: `git status --short` in `fxwork/t1196/!FluxIQ` shows pre-existing concurrent modifications in `client-gateway/`, `automation-activity/`, `ui/`, and `ui-components/`; none of those files were touched by this task.
