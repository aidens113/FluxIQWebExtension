# t1105 boundary guards: implementation and measured intake

## Outcome

Implementation complete; baseline intake awaits lead review. Added three automatically registered failing AST rules, focused tests, Core configuration, and exact downstream mirrors. No product files, versions, schemas, or baselines changed.

The guards live together under rules/domain-boundary/*.rule.mjs. The loader discovers feature-owned rule modules without treating helpers/tests as rules. This preserves the existing 25-file root-directory budget; the initial top-level placement failed with 28 files and was corrected, without baseline growth. Both package scripts now discover rules/**/tests/*.test.mjs.

## Scope and exclusions

- web-domain-wording: runtime, automation engine, automation service, Core UI models, and all ui-components. Detects explicit automated-page/site sentences, website/pager/iframe/XPath vocabulary and web tool IDs (including string keys). Bare page, generic pagination labels and actual UI DOM implementation tokens remain allowed.
- automation-address-parsing: URL construction, URL.canParse and URL.parse in Core automation owners. Covers globalThis member/escaped-property access, node:url named imports and direct static constructor aliases. The sole exact-file exclusion is runtime/flow-authoring/candidate-start-hook/from-environment.ts: deployment endpoint validation. Server, gateway, provider and network ownership outside these automation roots remains allowed. No runtime or UI package is blanket-exempted.
- human-wording-em-dash: explicit person-facing owners: activity-status, activity-action, automation-activity/wording, conversations; ui-components chat/model-access/project-switcher/screens. Arbitrary internal strings are outside its scope.
- Shared AST scanner excludes comments, actual test roots/files, module specifiers, type-only strings, DOM tags/selectors/class/style/attribute tokens and stylesheet rule arguments. Human punctuation also excludes RegExp/search inputs. Rendering prose and web-tool ID maps remain checked. A similarly named production file is not exempted.
- TypeScript cooked strings catch escaped Unicode. Static concatenations are folded; template fragments are checked together and nested literal expressions independently. JSX text is included.

## Validation observed

- Core: node --test scripts/structure-audit/rules/domain-boundary/tests/domain-boundary.test.mjs scripts/structure-audit/tests/baseline.test.mjs -> 24 passed, 0 failed.
- Core: node --test "scripts/structure-audit/rules/**/tests/*.test.mjs" -> 316 passed, 0 failed. Actual Node runner discovered both existing rule tests and the new nested tests; no full suite was run.
- Downstream after dev sync: node --test scripts/structure-audit/rules/domain-boundary/tests/domain-boundary.test.mjs -> 8 passed, 0 failed.
- Downstream: node scripts/check/core-mirror.mjs -> passed; 88 audit files match Core. Synced six owned audit files (five new modules/tests plus changed loader) using CORE_MIRRORS/mirrorSetFiles; removed own superseded copies; downstream configuration preserved.
- Core: node scripts/structure-audit.mjs --rule web-domain-wording --rule automation-address-parsing --rule human-wording-em-dash --json -> exit 1: unadopted findings below, no baseline writes.
- Core selected shape audit: file-lines, directory-files, naming, exported-values -> exit 0 after grouping.
- git diff --check -> passed.

## One-time initial intake proposal

Each key is path::sha256(rule + NUL + normalized literal/call text), with occurrence count as its value. Moving lines preserves identity. A different sentence/call creates a new key even if another violation disappears in the same file. Regression tests prove a replacement cannot hide behind a file count, duplicate growth remains measurable, initial adoption is refused after adoption, and ordinary update refuses unknown keys.

The existing --adopt <rule> command provides one-time intake without changing other rules. After reviewing the measured inventory, the lead can adopt each new rule once; never enlarge old baseline entries. Thereafter --update --rule <rule> only lowers or removes entries and cannot add or raise them. No adoption was run. Core intentionally fails until findings are removed or the lead approves this initial intake.

Complete fingerprints, occurrence counts and messages are retained in ignored Core node_modules/.cache/t1105-boundary-findings.json. Regenerate with the selected-rule scan above. Exact durable owners and first lines for each fingerprint follow.

| Rule | Fingerprints | Occurrences | Owner files |
| --- | ---: | ---: | ---: |
| web-domain-wording | 801 | 818 | 268 |
| automation-address-parsing | 16 | 16 | 9 |
| human-wording-em-dash | 6 | 8 | 5 |

## Appendix: exact owners: web-domain-wording

| Core-relative owner | First lines per fingerprint | Fingerprints | Occurrences |
| --- | --- | ---: | ---: |
| packages/fluxiq/src/engine/automation/defensive/assess.ts | 103 | 1 | 1 |
| packages/fluxiq/src/engine/automation/node-execution/recorded-effect.ts | 55 | 1 | 1 |
| packages/fluxiq/src/engine/automation/partial-run/stop-after-node.ts | 70 | 1 | 1 |
| packages/fluxiq/src/engine/automation/person-cleared.ts | 87, 104, 110, 111 | 4 | 4 |
| packages/fluxiq/src/engine/automation/person-needed.ts | 158 | 1 | 1 |
| packages/fluxiq/src/engine/automation/recovery/ladder.ts | 205, 207 | 2 | 2 |
| packages/fluxiq/src/engine/automation/recovery/run.ts | 160 | 1 | 1 |
| packages/fluxiq/src/engine/automation/repeat-progress/no-progress.ts | 80, 92 | 2 | 2 |
| packages/fluxiq/src/engine/automation/state-routing/announcement.ts | 26, 28, 30, 31, 42, 43, 44 | 7 | 7 |
| packages/fluxiq/src/engine/automation/state-routing/decision.ts | 149, 170, 172, 173, 178, 271, 274, 299, 302, 336, 362, 381 | 12 | 12 |
| packages/fluxiq/src/engine/automation/state-routing/optional-not-shown.ts | 40 | 1 | 1 |
| packages/fluxiq/src/engine/automation/state-routing/route-owed.ts | 63 | 1 | 1 |
| packages/fluxiq/src/engine/automation/step-loop/already-done.ts | 138 | 1 | 1 |
| packages/fluxiq/src/engine/automation/step-loop/failed-attempt.ts | 272, 278 | 2 | 2 |
| packages/fluxiq/src/engine/automation/step-loop/incident-repair.ts | 164 | 1 | 1 |
| packages/fluxiq/src/engine/automation/step-loop/uncertain-stop.ts | 46, 47, 48 | 3 | 3 |
| packages/fluxiq/src/engine/automation/target-reacquire/gone-attempt.ts | 28 | 1 | 1 |
| packages/fluxiq/src/engine/automation/transitions/comparison.ts | 352 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/run-control/progress-status.ts | 75, 77, 78 | 3 | 3 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/attempt/call-chain.ts | 66 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/attempt/remember.ts | 22 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/attempt/round-note.ts | 17, 20, 24, 25, 28, 29, 30 | 7 | 7 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/caller/scope-gate.ts | 49 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/carry-on/refused-words.ts | 12 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/completion/refused-words.ts | 18, 24, 47 | 3 | 3 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/completion/result-columns.ts | 31, 39 | 2 | 2 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/completion/schema.ts | 15, 17 | 2 | 2 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/earlier-rounds/earlier-rounds.ts | 32 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/flow-run/flow-run.ts | 214 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/flow-run/person-check-port.ts | 33 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/flow-run/steps-ran.ts | 58, 59, 60, 61, 63, 67, 75, 76 | 8 | 8 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/interrupted/check-missing.ts | 6 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/loop-signal/stuck-question.ts | 43, 45, 67, 72, 83, 94 | 6 | 6 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/loop-signal/stuck-steer.ts | 13 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/loop-signal/told-fresh-round.ts | 15, 18 | 2 | 2 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/list-pager.ts | 28 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/result/header.ts | 104 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/result/ledger.ts | 40 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/route/route.ts | 16 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/run-acts/run-gate.ts | 103 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/run-acts/unreadable.ts | 6 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/run-again/refused-words.ts | 9 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/task-memory/left-out-steps.ts | 17 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/witnesses/carried-trail.ts | 16 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/candidate-trial/absorbed.ts | 23, 26, 63, 66 | 4 | 4 |
| packages/fluxiq/src/framework/automation-service/service/candidate-trial/check-step.ts | 38, 48, 49, 50 | 4 | 4 |
| packages/fluxiq/src/framework/automation-service/service/candidate-trial/feedback.ts | 233, 461, 505, 507, 508, 516 | 6 | 6 |
| packages/fluxiq/src/framework/automation-service/service/candidate-trial/happened.ts | 25, 26, 28, 30, 31, 32, 47 | 7 | 7 |
| packages/fluxiq/src/framework/automation-service/service/candidate-trial/interruptions.ts | 48, 49, 84, 85 | 4 | 4 |
| packages/fluxiq/src/framework/automation-service/service/candidate-trial/judging-fits.ts | 74 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/candidate-trial/reads.ts | 64, 123 | 2 | 2 |
| packages/fluxiq/src/framework/automation-service/service/candidate-trial/target-on-page.ts | 93, 96, 143, 153 | 4 | 4 |
| packages/fluxiq/src/framework/automation-service/service/fluxnode/result-of.ts | 27 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/project-build-ending/ending-told.ts | 39 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/project-build-ending/readings-told.ts | 31 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/project-build-notes/told.ts | 47, 50 | 2 | 2 |
| packages/fluxiq/src/framework/automation-service/service/project-build/brief-ports.ts | 461, 462, 463, 464, 466, 467, 478, 568 | 8 | 8 |
| packages/fluxiq/src/framework/automation-service/service/project-build/entry-note.ts | 40, 41, 45, 53, 57 | 5 | 5 |
| packages/fluxiq/src/framework/automation-service/service/project-build/phase-start-told.ts | 63, 83, 84, 85, 96, 97, 103, 109, 114, 116 | 10 | 10 |
| packages/fluxiq/src/framework/automation-service/service/project-build/phase-start.ts | 103 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/project-build/run.ts | 411 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/project-parts/run/driving-gate.ts | 39 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/project-parts/run/outcome.ts | 16, 17, 18, 19, 20, 21, 24 | 7 | 7 |
| packages/fluxiq/src/framework/automation-service/service/runtime-session/interruption-handler.ts | 68 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/runtime-session/interruption-learning.ts | 64, 155 | 2 | 2 |
| packages/fluxiq/src/framework/automation-service/service/runtime-session/page-held.ts | 16 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/runtime-session/requirement-gate.ts | 27, 29 | 2 | 2 |
| packages/fluxiq/src/framework/automation-service/service/subflow-trial/from-step.ts | 57 | 1 | 1 |
| packages/fluxiq/src/runtime/action-permission-requests/instruction-route/schema.ts | 20 | 1 | 1 |
| packages/fluxiq/src/runtime/adaptation/recovery/annotation/step-evidence-resolution.ts | 296, 297 | 2 | 2 |
| packages/fluxiq/src/runtime/adaptation/recovery/refuted-result/brief.ts | 96, 98, 107, 138, 225, 231, 234 | 7 | 7 |
| packages/fluxiq/src/runtime/adaptation/recovery/refuted-result/step/failure-brief.ts | 91, 107, 108, 109, 112, 113, 119, 140, 142, 144, 163, 164 | 12 | 12 |
| packages/fluxiq/src/runtime/answer-first/act-record/carried-words.ts | 13 | 1 | 1 |
| packages/fluxiq/src/runtime/answer-first/act-record/gate/act-gate.ts | 53 | 1 | 1 |
| packages/fluxiq/src/runtime/answer-first/act-record/mergers/from/build-record.ts | 7 | 1 | 1 |
| packages/fluxiq/src/runtime/answer-first/act-record/record.ts | 159 | 1 | 1 |
| packages/fluxiq/src/runtime/answer-first/act-record/words.ts | 21, 22 | 2 | 2 |
| packages/fluxiq/src/runtime/answer-first/guidance/guidance.ts | 24, 25, 30 | 3 | 3 |
| packages/fluxiq/src/runtime/answer-first/keep-going/next.ts | 25 | 1 | 1 |
| packages/fluxiq/src/runtime/answer-first/result/carried-acts.ts | 18, 18 | 2 | 2 |
| packages/fluxiq/src/runtime/automation-activity/ask/cleared-wait.ts | 43 | 1 | 1 |
| packages/fluxiq/src/runtime/automation-activity/candidate/offline-words.ts | 31, 33, 37, 39 | 4 | 4 |
| packages/fluxiq/src/runtime/automation-activity/candidate/run-refused.ts | 21, 22, 28, 29, 30, 32, 33, 34, 38 | 9 | 10 |
| packages/fluxiq/src/runtime/automation-activity/candidate/trial-words.ts | 35, 36, 79, 80, 81, 152 | 6 | 6 |
| packages/fluxiq/src/runtime/automation-activity/hold.ts | 30 | 1 | 1 |
| packages/fluxiq/src/runtime/automation-activity/project/brief-card.ts | 21 | 1 | 1 |
| packages/fluxiq/src/runtime/automation-activity/step/interference.ts | 6, 7, 8, 9, 10, 33 | 6 | 6 |
| packages/fluxiq/src/runtime/automation-activity/step/recovery.ts | 10 | 1 | 1 |
| packages/fluxiq/src/runtime/automation-activity/wording/action.ts | 64, 65, 66, 66, 80, 84, 90, 98, 99, 100, 101 | 11 | 11 |
| packages/fluxiq/src/runtime/automation-activity/wording/completion-refusal.ts | 11, 13 | 2 | 2 |
| packages/fluxiq/src/runtime/automation-activity/wording/core-tool.ts | 49, 53, 55, 56 | 4 | 4 |
| packages/fluxiq/src/runtime/automation-activity/wording/failure-code-words.ts | 23 | 1 | 1 |
| packages/fluxiq/src/runtime/automation-activity/wording/issue-words.ts | 47, 47, 49, 51, 51, 53, 53, 55, 55, 57, 57, 65, 65, 66, 66, 67, 67 | 17 | 17 |
| packages/fluxiq/src/runtime/automation-activity/wording/left-told.ts | 115, 119, 140, 144, 150, 154 | 6 | 6 |
| packages/fluxiq/src/runtime/automation-activity/wording/page-name.ts | 6 | 1 | 1 |
| packages/fluxiq/src/runtime/automation-activity/wording/recovery-choice.ts | 6, 6, 7, 20, 20, 23, 56 | 7 | 7 |
| packages/fluxiq/src/runtime/automation-activity/wording/tool-call.ts | 21, 29, 38, 112 | 4 | 4 |
| packages/fluxiq/src/runtime/automation-host/route-state/effect.ts | 43, 48, 50 | 3 | 3 |
| packages/fluxiq/src/runtime/conversations/assistant/context/on-screen-attachment.ts | 20 | 1 | 1 |
| packages/fluxiq/src/runtime/conversations/assistant/loop/prompt.ts | 19, 26, 27, 40, 40 | 5 | 5 |
| packages/fluxiq/src/runtime/conversations/commands/answer-first/summary.ts | 21 | 1 | 1 |
| packages/fluxiq/src/runtime/conversations/commands/create-here.ts | 38, 39, 47, 47 | 4 | 4 |
| packages/fluxiq/src/runtime/conversations/commands/explore.ts | 28, 47, 47 | 3 | 3 |
| packages/fluxiq/src/runtime/conversations/commands/improve.ts | 34, 35, 48, 68 | 4 | 4 |
| packages/fluxiq/src/runtime/conversations/instructions/prompt.ts | 38, 48, 59, 159, 179, 191 | 6 | 6 |
| packages/fluxiq/src/runtime/conversations/site-name.ts | 16, 21 | 2 | 4 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/authoring/draft-routing.ts | 99, 363, 609 | 3 | 3 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/authoring/instruction-record-columns.ts | 146 | 1 | 1 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/candidate/submission/refusal.ts | 167, 168, 169, 170, 178, 185, 186 | 7 | 7 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/candidate/trial/gate.ts | 356, 363, 367, 372, 379, 389, 391, 442 | 8 | 8 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/candidate/trial/slow-down.ts | 31 | 1 | 1 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/candidate/trial/stop.ts | 91, 117 | 2 | 2 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/candidate/trial/view.ts | 46, 49, 52, 53 | 4 | 4 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/generation-failure/loop-provider-unavailable.ts | 64, 65 | 2 | 2 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/instructed-acts/act/evidence.ts | 252, 254, 258, 259, 267, 296 | 6 | 6 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/instructed-acts/check.ts | 141, 148, 156, 164, 168, 184 | 6 | 6 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/instructed-acts/optional-act-steps.ts | 166 | 1 | 1 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/instructed-acts/optional-only.ts | 43 | 1 | 1 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/instructed-acts/standing-option.ts | 51, 53 | 2 | 2 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/layer-handlers/dropped-handler-advice.ts | 16 | 1 | 1 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/layer-handlers/explored.ts | 57, 58, 60 | 3 | 3 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/layer-handlers/trial.ts | 28, 29 | 2 | 2 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/numeric-text/hint.ts | 17, 18, 56 | 3 | 3 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/offline-first/words.ts | 11, 17, 33, 34, 41 | 5 | 5 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/contracts.ts | 34 | 1 | 1 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/flow-script-format.ts | 207, 209, 210, 360, 362, 365, 415, 417, 418, 422, 423 | 11 | 11 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/issue-feedback.ts | 322 | 1 | 1 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/reset-admission/unwitnessed-advice.ts | 27 | 1 | 1 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/reset-answers/condition-words.ts | 33, 34, 51 | 3 | 3 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/reset-settlement/words.ts | 51, 52, 56, 60 | 4 | 4 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/reset-undo/undoes-tool.ts | 25, 29, 38 | 3 | 3 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/script-guidance/render-act.ts | 6, 9, 10, 11 | 4 | 4 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/script-statements/entry-points.ts | 108 | 1 | 1 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/script-statements/fact-condition.ts | 114, 120 | 2 | 2 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/script-statements/fact-locator.ts | 31 | 1 | 1 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/script-statements/guarded-steps.ts | 212 | 1 | 1 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/script-statements/handler-blocks.ts | 139 | 1 | 1 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/script-statements/listed-values-advice.ts | 35 | 1 | 1 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/script-statements/listing-order-in-repeat.ts | 160, 166, 176, 207 | 4 | 4 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/script-statements/step-done-when.ts | 61, 64 | 2 | 2 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/site-reset/explored-on-absorbed.ts | 71 | 1 | 1 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/site-reset/unwitnessed-step-words.ts | 32, 33 | 2 | 2 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/site-reset/words.ts | 29, 35, 69, 79, 97, 98, 99, 112, 116, 153, 158, 172, 185 | 13 | 13 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/subflow-candidate/brief-words.ts | 36, 77, 88, 91 | 4 | 4 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/subflow-candidate/builder-loop.ts | 223, 249 | 2 | 2 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/subflow-candidate/disclosure-advice.ts | 87 | 1 | 1 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/subflow-candidate/done-before.ts | 89, 90, 95, 100 | 4 | 4 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/subflow-candidate/repair-words.ts | 30, 35, 36, 43, 44, 52, 64, 72 | 8 | 8 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/subflow-candidate/scoped-submission.ts | 353, 354 | 2 | 2 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/subflow-candidate/subflow/trial-gate.ts | 354, 355, 357 | 3 | 3 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/subflow-candidate/test-input.ts | 15, 16, 23 | 3 | 3 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/subflow-submit-then/submit-then-words.ts | 18 | 1 | 1 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/trial-change/contradicted.ts | 21 | 1 | 1 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/trial-change/unwitnessed/outcome.ts | 24 | 1 | 1 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/unfinished-build/judge-words.ts | 92, 92 | 2 | 2 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/unfinished-build/judgement.ts | 353, 354 | 2 | 2 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/unfinished-build/last-fix.ts | 30, 31, 32 | 3 | 3 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/unfinished-build/not/done.ts | 38, 40, 54, 381, 382 | 5 | 5 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/unfinished-build/phases.ts | 560 | 1 | 1 |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/unfinished-build/provider-unavailable.ts | 46, 47 | 2 | 2 |
| packages/fluxiq/src/runtime/flow-authoring/draft/dry-run.ts | 323, 442 | 2 | 2 |
| packages/fluxiq/src/runtime/flow-authoring/draft/entry.ts | 299 | 1 | 1 |
| packages/fluxiq/src/runtime/flow-authoring/draft/excused.ts | 54 | 1 | 1 |
| packages/fluxiq/src/runtime/llm/decision-handlers/amendment.ts | 40 | 1 | 1 |
| packages/fluxiq/src/runtime/llm/decision-handlers/model-decision.ts | 86 | 1 | 1 |
| packages/fluxiq/src/runtime/llm/decision-handlers/refusal-run.ts | 88 | 1 | 1 |
| packages/fluxiq/src/runtime/llm/decision-handlers/rerun-result.ts | 55 | 1 | 1 |
| packages/fluxiq/src/runtime/llm/decision-handlers/searching.ts | 39, 42, 43, 52 | 4 | 4 |
| packages/fluxiq/src/runtime/llm/diagnosis-instructions.ts | 174, 259, 292, 304 | 4 | 4 |
| packages/fluxiq/src/runtime/llm/draft-amendment-feedback/did-not-work.ts | 28 | 1 | 1 |
| packages/fluxiq/src/runtime/llm/draft-amendment-feedback/fallback.ts | 38, 50 | 2 | 2 |
| packages/fluxiq/src/runtime/llm/draft-amendment-feedback/feedback.ts | 21 | 1 | 1 |
| packages/fluxiq/src/runtime/llm/draft-amendment-feedback/next-step.ts | 63, 75 | 2 | 2 |
| packages/fluxiq/src/runtime/llm/draft-amendment-feedback/notes.ts | 14, 15, 16 | 3 | 3 |
| packages/fluxiq/src/runtime/llm/draft-amendment-feedback/refusal-reasons.ts | 33, 35, 36 | 3 | 3 |
| packages/fluxiq/src/runtime/llm/draft-amendment-feedback/row-act.ts | 30, 38 | 2 | 2 |
| packages/fluxiq/src/runtime/llm/draft-amendment-feedback/way-out.ts | 17, 41, 42 | 3 | 3 |
| packages/fluxiq/src/runtime/llm/evidence-loop-decision.ts | 89 | 1 | 1 |
| packages/fluxiq/src/runtime/llm/evidence-loop/answered-request.ts | 34, 118, 128 | 3 | 3 |
| packages/fluxiq/src/runtime/llm/evidence-loop/resume.ts | 99, 105, 116, 145, 149, 160, 226, 266 | 8 | 8 |
| packages/fluxiq/src/runtime/llm/evidence-progress/stall-redirect.ts | 131, 223, 273 | 3 | 3 |
| packages/fluxiq/src/runtime/llm/evidence-recall/description.ts | 11 | 1 | 1 |
| packages/fluxiq/src/runtime/llm/harness/instruction.ts | 55, 59 | 2 | 2 |
| packages/fluxiq/src/runtime/llm/loop-decision/ask.ts | 11 | 1 | 1 |
| packages/fluxiq/src/runtime/llm/loop-decision/tool.ts | 11 | 1 | 1 |
| packages/fluxiq/src/runtime/llm/node-tools/parameters/refusal.ts | 55 | 1 | 1 |
| packages/fluxiq/src/runtime/llm/node-tools/rerun-check.ts | 215 | 1 | 1 |
| packages/fluxiq/src/runtime/llm/node-tools/run/flow-part.ts | 229, 232, 233, 235, 236 | 5 | 5 |
| packages/fluxiq/src/runtime/llm/node-tools/run/flow.ts | 58, 64 | 2 | 2 |
| packages/fluxiq/src/runtime/llm/node-tools/run/node.ts | 83 | 1 | 1 |
| packages/fluxiq/src/runtime/llm/node-tools/run/part.ts | 66 | 1 | 1 |
| packages/fluxiq/src/runtime/llm/node-tools/step-place.ts | 224, 370, 371, 416, 427, 430, 482, 497, 498, 501 | 10 | 10 |
| packages/fluxiq/src/runtime/llm/provider-task/request-messages.ts | 283 | 1 | 1 |
| packages/fluxiq/src/runtime/llm/provider-task/system-prompt.ts | 51 | 1 | 1 |
| packages/fluxiq/src/runtime/llm/repeat-guard/candidate-feedback.ts | 66, 72, 83, 88, 92, 177, 197 | 7 | 7 |
| packages/fluxiq/src/runtime/llm/repeat-guard/feedback.ts | 28, 45, 47, 49, 54, 55, 62, 72, 78, 88, 116 | 11 | 11 |
| packages/fluxiq/src/runtime/llm/repeat-guard/loop-detection/feedback.ts | 37, 45, 46, 61, 65, 110 | 6 | 6 |
| packages/fluxiq/src/runtime/llm/step-log/offline-trial-step.ts | 94, 136 | 2 | 2 |
| packages/fluxiq/src/runtime/llm/tool-failure.ts | 62 | 1 | 1 |
| packages/fluxiq/src/runtime/llm/view-channel/binding.ts | 86 | 1 | 1 |
| packages/fluxiq/src/runtime/llm/view-channel/description.ts | 11 | 1 | 1 |
| packages/fluxiq/src/runtime/llm/view-channel/projection.ts | 66, 292, 308 | 3 | 3 |
| packages/fluxiq/src/runtime/parking/person-needed-ask.ts | 34 | 1 | 1 |
| packages/fluxiq/src/runtime/project-agents/dispatch/ending.ts | 294 | 1 | 1 |
| packages/fluxiq/src/runtime/project-agents/dispatch/reset/completion.ts | 25 | 1 | 1 |
| packages/fluxiq/src/runtime/project-agents/dispatch/reset/done.ts | 53, 88, 92, 95, 98, 101 | 6 | 6 |
| packages/fluxiq/src/runtime/project-agents/dispatch/reset/loop.ts | 58, 59, 61, 62 | 4 | 4 |
| packages/fluxiq/src/runtime/project-agents/dispatch/run-brief.ts | 222, 227, 236, 238, 242, 265, 272 | 7 | 7 |
| packages/fluxiq/src/runtime/project-agents/single-subflow/single-subflow-trial.ts | 142, 148 | 2 | 2 |
| packages/fluxiq/src/runtime/project-agents/supervisor/guidance.ts | 106, 110, 370 | 3 | 3 |
| packages/fluxiq/src/runtime/project-agents/supervisor/left-on-target.ts | 136 | 1 | 2 |
| packages/fluxiq/src/runtime/project-agents/supervisor/state.ts | 503 | 1 | 1 |
| packages/fluxiq/src/runtime/project-parts/card/start-check.ts | 34 | 1 | 1 |
| packages/fluxiq/src/runtime/project-parts/guard/check.ts | 53, 54, 55, 62 | 4 | 4 |
| packages/fluxiq/src/runtime/project-parts/marking/guidance.ts | 5 | 1 | 1 |
| packages/fluxiq/src/runtime/result-verification/build-test/landing.ts | 76, 79 | 2 | 2 |
| packages/fluxiq/src/runtime/result-verification/build-test/task-checklist.ts | 90 | 1 | 1 |
| packages/fluxiq/src/runtime/result-verification/cited-yes/records-yes.ts | 8, 55, 56, 58, 61, 65, 68 | 7 | 7 |
| packages/fluxiq/src/runtime/result-verification/flow-less/judge.ts | 318, 387 | 2 | 2 |
| packages/fluxiq/src/runtime/result-verification/flow-less/question.ts | 14, 19, 20, 22, 23, 24, 26, 32 | 8 | 8 |
| packages/fluxiq/src/runtime/result-verification/judge-evidence/page-views.ts | 39 | 1 | 1 |
| packages/fluxiq/src/runtime/result-verification/judge-evidence/passed-over.ts | 19, 21 | 2 | 2 |
| packages/fluxiq/src/runtime/result-verification/listed-values/note.ts | 9 | 1 | 1 |
| packages/fluxiq/src/runtime/result-verification/read-account/judge-paging.ts | 48 | 1 | 1 |
| packages/fluxiq/src/runtime/result-verification/read-account/list-continues.ts | 64, 71, 72, 77, 80, 94, 95, 97, 98, 99, 100, 101, 106, 109 | 14 | 14 |
| packages/fluxiq/src/runtime/result-verification/read-account/pages-clause.ts | 14, 28, 39, 43 | 4 | 4 |
| packages/fluxiq/src/runtime/result-verification/refuted-no/unseen-row-claim.ts | 67, 181 | 2 | 2 |
| packages/fluxiq/src/runtime/result-verification/repair-directive.ts | 269, 483, 484 | 3 | 3 |
| packages/fluxiq/src/runtime/result-verification/run-trail/fitting.ts | 54 | 1 | 1 |
| packages/fluxiq/src/runtime/result-verification/run-trail/note.ts | 20, 21, 22, 23, 24 | 5 | 5 |
| packages/fluxiq/src/runtime/result-verification/run-trail/of/attempts.ts | 120 | 1 | 1 |
| packages/fluxiq/src/runtime/result-verification/site-change/held.ts | 62 | 1 | 1 |
| packages/fluxiq/src/runtime/result-verification/unsure-doubts/narrowing-no-reask.ts | 88 | 1 | 1 |
| packages/fluxiq/src/runtime/result-verification/unsure-doubts/narrowing.ts | 151, 229 | 2 | 2 |
| packages/fluxiq/src/ui/activity-action/action-of.ts | 363 | 1 | 2 |
| packages/fluxiq/src/ui/activity-action/failure-reason.ts | 25, 26, 33, 34, 48, 61, 62, 63, 64, 66, 67, 77, 78, 82, 85, 106, 134, 135, 144, 157, 158 | 21 | 21 |
| packages/fluxiq/src/ui/activity-action/refusal-words.ts | 23, 33, 41 | 3 | 3 |
| packages/fluxiq/src/ui/activity-action/skipped.ts | 11 | 1 | 1 |
| packages/fluxiq/src/ui/activity-action/tested.ts | 49 | 1 | 1 |
| packages/fluxiq/src/ui/activity-status/headline.ts | 108, 111, 112 | 3 | 3 |
| packages/fluxiq/src/ui/activity-status/pacer.ts | 169 | 1 | 1 |
| packages/fluxiq/src/ui/activity-status/run-retry.ts | 34 | 1 | 1 |
| packages/fluxiq/src/ui/activity-status/steady/page-preparation.ts | 24 | 1 | 1 |
| packages/fluxiq/src/ui/activity-status/steady/test-ending.ts | 42, 43, 45, 49, 50, 57 | 6 | 6 |
| packages/fluxiq/src/ui/activity-status/wording.ts | 68, 72, 97, 98, 100, 101, 102, 103, 116, 225 | 10 | 14 |
| packages/ui-components/src/chat/answer/model/check-words.ts | 14 | 1 | 1 |
| packages/ui-components/src/chat/answer/model/result-headline.ts | 26, 48, 49, 52, 52 | 5 | 5 |
| packages/ui-components/src/chat/answer/words/act-words.ts | 6 | 1 | 1 |
| packages/ui-components/src/chat/answer/words/left-out-words.ts | 14, 22 | 2 | 3 |
| packages/ui-components/src/chat/answer/words/repeatable-acts.ts | 10 | 1 | 1 |
| packages/ui-components/src/chat/answer/words/site-words.ts | 11, 13, 14 | 3 | 3 |
| packages/ui-components/src/chat/answer/words/waiting-words.ts | 13 | 1 | 1 |
| packages/ui-components/src/chat/controls/hold-control.ts | 132 | 1 | 1 |
| packages/ui-components/src/chat/stream/step/brief-wait.ts | 25 | 1 | 1 |
| packages/ui-components/src/chat/stream/step/project-words.ts | 63, 63, 63, 63 | 4 | 5 |
| packages/ui-components/src/chat/stream/step/recovery-words.ts | 69, 78, 101, 101, 109, 110, 113, 113, 113, 115, 115, 115 | 12 | 12 |
| packages/ui-components/src/chat/stream/step/return-reason.ts | 46 | 1 | 1 |
| packages/ui-components/src/chat/stream/step/words.ts | 28, 28, 31, 31, 32, 32, 32, 33, 34, 41, 41, 42, 42, 44, 44, 45, 45, 46, 46, 48, 48 | 21 | 27 |
| packages/ui-components/src/chat/view/empty-state-model.ts | 44, 54, 58, 59, 100 | 5 | 5 |
| packages/ui-components/src/screens/library/view/detail-view.ts | 51 | 1 | 1 |
| packages/ui-components/src/screens/library/view/run/outcome-panel.ts | 14 | 1 | 1 |
| packages/ui-components/src/screens/library/view/run/view.ts | 85 | 1 | 1 |
| packages/ui-components/src/screens/library/words/refusal-words.ts | 12, 22, 23, 29, 29, 36, 42 | 7 | 7 |
| packages/ui-components/src/screens/tasks/model/delete-words.ts | 10 | 1 | 1 |
| packages/ui-components/src/screens/tasks/model/state.ts | 21 | 1 | 1 |
| packages/ui-components/src/testing/library/fake/detail.ts | 33 | 1 | 1 |
| packages/ui-components/src/testing/results/outcomes.ts | 274, 348 | 2 | 2 |
| packages/ui-components/src/testing/tasks/fixtures.ts | 80, 80 | 2 | 2 |

## Appendix: exact owners: automation-address-parsing

| Core-relative owner | First lines per fingerprint | Fingerprints | Occurrences |
| --- | --- | ---: | ---: |
| packages/fluxiq/src/engine/automation/records/read/location.ts | 13 | 1 | 1 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/caller/scope-rule.ts | 71, 72 | 2 | 2 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/rows/address-split.ts | 5, 6 | 2 | 2 |
| packages/fluxiq/src/framework/automation-service/service/answer-first/task-key/task-key.ts | 30, 31 | 2 | 2 |
| packages/fluxiq/src/framework/automation-service/service/project-parts/list.ts | 90, 90, 91, 91 | 4 | 4 |
| packages/fluxiq/src/runtime/automation-activity/wording/page-name.ts | 17 | 1 | 1 |
| packages/fluxiq/src/runtime/conversations/commands/page.ts | 12 | 1 | 1 |
| packages/fluxiq/src/runtime/conversations/site-name.ts | 19 | 1 | 1 |
| packages/fluxiq/src/runtime/project-parts/card/origins.ts | 6, 7 | 2 | 2 |

## Appendix: exact owners: human-wording-em-dash

| Core-relative owner | First lines per fingerprint | Fingerprints | Occurrences |
| --- | --- | ---: | ---: |
| packages/fluxiq/src/runtime/automation-activity/wording/draft-edit-card.ts | 78 | 1 | 2 |
| packages/fluxiq/src/runtime/conversations/assistant/loop/step-words.ts | 21 | 1 | 1 |
| packages/fluxiq/src/ui/activity-status/wording.ts | 132 | 1 | 2 |
| packages/ui-components/src/chat/stream/step/card-words.ts | 149, 150 | 2 | 2 |
| packages/ui-components/src/chat/view/step-message-view.ts | 106 | 1 | 1 |

## Limits and follow-through

No extraction or capture token budget was added. Complete capture across paths is the user's requirement, not a behavior established by these tooling tests; t1106 is tracing existing capture/storage loss. Only model preview list collapsing may respond to token allowance.

No precise mechanical detector was established for whether a scenario is a real website or adequate fixture. No speculative fixture ban was added; these guards do not cover that requirement.

These are syntax guards, not semantic domain proof: arbitrary computed/indirect aliases, dynamically assembled words, unlisted synonyms and manual address parsers still need review. No typechecker/dataflow analysis or broad internal-string ban is claimed. Existing contamination must be migrated; intake prevents additions and growth.

No browser, paid/provider, full-suite or product behavior tests ran: this unit changes audit tooling only. No git mutations performed.

## Lead verification and intake

- Independently ran the 24 focused rule/baseline tests: all passed. Exact downstream mirror check passed for 88 files.
- Reviewed matcher scopes, scanner exclusions, fingerprint identity and reported inventory. Adopted the three new rules once: 801 wording fingerprints, 16 address-parsing fingerprints and 6 punctuation fingerprints. This records existing debt while rejecting additions or changed offending text; it does not certify that the existing contamination is acceptable or resolved.
- No pre-existing baseline rule grew. The remaining moves and punctuation cleanup stay in phases 4/6 and the contamination migration work.
- Synced t1099 from both dev branches before final audit. The first Core audit caught 24 newly merged wording fingerprints; follow-through fixed them without baseline growth. Lead then observed both full structure audits pass (Core 587 warnings / 1,757 baselined; downstream 266 warnings / 580 baselined).
- Lead independently reran 47 affected Core and 24 shared UI tests; all passed. Worker final 4 GiB package typecheck passed with no diagnostics after its initial default-heap failure. Fluxiq patch version advanced to 0.56.1 for the wording correction.
