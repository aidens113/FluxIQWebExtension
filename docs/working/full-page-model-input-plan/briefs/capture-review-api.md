Status: Assigned full_data_capture; known-ID API6/16 independently verified. Same unit adds approved metadata inventory after lead checkpoint push.
Role: Heavy worker gpt-6.1-sol max; no spawning, git mutations or shared-document edits.
Goal: authenticated complete-original capture readback for real-site review, without exposing raw capture tools to the model or reading SQL from Lab.
Read relevant Current State, t1106 capture architecture and current source-reader/reader/receipt contracts; existing programs/automation-studio/api/handlers/datasets.ts auth pattern.
Own new neutral service/datasets/capture-readback/** collaborator and direct tests; narrow run-datasets.ts collaborator wiring, not the oversized service facade.
Own persistence/project/dataset-captures/{reader,readback-head,index}.ts and sibling dataset-capture-readback/** +tests; no writer/migration changes.
Own API handlers/capture-readback/** + register.ts/index.ts; api-contracts/automation/capture-readback-request.ts + endpoints.ts/index.ts and tests.
Own contracts/dataset-captures/readback/** + dataset-captures/index.ts for neutral response types, descriptor-safe page parser and exact receipt equality, with owning tests.
Approved hidden get-dataset-capture-page: projectId/captureId/cursor?/expectedRunId?; canonical receipt, truthful stored owner/source metadata, byte fragments and nextCursor/exhausted.
Do not edit graph engine/kernels, source writer/storage semantics, model prompts/tools, Lab, UI, package versions or shared docs.
Use existing authenticated registry: programs.read, correct project child resource and assertProjectDomainAccess before any storage access.
Register assistant:{hidden:...}; verify explicit assistant invocation refuses, not merely omission from advertised tools.
No client/model source ID, project ID or run label supplies authorization. Use actual authorized project capability and stored scope.
Determine real run ownership versus exploration captures with absent runId; never claim caller-provided run binding or silently omit exploration originals.
Prefer smallest coherent receipt + framed chunk paging API, with actual stored ownership/coverage metadata where needed by review.
Preserve hashes, order, record/part framing and complete original values; no row/text/depth/total-page cap, no flattening/stringification to display rows.
Bound encoded RPC pages including metadata/cursor; SQL base64 substring aligned4characters/3bytes preserves byte fragments without loading full chunks.
Instance-local random32byte HMAC key signs project/capture/committed-head/sequence/offset; restart explicitly invalidates cursors, no silent duplicate restart.
Reject stale/foreign/malformed/out-of-range cursors and stalled/missing chunks explicitly; final receipt counts/hash prove exhaustion.
Incomplete/failed/writing captures remain explicitly so; never label partial data complete or invent a final digest.
No whole-capture buffering just to paginate; close reader leases on success/error/cancellation/early iterator return.
Do not expose runtime write grants, session credentials, raw source data in logs, or SQL paths/schema to downstream consumers.
State exact client seam t1109 can call through its existing authenticated Core channel and how review verifies every source receipt/chunk.
Acceptance: permission/domain/project denial before read; wrong-run claim refusal or truthful actual scope; assistant hidden-call denial.
Acceptance: actual durable synthetic source over multiple pages, late records,80KiB/deep fields,Unicode and partial/failure/cursor cases; every chunk reachable without recapture.
Acceptance: source survives derived deletion; no private raw values in errors/logging and all lease lifetimes close.
Use owning unit tests + affected package typecheck/audit after source freeze, no full suites or browser/Lab/provider/panel work.
Report exact contracts/owners/commands/results and limitations in reports/capture-review-api.md; do not claim live review acceptance.
Return Outcome/Changed/Validation/Not verified/Report/Notes (at most three note lines).

Approved inventory: list-dataset-captures request projectId/afterCheckpoint?/runId?/cursor?; captures metadata +signed checkpoint +nextCursor/exhausted.
Own inventory types/parser/request/controller and collaborator siblings within same owners; signed prefix membership fences bind stable stored identity, project/filter/positions.
Stream bounded metadata scans, no raw bytes/full inventory buffer/total cap; detect deletion/reuse/restart, preserve writing/failed/null-run truth and actual cookie/hidden/IAM checks.
