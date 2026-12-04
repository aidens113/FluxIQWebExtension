# Brief r2-d (worker-heavy): data results on environments (G6, G30)
Read `_common.md` first. User rules served: preview limits never limit captured data (2026-11-28); extraction keeps every column and the data layer dedupes and cleans from upstream data (2026-11-20).

**Do.** `E/data/**` (new), neutral and reusable for any action with `returns: "data"`:
1. What the model sees of a data result: a preview of rows within a model-view token allowance (an estimate, named as one), with the captured and shown counts stated, and a Core range request for more rows (`core.show_more` over rows). Captured data is never cut and is kept whole for the result path.
2. The evidence facts Answer First's result feed consumes (`C/framework/automation-service/service/answer-first/rows/read-evidence.ts`, `result-feed/read-evidence.ts`, read only): the condition account, `reads` code, record schema, near-match column note, the capture record (`readDatasetCaptureRecords`). Say which of these an environment's read can give from what its client answers, and what that answer must carry: a typed shape in `K/environment-nodes/data/**` (new, with schema).
3. Rows whose items are nodes carry their typed identity record (r2-b owns `$row` binding; export what it needs).
4. Everything as functions with tests; the live-call hook-up is a later brief (state the call it makes).

**Owned.** `E/data/**`, `K/environment-nodes/data/**`, their tests and the one `data` line in `K/environment-nodes/index.ts`.
**Must not touch.** Everything else in `E/**`, `E/evidence/run-node/**` included.
**Acceptance.** Tests: a 10,000-row result is previewed within the allowance, counted, ranged and kept whole; hidden and secret columns never shown; unnamed columns kept in the capture. `src/framework/environments/data`, contracts `src/environment-nodes`. Report label `r2-d-data-reads`.
