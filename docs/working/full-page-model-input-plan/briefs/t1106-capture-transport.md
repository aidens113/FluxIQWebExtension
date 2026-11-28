Role: Heavy worker; gpt-6.1-sol max. No spawning, git mutations or shared-document edits.
Goal: authenticated acknowledged capture transport from extension content to Core immutable capture store.
Trees: C:/Users/osrs_/FluxStuff/fxwork/t1106/!FluxIQWebExtension and sibling !FluxIQ.
Read Current State; reports/t1106-core-capture-store.md and t1106-full-data-capture.md transport/ownership sections.
Read Core AGENTS boundary/validation rules, then only owning command/session transport modules.
Stable contract: @fluxiq/contracts/records DatasetCaptureWriter begin/append/finish/fail and immutable receipt.
Core store/reader contracts are committed; do not change them without reporting the specific need.
Hierarchy worker owns domain/src/actions/extract-hierarchy/**, content/extraction/hierarchy/** and immediate public barrels.
Its captureWebElementHierarchy takes resolved roots, writer, begin, provenance and masks; no network or ownership inference.
Own Core contracts/src/client-gateway/message/{client-message,server-message}.ts and new focused neutral capture message modules.
Own Core client-gateway/service/inbound.ts and focused command-bound capture handler/session adapters with adjacent tests.
Own Core automation-service/service/datasets/captures/** only as needed for trusted store lifecycle wiring.
Approved expansion: gateway commands.ts/types.ts/facade constructors, programs/_shared/runtime.ts and automation-service/service.ts pool-resolver wiring.
Command execution controller may expose read-only captureOwner(context) from its private issued provenance; preserve optional absent fields.
Capture immutable owner at issuance, not later inbound async context; server grant fixes datasetId/sourceKey as well as capture capability.
Approved SDK seam: client-gateway-websocket connection sendLive + tests; current ready socket only, never durable outbox.
Existing send defensively routes dataset_capture live-only; disconnect races fail without queued raw bytes.
Own downstream shared/protocol.ts, content/{messages,message-handler}.ts and focused private writer bridge modules.
Own downstream runtime/{action-runner,action-results,command-router}.ts and background/connection/{gateway-session,server-command-channel}.ts as needed.
Actual modules may be under apps/extension/src; trace owning paths, do not duplicate infrastructure for convenience.
Must not touch hierarchy serializer/types, extraction list/scalar adapters, output-node/catalog/model tools, data graph, message schemas outside transport, package versions or shared docs.
First send exact proposed request/ack shapes and trusted command authority path, then implement within these owners.
Server binds capture to live outstanding authorized command and its trusted project/session/run/node/attempt; no client-chosen owner.
Client begin gets server-issued capture ID; each later mutation proves same session/command/capture; cross-command/project/client attempts refuse.
Use existing session/command ledger; no raw bytes through action_result, progress, logs, evidence/current_view or trace artifacts.
Await acknowledged chunks for backpressure; sequence/digest retries idempotent; reject conflicts, gaps, missing/late commands and invalid ownership.
No total capture/record/byte/depth cap. Message chunk bounds only bound transient transport; don't buffer a whole capture.
Finalization validates all parts via store and returns small receipt. Abort/disconnect/storage failure cannot report a complete read.
Preserve committed incomplete data on interruption; close leases via owning command/session lifecycle.
Capability negotiation must make unsupported peers fail explicitly for required capture, never silently succeed without originals.
Keep ordinary existing commands compatible; capture is enabled only for trusted commands with a store owner.
No model-facing capture transport tools; no browser-specific concepts in Core protocol/store semantics.
Tests: authenticated happy path and >one chunk, retry, forged IDs/owner, cross-project/session/command, completed command, malformed/base64/digest, disconnect, storage failure and missing capability.
Use real isolated SQLite where useful; no user data, paid calls, browser/Lab runs or panel management.
Coordinate test boundaries with hierarchy worker: no package-wide compile while its source is mid-edit; pure owning tests may run if inputs stable.
Run adjacent tests, affected package types and audits when both workers reach source freeze; lead verifies independently.
Report docs/working/full-page-model-input-plan/reports/t1106-capture-transport.md.
Return Outcome/Changed/Validation/Not verified/Report/Notes (at most three note lines).
