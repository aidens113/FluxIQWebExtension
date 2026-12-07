# cloud-data discovery (read-only, Core dev 21c8ee214, 2026-12-07)

Conclusions from four read-only searches. Paths are under `C:/Users/osrs_/FluxStuff/!FluxIQ`; `fluxiq/` means `packages/fluxiq/src/`.

## Where datasets live
- SQLite only (`sqlite3`), one file per project: `<dataDir>/programs/automation-studio/projects/<projectId>/project.sqlite`
  (`fluxiq/framework/persistence/automation/project/database.ts` `AutomationStudioProjectDatabasePool`). Under multi
  tenancy each workspace root is `<dataRoot>/workspaces/<workspaceId>` (`apps/web/src/lib/workspaces/create-tenant.ts`),
  so a workspace owns its projects by directory. No `workspaceId` column in any project table.
- Tables (`persistence/automation/project/schema/run-datasets.ts` and migrations): `run_datasets` PK(run_id, dataset_id)
  with flow_id, label, schema_json, schema_digest, record_count, truncated, created/updated_at_ms, process_json,
  processed_at_ms; `run_dataset_rows` PK(run_id, dataset_id, ordinal) row_json keyed by schema field ids;
  `run_dataset_answer_rows` (processed answer, rebuilt each processing pass); `run_dataset_batches`;
  `run_dataset_catalog` PK(flow_id, dataset_id) latest_run_id, run_count, latest_record_count; `run_dataset_audit_events`
  (exported|export_truncated|export_failed|deleted, byte_count); `dataset_captures` + `dataset_capture_chunks`
  (client-captured bytes, base64, immutable after finish).
- Schema type `AutomationStudioRecordSchema` (`packages/contracts/src/record-sets/schema.ts`). Row = JsonObject.
- Writes: `appendBatch` appends ordinals; a repeated batch_key deletes and re-inserts that batch; replace clears the
  dataset. Processing rewrites the answer rows without bumping updated_at_ms.
- Full data: `run_dataset_rows` keeps every validated row; `truncated` is only a producer flag. Excluded fields are
  never persisted.

## Extension runs vs server runs
- Same store. `client-gateway/service/dataset-capture/handler.ts` writes client bytes to `dataset_captures` in the same
  project.sqlite on the server; the server-side record-batch path verifies receipts and stores rows in
  `run_dataset_rows`. So an extension run against a hosted server already lands on the server.

## Public read services (must read through these; persistence/** is not ours)
- `AutomationStudioRunDatasets` (`fluxiq/framework/automation-service/service/datasets/run-datasets.ts`):
  listRunDatasets (unpaged), getRunDatasetPage (keyset by ordinal, limit 1-200, retained collected|answer),
  exportRunDataset (inline, capped 10,000 rows / 5 MiB), streamRunDataset (500-row pages, caps optional/unset),
  listProjectDatasets (keyset on latest_updated_at_ms, flow_id, dataset_id; search), listDatasetRuns, deleteRunDatasets.
- Program API handlers `fluxiq/programs/automation-studio/api/handlers/datasets.ts` (list-run-datasets,
  get-run-dataset-page, export-run-dataset, list-project-datasets, list-dataset-runs), domain check
  `assertProjectDomainAccess(projectId, domainId)`.
- No change feed for datasets: a project `change_feed` table with `sequence` exists
  (`persistence/automation/project/administration.ts`, `api-contracts/automation/change-feed.ts`) but dataset writes do
  not append to it. updated_at_ms is not a complete change signal. No byte total per dataset/project is stored.

## Panel today
- `apps/web/src/features/data/**` already has a Data page (list across projects, Flow filter, search, detail with
  Export CSV/JSON links) built on program transport (`list-project-datasets`, `list-flow-summaries`), own CSS, not on a kit.
- Existing download route: `apps/web/src/app/api/programs/automation-studio/run-datasets/[projectId]/[runId]/[datasetId]/route.ts`
  (CSV or JSON stream, `withWorkspaceRouteStream`, 404 for out-of-domain). Not in our owned paths.
- Nav entry "Data" exists (`features/panel-shell/nav/items/panel-nav-items.ts`); presets in `app/product/preset/panel-presets.ts`.
- Candidate shared kit: `apps/web/src/features/programs/components/` (DataTable, Pagination, EmptyState, LoadingState,
  InlineNotice, Button, Field, overlays). panel-product owns the final kit.
- Note: our brief owns `apps/web/src/app/(panel)/data/**` but the page body lives in `apps/web/src/features/data/**`.

## Platform v1 route pattern
- `apps/web/src/app/api/platform/v1/environments/route.ts`: `appRouteIamContract("GET", path)`
  (`apps/web/src/lib/app-route-iam/contract-for.ts`, contracts in `contracts.ts`), wrapper
  `environments/server/with-environments-route.ts` -> `workspaceRouteContext(request, contract)`
  (`apps/web/src/lib/workspaces/routes/context.ts`); workspace from the held session only. Errors `{ ok:false, code, error }`;
  other-workspace ids answer 404. No pagination precedent.
- API keys: `KeySessionService.authenticate(token)` returns principal with workspaceId from the enrolled key
  (`fluxiq/platform/keys/runtime/create-key-session-service.ts`); route use example
  `apps/web/src/app/api/fluxnode/server/select-api-key.ts` (`authorizeAppRoute(..., "api-key", actor)`).
  `readWorkspaceRouteCaller` has no api-key branch.
- IAM names are `service:VerbNoun` (`packages/contracts/src/iam/action/action-name.ts`); catalog
  `fluxiq/platform/iam/catalog/app-route-actions.ts` + generated mirror. `data:Read|Export|ManageConnections` do not
  exist yet (identity-enterprise adds them).

## SDK
- `packages/sdk/src/client/fluxiq.ts` class `FluxIQ`, `#transport.json({method,path,body,answer:zod})`
  (`client/transport.ts` `createTransport`, also `open()` for streams). Path constants pattern
  `packages/contracts/src/fluxnode/http/paths.ts`. No SDK code calls `/api/platform/v1` yet.

## Cloud stack
- `deploy/compose/service.compose.yml`: fluxiq (volume fluxiq-data:/data, networks edge + internal provisioning) and
  caddy (only published ports 80/443). No Postgres, no `include:`. `@fluxiq/cloud` renders `compose/cloud.override.yml`.
- `packages/cloud/src/config/cloud-config-schema.ts` hand-written JSON schema (no `data` section); types in
  `config/types.ts`, rules in `config/check/*-rules.ts`, generated `packages/cloud/fluxiq-cloud.schema.json` kept equal
  by a test. `fluxiq-cloud up` -> `drivers/local-docker/up-local-docker.ts` (`docker compose ... up --detach --wait`).
- No Postgres client in any package (only `sqlite3`). postgres:17 appears as a test image in
  `packages/cloud/src/drivers/local-docker/tests/local-docker-driver.test.ts`. Worktree installs run offline.
