Status: Prepared, not dispatched. Lead must supply a task tree and canonical API checkpoint before writes.
Role: Heavy worker gpt-6.1-sol max; no spawning, git mutations or shared-document edits.
Goal: let the model edit/run a pure result graph over complete private captured data and inspect retained processed output under a token allowance.
Read Current State, phase5-canonical-api-proposal and accepted canonical execution report; use actual exported interfaces after checkpoint.
Proposed owners: new runtime/llm/node-tools/data-graph/**, runtime/flow-authoring/draft/data-graph/**, service/answer-first/data-graph/** and owning tests/barrels.
Registration candidates inspected: answer-first/attempt/{round,state}.ts and runtime/llm/node-tools/index.ts; existing result-processing/processing.ts shows tool wrapper pattern. Freeze source-occurrence and result-publication owners with lead before writes; do not edit shared constructors unannounced.
Do not edit engine/processing/admission/source capture, task-memory/save/replay owners, downstream guidance, package versions or shared docs.
Offer core.data_graph_edit, core.data_graph_run and core.data_graph_inspect with strict schemas and ordinary action_batch admission semantics.
Host-issued revision/digest and expectedRevision comparison guard graph edits; validate before replacing the held graph, keep originals unchanged on failure.
Run only the held validated revision with host-resolved current step/output source capabilities; never accept model-authored source/project/capture authority.
Return metadata/counts/coverage/diagnostics and an opaque retained output handle; no raw source/output array in tool JSON or ordinary saved traces.
Inspect only sealed processed output, bound to project/task/invocation, graph revision/digest and actual source snapshot.
Token allowance affects inspection only; deterministic computation and intentional selection never receive or consult it.
Apply presentation budgets at every model-facing consumer, including completion/judge evidence; reuse complete private results for deterministic verification and durable publication, never truncate those results to fit a prompt.
Support retained continuation for rows and arbitrarily large nested values/strings, with exact shown ranges/counts and honest estimator/overflow reporting.
Reject stale/foreign/forged cursors; no recapture, implicit paging/navigation, source clipping, fixed row/text/depth cap or hidden default selection.
Graph edits or changed read occurrences/caller inputs invalidate current-output handles; immutable prior output cannot be mislabelled current.
Choose actual occurrence order/replacement in the host collector explicitly; repeated/paged reads never collapse to latest values or duplicate obsolete replacement reads.
All complete output remains reachable across inspection continuations, including late rows, Unicode, null/primitive values and own prototype-named keys.
Use the existing token estimator consistently and deterministic progress; never loop producing the same cursor for an oversized value.
Teach generic build -> whole Flow test -> processed-output inspection -> repair from structure/samples, without requiring every source row in context.
Coordinate whole-Flow proof with graph revision/digest: a processing-only edit cannot reuse a test verdict for different result semantics; freeze exact dry-run gate owners with lead.
Keep existing legacy processing tools available until actual hierarchy/graph authoring plus fresh saved replay are proven.
No web/DOM/site interpretation in Core guidance; downstream owns those examples and hierarchy-specific instructions.
Acceptance: edit/run/inspect/continue/repair actual runner, low/high preview allowance identical complete computation, wrong/stale authority refusal.
Acceptance: no provider/client calls during data computation; no source mutation; zero raw source leakage through tool results/getters/wrappers/error paths.
Validate narrow owning tests and affected package types/audit after source freeze, not whole suites.
No paid/model/browser/Lab/panel operations; preserve source receipts and report incomplete originals explicitly.
Report exact APIs/files/commands/results and unverified save/fresh-replay/live gates under this plan/reports.
Return Outcome/Changed/Validation/Not verified/Report/Notes (at most three note lines).
