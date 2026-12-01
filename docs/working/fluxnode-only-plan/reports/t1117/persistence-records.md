# t1117 persistence-records

Outcome: Done. All three files pass; only test files changed, no product source.

## Causes

1. runtime-stream-store.test.ts and row-sink-real-store.test.ts: bc7be576c "Preserve complete captured sources through computation and replay" (t1106) deliberately added `sourceState` and `sourceCaptureCount` to run dataset summaries and a `source` lineage object to batch evidence. Verdict: test stale. These fixtures write batches with no capture, so the correct stored value is `legacy_unknown` with zero captures and `datasetCaptures: []`. Tests now assert those exact fields (equality kept, nothing loosened). No data is lost: rows, counts, schema and identity assertions are unchanged.
2. runtime-run-interrupted-status.test.ts: bc7be576c's migration 0043 adds trigger `run_dataset_source_archive_run_delete` ON runtime_runs. The test applied every migration except 0024 and then 0024 last, which is an order a real database never has (the set runs in array order, 0024 before 0043); migration 0024 drops and recreates runtime_runs, which drops a trigger that does not exist yet in a real upgrade. Verdict: test setup unrealistic, not a product regression. The test now seeds the migrations before 0024 in set order and upgrades through 0024, keeping every assertion (rows, indexes, triggers, guards, `interrupted` accepted). Recreating 0043's trigger inside 0024 would fail on a real in-order database, since its table does not exist yet.

## Results
- runtime-stream-store.test.ts: Tests 15 passed (15)
- runtime-run-interrupted-status.test.ts: Tests 2 passed (2)
- row-sink-real-store.test.ts: Tests 6 passed (6)

Not verified: no product dirs changed, so directory-wide runs were not needed.
