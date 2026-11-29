Owner: Lead supervisor; parallel slice handed off by action_batches, no worker git.
Goal: complete typed dataset retention/export and durable source lineage independent from derived answers.
Core tree: C:/Users/osrs_/FluxStuff/fxwork/t1106/!FluxIQ.
Own contracts/record-sets/{dataset,encode-csv}.ts and owning tests.
Own persistence/automation/project/run-dataset-store.ts, run-dataset-schema/{serialized-rows,receipt}.ts, run-dataset-answer/answer.ts and owning tests.
Own service/datasets/{run-datasets,types,export-body,export-encoder}.ts and owning tests; preserve existing lazy source reader/writer collaborator.
Own additive source-lineage migration/registry, focused persistence source helpers and migration tests.
Do not edit source-reader.ts, engine/graph/provenance, downstream adapters, transport or t1107 message source.
Frozen contract: batch.source?: AutomationStudioRecordSourceLineage with datasetCaptures, optional recordsCapture/selection, sourceState.
Summary fields: sourceState and sourceCaptureCount optional for compatibility, always populated by actual store; historical data is legacy_unknown/0.
readBatchEvidence entries expose exact source; missing historical metadata returns empty captures and legacy_unknown.
Retain immutable lineage versions and complete captures across answer replacement/discard/trial; only project/run lifecycle removes source artifacts.
Validate stored source claims against actual project capture receipts; never fabricate complete coverage.
Remove cumulative100000 row dropping,64KiB row refusal and recursive serialization; use exposed iterative JSON helpers.
Export streams have no default row/byte ceiling; inline limits may route to streaming without losing rows. Explicit failure/limits must never look like complete export.
Tests: >100000 retained rows, deep/large JSON, exact retries, filtering/replacement/discard preserving source, forged lineage and legacy states, complete paged exports beyond prior ceilings.
Use owning tests/types/audits after source freezes; no full suites or live/model calls.
Report: reports/t1106-storage-integration.md in downstream plan directory.
