# Brief W0 core-hooks (worker-heavy)

Goal: two additions to Core's run-dataset service so cloud-data can track changes and export exact snapshots.
(a) the single-listener "changed" hook I1, (b) the snapshot read I2 with all five of the lead's conditions.

Read: `briefs/checks.md`; `reports/cloud-data/interfaces.md` (I1, I2 and the grant conditions are binding);
design.md sections 4-5 for context only. Paths are relative to the cloud-data reports folder in the extension tree.

Owns (Core tree): `packages/fluxiq/src/framework/automation-service/service/datasets/run-datasets.ts`, `types.ts` and
`index.ts` in that folder, and new tests in its `tests/`; in `packages/fluxiq/src/framework/persistence/automation/project/`
ONLY the new `openSnapshot` method on `AutomationStudioProjectRunDatasetStore` (run-dataset-store.ts), its connection
helper (a new file, or the smallest addition to database.ts for opening a second connection with identical pragmas
and for ending open snapshots when the entry closes), and their new tests.
Must not touch: any other persistence code, answer-first, `platform/**`, `apps/**`, anything else.

Hook: emit after the write commits for every write through `AutomationStudioRunDatasets` (batches stored or
replaced, batches discarded, processing, setProcess, deleteRunDatasets). Find every other way a run dataset changes
or disappears (run deletion cascading through a SQL trigger, `deleteProject` in automation-service/service.ts, run
retention or pruning, workspace deletion). Emit `run-deleted` or `project-deleted` where the path goes through a file
you own; for each path you do not own, report the exact file, line and the one-line emit you propose; do not edit it.

Snapshot: `openSnapshot` holds one deferred read transaction on a second connection until `close()`, streams rows in
order with keyset reads inside it, and never touches the main connection's queue. `openRunDatasetSnapshot` maps
`retained` like `getRunDatasetPage`. Close on iterator return or throw, on explicit close, and when the pool entry
closes or is evicted (lease release, shutdown); a reader then gets a typed error whose message is plain
("The data changed while it was exported. Export again.") and never hangs.

Tests (all in Core, provider-free): every condition (1)-(5) of the grant, each named in its test title; condition
(2)'s Core half (iterator return closes at once; no snapshot left open, checked through the helper's open count);
(5) records a write's latency during a 10,000-row snapshot read in the report and asserts it is not blocked, plus a
WAL checkpoint after close that resets the log. Hook tests: one per write kind and per deletion path you own; a
listener that throws does not fail the write; a second `onChanged` throws.

Acceptance: your new tests and `vitest related` on the files you changed pass through the heavy gate;
typecheck-changed and the structure audit pass in the Core tree. In the report, give a short "Snapshot lifecycle"
section (open, read, close, eviction, errors) that W5 copies into docs/architecture/cloud-data.md.
Report: `reports/cloud-data/w0-core-hooks.md`.
