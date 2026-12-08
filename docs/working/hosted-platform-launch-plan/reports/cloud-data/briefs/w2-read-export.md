# Brief W2 read-export (worker)

Goal: the workspace data read and export services the data API and panel call: list projects, datasets and runs,
read rows with signed cursors and typed column filters, list changes since a time, and export one copy or a Flow's
whole history as CSV, JSON or NDJSON, streamed, complete and exact.

Read: `briefs/checks.md`; `reports/cloud-data/interfaces.md` (I2, I3, I4 binding; "Lead rulings" override design.md);
design.md sections 1, 3 and 4 (shapes, cursor, filters, limits, export formats and history layout).

Owns (Core tree): `packages/fluxiq/src/platform/data-access/{read,filter,cursor,export}/**` (new) and their export
lines in `packages/fluxiq/src/platform/data-access/index.ts` (additive; W1 adds its own lines to the same barrel, so
add only yours and keep them in a block).
Must not touch: `data-access/model/**`, W1's folders, `framework/**`, `platform/data-mirror`, anything in apps/.

Rules:
- Every function takes `(source: WorkspaceDataSource, ledger: DataLedger, scope: DataAccessScope, request)`; a project
  the scope does not allow behaves exactly like a missing one (`not_found`). Errors are a typed error class with the
  codes of design.md 3.
- Rows: compose `source.readPage` reads; with filters, examine at most 5,000 source rows per response and return a
  `nextCursor` (a pagination unit, nothing dropped). Cursors are HMAC-bound to the workspace and request scope with
  `ledger.cursorKey()`; a tampered or foreign cursor answers `cursor_invalid`.
- Export reads every copy through `source.openSnapshot` (I2) and never calls `exportRunDataset`; no row or byte cap.
  CSV uses the contracts' CSV encoders (formula escaping); JSON is an array; NDJSON one object per line; history as
  design.md 4. The run's text answer is a run-level field in JSON and NDJSON (one copy: `{ "text_answer", "rows" }`
  shape or a leading record; pick one, document it in your report); CSV carries tables only. If a snapshot fails
  mid-stream, the stream errors (never closes as if whole) with the plain message from I2. The body is a
  `ReadableStream` pulled on demand; cancel closes the open snapshot. Each export writes `ledger.recordExport`.
- `listDataChanges` and `listDataRuns` with `since` run `ledger.reconcile()` first.

Tests (provider-free, against an in-memory fake `WorkspaceDataSource`/`DataLedger` you write under `tests/`):
a 10,000-row copy exports exactly in all three formats (parse back and compare every value, including commas,
quotes, newlines, unicode, leading `=`); history across runs with differing schemas; paging covers every row once
under every view; each filter operator per type; tampered, foreign-workspace and other-filter cursors refused;
a disallowed project answers like a missing one; cancel closes the snapshot; a snapshot error makes the stream error.

Acceptance: those tests pass through the heavy gate; typecheck-changed and the structure audit pass in the Core tree.
Report: `reports/cloud-data/w2-read-export.md`.
