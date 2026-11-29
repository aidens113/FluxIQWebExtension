# t1106: neutral complete-source capture foundation

Role: heavy worker, gpt-6.1-sol max. No git or subagents.
Core tree: C:/Users/osrs_/FluxStuff/fxwork/t1106/!FluxIQ.
Goal: implement neutral public capture contracts and durable immutable chunk storage from the milestone1 proposal.
Read: t1106-full-data-capture.md report recommendation/neutral contract/lifecycle/acceptance; Core own runtime instructions and existing persistence owner patterns as needed.
Owned: packages/contracts/src/dataset-captures/**; packages/contracts/src/records.ts export; packages/fluxiq/src/framework/persistence/automation/project/dataset-captures/** and new dataset-capture-schema/**; owning schema/migration registration and project/run deletion integration only; adjacent tests/barrels required to expose this store.
Must not touch: gateway transport/messages, engine execution, derived datasets/recordOutput validation, answer-first feed, model view/catalog/guidance, provider schemas, package versions, audit scripts/baselines, shared working docs.
Stable API: DatasetCaptureRef(version1,captureId,datasetId), DatasetCaptureReceipt(state complete/incomplete/failed/legacy_unknown, recordCount,byteCount,chunkCount,digest,exclusions,issues), DatasetCaptureWriter begin/append/finish/fail plus streamed read API. Use repo naming conventions and one export/file.
Trusted service owner supplies project/run/session/node/attempt scope; clients cannot choose scope. This foundation accepts trusted scope via constructor/begin owner adapter, never embeds browser concepts.
Refinement: chunks MUST carry record framing (recordIndex, partIndex, finalPart) alongside sequence/digest/base64 bytes. A large JSON record spans chunks. Store derives completed recordCount from accepted contiguous framing, not unverified client count. No whole capture or huge row held in memory by store.
Append is idempotent only for identical capture/sequence/framing/content; conflicting/missing/out-of-order chunks refuse. Finish verifies stored byte/chunk/record counts and stream digest before atomically publishing an immutable receipt.
No total row/byte/depth ceiling or silent dropping; transport chunk/backpressure sizes are separate upcoming adapter work. Safe identifier validation and integrity validation remain mandatory.
Raw captures are independent of derived answer replacement/discard. Use existing project/run lifecycle deletion; unfinished writes remain explicitly incomplete after recovery. Unavailable database fails, no pretend-durable memory fallback.
Do not claim stored byte integrity proves domain coverage. Final receipt supports incomplete source with explicit generic issues; no source values in diagnostics.
Tests: >100k cumulative records, >64KiB record crossing chunks, deep JSON bytes exact readback; idempotency/conflict/missing chunks; forged counts/digests; failure/restart and deletion lifecycle. Use actual isolated persistence fixtures, never user's database.
Readback is paged/async streaming without total truncation; prove exact bytes incl Unicode split boundaries. Caller reconstructs domain schema, Core stores opaque records.
Bootstrap currently rebuilding after dev sync; wait for lead readiness before checks. Product edits allowed now only within above ownership.
Report: downstream docs/working/full-page-model-input-plan/reports/t1106-core-capture-store.md with public signatures, migration and exact checks.
Send interface file paths/signatures as soon as stable for downstream parallel capture work. End with return contract.
