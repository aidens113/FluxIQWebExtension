# Phase 5 Data Graph Discovery

Outcome: Done, read-only architecture discovery. No implementation, tests, builds, package checks, paid calls or browser runs. Read-only inspection continued during the temporary freeze as permitted; after the lead's final Core-stash notice, only this downstream report was written.

## Recommendation And Existing Reuse

Use a separate, versioned result-data graph executed by **runAutomationStudioGraph**, with logical bindings to fresh read outputs. Reuse the existing DataExpression AST and pipeline step implementations. Keep legacy processing and field-list authoring until the replacement passes the gates below.

| Capability | Existing implementation | Required work |
| --- | --- | --- |
| Safe expressions / JSON access | contracts/fluxnode/data/expression.ts; service/pipelines/expression/{evaluate-expression,field-access,apply-operator}.ts | Reuse the closed AST, own-property reads and operators. Add a pure expression node returning any JSON value, so boolean results can drive Branch. |
| Filter; derive/rename | service/pipelines/steps/{filter-step,transform-step}.ts | Reuse expression-only transforms. Callback transforms are not pure. Existing builtin.data.map-object is a simpler compatible reshape node. |
| Dedupe, sort, limit, group/count, join | service/pipelines/steps/{dedupe-step,sort-step,limit-step,aggregate-step,join-step}.ts | Reuse kernels. A join may read another admitted graph input/output, never an arbitrary dataset through a node port. |
| Branch | components/automation/control-flow/branch.ts | Reuse the canonical control route with a pure expression boolean. Compile explicit termination and test untaken branches. |
| Generic JSON/array expansion | readField can address keys/indexes; transform requires one object per input | Add select/traverse and array expansion. Support primitive items by explicit wrapping, preserve source pointers/order, and expose arbitrary retained structure without domain-specific inference. |
| Regex extraction | No pipeline expression/operator/step found | Add an explicit pure extraction node/AST form. Freeze pattern/flags/capture/no-match semantics; use a linear-time implementation or mechanically safe subset, not unguarded arbitrary execution. |
| Graph compiler / runner | service/pipelines/compile; builtin.data.pipeline-source / pipeline-step | Reuse declaration/step code, but build and test the canonical-engine path described below. |
| Current model processing tool | runtime/llm/node-tools/result; service/answer-first/result-processing; draft/result-processing | Preserve it as compatibility. Add separate graph edit/run/inspect tools and a versioned saved-graph holder. |

Existing **runCompiledPipelineFlow is a separate for-loop**, not a call to the canonical graph runner. Its tests compare that loop with runPipeline; pipeline-node tests manually call node executors. Those tests do not prove canonical-engine integration. compilePipeline's primary edges also omit ports. Canonical collectWiredNodeInputs ignores absent/in target ports, while chooseAutomationStudioEdge selects success/control routes. The new compiler must emit **separate control edges and explicit records/right data edges**, with Start/End and branch termination as needed. Do not merely add records ports to the old single edges: they would no longer be the success route. No new scheduler or engine is needed.

## Trusted Sources And Proposed Shared Interface

The existing frozen seam is automationStudioDatasetCaptureData.of(answer): complete private JsonObject[] before read selection, authoritative recordsCapture/datasetCaptures, sourceState and sealed selection. The read owner confirmed that **outputs.records and resultFeed.collected() are selected/typed answer material**, not complete originals. A hierarchy capture has generic root graphs and no inferred row schema. Receipt recordCount counts captured root occurrences, not inferred items or a site's total.

Reopen stored data only through readAutomationStudioDatasetCaptureRecords with the actual project's runDatasets.datasetCaptureReader capability. Capture IDs, source keys or project IDs in model JSON never authorize a read. Keep raw records and full graph results outside enumerable model evidence, recordings and ordinary saved traces; reuse the existing private-data/provenance/input-use machinery.

Proposed contract for the lead to freeze (new names, not existing API):

```ts
type ResultDataGraphV1 = {
  version: 1;
  graph: ExecutableGraph;
  sources: Record<string, { stepKey: string; outputId: string }>;
  output: { nodeId: string; portId: string };
};
```

