# cloud-data design (item 0, for the lead's review before any code)

Worker: design (worker-heavy), 2026-12-07. Core paths are under `C:/Users/osrs_/FluxStuff/!FluxIQ`; `fluxiq/` means
`packages/fluxiq/src/`. Read-only work: no code was changed. Facts not restated here are in `discovery.md`.

## Facts this design rests on (checked in source, Core dev)

- Every dataset write goes through `AutomationStudioRunDatasets` (`fluxiq/framework/automation-service/service/datasets/run-datasets.ts`);
  `AutomationStudioProjectRunDatasetStore.open` has no other non-test caller, and `setProcess` has no non-test caller.
- `getRunDatasetPage` has three views: no `retained` = the answer narrowed to the declared columns once processed,
  else the collected rows; `retained: "answer"` = answer rows with every field (throws until processed);
  `retained: "collected"` = every collected row, full schema. Rows carry no ordinal; pages are 1-200 rows.
- `streamRunDataset` has no row cap but only the default view and only CSV/JSON. The 10,000-row / 5 MiB cap lives
  only in `exportRunDataset` (inline). Export formats in contracts are `["csv", "json"]` (`record-sets/dataset.ts`).
- Summaries (`AutomationStudioRunDatasetSummary`) carry `schemaDigest, recordCount, invalidCount, truncated,
  updatedAt, sourceState, sourceCaptureCount, processing` (account without evidence); `listDatasetRuns` adds
  `flowId, runStatus, runStartedAt`. Processing does not bump `updatedAt` but changes `processing`.
- Each workspace is its own FluxIQ instance with root `<dataRoot>/workspaces/<workspaceId>`; projects are listed by
  that instance's `programs.automationStudio.listProjects()`; datasets by `runDatasets.listProjectDatasets`.
- No Postgres client is installed: `pnpm store path` is `C:\Users\osrs_\AppData\Local\pnpm\store\v3` (317 package
  indexes); none is `pg`, `postgres` or `pg-*`; neither repository's `node_modules/.pnpm` holds one.

## 1. The data model a person sees

- **Flow -> dataset -> runs -> rows.** A dataset is the triple (project, Flow, datasetId), Core's "table"
  (`AutomationStudioProjectDatasetSummary`). Each run that wrote it holds one copy: (run, dataset).
- **Latest vs history.** "Latest rows" = the copy of the table's `latestRunId`. "History" = every run's copy, newest
  run first in lists, oldest first in a history export, each row tagged with its run id and row number.
- **Answer vs collected.** Default everywhere (panel, API, export, mirror) is the **answer**: what the Flow returned,
  Core's default view. Two more views, reached by `view=` in the API and export and a toggle on the Data page:
  `answer-all-fields` (answer rows with every captured field) and `collected` (every row the run captured, before
  dedupe and cleaning). The mirror holds the answer only; the other views are API and export only. Reason: it is
  what readers already see, and the user's rules keep every column available without making BI tables ambiguous.
- **Reachable from the run and the Flow.** API: `projects/{p}/runs/{r}/datasets` and `projects/{p}/datasets?flowId=`.
  Panel: run detail and Flow pages link to `/data?project=&run=` and `/data?project=&flow=` (links are gap G8).
  A run with no dataset shows "This run returned no table". Row numbers are 1-based positions in the view.

## 2. Enumeration and workspace pinning

- Server side, a workspace's data is enumerated only inside that workspace's own instance: projects from
  `automationStudio.listProjects()`, tables from `runDatasets.listProjectDatasets` (all cursor pages), runs from
  `runDatasets.listDatasetRuns`. There is no `workspaceId` column anywhere, so no query can name another workspace:
  isolation is the instance boundary, and a foreign id simply does not exist in the caller's instance.
- Pinning: **panel** callers through `workspaceRouteContext` (workspace from the held session only). **API keys**
  through `KeySessionService.authenticate`, whose principal names the one enrolled workspace; the request names none.
  **Mirror logins** are pinned by Postgres itself (section 7). The background reconciler and mirror sync take a
  workspace lease per workspace from `FluxIQWorkspaceManager` and touch nothing outside it.
