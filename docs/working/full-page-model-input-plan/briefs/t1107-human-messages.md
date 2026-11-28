Role: Heavy worker; gpt-6.1-sol max. No spawning, git mutations or shared-document edits.
Goal: phase 6, human-facing model narration on every decision/judge/repair, deterministic fallback without extra model calls.
Tree: C:/Users/osrs_/FluxStuff/fxwork/t1107/!FluxIQ; paired downstream is report-only unless approved.
Read paired working document Current State and downstream reports/implementation-map.md Phase 6 only.
First inspect current t1099/t1104 message/schema paths and propose exact central normalization/interface before edits.
Own runtime/llm/provider-task/{output-schema,system-prompt}.ts, decision-tools/** and owning tests.
Own runtime/llm/harness/{structured-response,output-validation,runtime-patch-schema}.ts and directly owning response readers/tests.
Own runtime/automation-activity/**, activity/text/**, ui/activity-status/** and owning tests; conversations/assistant/loop/step-words.ts generated separator and direct tests.
Own public response contracts and verification-required/verdict-before-cut helpers only as needed for synchronized compatibility.
Approved result-verification/verify.ts and flow-less/judge.ts plus adjacent tests: publish validated judge summary once through central screening; preserve structured verdict and truncated recovery.
Approved shared UI: ui-components/src/chat/stream/step/{messages,card-words}.ts and chat/view/step-message-view.ts plus direct tests; eliminate duplicate title/narration and generated em-dash separator while preserving structured status/controls.
Do not edit capture, dataset, graph engine, browser/domain runtime, action-batch execution, permission semantics or working docs.
Do not change model action grammar or add say to browser action parameters; this is one response-envelope field.
Preferred interface: use existing required summary as the central human message; avoid wire-field renaming solely for terminology. Propose a new field only for a concrete semantic conflict.
Screen human narration once and define rendering precedence; no conflicting or duplicate canned text in two UI entries.
Preserve existing persisted/scripted summary responses and native-tool/public contracts while clarifying human-message semantics.
Keep judge verdict and structured defects before narration; preserve truncated-reply verdict recovery and schema closure.
Messages describe what matters to the person in ordinary language; no internal IDs, node names, implementation jargon or em dashes.
Screen/normalize at central human-message boundary, not blanket transformations of captured data or user content.
Prefer the model's screened message in chat/status for calls that actually happened; no canned duplicate alongside it.
Future-tense intent is never execution evidence, success, permission, judged acceptance or proof of an action.
Keep no-model replay, loading, permission, errors and pauses clear using deterministic fallback and existing domain text ports.
Never call a model just to narrate; preserve zero-call saved replay and ordinary tool-call accounting.
Preserve neutral Core domain boundary; browser/site wording belongs in downstream injected ports.
Existing punctuation/wording audit guards already run in both repos; do not duplicate checks or expand baselines.
Measure extra response bytes/estimated tokens with supplied or synthetic recorded-response fixtures, not private real run data or paid calls.
Tests: current/legacy/invalid message envelopes, all decision variants including action_batch, judge/repair, native tool shape, verdict ordering/truncation, observer/chat precedence, no-model fallback.
Tests: narration cannot turn failure/pending action into success; normalize model em dash without modifying user/data text.
Run narrow owner tests and touched-package typechecks after source freeze; no full suites, Lab, browser, panel or paid calls.
Report exact screenshot/live validation gaps; provider-free message tests are not visual acceptance.
Lead owns package versions, shared docs, verification and git integration.
Report docs/working/full-page-model-input-plan/reports/t1107-human-messages.md in downstream tree.
Return Outcome/Changed/Validation/Not verified/Report/Notes (at most three note lines).
