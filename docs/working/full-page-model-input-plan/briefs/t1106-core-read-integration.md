Role: Heavy worker; gpt-6.1-sol max. No spawning, git mutations or shared-document edits.
Goal: bind verified complete-source receipts to exploration/runtime/replay and remove hidden truncation from Core processing.
Tree: C:/Users/osrs_/FluxStuff/fxwork/t1106/!FluxIQ; downstream sibling is report-only for this brief.
Released for implementation after transport compiler boundary; coordinate subsequent compiler freezes across all three owners.
Read Current State and reports/t1106-core-capture-store.md, t1106-full-data-capture.md (Core loss inventory), t1106-hierarchy-capture.md count semantics.
Stable storage: public DatasetCaptureWriter/Reader/Receipt, immutable framed JSON captures; no row/byte/depth total cap.
Stable transport: gateway attaches server-owned payload.datasetCaptures receipts for actual command before cleanup; required capture cannot succeed without verified finalization.
Downstream trusted mapping sets metadata.datasetCaptureRequired=true; Core must never recognize browser action names or parse DOM hierarchy.
Hierarchy recordCount counts root occurrences, not descendant/item rows; generic Core treats source schema/bytes as opaque.
Own engine/automation/records/**, contracts/options, runtime-session graph-options; graph-run.ts, iteration-allowance.ts/tests and repeat/checkpoint.ts/tests finite progress/immutable hashing; parameter-refresh/inputs.ts, graph-navigation/inputs.ts, input-use/node/{request,integration}.ts, node-execution/shared-inputs.ts, components/automation/parameter-bindings.ts, trace/withholding.ts source paths (secret precedence).
Own automation-service/service/answer-first/rows/** and result-feed/{feed,read-of,restore,replacements}.ts plus focused neutral source-binding modules/tests.
HANDOFF: lead exclusively owns datasets/{run-datasets,types,export-body,export-encoder}.ts, typed SQL store/schema/answer persistence, contracts/{dataset,encode-csv}.ts and tests/migration (brief t1106-storage-integration); retain only source-reader.ts/test.
Own contracts/src/record-sets/{output,validate-records}.ts and adjacent neutral validation helpers/tests for uncapped complete-data computation; dataset.ts belongs to lead.
Own record-sets/parse-output.ts, source-lineage/selection types and result/evidence lineage types; lead handles persisted summary/source fields. Preserve frozen batch.source contract.
Approved constructor/glue owners: node-execution/{attempt,result-path-outputs}.ts; answer-first/attempt/{run-attempt,contracts}.ts; trial-ports/{environment,collaborators}.ts; project-parts/run/run-part.ts; answer-first/result/{types,page-set}.ts; result-feed/read-evidence.ts. Propagate required reader capability; optional historical batch evidence remains legacy_unknown.
Approved deep JSON/projection owners: runtime/result-verification/result-evidence/{types,screen,from-batches}.ts/tests; record-sets/process/{row-identity,cell-text}.ts; service/stable-json.ts/tests exactlegacy iterative hashing; source/lineage/JSON helpers; runtime/llm/evidence-value/{json,index}.ts verbatim validator extraction. Transport owner adds service.ts reader field.
Approved: control-flow/for-each.ts/tests finite-list limits; runtime/llm/node-tools/replay/span.ts/tests generated finite-loop safety bound; record-output-contract.ts guidance/tests; evidence-loop-decision.ts execution-result parser sidecar inheritance only.
Must not touch gateway protocol/command transport, source capture store foundation, service.ts, service/datasets/captures/**, SDK connection or programs runtime wiring (transport owner).
Must not touch downstream serializer/read adapters, data-graph implementation, model batch/message schemas, package versions, baselines or shared docs.
Coordinate directly with implementation_map (transport) and full_data_capture (downstream adapters).
Receipts are authoritative server-derived state, not arbitrary client/model capture IDs; preserve exact source lineage into saved/replayed execution and derived results.
Originals survive filtering, columns, dedupe, answer replacement/discard/trial/rerun; only authorized project/run lifecycle removes them.
Exploration and runtime must use the same durable source path; no in-memory fallback or legacy cap can claim complete capture.
All processing/replay/loop inputs consume complete source data, never a model sample or first1000/10000 infrastructure default.
Host-owned recordSelection (optional limit, portable sort/dedupe) shapes actual read/loop aliases after full capture; source sidecar stays full. Answer process.limit remains answer-only; never trust client selection claims.
Deprecated recordOutput.maxRecords stays parse-compatible but cannot truncate capture/computation; intentional result limits use explicit process.limit/domain semantics.
Typed schema projection may remain derived, but cannot silently truncate row count, large JSON values or deep fields before computation.
Use iterative validation and streaming/paged storage/readback as appropriate; never replace old caps with larger caps or recursive whole-capture copying.
Keep malformed values explicit; remove truncation without weakening domain-independent schema validation or privacy exclusions.
New raw-capture results may carry references without typed rows; support them explicitly rather than passing hierarchy graphs through typed row limits.
Historical datasets without originals stay legacy_unknown; do not fabricate completeness from prior typed counts.
Model/judge delivery gets explicit receipts/screened samples and processed output, not unbounded raw streams; internal complete readers stay separate.
Source/storage/validation failures retain truthful failed/incomplete receipts and cannot become a successful complete read.
Public source export/readback must not silently end at100000/256MiB; use continuation/streaming or explicit failure.
Tests: >10000 source rows and >100000 cumulative; >64KiB/depth32 values; late matching row survives filters/loops; preview-size invariance; saved replay all rows.
Tests: receipt ownership/forgery/failure, restore/replacements/trial preservation, required capture absent, old dataset legacy_unknown, deliberate limits preserved.
No user data, paid calls, browser/Lab runs, panel management or full suites.
Only run owning tests on stable source; coordinate package compilers/audits with transport owner before launch.
Report docs/working/full-page-model-input-plan/reports/t1106-core-read-integration.md in downstream tree.
Return Outcome/Changed/Validation/Not verified/Report/Notes (at most three note lines).
