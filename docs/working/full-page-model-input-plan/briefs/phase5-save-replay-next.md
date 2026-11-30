Status: Prepared, not dispatched; lead supplies task tree, accepted canonical API and stable shared attempt state first.
Role: Heavy worker gpt-6.1-sol max; no spawning, git mutation or shared-document edits.
Goal: save the exact result-data graph with its Flow and run it deterministically over fresh complete reads/caller inputs on every replay.
Read Current State and accepted phase5-canonical-execution report; old API proposal is superseded for required occurrences and nullable held state.
Proposed owners: answer-first/task-memory/{memory,saved-flow,store,steps-digest}.ts and owning tests; attempt/{remember,draft-save,run-attempt}.ts.
Proposed replay owners: answer-first/flow-run/{assemble,flow-run,outcome,ports}.ts plus a focused result-data-graph collaborator and owning tests.
Confirm exact existing source occurrence/publication hooks and stable shared interfaces with lead before any source edit.
Do not edit canonical runner/admission/kernels, model tools/inspection, attempt/{state,round}.ts, source capture/readback, Lab, versions or shared docs.
Persist strict parsed ResultDataGraphStateV1 including held value:null, monotonic revision and canonical digest; never trust arbitrary stored JSON as a capability.
Absent state means legacy revision0 only. Clear/recreate must not reset optimistic revision or accept an earlier edit.
Graph declaration uses stable stepKey/outputId bindings, never capture/project/owner ids or old invocation tokens.
Changing graph semantics changes saved program identity and invalidates prior whole-Flow/replay proof, even if action steps did not change.
Preserve exact legacy steps digest when no effective graph exists; include normalized effective graph when present.
Validate all persistence reads; malformed, stale digest/version or missing source bindings fail explicitly rather than silently using legacy processing.
Run side-effect-free whole graph admission and static step/output binding validation before replay can execute external actions; resolve fresh captured values only after actual authorized reads.
Rehydrate authorized full originals from fresh invocation reads; collect ordered occurrences explicitly, never latest-values-only or already-selected feed rows.
Apply each occurrence's authored read selection once, then use the canonical pure runner; no parallel pipeline engine or model callback.
Keep action execution and data computation separate and preserve cancellation, actual failure, missing/incomplete source truth and original lineage.
Publish/verify the graph's actual processed output through the owning result path; never claim success merely because the action graph completed.
Held graph takes precedence over dormant legacy processing; never apply both or silently discard deliberate fields/order/limits.
Persist declarations/references only; no enumerable raw capture/result arrays, opaque capabilities, inspection cursors or restart-invalid handles in task memory.
Use new caller inputs/reference time deterministically per invocation; saved prior output cannot stand in for a new execution.
Acceptance: edit graph only -> save/load -> new run with changed source rows/caller inputs -> exact fresh computed output, zero model/provider calls.
Acceptance: multiple pages/repeated read occurrences, intentional selection once, empty vs missing output, deep/large/late values, incomplete source preserved.
Acceptance: clear/recreate revision safety, legacy compatibility, malformed stored graph refusal, graph-only proof invalidation and unchanged graph proof identity.
Use actual canonical engine and durable memory roundtrip in owning tests; do not substitute mocked graph success for replay proof.
Run owning tests + affected package types/audit after source freeze; no full suite, browser/Lab/provider/panel operations.
Report exact owners/interfaces/commands/results and unverified whole-authoring/live gates under this plan/reports.
Return Outcome/Changed/Validation/Not verified/Report/Notes (at most three note lines).