Source bindings name stable saved read steps/ports, never exploration capture IDs. The host resolves each binding to the current invocation's verified private source and immutable snapshot. Trusted read selection remains explicit: preserve its semantics as an admitted first selection stage, or retain the legacy path when equivalence is not established. Do not accidentally apply it twice or erase it by switching to originals. Model edits cannot author receipts, source authority, provenance, graph revision or purity claims.

Three proposed tools suffice: core.data_graph_edit with expected revision and typed node/edge/output edits; core.data_graph_run on the held revision and trusted current sources; core.data_graph_inspect on an opaque host-issued run/output/cursor. Run results expose counts, completeness, schema/shape and diagnostics; inspection is a token-estimated projection with shown ranges/fields and retained continuation. Bind continuation to project/task, graph revision and source snapshot; reject stale/foreign reuse. Large nested values need explicit retained value references/ranges too. Preview allowance and estimator never enter computational loops or selection.

## Mechanical Purity Boundary

Class=data, effect=observe, actionEffect=none, metadata flags and missing host ports are **not purity proofs**. Existing pipeline declarations allow Flow sources/map calls, callback transforms, dataset joins and sinks. Built-in data also includes set-variable/write-records. The canonical registry has no pure-data capability today.

Use a trusted closed registry of admitted implementations plus parameter validators. Validate the entire cloned/pinned graph before execution, including unreachable nodes and referenced sibling subgraphs. Recheck the actual resolved node/configuration at the canonical execution seam; inherit admission into nested runs. Refuse unknown/importer/native/code/action nodes, arbitrary Call Flow, external sources/joins, callbacks and sinks. Admit only pure pinned subflows whose transitive graphs pass the same policy; an initial implementation may refuse subflow calls entirely. Never trust a model's pure flag or drop an effect silently.

The runner must not receive client/effect dispatch, host I/O, SDK callbacks, repair/model callbacks or unrelated state. Host-authorized source loading and final derived-result publication sit outside the pure graph. New pure nodes use AST interpretation, not eval/Function. Existing expression syntax bounds limit authored programs, not source depth/record counts. Generic traversal must reach deeply retained JSON without truncating it. Existing pipeline lineage summarizes pointers at64 entries; that is not complete contributor proof. Retain authoritative source receipts/bindings separately and do not claim the summary is exhaustive.

## Proposed File Ownership And Order

Paths below are relative to Core packages; new directories are deliberate proposals. The lead should freeze shared types/tool shapes first and checkpoint their barrels before dependent work. Existing t1106 engine/feed work must finish/sync before the integration owner edits its files.

