# cloud-data stable interfaces (sub-supervisor, 2026-12-07)

Fixed before dispatch; a worker that needs a change stops and reports it. Design: `design.md` beside this file, as
amended by the lead's rulings below. Core root `<CORE>` = `C:/Users/osrs_/FluxStuff/fxwork/t1193/!FluxIQ`;
`fluxiq/` = `<CORE>/packages/fluxiq/src/`.

## Lead rulings that amend design.md
- Change tracking: NO mtime polling and NO periodic catch-up. A single-listener "changed" hook on
  `AutomationStudioRunDatasets` drives the ledger; one full reconcile per workspace at server start. A write path that
  can miss the hook is fixed at that path. Postgres-down backoff 1 s doubling to 60 s with jitter, without end.
- Export reads each copy as one consistent snapshot (`openRunDatasetSnapshot`, below). It never fails because a run
  is writing. If a snapshot is impossible, it ends with an error and the panel offers "Export again". Never a short
  file that looks whole.
- Mirror: one Postgres database per workspace (approved). `postgres` npm package, exact 3.4.x pin, in
  `packages/fluxiq`, dynamic import only from `platform/data-mirror`.
- Scope: the workspace is the tenant boundary. Inside it, honour the caller's project-level IAM and an API key's
  allowed projects (`DataAccessScope.projectAllowed`).
- A run's text answer is in scope: the Data page shows it with its run, JSON and NDJSON exports carry it as a
  run-level field (CSV stays tables only), and the mirror's `_runs` has a `text_answer` column.
- Fleet (common.md I-FLEET, I-COMPUTE-HOST): profiles are stored encrypted with the workspace's key. The data
  ledger, cursor key, mirror and mirror logins use only their own keys, secrets, files and database; never the
  workspace's profile key, the profile store's tables or storage, or any fleet credential.
- Data page address: `/data?project=<id>&flow=<id>&run=<id>` (all optional). Panel kit: Core
  `apps/web/src/features/panel-kit/` barrel only (see `reports/panel-product/kit-design.md`).

## I1. Hook on AutomationStudioRunDatasets (W0 builds; W1 consumes)
In `fluxiq/framework/automation-service/service/datasets/` (type in `types.ts`):
```ts
export type AutomationStudioRunDatasetChange =
  | { kind: "rows" | "processed" | "deleted"; projectId: string; runId: string; datasetId: string }
  | { kind: "run-deleted"; projectId: string; runId: string }
  | { kind: "project-deleted"; projectId: string };
// on AutomationStudioRunDatasets:
onChanged(listener: (change: AutomationStudioRunDatasetChange) => void): () => void; // one slot; a second throws; returns unsubscribe
```
Emitted after the write commits, never inside the transaction. A listener that throws is caught and reported;
it never fails the write.

## I2. Snapshot read (W0 builds; granted by the lead; W2 consumes)
Grant: `AutomationStudioProjectRunDatasetStore.openSnapshot({ runId, datasetId, retained? })` in
`fluxiq/framework/persistence/automation/project/` plus its connection helper, and the thin service method below.
Nothing else in persistence. Conditions, each with a test: (1) the second connection uses the main one's pragmas
(WAL, busy timeout, foreign keys), opened read-write, used only for reads; (2) an aborted download closes the
snapshot at once (proved with an aborted HTTP stream, W4 proves the HTTP half); (3) closing or evicting the
project database (lease release, shutdown) ends open snapshots cleanly, the export ending with a plain "Export
again" error, never a hang; (4) concurrent append, batch replace and reprocess during an export each give the exact
snapshot as of its start; (5) a write's latency during a 10,000-row export is measured and not blocked, and the WAL
checkpoints normally after close. The lifecycle is documented in `docs/architecture/cloud-data.md`.
```ts
// on AutomationStudioRunDatasets:
openRunDatasetSnapshot(input: { projectId: string; runId: string; datasetId: string; retained?: "collected" | "answer" })
  : Promise<AutomationStudioRunDatasetSnapshot | null>;
export type AutomationStudioRunDatasetSnapshot = {
  summary: AutomationStudioRunDatasetSummary; schema: AutomationStudioRecordSchema;
  displayColumns?: { id: string; label: string }[];
  batches(size: number): AsyncIterable<JsonObject[]>; // every row of the copy as of the open, in order
  close(): Promise<void>;                                 // idempotent; also on iterator return/throw
};
```
`retained` means the same as `getRunDatasetPage`'s option (absent = answer narrowed to declared columns once
processed, else collected).