- Domain scope: the data API is workspace-wide; IAM resources carry `projectId`, so a policy can narrow to projects.
  Whether project domains must also narrow it is open question Q1.

## 3. Data API: `GET /api/platform/v1/data/**`

Routes (folder `apps/web/src/app/api/platform/v1/data/`, one `route.ts` each, shared `server/with-data-route.ts`):

| Route | IAM | Answer |
| --- | --- | --- |
| `GET projects` | `data:Read` | `{ ok, projects:[{ projectId, name, datasetCount }], nextCursor }` |
| `GET datasets?projectId&flowId&search&cursor&limit` | `data:Read` | `{ ok, datasets:[Dataset], nextCursor }` across the workspace's projects |
| `GET projects/{p}/flows/{f}/datasets/{d}` | `data:Read` | `{ ok, dataset: Dataset }` |
| `GET .../datasets/{d}/runs?since&status&cursor&limit` | `data:Read` | `{ ok, runs:[RunCopy], nextCursor, nextSince }` |
| `GET .../datasets/{d}/rows?run=latest\|<runId>\|all&view&filter.*&cursor&limit` | `data:Read` | `{ ok, columns, rows, nextCursor, fingerprint }` |
| `GET .../datasets/{d}/export?format&run&view` | `data:Export` | streamed body (section 4) |
| `GET projects/{p}/runs/{r}/datasets` | `data:Read` | `{ ok, datasets:[RunCopy] }` |
| `GET changes?since&limit` | `data:Read` | `{ ok, changes:[Change], nextSince }` |
| `GET/POST/DELETE connection` | `data:ManageConnections` | section 7; panel callers only |
| `POST mirror/rebuild` | `data:ManageConnections` | `202 { ok }`; panel callers only |

Shapes (defined once as zod in `packages/contracts/src/platform-data/` (gap G5), used by routes and the SDK):

- `Dataset = { projectId, flowId, flowName, datasetId, label, latestRunId, latestUpdatedAt, runCount, latestRowCount,
  columns: Column[] }`, `Column = { id, label, type: valueType, semanticType? }` from the latest run's stored schema.
- `RunCopy = { runId, flowId, datasetId, runStatus, runStartedAt, updatedAt, rowCount, processed: boolean,
  changedAt, deleted? }`. `Change = { projectId, flowId, datasetId, runId, op: "upsert" | "delete", rowCount, changedAt }`.
- Rows: `{ runId, rowNumber, values: { <fieldId>: JsonValue } }` for every view and for history, so one client loop
  reads all of them. `columns` for `run=all` is the union across runs (section 6 rule for conflicts).
- Errors: `{ ok:false, code, error }`. `not_found` 404 (unknown or other-workspace project, Flow, dataset or run, with
  the same text for both), `invalid_request` 400 (bad id, filter, view, `since`), `cursor_invalid` 400 (bad or foreign
  signature), `dataset_changed` 409 (the copy changed between pages; restart), `answer_not_ready` 409
  (`answer-all-fields` before processing), 401/403 from the route context, `unavailable` 503.
