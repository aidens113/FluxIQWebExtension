Role: Heavy worker; gpt-6.1-sol max. No spawning, git mutations or shared-document edits.
Goal: wire complete private hierarchy capture into new and legacy downstream Flow reads, with model-only receipt projection.
Tree: C:/Users/osrs_/FluxStuff/fxwork/t1106/!FluxIQWebExtension; Core implementation belongs to another brief.
Read Current State, reports/t1106-core-capture-store.md and t1106-full-data-capture.md; reuse accepted hierarchy API.
Own content/actions/{extract-list,extract,execute,types}.ts, content/action-runtime/extract.ts and new hierarchy action module.
Own content/extraction/list-reader.ts and directly required field/privacy/read adapters; preserve serializers except reviewed corrections.
Own domain/actions/extraction/**, actions/extract-hierarchy/**, action types/registry/barrels needed to declare new operation.
Own domain/output-nodes/extract-hierarchy/**, output-nodes/extract-list/** and scalar read adapter, their owning registration/barrels/tests.
Own domain/client/{gateway-mapping,browser-result-mapping}.ts and capability declarations directly required for capture/receipt.
Own domain/runtime/llm-evidence/node-run/{run,read-result}.ts and new focused receipt projection; catalog/plan-resolution integration serial within this brief.
Must not touch transport protocol/background/content message-handler/dataset-capture bridge, Core sources, data graph, package versions, shared docs or unrelated page renderer.
Transport owner implementation_map owns those bridge paths; coordinate first, and propose exact extra owner paths before edits.
Stable writer API: contentDatasetCapture(action.commandId) yields writer/begin/provenance/chunkBytes; commandId is outer trusted BrowserActionCommand.
Supply schemaKey web.hierarchy.v1; never choose project/session/run/node/attempt/dataset/source ownership from model parameters.
Trusted domain dispatch sets metadata.datasetCaptureRequired=true for new and legacy data reads, exploration and saved execution alike.
No capture context/capability/storage is an explicit failed read; never silently fall back to uncaptured legacy output.
Add web.dom.extract_hierarchy; keep existing web.dom.extract scalar semantics and web.dom.extract_list saved Flow compatibility.
New authoring names a published container handle; resolve through existing private fingerprint/replay seam, not model CSS/field inference.
New node returns capture receipt/reference plus explicitly labelled screened preview, never raw whole hierarchy through action result/model evidence.
Capture every safe matched loaded root BEFORE rendered-item filters, inferred field projection, conditions, dedupe, requested answer limits or process.columns.
Explicit privacy handling:exclude stays excluded privately; resolve masks before reading protected values, fail if masks cannot be enforced.
Hidden loaded targets, duplicate occurrences, long/deep values and fields omitted from derived columns must remain in original capture.
Preserve intentional user filter/order/limit semantics after raw capture. Remove infrastructure default truncation from browser computation/loop inputs.
Do not turn former default1000/10000 into an intentional user limit; separate requested output limits from loaded-scope traversal.
If a legacy result cannot be represented/processed completely yet, report exact blocker; never claim full-data acceptance from private storage alone.
Capture current loaded scope; paging/materialization stays explicit Flow actions and unavailable sources remain explicit gaps.
Model receipts distinguish root occurrence counts from semantic list rows/node counts, samples and source gaps; no invented site totals.
Read-result projection must happen before model denied-key screening, so arbitrary private hierarchy attributes never enter model evidence/logs.
Preserve existing saved-node identity/fingerprints; don't auto-rewrite user Flows without deterministic equivalent semantics.
Stop offering legacy field-construction authoring only when new hierarchy node is actually registered and runnable.
Tests: preview allowance independence; >1000 loaded targets; duplicates/rejected/hidden rows; privacy mask failure; intentional filters/order/limits; required capture failure; receipt-only model output; saved replay parameter compatibility.
Use isolated fake writer/command transport as needed; Core owner later supplies end-to-end persistence/processing tests.
Coordinate package-wide typechecks with transport owner source freeze; run adjacent selected tests first if dependency inputs stable.
No full suites, paid calls, browser/Lab runs or panel management.
Report docs/working/full-page-model-input-plan/reports/t1106-read-adapters.md; describe pending Core processing limits honestly.
Return Outcome/Changed/Validation/Not verified/Report/Notes (at most three note lines).
