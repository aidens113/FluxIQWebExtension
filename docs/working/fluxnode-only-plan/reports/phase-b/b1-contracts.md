# B1 contracts report (t1114 phase B)

Outcome: Done. All additions are additive; one existing test expectation was kept as is (a `stopped` result without a handle still parses, since the handle is optional for `stopped`).

## Files (all under `packages/contracts/src/fluxnode/`)
New: `run/activity-kinds.ts`, `run/context.ts`, `http/control-run.ts`.
Edited: `run/event.ts`, `run/result.ts`, `run/request.ts`, `run/index.ts`, `http/paths.ts`, `http/index.ts`, and tests `run/tests/{event,result,request}.test.ts`, `http/tests/api.test.ts`.

## Exported names
- `FLUXNODE_ACTIVITY_KINDS` (9 kinds), `FluxNodeActivityKind`; `"activity"` added to `FLUXNODE_RUN_EVENT_TYPES`; the activity event is in `fluxNodeRunEventSchema`.
- `fluxNodeRunContextSchema`, `FluxNodeRunContext`.
- Result: optional `waitingReason` ("person"|"setup", refused unless `waiting_for_person`, code `run_result.waiting_reason`), `projectId`, `attemptId`; `resumeHandle` optional for `stopped`.
- Request: `context` (refused with `pipeline`, code `run_request.context_on_pipeline`), `addBudgetUsd` (refused without `resumeHandle`, code `run_request.add_budget_without_resume`).
- `FLUXNODE_RUN_CONTROL_ACTIONS`, `fluxNodeRunControlSchema`, `FluxNodeRunControl`, `parseFluxNodeRunControl`; `FLUXNODE_API_PATHS.runControl` = `/api/fluxnode/v1/runs/{runId}/control`, `FLUXNODE_API_METHODS.runControl` = ["POST"].

## Results
- `npx vitest run src/fluxnode` (in packages/contracts) -> 33 files, 201 tests passed.
- `pnpm --filter @fluxiq/contracts check` -> clean (tsc, exit 0).
- `pnpm --filter @fluxiq/contracts build` -> succeeded (dist rebuilt).
- `node scripts/structure-audit.mjs` -> "passed (590 warning(s), 1747 baselined)"; no entries for my files. Existing warnings in other packages (fluxiq, ui-components) not touched.
