Status: Assigned t1112 to full_data_capture. Read/design now; lead releases source writes after task preparation drains.
Role: Heavy worker gpt-6.1-sol max; no spawning, git mutations or shared-document edits.
Goal: one neutral retained processed-JSON presenter with token-bounded views and complete continuation, without changing computation/publication.
Read Current State and reports/phase5-model-inspection-design.md copied from t1110; its host/tool/consumer proposals are future work, not owned here.
Own new focused runtime/model-presentation/** (final directory name with lead), adjacent tests and direct barrel only.
Own narrow portable record-sets/json fragments/leaf encoder + owning tests/barrel if needed; inspect actual owners and propose exact paths before edits.
Do not edit copy.ts, selection/**, canonical graph/engine, source capture/readback, model tools/action_batch, completion/judge consumers, host/publication/persistence or downstream product code.
First propose concrete exported internal API and cursor/authority/range schema for lead approval. No unimplemented public stubs.
Presenter accepts complete immutable processed JSON through trusted host ownership, never model-provided raw source/capture IDs or a processed flag.
Use host-owned opaque scope/generation identity for handles/cursors; host owns project/task/invocation and graph/source/input invalidation. Strings alone cannot grant authority.
Retain the existing immutable value/capability reference, not a second full result database or evaluator. No provider/client/storage calls.
Support whole-record/child views when they fit and exact canonical JSON continuation for oversized records/keys/values/strings and deep data.
No total row/text/byte/depth limit. Preserve every value across continuations, including Unicode, null/0/false/empty and own prototype-named keys.
Bound the encoded model response using existing ceil(UTF8 bytes/3) estimator; label it estimated and include envelope/cursor/count overhead.
Report explicit minimum-envelope overflow without claiming fit/empty data; successful continuations must always advance.
Reuse iterative JSON traversal. Add bounded leaf encoding only if required, preserving identical concatenated canonical bytes; never stringify a huge leaf whole to slice it later.
Use own data descriptors; never invoke getters, inherited properties or prototype setters. Contain Proxy/error text without leaking private values.
Bind cursors to owner/generation/handle/mode/pointer/range; reject tamper, foreign/stale/forged or restarted state. No recapture.
Keep presentation budget out of computation/read selection/storage/publication APIs. Producer and consumer integration are separate dependent units.
Expose sufficient kind/count/range/coverage/overflow metadata for tools and both judge adapters; samples are never proof of unseen values.
Acceptance: drain all cursors to exact complete processed bytes at low/high feasible budgets; all encoded responses fit estimated allowance or explicitly overflow.
Acceptance: huge Unicode scalar/key,12000-depth JSON,10002+rows,late-only value,explicit empty/primitive/record forms,forged/stale scope,cancellation/getter/proxy cases.
Use real canonical output in an additional integration test after t1110 reaches dev; do not fake that acceptance or import another task's source at runtime.
Run narrow owning tests/types/audit only after source freeze. No full suites, browser/Lab/provider/panel operations.
Author focused architecture docs for implemented behavior; report exact APIs/owners/checks and pending consumer integration under this plan/reports.
Lead owns versions, working docs, final verification and paired integration.
Return Outcome/Changed/Validation/Not verified/Report/Notes (at most three note lines).
