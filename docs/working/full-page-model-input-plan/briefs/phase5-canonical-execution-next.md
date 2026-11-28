Status: Prepared dependency brief, not dispatched. Lead must assign its task tree and freeze APIs after t1106/t1108 merge.
Role: Heavy worker; gpt-6.1-sol max. No spawning, git mutations or shared-document edits.
Goal: execute a versioned pure result-data graph through runAutomationStudioGraph, with complete private sources and deterministic output.
Read paired Current State, phase5-data-graph-discovery report, accepted t1108 processing exports and t1106 private-source/selection APIs.
Own new engine/automation/data-graph/**, components/automation/data/result-graph/**, their public barrels and direct tests.
Own narrow execution admission seam in engine/automation/{contracts/graph-execution-options,node-execution/execution}; coordinate any extra seam before writes.
Own versioned graph type/parser beside Core flows/executable, not contracts importing Core ExecutableGraph.
Propose exact source/run/output APIs before code; preserve proposed version1 graph/sources/output shape unless an actual incompatibility is found.
Sources bind stable saved read stepKey/outputId; capture IDs, project IDs, model receipts and metadata cannot authorize reads.
Trusted host resolves current invocation's verified private capture plus read-selection provenance; originals remain complete and immutable.
Apply explicit read selection once, separately from graph operators; retain legacy route if equivalence is not established.
Execute using canonical engine, no pipeline-loop scheduler or new engine. Emit separate success/control edges and explicit records/right data edges.
Reuse accepted pure kernels, existing Branch/Start/End; add a pure expression node returning JSON/boolean where needed.
Validate entire pinned cloned graph, including unreachable nodes, parameters, outputs and edges, against a closed trusted implementation registry before execution.
Recheck resolved implementation/configuration at canonical execution seam. Reject native/code/importer/action/callback/external-source/sink/map-to-Flow nodes; v1 may refuse all subflow calls.
Model class=data/effect=none flags are not authority. Do not pass effect dispatch, I/O, SDK/repair/model callbacks or unrelated state into the run.
Authorized source loading and final publication remain outside pure execution; no raw data is serialized into model evidence or ordinary saved traces.
Return full private output plus trusted source lineage and processed presentation stage; enumerable result carries diagnostics/counts only.
Reference time/caller inputs are explicit and deterministic. Cancellation and validation failures preserve source receipts and originals.
Do not edit model tools/prompts, task memory, draft save/replay, legacy result-processing, downstream capture/guidance or package versions.
Acceptance: actual engine ports/routes, branch termination, multi-source join, expression/JSON/regex/filter/derive/sort/dedupe/group/explicit limit.
Acceptance: all10002+records/late-only match,80KiB/deep JSON, primitive/null/missing/empty/prototype keys; low/high presentation allowance produces identical full output.
Acceptance: forged purity, unreachable impure node, malformed params, external join, subflow/native callback refuse before callback; no raw trace/model leakage.
Acceptance: explicit selection once; fresh source binding changes output, stale/foreign capture claims fail; no provider/client calls during computation.
Narrow owning tests and affected package types/audit only after source freeze. No full suites, live/Lab/browser runs, panel or paid calls.
Report under this plan/reports with exact observed checks, public API and unverified dependent integration gates.
Return Outcome/Changed/Validation/Not verified/Report/Notes (at most three note lines).