| Unit | Disjoint owned paths | Dependency |
| --- | --- | --- |
| A: syntax and kernels | contracts/src/fluxnode/data/{expression,step,index}.ts; new contracts/src/data-graphs/{contract,parse,index}.ts; fluxiq/src/framework/automation-service/service/pipelines/expression/** and new steps/{json-select-step,expand-step,regex-step}.ts plus direct tests | Freeze AST/path/regex semantics and exports first. Do not rewrite existing map/sink behavior. |
| B: pure canonical execution | new fluxiq/src/engine/automation/data-graph/{admission,compile,run,source-bindings,index}.ts; new components/automation/data/result-graph/**; owning component registry/barrels; narrow engine/automation/{contracts/graph-execution-options,node-execution/execution}.ts hook | Consume A; serialize engine edits with its current owner. Actual engine tests must cover ports, branch/join, admission and private provenance. |
| C: tools and retained inspection | new runtime/llm/node-tools/data-graph/**; new runtime/flow-authoring/draft/data-graph/**; new service/answer-first/data-graph/**; provider-task/system-prompt.ts and neutral graph guidance | Consume frozen A/B APIs. Model tools publish previews only, keep whole processed results privately, and never recapture. |
| D: save/run/result integration | service/answer-first/attempt/{state,round,draft-save,remember}.ts; flow-run/assemble.ts; result-processing/processing.ts; narrow result-feed, task-memory and bootstrap assembly contracts | Serial handoff after t1106 integration freeze. Persist graph alongside saved steps and reconstruct it on replay; metadata on an assembled plan alone is insufficient. Name the exact task-memory type/parser owners in this unit's brief before writes; those files were not traversed here. |
| E: downstream authoring guidance | domain/src/runtime/llm-evidence/system-instructions/instructions.ts and hierarchy action guidance/catalogue seam | Generic node execution stays Core. Hierarchy interpretation/examples stay downstream; preserve legacy authoring until replacement is usable. |

Canonical output graph persistence is the one remaining interface decision to freeze: a typed versioned sibling resultDataGraph holder, carried through task memory/draft save/reassembly and included in the saved digest. It must preserve graph-only edits even when action steps are unchanged. Capture IDs belong only to run history, not the reusable binding. Existing set_result_processing process/null/missing distinctions, explicit caller input bindings, deterministic reference time and framework provenance must survive migration.

Guidance owners: new neutral graph-tool descriptions and runtime/llm/provider-task/system-prompt.ts; existing runtime/llm/evidence-loop-decision.ts and runtime/answer-first/guidance. The former currently contains site-filter examples and read-where advice: browser/hierarchy interpretation belongs downstream, not in new Core graph guidance. Downstream's Lists paragraph already tells the model to author from structure/samples, run the whole Flow and inspect processed output. Extend that to usable tools; do not promise capabilities before they exist. Moving all pre-existing Core web wording is separate debt.

## Compatibility Gates And Acceptance

Lead follow-up inspection before dependent implementation: Core `flows/executable/graph/graph.ts` owns ExecutableGraph, so its versioned result-data graph holder/parser belongs in Core's executable flow layer, not contracts importing Core. Task-memory owners are `service/answer-first/task-memory/{memory,saved-flow,store,steps-digest}.ts`; `store.ts` currently reads best/latest saved-flow shapes in readHeld and must validate any new graph holder. `attempt/remember.ts` computes the saved identity from steps only today. Graph-only edits must change the whole saved-program identity and reset whole-run proof while preserving the old steps-only identity for legacy records. `attempt/draft-save.ts` assembles steps and embeds legacy processing into record outputs; new graph persistence must survive both candidate assembly and task-memory replay. These are planned ownership additions, not implemented behavior.

1. Stored originals remain byte/integrity-stable across graph edits, limits, failed transforms and deletion of derived output. Test all10002+ rows, a late-only matching row,80KiB fields and deeply nested JSON at low/high preview allowance. No private source/schema field disappears before processing.
2. Exercise every required node on generic JSON, including root graph -> expansion -> field projection/filter; missing/null/primitive/empty arrays; rename/derive; regex no-match/invalid/unsafe cases; deterministic dedupe/sort/limit; grouped counts; one-to-many left/inner join; branch and End through the actual engine.
3. Refuse a forged pure flag, wrong-source receipt, native/code/importer/action node, callback transform, external sink and impure nested subflow before any callback runs. Verify cancellation/failure retains sources and no raw rows leak to trace/model JSON.
4. Edit -> stored-source dry-run -> inspect/continue -> repair, with no client read or model call needed for computation. Inspection counts distinguish original roots, expanded rows, read selection and graph output; all retained output remains reachable across ranges.
5. Run the whole Flow, inspect processed output against the task, then replay with changed fresh source/caller inputs and zero model calls. Persisted graph digest/revision and runtime source lineage must change for the right reasons. Stale inspection cursors must refuse.
6. Differentially prove supported legacy process -> graph translations, including automatic declaration/readiness, exclusions, minRows, typed/date sorting, explicit output limits, display columns, dedupe and caller value bindings. Unsupported semantics keep the legacy path. Keep legacy set_result_processing and field-list authoring offered until new hierarchy/graph authoring passes positive nonempty end-to-end cases.

Must-have work is the graph boundary, required nodes, tools, complete private computation, token-only inspection and save/fresh-replay proof. Replacing the engine, general SDK pipeline redesign, arbitrary code execution, broad UI editor work and global contamination cleanup are not prerequisites.

## Return Contract

Outcome: Done
Changed: This report only.
Validation: Read-only source/contract/call-site inspection; no checks or executable probes run, as briefed.
Not verified: Canonical data-graph execution, purity enforcement, regex strategy, persisted graph schema and model/live authoring; these are proposed implementation gates, not shipped capabilities.
Report: docs/working/full-page-model-input-plan/reports/phase5-data-graph-discovery.md
Notes: No Core edits; no rereads after the final Core-stash notice. Existing private-source seam confirmed with its owner. No phase5 implementation authorized or started.