- **Cursor**: `c1.<base64url(json)>.<base64url(hmac)>`, HMAC-SHA-256 truncated to 16 bytes, keyed by 32 random bytes
  kept in the workspace's ledger (section 5). Payload `{ w: workspaceId, k: kind, s: scopeDigest, fp?, c?: coreCursor,
  i?: projectIndex|runIndex, n: rowsSoFar }`. The scope digest covers path ids, `run`, `view` and the filters, so a
  cursor cannot be replayed under other filters or in another workspace. Not encrypted: it holds only ids the caller sent.
- **Limits**: `limit` 1-1000 (default 100); a rows request composes Core's 200-row reads. With filters, a response
  examines at most 5,000 source rows and may return fewer than `limit` with a `nextCursor`; clients loop until
  `nextCursor` is null. This is a pagination unit, nothing is dropped. Heavy querying belongs on the direct connection.
- **Filters** `filter.<fieldId>.<op>=<value>` (field ids are `[A-Za-z0-9_-]`, no dots). Typed from the stored schema's
  `valueType` (union schema for `run=all`; a field typed differently across runs compares as string):
  `string|url`: `eq ne in contains prefix is_null`; `number`: `eq ne lt lte gt gte in is_null`, the value must be a
  finite number and a row's value matches only if it is a JSON number or a plain numeric string; `datetime`: the same
  comparisons on ISO-8601 parsed to epoch ms; `boolean`: `eq ne is_null`; `json`: `is_null`. `in` takes a comma list.
  Unknown field or an operator the type lacks: 400. Several filters AND together. Evaluated by data-access over Core's
  rows (the source of truth), never over the mirror.
- **`since`**: epoch ms or ISO-8601 on `runs` and `changes`. Compared with the ledger's `changedAt`, which is strictly
  increasing per workspace (section 5), so `since=<nextSince>` misses nothing and is at-least-once. Before answering,
  a `since` request runs a single-flight reconcile of the caller's workspace, so it never lags the store.
- **Auth**: panel cookie through `workspaceRouteContext`; API keys (`Authorization: Bearer fxs1.…`) proved by
  `KeySessionService.authenticate` and decided by IAM for the key's person with caller `api-key`, revalidated on each
  stream chunk, exactly as `apps/web/src/app/api/fluxnode/server/select-api-key.ts`. Preferred: an `api-key` channel
  in `lib/workspaces/routes` so every platform route gains it (gap G2); fallback: a data-local selector copying that
  file's proof, which duplicates code and is worse. Paired clients are not callers of the data routes.

## 4. Export

- One copy (`run=<id>` or `latest`) or a Flow's whole history (`run=all`); formats `csv`, `json`, `ndjson`; views as above.
- data-access encodes the stream itself from `getRunDatasetPage` reads (200 rows each, pulled on demand by a
  `ReadableStream`, so memory stays flat), using the contracts' `encodeAutomationStudioRecordsCsvHeader/Rows`
  (RFC 4180, formula escaping) and `serializeAutomationStudioRecordJson`. Reason: Core's stream lacks NDJSON and the
  two non-default views, and extending it touches `persistence/**` (`readRows` has no view) which is not ours.
  **The inline 10,000-row path (`exportRunDataset`) is never called**, and no row or byte cap is applied.
- One copy: CSV with labels as headers (as Core's export), JSON an array of row objects, NDJSON one row object per
  line. History: CSV gains leading `run_id,row_number` columns (a label clash is renamed `<label> (<id>)`), and
  JSON/NDJSON rows are `{ "run_id", "row_number", "row": {...} }`. History runs are listed first and the export
  covers that list, oldest run first; the union header is computed from each run's schema before the first row.
- Exactness: each copy's fingerprint is read before and after its rows; if it moved, the stream fails (the
  connection ends with an error, never a short file that looks whole). Content types `text/csv`, `application/json`,
  `application/x-ndjson` (all `charset=utf-8`), `Cache-Control: private, no-store`, `nosniff`, attachment names
  limited to `[A-Za-z0-9._-]`. Each export writes an audit entry to the workspace ledger (actor, copy, format, rows,
  bytes, outcome); Core's own export audit is untouched.

## 5. Change tracking: decision (a), reconciliation with a per-(run, dataset) fingerprint

- Decision: **(a)**. Nothing is requested of the lead for (b). Reasons: all writes go through one service but there is
  no event hook, `change_feed` is bound to canonical-authority validation and retention pruning, and (a) needs no edit
  outside our paths. (a) also covers deletions and processing, which `updatedAt` alone misses.
- **Fingerprint** `fp1:<base64url(sha256(canonical JSON))[0..22]>` of `{ schemaDigest, recordCount, invalidCount,
  truncated, updatedAt, sourceState, sourceCaptureCount, label, processing, runStatus }`. Processing changes
  `processing`; appends change `updatedAt` and counts; a run ending changes `runStatus`.
- **Ledger**: one SQLite file per workspace under that workspace's data dir (`<dataDir>/platform/data-access/
  ledger.sqlite`, path from the tenant's `paths`), so it lives and dies with the workspace. Tables: `copies`
  PK(project_id, run_id, dataset_id) with flow_id, fingerprint, row_count, bytes, run_status, changed_at_ms, deleted;
  `projects`(project_id, scanned_at_ms, db_mtime_ms); `meta`(clock_ms, cursor_key, mirror connection record);
  `export_audit`. `changed_at_ms = max(now, clock + 1)` inside the write transaction, so it is strictly increasing.
  Tombstones are kept (a few bytes each), so `since` never expires.
- **Pass**: for each open workspace every 5 s, and for every workspace at server start: stat each project's
  `project.sqlite` and `-wal`; a project whose newest mtime is >= its last scan start minus 2 s (coarse clocks) is
  dirty. For a dirty project: list tables and every run copy through the public services, fingerprint each, write
  changed ones with a new `changedAt`, tombstone copies (and whole projects) no longer listed. Copies of runs still
  `queued|running` are refreshed whenever their project is dirty, which closes the one gap of a summary that does not
  move (a batch replaced within the same millisecond with equal counts). A workspace that left the open set is
  stat-checked once by path and acquired only if dirty, so eviction never hides a last write. Closed workspaces'
  paths come from `fluxiqWorkspaceRootDir` plus Core's data layout; W1 checks for an exported pure helper and asks
  the lead if none exists (gap G11). mtimes only pick candidates; fingerprints decide.
- `since` (API) and the mirror read the same ledger: one signal.

## 6. Postgres mirror

- **One database per workspace** (`ws_<24 hex of sha256(workspaceId)>`), holding one schema `fluxiq`. This departs
  from "one schema per workspace in one database" on purpose: `pg_class`/`pg_namespace` are readable by every login
  and cannot be revoked without breaking `psql` and BI tools, so schemas in one database would let any login list
  other workspaces' table names. Per-database catalogs make that impossible. A login can still see the list of
  database and role names in `pg_database`/`pg_roles`; both are opaque hashes, revealing only how many exist.
- **Tables** in `fluxiq`: `_tables` (table_name, project_id, project_name, flow_id, flow_name, dataset_id, label,
  latest_run_id, columns jsonb), `_runs` (project_id, flow_id, dataset_id, run_id, table_name, run_status,
  run_started_at, row_count, updated_at, fingerprint), `_sync` (position, rebuilt_at). One table per dataset named
  `<slug(datasetId), max 40>__<10 hex of sha256(projectId\0flowId\0datasetId)>`, plus a view `<name>_latest`.
  Columns: `_run_id text, _row_number integer, _row jsonb` (the exact row), PK(_run_id, _row_number), then one column
  per field: lowercased id with `-` -> `_`, plus `_<6 hex>` when it is not a plain identifier, exceeds 63 bytes,
  starts with `_` or clashes. Labels go into `COMMENT ON COLUMN`; `_tables.columns` maps column <-> field id. Every
  identifier is quoted by one escaping function; all values are bound parameters.
- **Typing** from `valueType`: string/url -> text, number -> numeric, boolean -> boolean, datetime -> timestamptz,
  json -> jsonb. A field typed differently across runs, or any value that does not cast, makes the column text. The
  rule is monotone, so a rebuild reaches the same types in any order. `_row` keeps every value regardless.
- **Upsert per copy**, idempotent: skip when `_runs.fingerprint` equals the ledger's; otherwise in one transaction
  delete the copy's rows, insert the answer rows in 1,000-row multi-row inserts, upsert `_runs` and `_tables`, and
  advance `_sync.position` to the entry's `changedAt`. Fingerprint read before and after the rows; if it moved,
  the transaction rolls back and the copy is retried next pass. Tombstones delete the copy's rows and `_runs` row; a
  table with no copies is dropped.
- **Drop and rebuild**: `DROP DATABASE ... WITH (FORCE)`, recreate, re-grant the existing login, replay every live
  ledger entry from position 0. The result equals the incremental one because each table is a function of the same
  copies. If the whole volume is lost, logins are gone too and their passwords were never stored: the Data page says
  "Create a new password".
- **Where it runs**: inside the web server process (`apps/web/src/server/data/`, gap G9), started and stopped with the
  runtime (`lib/fluxiq.ts`, gap G10), because tenants and SQLite pools are owned there and a second process would
  open them concurrently. Triggered by the ledger's in-process "changed" event, plus a 60 s catch-up pass and a start
  pass. One workspace at a time per worker, two workers. Postgres down: errors are caught, retried with exponential
  backoff (1 s doubling to 60 s, with jitter, without end), the panel shows "Connect a tool: unavailable since …".
  Runs, the API and export never call Postgres, so nothing blocks a run.

## 7. Direct connection

- Server: Postgres 17 (`postgres:17`, already the test image in `packages/cloud`) as service `fluxiq-data-mirror` in a
  new fragment `deploy/compose/data-mirror.compose.yml`, labelled `com.fluxiq.cloud.project`, volume
  `fluxiq-data-mirror`, joined to its own network `data-mirror` with a fixed subnet from config (the `fluxiq` service
  must join it: cloud-ops, gap G12). Port published as `data.mirror.publicPort` (default 5432, refuse 4000; local
  rehearsal binds 127.0.0.1). Postgres terminates TLS itself (`ssl=on`, TLS 1.2+); cert and key from config files
  (production: the domain's certificate; local: a self-signed pair the rehearsal generates). Superuser and writer
  passwords are Docker secret files generated at setup, mode 0400, never in env or logs.
- **Roles**: `fluxiq_writer` (LOGIN, CREATEDB, CREATEROLE, member of `pg_signal_backend`, not superuser) owns every
  workspace database. Per workspace reader `r_<24 hex>`: LOGIN, NOINHERIT, NOCREATEDB, NOCREATEROLE, NOREPLICATION,
  NOBYPASSRLS; `default_transaction_read_only = on` and `search_path = fluxiq` (conveniences, not the boundary).
- **Grants** (the boundary): `REVOKE ALL ON DATABASE <each> FROM PUBLIC`; `REVOKE ALL ON SCHEMA public FROM PUBLIC`
  in each; `GRANT CONNECT` on its own database only; `GRANT USAGE ON SCHEMA fluxiq`, `GRANT SELECT ON ALL TABLES`,
  `ALTER DEFAULT PRIVILEGES FOR ROLE fluxiq_writer IN SCHEMA fluxiq GRANT SELECT ON TABLES`. No other database grants
  CONNECT to it, so cross-workspace reads, writes and catalog listing are impossible, not merely discouraged.
- **pg_hba.conf**, in order: `local all postgres peer`; `hostnossl all all all reject`;
  `hostssl all fluxiq_writer <data-mirror subnet> scram-sha-256`; `hostssl all +fluxiq_readers all scram-sha-256`
  (readers are members of a NOLOGIN group `fluxiq_readers` that holds no grants; which database a reader may enter is
  decided by CONNECT above); `host all all all reject`. `password_encryption = scram-sha-256`.
- **Create / rotate / revoke** (panel only, `data:ManageConnections`): the password is 32 random bytes base64url,
  turned into a SCRAM-SHA-256 verifier in Node (`node:crypto`, RFC 7677 format) and sent as `ALTER ROLE ... PASSWORD
  '<verifier>'`, so plaintext never reaches Postgres or its logs. It is returned once in the POST answer
  (`{ host, port, database, user, password, sslmode: "require" }`, `Cache-Control: no-store`) and stored nowhere;
  the ledger keeps only role name, created/rotated time and actor. Rotate sets a new verifier and terminates the
  role's sessions (`pg_terminate_backend` over `pg_stat_activity where usename = role`). Revoke sets NOLOGIN,
  revokes CONNECT, terminates sessions, then `DROP OWNED` and `DROP ROLE`. Workspace deletion drops its database and
  role on the next sync pass (the workspace is missing from the platform's `listWorkspaces`).

## 8. Postgres client dependency

None is available offline (store search above). Add **`postgres` (porsager, 3.4.x, zero dependencies, pure JS, TLS
and SCRAM)** to `packages/fluxiq/package.json` `dependencies`, imported only by `platform/data-mirror` through a
dynamic import, so servers without a mirror never load it. Chosen over `pg` because `pg` pulls about ten packages
(`pg-pool`, `pg-protocol`, `pg-types`, `pgpass`, `split2`, ...). Needs one online install and a lockfile change by
the lead (gap G7); worktree installs are offline.

## 9. `getWorkspaceDataBytes(workspaceId): Promise<number>`

Counts the UTF-8 bytes of the canonical JSON of every stored row of every live copy in the workspace: collected rows
plus answer rows (both are held by Core). Computed by the reconciler when a copy's fingerprint changes (it streams
both views once and writes `bytes` to the ledger) and answered as `sum(bytes) where deleted = 0`, with no read of Core
at call time. Excludes the mirror (derived), client captures, recordings and Flows; commerce documents it as "data
stored". Lag is one reconcile pass; the function runs a single-flight reconcile first, as `since` does.

## 10. Paths outside the brief that the plan needs (grant or refuse)

| Id | Path | Need | Likely owner |
| --- | --- | --- | --- |
| G1 | `apps/web/src/features/data/**` | the Data page body, rebuilt on the kit and our API | grant to cloud-data |
| G2 | `apps/web/src/lib/workspaces/routes/**` (`caller.ts`, `context.ts`, `streams/`) | `api-key` channel | lead / identity-enterprise |
| G3 | `apps/web/src/lib/app-route-iam/contracts.ts` (+ generated mirror) | contracts for the new routes | lead |
| G4 | `fluxiq/platform/iam/catalog/app-route-actions.ts` (+ generated) | map routes to `data:*` | identity-enterprise |
| G5 | `packages/contracts/src/platform-data/**` (new) + contracts `package.json` export and barrel | shared shapes | grant |
| G6 | `packages/sdk/src/client/fluxiq.ts`, `packages/sdk/src/index.ts` | `client.data` getter and export | grant (one line each) |
| G7 | `packages/fluxiq/package.json`, `pnpm-lock.yaml` | `postgres` dependency | lead |
| G8 | run detail and Flow panel pages | one "Data" link each | panel-product / hosted-runs |
| G9 | `apps/web/src/server/data/**` (new) | sync loop, ledger wiring, bound `getWorkspaceDataBytes` | grant |
| G10 | `apps/web/src/lib/fluxiq.ts` | start/stop the data sync with the runtime (two lines) | lead |
| G11 | a pure "projects dir of a workspace root" helper in Core, if not exported | closed-workspace dirty check | lead |
| G12 | `deploy/compose/service.compose.yml` or the rendered override; `packages/cloud` local-docker driver | include fragment, join network, secrets and self-signed cert | cloud-ops |
| G13 | `fluxiq/platform/index.ts` barrel | export data-access and data-mirror | grant |

## 11. Worker partition (file-disjoint)

Stable before dispatch: the shapes in section 3, the ledger interface `{ copies(since, limit), entry(copyKey),
onChanged(listener), reconcile(workspace), bytes() }` and the fingerprint function. No-web-words: Core code in
`platform/data-*` says "batch", "chunk", "cursor", never "page".

| Worker | Tier | Owns | Depends on | Proves (brief acceptance) |
| --- | --- | --- | --- | --- |
| W1 ledger and reconcile | worker-heavy | `fluxiq/platform/data-access/{ledger,reconcile,usage,fingerprint}/**`, G9, G11 | G10, G13 | rows of a provider-free cloud run reach the ledger; processing, deletion, a same-ms replacement on a live run and a reprocess are detected; bytes |
| W2 read and export | worker | `fluxiq/platform/data-access/{read,filter,cursor,export}/**` | W1 interface | 10,000-row export exact in CSV/JSON/NDJSON for one copy and history; paging covers every row; filters typed; tampered and foreign cursors refused |
| W3 mirror | worker-heavy | `fluxiq/platform/data-mirror/**`, `deploy/compose/data-mirror*`, data section of `packages/cloud/src/config/**` and its generated schema | W1, G7, G12 | mirror equals the store; drop and rebuild identical; `psql` login reads own tables, cannot write, cannot see other workspace databases, refused after revoke; Postgres down blocks no run |
| W4 routes and SDK | worker | `apps/web/src/app/api/platform/v1/data/**`, `packages/sdk/src/data/**`, G2-G6 | W2, W3 | API pages all rows with an API key; other workspace's ids answer 404; SDK client iterates rows and changes |
| W5 panel and docs | worker | `apps/web/src/app/(panel)/data/**`, G1, G8, `docs/architecture/cloud-data.md`, `docs/fluxnodes/` data guide | W4, panel-product kit | a cloud run's rows show on the Data page, linked from run and Flow; export, API access and Connect a tool work |
| W6 rehearsal | worker | its report only | all | the whole acceptance list in the local Docker `service` rehearsal, provider-free, labelled containers removed after |

## Tenant isolation, per path

- **Panel**: the workspace comes only from the held session (`workspaceRouteContext`); every read runs inside that
  workspace's instance; IAM `data:*` decided per request and re-decided on each export chunk.
- **API**: the workspace comes only from the API key's enrolled principal; ids in the path are looked up inside that
  instance, so another workspace's ids answer 404 with the same body as a missing id; cursors are HMAC-bound to the
  workspace and refused elsewhere; a revoked key ends a stream at its next chunk.
- **Export**: the same route context as the API; streamed from the caller's instance only; audit entry in the
  caller's own ledger.
- **Mirror (sync)**: one workspace lease at a time, writing only to that workspace's database, whose name is derived
  from the leased workspace id; the writer role is reachable only from the internal subnet.
- **Login**: one database per workspace, CONNECT granted to its own reader only, hba rejects everything else and
  plain TCP, readers hold no privilege outside their database, and revoke ends live sessions at once.

## Open questions for the lead

- Q1: should project domains narrow the data API inside a workspace, or is the workspace the only boundary here?
- Q2: one database per workspace instead of one schema per workspace in a shared database (section 6). Approve?
- Q3: a run's non-table result (a text answer) is not a dataset; is it in scope for the Data page and export?

## Worker report

- **Outcome**: Done. Design written; no code, document or git state changed.
- **What changed and why**: this file only, as the brief asked.
- **Commands run and observed results**: `pnpm store path` -> `C:\Users\osrs_\AppData\Local\pnpm\store\v3`; a grep of
  its 317 `*-index.json` for `pg|postgres` names -> no match; `ls node_modules/.pnpm | grep -iE "postgres|^pg"` in both
  repositories -> no match. Source reads (grep/sed) of the files named in "Facts", read-only.
- **Not verified**: that `processing` in the summary changes whenever the answer's declared columns change (no
  non-test caller of `setProcess` today; W1 adds a test); throughput of 200-row reads for very large exports (W2
  measures on the 10,000-row case); whether Core exports a pure projects-dir path helper (G11); PG17 behaviour of
  the hba and grant set (W3 proves it with `psql` in the rehearsal).
- **Open questions or contradictions**: Q1-Q3 above. Contradiction: the brief says "one schema per workspace"; this
  design uses one database per workspace (with one schema) because shared catalogs would leak table names.
