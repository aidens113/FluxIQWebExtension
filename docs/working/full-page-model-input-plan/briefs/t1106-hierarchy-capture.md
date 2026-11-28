# t1106: complete browser hierarchy capture

Role: heavy worker, gpt-6.1-sol max. No git or subagents.
Tree: C:/Users/osrs_/FluxStuff/fxwork/t1106/!FluxIQWebExtension (paired Core sibling).
Goal: implement downstream complete safe hierarchy capture as a streaming source, independent of lean model views and inferred table fields.
Read: report t1106-full-data-capture.md recommendation/downstream completeness/loss inventory; Core new dataset-captures types only; existing sensitive control and composed DOM traversal helpers as needed.
Owned: new domain/src/actions/extract-hierarchy/** types/parser; new apps/extension/src/content/extraction/hierarchy/** serializer/stream adapter and adjacent tests. Own immediate barrel exports only for these new directories, not top-level action catalogs/protocol dispatch.
Must not touch: legacy list-reader/adapters yet, gateway/protocol/background/engine wiring, model catalog/tools/view/printed handles, Core source/store, package versions, shared docs, audit/baselines.
Stable neutral imports from fluxiq/automation: AutomationStudioDatasetCapture{Begin,Chunk,Finish,Failure,Ref,Receipt,Writer,Reader} (types only).
Chunk: captureId, zero-based sequence/recordIndex/partIndex, finalPart, bytesBase64,digest. Writer begin/append/finish/fail; final SHA256 hashes concatenated decoded bytes; counts derive from committed record framing. Inspect new Core contract files for exact signatures.
API accepts explicit resolved root elements and a supplied writer/owner scope adapter; no selector inference, model calls, or direct network. New authoring operation planned as additive web.dom.extract_hierarchy, model-facing extract(element); don't repurpose existing scalar extract.
Preserve original namespace/tag, ordered namespace/name/value attributes, mixed ordered text/element children including whitespace, safe live control state, hidden loaded nodes and long/large values. No inferred field/class normalization or total row/size/depth/node cap.
Use iterative traversal and incremental JSON escaping/chunking; a single large string/record may span chunks. Do not build or stringify a whole nested capture first. Backpressure awaits writer acknowledgements; chunk size is transport work unit, never total data cap.
Represent light DOM, open shadows and slot relationships without duplicating slotted originals; represent accessible frame content and explicit inaccessible/unknown boundaries. shadowRoot null does not prove no closed shadow root.
Reuse/extend sensitivity checks across composed ancestors; protected subtree and explicit privacy-exclusion masks are never read into bytes. Ordinary output column omission does not exclude original data. Unenforceable mask fails closed with generic reason, never values in errors.
Capture coverage is currently loaded roots, not all site pages. Detect source/document mutation across async yields; incomplete/failed receipt, never stitched false completeness. Traversal/paging remains separate Flow actions.
Record occurrence identity/provenance is downstream-owned private metadata, no URLs/DOM concepts in neutral Core contracts. Reconstructible per-root records preserve duplicates as distinct occurrences.
Tests: >1000 matched roots, >64KiB scalar across chunks, >32 depth, mixed text/attributes/Unicode, shadows/slots/frames, hidden nodes, exclusions, mutation, failing writer, idempotent framed output. Use isolated provider-free DOM fixtures only, no browser/Lab or user data.
Do not run compilation against moving Core output; coordinate with lead for public declaration readiness. Source/test authoring may proceed independently.
Report: docs/working/full-page-model-input-plan/reports/t1106-hierarchy-capture.md. Send exported capture function/format early for transport/legacy adapter unit.
This is a foundation, not complete runtime integration; clearly record missing adapter/wiring work. End with return contract.