## I3. data-access model (sub-supervisor writes these files before dispatch; W1, W2, W4 import them)
`fluxiq/platform/data-access/model/`, one export per file, barrel `index.ts`:
- `DataView = "answer" | "answer-all-fields" | "collected"` (maps to retained: absent | "answer" | "collected").
- `DataCopyKey = { projectId; flowId; datasetId; runId }`.
- `DataLedgerEntry = DataCopyKey & { fingerprint; rowCount; bytes; runStatus; changedAtMs; deleted: boolean }`.
- `DataAccessScope = { workspaceId: string; projectAllowed(projectId: string): Promise<boolean> }`.
- `WorkspaceDataSource` (W1 implements over a workspace's FluxIQ instance; others use fakes in tests):
  `listProjects(): Promise<{ projectId; name }[]>`; `listFlowNames(projectId): Promise<Map<string, string>>`;
  `listDatasets({ projectId, flowId?, search?, cursor?, limit })` -> `AutomationStudioProjectDatasetSummaryPage`;
  `listDatasetRuns({ projectId, flowId, datasetId, status?, cursor?, limit })` -> `AutomationStudioDatasetRunSummaryPage`;
  `listRunDatasets({ projectId, runId })` -> `AutomationStudioRunDatasetSummary[]`;
  `readPage({ projectId, runId, datasetId, view, cursor?, limit })` -> `AutomationStudioRunDatasetPage | null`;
  `openSnapshot({ projectId, runId, datasetId, view })` -> `AutomationStudioRunDatasetSnapshot | null`;
  `readRunTextAnswer({ projectId, runId })` -> `Promise<string | undefined>`.
- `DataLedger`: `copies({ sinceMs?, limit })` -> `{ entries: DataLedgerEntry[]; nextSinceMs: number }`;
  `entry(key)`; `cursorKey(): Promise<Uint8Array>`; `recordExport(audit: DataExportAudit)`;
  `onChanged(listener: (entries: DataLedgerEntry[]) => void): () => void`; `reconcile(): Promise<void>` (single-flight,
  full); `bytes(): Promise<number>`; `close()`.
- `DataExportAudit = { actor; key: DataCopyKey | { projectId; flowId; datasetId; run: "all" }; format; view; rows;
  bytes; outcome: "complete" | "failed" }`.
- `dataCopyFingerprint(summary: AutomationStudioDatasetRunSummary): string` lives in `data-access/fingerprint/` (W1).

## I4. data-access services (W1 and W2 build; W4 routes call them)
- W1 `fluxiq/platform/data-access/{ledger,reconcile,usage,fingerprint,source}/`: `openWorkspaceDataLedger(...)`,
  `createWorkspaceDataSource(instance)`, `getWorkspaceDataBytes(workspaceId)` (bound in `apps/web/src/server/data/`).
- W2 `fluxiq/platform/data-access/{read,filter,cursor,export}/`: `listDataProjects`, `listDataDatasets`,
  `getDataDataset`, `listDataRuns`, `readDataRows`, `listDataChanges`, `exportData` (returns
  `{ contentType, fileName, body: ReadableStream<Uint8Array> }`). Each takes `(source, ledger, scope, request)`.
  Request and answer shapes are design.md section 3; W4 mirrors them as zod in `packages/contracts/src/platform-data/`.
- Core words in `platform/data-*`: batch, chunk, cursor, never page, site, browser.

## I5. Mirror entry (W3 builds in `fluxiq/platform/data-mirror/`; W1 starts it; W4b routes call it)
```ts
readDataMirrorConfig(env: NodeJS.ProcessEnv): DataMirrorConfig | undefined; // undefined = no mirror on this server
// env names (W3 fixes them and documents them; cloud-ops renders them): FLUXIQ_DATA_MIRROR_HOST, _PORT,
// _WRITER_USER, _WRITER_PASSWORD_FILE, _PUBLIC_HOST, _PUBLIC_PORT, _CA_FILE (optional)
createDataMirror(options: {
  config: DataMirrorConfig;
  workspaces(): Promise<string[]>;                                    // live workspace ids
  withWorkspace<T>(workspaceId: string, work: (input: { source: WorkspaceDataSource; ledger: DataLedger }) => Promise<T>): Promise<T>;
  log(event: { level: "info" | "warn" | "error"; message: string; workspaceId?: string }): void;
}): DataMirror;
type DataMirror = {
  start(): void; stop(): Promise<void>;
  notify(workspaceId: string): void;                                   // ledger changed; sync soon
  rebuild(workspaceId: string): Promise<void>;                         // drop database, recreate, replay
  status(workspaceId: string): Promise<{ state: "ready" | "syncing" | "unavailable"; since?: number; position: number }>;
  connection: {
    describe(workspaceId: string): Promise<{ exists: boolean; host: string; port: number; database: string; user?: string; createdAt?: number; rotatedAt?: number }>;
    create(workspaceId: string, actor: string): Promise<{ host: string; port: number; database: string; user: string; password: string; sslmode: "require" }>;
    rotate(workspaceId: string, actor: string): Promise<{ host: string; port: number; database: string; user: string; password: string; sslmode: "require" }>;
    revoke(workspaceId: string, actor: string): Promise<void>;
  };
};
```
The password is returned once from create/rotate and never stored or logged.

## I6. Server wiring (W1 builds in `apps/web/src/server/data/`; W4b routes and commerce call it)
- `startDataServices()` / `stopDataServices()` called from `apps/web/src/lib/fluxiq.ts` (two lines, granted G10).
  Opens each live workspace's ledger, subscribes to the I1 hook when a workspace instance opens, runs one full
  reconcile per workspace at start, starts the mirror if `readDataMirrorConfig` gives a config.
- `dataLedgerFor(workspaceId): Promise<DataLedger>`; `dataMirror(): DataMirror | undefined`;
  `getWorkspaceDataBytes(workspaceId): Promise<number>` (I-DATA, for commerce).
