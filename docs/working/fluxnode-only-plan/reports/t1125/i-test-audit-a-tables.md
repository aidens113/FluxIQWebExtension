# Test audit part a: tables of every deleted test not restored

`S/` is `packages/fluxiq/src/` in Core. Generated from the mechanical pass (`ia-pass1`), `tsc` over the restored files and the runs named in the report.

## Core: dead, the code it tested was removed or replaced (229)

| Deleted test | Why it cannot run today |
| --- | --- |
| web/features/automation-studio/authoring/tests/generation-answer.test.ts | subject deleted: apps/web/src/features/automation-studio/authoring/generation-answer.ts |
| web/features/automation-studio/runtime/tests/run-permission-request.test.tsx | subject deleted: apps/web/src/features/automation-studio/runtime/RunPermissionRequest.tsx (the run-permission card) |
| packages/contracts/src/program-api/automation-studio/flows/tests/build.test.ts | ran, 2 of 2 failed: the cancel-flow-bootstrap and flow-bootstrap-readiness inputs are gone with their endpoints (7e7466ed6) |
| S/api-contracts/automation/tests/adaptation.test.ts | missing: AUTOMATION_STUDIO_FLOW_BOOTSTRAP_GENERATION_READINESS, GenerateFlowBootstrapAdaptationRequest, type-mismatch: Type 'true' is not assignable to type 'false'. |
| S/flows/authoring/model/authoring-mode/tests/build-authoring-mode.test.ts | missing: resolveAutomationStudioBuildAuthoringMode |
| S/framework/automation-service/legacy-envelope/tests/request.test.ts | missing: module ../index.ts |
| S/framework/automation-service/service/adaptations/tests/adaptive-retry.test.ts | subject deleted: framework/automation-service/service/adaptations/adaptive-retry.ts, framework/automation-service/service/adaptations/verification-awaits-judged-run.ts |
| S/framework/automation-service/service/adaptations/tests/unit-repair-apply.test.ts | missing: module ../../../../../runtime/adaptation/live-patch.ts, module ../../runtime-adaptation/index.ts |
| S/framework/automation-service/service/answer-first/chat-permission/tests/one-question-per-chat.test.ts | missing: automationStudioAnswerFirstChatRecoveryGround, automationStudioAnswerFirstPermissionForBuild |
| S/framework/automation-service/service/answer-first/run-acts/tests/double-act.test.ts | missing: type-mismatch: Type '"candidate"' is not assignable to type '"answer-first"'., .runRuntimeSession |
| S/framework/automation-service/service/answer-first/task-memory/tests/saved-state.test.ts | missing: automationStudioAnswerFirstSavedStateOf |
| S/framework/automation-service/service/candidate-failure/tests/submission-refusals.test.ts | missing: automationStudioCandidateSubmissionRefusals |
| S/framework/automation-service/service/candidate-trial/tests/change-advised.test.ts | missing: module ../../subflow-trial/index.ts, module ../../subflow-trial/tests/fixtures.ts |
| S/framework/automation-service/service/candidate-trial/tests/environment/tests/trial-environment.test.ts | missing: automationStudioCandidateTrialPort |
| S/framework/automation-service/service/candidate-trial/tests/feedback.test.ts | missing: automationStudioCandidateTrialStop |
| S/framework/automation-service/service/candidate-trial/tests/judging-fits.test.ts | missing: automationStudioCandidateTrialPort |
| S/framework/automation-service/service/candidate-trial/tests/no-finding-detail.test.ts | missing: AutomationStudioFlowCandidateTrialGate |
| S/framework/automation-service/service/candidate-trial/tests/prepared-start.test.ts | missing: automationStudioCandidateTrialPort |
| S/framework/automation-service/service/candidate-trial/tests/promotion.test.ts | missing: promoteAutomationStudioCandidateTrial |
| S/framework/automation-service/service/candidate-trial/tests/rejudge.test.ts | missing: automationStudioCandidateTrialPort |
| S/framework/automation-service/service/candidate-trial/tests/run.test.ts | missing: automationStudioBuildTestJudge, automationStudioCandidateTrialPort |
| S/framework/automation-service/service/candidate-trial/tests/standing-no.test.ts | missing: automationStudioCandidateTrialPort |
| S/framework/automation-service/service/candidate-trial/tests/start-lease.test.ts | missing: automationStudioCandidateTrialPort |
| S/framework/automation-service/service/candidate-trial/tests/target-on-page.test.ts | missing: AutomationStudioFlowCandidateTrialGate |
| S/framework/automation-service/service/command-execution/tests/service.test.ts | missing: AutomationStudioRequiredCommandRun, .runRuntimeSession, .startRuntimeSession, .cancelRuntimeSession |
| S/framework/automation-service/service/command-execution/tests/storage-required-reach.test.ts | missing: AutomationStudioRequiredCommandRun, .runRuntimeSession |
| S/framework/automation-service/service/datasets/tests/repaired-run-rows.test.ts | missing: automationStudioRefutedResultReauthorDecision, automationStudioActivityRunEnding, module ../../../../../runtime/result-verification/computed-facts/index.ts, module ./repaired-run-harness.ts, .automationStudioRefutedResultReauthorDecision |
| S/framework/automation-service/service/end-view/tests/look.test.ts | missing: automationStudioRunEndViewReader |
| S/framework/automation-service/service/end-view/tests/passive-result.test.ts | missing: automationStudioRunEndViewReader |
| S/framework/automation-service/service/flow-bootstrap-commands/tests/applied-judged-trial.test.ts | missing: automationStudioFlowJudgedBuildTrialFromMetadata, module ../../../../../runtime/result-verification/build-yes-hold/index.ts, verifyAutomationStudioRuntimeSessionResult, type-mismatch: Type '"candidate"' is not assignable to type '"answer-first"'., .runRuntimeSession |
| S/framework/automation-service/service/flow-bootstrap-commands/tests/build-judge-timeout.test.ts | missing: module ../build-judge.ts |
| S/framework/automation-service/service/flow-bootstrap-commands/tests/build-judge.test.ts | missing: automationStudioFlowBootstrapJudgeFinished, automationStudioFlowBootstrapRepairingJudgedSaid, module ../build-judge.ts |
| S/framework/automation-service/service/flow-bootstrap-commands/tests/candidate-describe-call.test.ts | missing: type-mismatch: Type '"candidate"' is not assignable to type '"answer-first"'. |
| S/framework/automation-service/service/flow-bootstrap-commands/tests/candidate-failure-kept.test.ts | missing: automationStudioCandidateStallCode, type-mismatch: Type '"candidate"' is not assignable to type '"answer-first"'. |
| S/framework/automation-service/service/flow-bootstrap-commands/tests/candidate-generation-site-reset.test.ts | missing: AutomationStudioSiteResetLedger, module ../candidate-generation.ts |
| S/framework/automation-service/service/flow-bootstrap-commands/tests/candidate-generation.test.ts | missing: type-mismatch: Type '"candidate"' is not assignable to type '"answer-first"'., module ../candidate-generation.ts |
| S/framework/automation-service/service/flow-bootstrap-commands/tests/candidate-tool-cards.test.ts | missing: type-mismatch: Type '"candidate"' is not assignable to type '"answer-first"'. |
| S/framework/automation-service/service/flow-bootstrap-commands/tests/candidate-trial-facade.test.ts | missing: type-mismatch: Type '"candidate"' is not assignable to type '"answer-first"'., .candidateTrial, option prepareCandidateStart |
| S/framework/automation-service/service/flow-bootstrap-commands/tests/candidate-unusable-reply.test.ts | missing: type-mismatch: Type '"candidate"' is not assignable to type '"answer-first"'. |
| S/framework/automation-service/service/flow-bootstrap-commands/tests/extend-subject.test.ts | missing: module ../extend-subject.ts |
| S/framework/automation-service/service/flow-bootstrap-commands/tests/failure-spend.test.ts | missing: module ../failure-spend.ts |
| S/framework/automation-service/service/flow-bootstrap-commands/tests/observed-test-tool.test.ts | missing: module ../observed-test-tool.ts |
| S/framework/automation-service/service/flow-bootstrap-commands/tests/state-digest.test.ts | missing: module ../state-digest.ts |
| S/framework/automation-service/service/flow-bootstrap-commands/tests/unusable-decisions.test.ts | subject deleted: framework/automation-service/service/flow-bootstrap-commands/unusable-decisions.ts |
| S/framework/automation-service/service/flow-bootstrap-requests/tests/generate-answer-first.test.ts | missing: module ../generate.ts |
| S/framework/automation-service/service/flow-bootstrap-requests/tests/generate-in-flight.test.ts | missing: module ../generate.ts |
| S/framework/automation-service/service/flow-bootstrap-requests/tests/generate-notes-thread.test.ts | subject deleted: framework/automation-service/service/flow-bootstrap-requests/generate.ts |
| S/framework/automation-service/service/flow-settings-requests/tests/stored-check-authorization.test.ts | missing: automationStudioResultCheckGrantForRequest, automationStudioResultCheckGrantorOf, withStoredCheckAuthorization |
| S/framework/automation-service/service/flow-settings/tests/result-check-settings.test.ts | missing: module ../../../../../runtime/result-verification/check-authorization/index.ts, module ../result-check-settings.ts, module ../training-mode-settings.ts |
| S/framework/automation-service/service/offline-first/tests/answer.test.ts | missing: module ../../../../../runtime/flow-authoring/bootstrap/offline-first/index.ts, automationStudioOfflineTrialEvidenceResult, AutomationStudioOfflineTrialRan, module ../index.ts |
| S/framework/automation-service/service/offline-first/tests/installation.test.ts | missing: module ../index.ts |
| S/framework/automation-service/service/offline-first/tests/sources.test.ts | missing: module ../../subflow-trial/index.ts, module ../index.ts |
| S/framework/automation-service/service/offline-first/tests/subflow.test.ts | missing: module ../../../../../runtime/flow-authoring/bootstrap/offline-first/index.ts, module ../../offline-trial/tests/subflow-harness.ts, module ../../subflow-trial/index.ts, module ../index.ts |
| S/framework/automation-service/service/offline-first/tests/whole.test.ts | missing: automationStudioCandidateTrialPort, module ../index.ts |
| S/framework/automation-service/service/offline-trial/tests/edits.test.ts | missing: runOffline |
| S/framework/automation-service/service/offline-trial/tests/honest-outcomes.test.ts | missing: automationStudioOfflineTrialEvidenceResult, runOffline |
| S/framework/automation-service/service/offline-trial/tests/parity.test.ts | missing: runOffline |
| S/framework/automation-service/service/offline-trial/tests/provenance.test.ts | missing: automationStudioCandidateTrialOffline, automationStudioCandidateTrialPort, runAutomationStudioOfflineCandidateTrial, runOffline |
| S/framework/automation-service/service/offline-trial/tests/reevaluation.test.ts | missing: runOffline |
| S/framework/automation-service/service/offline-trial/tests/session-view.test.ts | missing: runOffline |
| S/framework/automation-service/service/offline-trial/tests/subflow-run.test.ts | missing: module ./subflow-harness.ts |
| S/framework/automation-service/service/project-build-ending/tests/ending-done-from-record.test.ts | subject deleted: framework/automation-service/service/project-build-ending/ending-told.ts |
| S/framework/automation-service/service/project-build-ending/tests/ending-readings.test.ts | missing: automationStudioProjectBuildEndingTold, automationStudioProjectBuildReadingsTold, automationStudioProjectBuildRecordTold, automationStudioProjectBuildTestsRefused |
| S/framework/automation-service/service/project-build-ending/tests/ending-told.test.ts | missing: automationStudioProjectBuildEndingTold, automationStudioProjectBuildRecordTold |
| S/framework/automation-service/service/project-build-ending/tests/ending-truth.test.ts | missing: automationStudioProjectBuildReasonChecked, module ../record-told.ts |
| S/framework/automation-service/service/project-build-ending/tests/nothing-changed.test.ts | missing: automationStudioProjectBuildEndingTold, automationStudioProjectBuildReasonNothingChanged |
| S/framework/automation-service/service/project-build-ending/tests/reason-explains.test.ts | missing: automationStudioProjectBuildReasonChecked |
| S/framework/automation-service/service/project-build-notes/tests/told.test.ts | missing: module ../index.ts |
| S/framework/automation-service/service/project-build-toggles/tests/project-build-toggles-record.test.ts | missing: automationStudioProjectStructurePlan, automationStudioProjectTaskSpec, AutomationStudioProjectBuildRecordStore, AutomationStudioProjectStructurePlan, module ../index.ts, module ../../project-build/index.ts |
| S/framework/automation-service/service/project-build/tests/brief-ports/tests/auto-complete.test.ts | missing: AutomationStudioSiteResetProjectLedger, module ../../../../../../../runtime/flow-authoring/bootstrap/subflow-submit-then/index.ts, AutomationStudioProjectBriefPortRequest, module ../../../brief-ports.ts |
| S/framework/automation-service/service/project-build/tests/project-build-acts-record.test.ts | missing: AutomationStudioSiteResetProjectLedger, automationStudioProjectStructurePlan, automationStudioProjectTaskSpec, AutomationStudioProjectBuildRecordStore, AutomationStudioProjectStructurePlan, AutomationStudioProjectSubflowBrief |
| S/framework/automation-service/service/project-build/tests/project-build-brief-ports.test.ts | missing: AutomationStudioSiteResetLedger, module ./declared-step-resolution.ts, module ./brief-ports/tests/observe-builder-calls.ts, .prepareCandidateStart, type-mismatch: Type '"project"' is not assignable to type '"answer-first"'. |
| S/framework/automation-service/service/project-build/tests/project-build-call-shares.test.ts | missing: module ../../../../../runtime/flow-authoring/bootstrap/subflow-candidate/index.ts, module ../../../../../runtime/flow-authoring/bootstrap/subflow-candidate/tests/subflow-fixture.ts, automationStudioProjectSupervisorBriefSizing, AutomationStudioProjectBuilderPorts, AutomationStudioProjectSubflowBrief, module ../../../../../runtime/project-agents/dispatch/tests/dispatch-fixture.ts |
| S/framework/automation-service/service/project-build/tests/project-build-entry-note.test.ts | subject deleted: runtime/flow-authoring/bootstrap/subflow-candidate/index.ts, framework/automation-service/service/project-build/entry-note.ts |
| S/framework/automation-service/service/project-build/tests/project-build-entry-preparation.test.ts | missing: module ../../../../../runtime/flow-authoring/bootstrap/subflow-candidate/index.ts, AutomationStudioDetachedSubflowInput, AutomationStudioDetachedSubflowResult, module ../entry-preparation.ts, module ../proposals.ts, module ../whole-trials.ts |
| S/framework/automation-service/service/project-build/tests/project-build-facade.test.ts | missing: module ./settled-builds.ts, module ./brief-ports/tests/observe-builder-calls.ts, type-mismatch: Type '"project"' is not assignable to type '"answer-first"'. |
| S/framework/automation-service/service/project-build/tests/project-build-judged-trial.test.ts | missing: automationStudioFlowJudgedBuildTrialFromMetadata, module ../../../../../runtime/result-verification/build-yes-hold/index.ts, module ./settled-builds.ts, type-mismatch: Type '"project"' is not assignable to type '"answer-first"'., .runRuntimeSession |
| S/framework/automation-service/service/project-build/tests/project-build-ledger.test.ts | missing: AutomationStudioSiteResetProjectLedger, module ../reset-calls.ts, module ../index.ts |
| S/framework/automation-service/service/project-build/tests/project-build-offline-first.test.ts | missing: AutomationStudioProjectBuildRecordStore, module ../../offline-first/index.ts, module ../../offline-trial/tests/subflow-harness.ts, module ../proposals.ts, module ../subflow-trials.ts, module ../whole-trials.ts |
| S/framework/automation-service/service/project-build/tests/project-build-permissions.test.ts | missing: module ../index.ts |
| S/framework/automation-service/service/project-build/tests/project-build-phase-start.test.ts | missing: AutomationStudioFlowCandidateTrialGate, AutomationStudioSiteResetProjectLedger, AutomationStudioSiteResetComparison, module ../../../../../runtime/flow-authoring/bootstrap/subflow-candidate/index.ts, automationStudioArrivalPlanNode, module ../../../../../runtime/project-agents/contracts/index.ts |
| S/framework/automation-service/service/project-build/tests/project-build-reserve.test.ts | missing: module ../reserve.ts |
| S/framework/automation-service/service/project-build/tests/project-build-reset-settle.test.ts | missing: AutomationStudioSiteResetLedger, AutomationStudioSiteResetProjectLedger, AutomationStudioSiteResetChecks, module ../../../../../runtime/flow-authoring/bootstrap/subflow-candidate/index.ts, AutomationStudioProjectBriefPortRequest, module ../../../../../runtime/project-agents/dispatch/tests/dispatch-fixture.ts |
| S/framework/automation-service/service/project-build/tests/project-build-reset.test.ts | missing: AutomationStudioSiteResetLedger, AutomationStudioSiteResetProjectLedger, module ../whole-trials.ts, module ../reset-calls.ts, module ./declared-step-resolution.ts, module ./settled-builds.ts |
| S/framework/automation-service/service/project-build/tests/project-build-shared-toggles.test.ts | missing: AutomationStudioSiteResetProjectLedger, module ../../../../../runtime/flow-authoring/bootstrap/subflow-candidate/index.ts, AutomationStudioProjectBriefPortRequest, module ../../subflow-trial/index.ts, module ../../subflow-trial/tests/fixtures.ts, module ../brief-ports.ts |
| S/framework/automation-service/service/project-build/tests/project-build-single-subflow.test.ts | missing: module ./declared-step-resolution.ts, module ./settled-builds.ts, module ./brief-ports/tests/observe-builder-calls.ts, type-mismatch: Type '"project"' is not assignable to type '"answer-first"'. |
| S/framework/automation-service/service/project-build/tests/project-build-subflow-entry.test.ts | missing: module ../../../../../runtime/flow-authoring/bootstrap/subflow-candidate/index.ts, AutomationStudioProjectBuildRecordStore, automationStudioBuildTestJudge, module ../../subflow-trial/tests/fixtures.ts, module ../proposals.ts, module ../subflow-trials.ts |
| S/framework/automation-service/service/project-build/tests/project-build-task-checklist.test.ts | missing: module ../../../../../runtime/flow-authoring/bootstrap/subflow-candidate/index.ts, AutomationStudioProjectBuildRecordStore, AutomationStudioProjectTaskSpec, module ../index.ts, module ../task-checklist.ts |
| S/framework/automation-service/service/project-build/tests/project-build-time-limit.test.ts | missing: type-mismatch: Type '"project"' is not assignable to type '"answer-first"'. |
| S/framework/automation-service/service/project-build/tests/project-build-trial-environment-kind.test.ts | missing: automationStudioCandidateTrialOffline, AutomationStudioSiteResetProjectLedger, AutomationStudioProjectBuildRecordStore, module ../../subflow-trial/tests/fixtures.ts, module ../proposals.ts, module ../subflow-trials.ts |
| S/framework/automation-service/service/project-build/tests/project-build-trial-reset.test.ts | missing: module ./declared-step-resolution.ts, module ./settled-builds.ts, module ./brief-ports/tests/observe-builder-calls.ts, type-mismatch: Type '"project"' is not assignable to type '"answer-first"'. |
| S/framework/automation-service/service/project-build/tests/project-build-trial-weighed.test.ts | missing: module ../../../../../runtime/flow-authoring/bootstrap/subflow-candidate/index.ts, AutomationStudioProjectBuildRecordStore, module ../../subflow-trial/tests/fixtures.ts, module ../proposals.ts, module ../subflow-trials.ts, module ../whole-trials.ts |
| S/framework/automation-service/service/project-build/tests/reset-calls.test.ts | missing: AutomationStudioSiteResetProjectLedger, module ../reset-calls.ts |
| S/framework/automation-service/service/project-parts/tests/draft-to-flow.test.ts | missing: automationStudioServiceWholeTrialPorts, .runRuntimeSession |
| S/framework/automation-service/service/project-parts/tests/repair-isolation.test.ts | missing: module ./repair-isolation-fixture.ts |
| S/framework/automation-service/service/recorded-trace-session/tests/session.test.ts | missing: runOffline, runAutomationStudioRecordedTraceSession |
| S/framework/automation-service/service/recordings/tests/candidate-definitions.test.ts | missing: module ../candidate-definitions.ts |
| S/framework/automation-service/service/run-requests/tests/run-session.test.ts | subject deleted: framework/automation-service/service/run-requests/run-session.ts |
| S/framework/automation-service/service/run-requests/tests/start-session.test.ts | subject deleted: framework/automation-service/service/run-requests/start-session.ts |
| S/framework/automation-service/service/runtime-adaptation/rerun/tests/lasting-acts.test.ts | missing: module ../lasting-acts.ts, module ../preflight.ts |
| S/framework/automation-service/service/runtime-adaptation/tests/adaptation-replays.test.ts | missing: module ../adaptation-replays.ts |
| S/framework/automation-service/service/runtime-adaptation/tests/flow-spend.test.ts | missing: module ../flow-spend.ts |
| S/framework/automation-service/service/runtime-adaptation/tests/held-candidate.test.ts | missing: module ./repair-rerun-harness.ts |
| S/framework/automation-service/service/runtime-adaptation/tests/held-fix-validation.test.ts | missing: module ../contracts.ts, module ../held-fix-validation.ts, module ../judged-promotion.ts |
| S/framework/automation-service/service/runtime-adaptation/tests/interrupted-run.test.ts | missing: module ../judged-promotion.ts, module ../repair-rerun.ts |
| S/framework/automation-service/service/runtime-adaptation/tests/judged-promotion.test.ts | missing: module ../judged-promotion.ts |
| S/framework/automation-service/service/runtime-adaptation/tests/judged-reauthor.test.ts | missing: automationStudioRefutedResultReauthored, module ../index.ts |
| S/framework/automation-service/service/runtime-adaptation/tests/reauthor-build.test.ts | missing: flowBootstrapBuildEndingFailure, automationStudioRefutedResultReauthored, AutomationStudioResultRepairPurse, module ../index.ts |
| S/framework/automation-service/service/runtime-adaptation/tests/refuted-result-port.test.ts | missing: flowBootstrapBuildEndingFailure, AUTOMATION_STUDIO_REFUTED_RESULT_NODE_ID, AUTOMATION_STUDIO_RESULT_REPAIR_METADATA_KEY, AUTOMATION_STUDIO_RESULT_WRONG_ANSWER_CODE, automationStudioRefutedResultRerunsFlow, automationStudioResultRepairHistoryEntry |
| S/framework/automation-service/service/runtime-adaptation/tests/repair-authority.test.ts | missing: module ../../../../../runtime/result-verification/check-authorization/index.ts, module ../contracts.ts, module ../repair-authority.ts |
| S/framework/automation-service/service/runtime-adaptation/tests/repair-followups.test.ts | missing: automationStudioActivityRunEnding, module ../../datasets/tests/repaired-run-harness.ts, module ../../../../../runtime/result-verification/computed-facts/index.ts |
| S/framework/automation-service/service/runtime-adaptation/tests/repair-rerun.test.ts | missing: module ../context.ts, module ./repair-rerun-harness.ts |
| S/framework/automation-service/service/runtime-adaptation/tests/resolve-context.test.ts | missing: module ../../../../../runtime/adaptation/training-modes.ts, module ../resolve-context.ts |
| S/framework/automation-service/service/runtime-adaptation/tests/result-check.test.ts | missing: module ../../../../../runtime/result-verification/check-authorization/index.ts, AUTOMATION_STUDIO_RESULT_CHECK_CODES, resolveAutomationStudioResultCheckSchedule, module ../contracts.ts, module ../result-check.ts |
| S/framework/automation-service/service/runtime-adaptation/tests/runtime-promotion.test.ts | missing: module ../contracts.ts, module ../runtime-promotion.ts |
| S/framework/automation-service/service/runtime-adaptation/tests/step-failure-port.test.ts | missing: automationStudioStepFailureReauthorDecision, module ../step-failure-port.ts, module ./reauthor-proposal.ts |
| S/framework/automation-service/service/runtime-session/tests/build-trial-admission.test.ts | missing: admitAutomationStudioBuildTrialSession, AutomationStudioBuildTrialAdmissionPorts |
| S/framework/automation-service/service/runtime-session/tests/ending.test.ts | missing: module ../ending.ts |
| S/framework/automation-service/service/runtime-session/tests/held-repair-verification.test.ts | missing: module ../../runtime-adaptation/index.ts, module ../held-repair-verification.ts, module ../in/index.ts |
| S/framework/automation-service/service/runtime-session/tests/in-run-repair-unit.test.ts | missing: module ../in/index.ts |
| S/framework/automation-service/service/runtime-session/tests/in-run-repair.test.ts | missing: annotateAutomationStudioRunDetailWithRuntimeLlm, module ../in/index.ts, AutomationStudioLlmRunPurse, module ./in-run-repair-fixture.ts |
| S/framework/automation-service/service/runtime-session/tests/interruption-handler-layer-scope.test.ts | missing: module ../interruption-handler.ts, module ./in-run-repair-fixture.ts |
| S/framework/automation-service/service/runtime-session/tests/interruption-handler.test.ts | missing: module ../interruption-handler.ts, module ./in-run-repair-fixture.ts |
| S/framework/automation-service/service/runtime-session/tests/interruption-learning.test.ts | missing: module ../../../../../runtime/adaptation/training-modes.ts, module ../../runtime-adaptation/index.ts, module ../in/index.ts, module ./in-run-repair-fixture.ts |
| S/framework/automation-service/service/runtime-session/tests/page-held.test.ts | missing: module ../page-held.ts |
| S/framework/automation-service/service/runtime-session/tests/recovery-state.test.ts | missing: module ../recovery-state.ts |
| S/framework/automation-service/service/runtime-session/tests/requirement-gate.test.ts | missing: module ../requirement-gate.ts |
| S/framework/automation-service/service/runtime-session/tests/subflow-frame-library.test.ts | missing: automationStudioResultCalledNodes |
| S/framework/automation-service/service/subflow-trial/tests/earlier-advice.test.ts | missing: module ../index.ts, module ./fixtures.ts |
| S/framework/automation-service/service/subflow-trial/tests/environment.test.ts | missing: runAutomationStudioDetachedSubflow, module ../index.ts, module ./fixtures.ts |
| S/framework/automation-service/service/subflow-trial/tests/from-step-binding.test.ts | missing: module ../index.ts |
| S/framework/automation-service/service/subflow-trial/tests/from-step.test.ts | missing: module ../../../../../runtime/flow-authoring/bootstrap/subflow-candidate/index.ts, module ../index.ts, module ./fixtures.ts |
| S/framework/automation-service/service/subflow-trial/tests/kept-every-row.test.ts | missing: module ../index.ts, module ./fixtures.ts |
| S/framework/automation-service/service/subflow-trial/tests/port.test.ts | subject deleted: framework/automation-service/service/subflow-trial/index.ts |
| S/framework/automation-service/service/subflow-trial/tests/possibly-lasting.test.ts | missing: module ../index.ts, module ./fixtures.ts |
| S/framework/automation-service/service/subflow-trial/tests/reference-now.test.ts | subject deleted: framework/automation-service/service/subflow-trial/index.ts |
| S/framework/automation-service/service/subflow-trial/tests/run.test.ts | missing: module ../index.ts, module ./fixtures.ts |
| S/framework/automation-service/service/subflow-trial/tests/site-reset.test.ts | missing: AutomationStudioSiteResetLedger, AutomationStudioSiteResetComparison, AutomationStudioSiteResetTrialReset, module ../../../../../runtime/flow-authoring/bootstrap/subflow-candidate/index.ts, module ../index.ts, module ./fixtures.ts |
| S/framework/automation-service/service/subflow-trial/tests/standing-no.test.ts | missing: module ../index.ts, module ./fixtures.ts |
| S/framework/automation-service/service/subflow-trial/tests/trace-id.test.ts | missing: module ./fixtures.ts, module ../index.ts |
| S/framework/automation-service/service/subflow-trial/tests/trial-act-address.test.ts | missing: module ../index.ts, module ./fixtures.ts |
| S/framework/automation-service/service/subflow-trial/tests/trial-unaffordable.test.ts | missing: module ../index.ts, module ./fixtures.ts, .result, .record |
| S/framework/automation-service/service/summaries/tests/extraction-summary-together.test.ts | missing: module ../../../../../runtime/result-verification/refuted-no/index.ts |
| S/framework/automation-service/service/tests/incomplete-drafts.test.ts | missing: automationStudioFlowBootstrapIncompleteDraftKept, AutomationStudioFlowBootstrapIncompleteDraft, AutomationStudioFlowBootstrapIncompleteDraftStore |
| S/framework/automation-service/service/tests/provider-unavailable-authoring-modes.test.ts | missing: type-mismatch: Type 'Mode' is not assignable to type '"answer-first"'. |
| S/framework/automation-service/service/tests/trial-episodes.test.ts | missing: automationStudioGatewayTraceStartHook, automationStudioCandidateTrialPort, module ../subflow-trial/index.ts, module ../subflow-trial/tests/fixtures.ts |
| S/framework/automation-service/service/trial-ports/tests/service-ports.test.ts | missing: automationStudioServiceWholeTrialPorts, automationStudioWholeTrialPorts |
| S/framework/automation-service/service/trial-ports/tests/whole-ports.test.ts | missing: automationStudioWholeTrialPorts |
| S/framework/automation-service/tests/deepseek-bootstrap/tests/answerability.test.ts | missing: module ./harness.ts, module ./observation.ts, module ./replies.ts |
| S/framework/automation-service/tests/deepseek-bootstrap/tests/exploration.test.ts | missing: module ./harness.ts, module ./replies.ts |
| S/framework/automation-service/tests/deepseek-recovery-requests.test.ts | missing: automationStudioRuntimeAdaptationContextForLlmRun, annotateAutomationStudioRunDetailWithRuntimeLlm, AutomationStudioRuntimeRecoveryPorts, resolveAutomationStudioResultCheckSchedule, AutomationStudioRuntimeAdaptationContext, option captureSanitizedFailureEvidence |
| S/framework/automation-service/tests/domain-hooks/tests/domain-hooks-through-a-build.test.ts | ran, 6 of 6 failed: drives the removed proposal build (generateFlowBootstrapAdaptation answering `proposed`, or throwing a generation diagnostic); today's build answers `answered` or `setup_needed` |
| S/framework/automation-service/tests/in-run-repair/tests/service-proofs.test.ts | missing: option resultCheckProviderResolver, .runRuntimeSession, option captureSanitizedFailureEvidence, .handleEvidence |
| S/framework/automation-service/tests/intervention-mode.test.ts | missing: normalizeAutomationStudioRuntimeInterventionMode |
| S/framework/automation-service/tests/live-patch-target-override.test.ts | missing: module ../../../runtime/adaptation/live-patch.ts |
| S/framework/automation-service/tests/live-patch.test.ts | missing: module ../../../runtime/adaptation/live-patch.ts |
| S/framework/automation-service/tests/model-facing/tests/handle-only.test.ts | missing: AUTOMATION_STUDIO_FLOW_SCRIPT_ACT_EXAMPLE, AUTOMATION_STUDIO_FLOW_SCRIPT_FORMAT, AUTOMATION_STUDIO_FLOW_SCRIPT_LOOP_FORMAT, AUTOMATION_STUDIO_FLOW_SCRIPT_STATE_FORMAT, automationStudioCandidateSubmissionRefusal |
| S/framework/automation-service/tests/recovery-default-limits.test.ts | missing: AUTOMATION_STUDIO_EXPLORATION_BUDGET_DEFAULTS, AUTOMATION_STUDIO_RECOVERY_MAX_DURATION_MS, holdAutomationStudioRecoveryPatchReserve, resolveAutomationStudioRecoveryRunBudget |
| S/framework/automation-service/tests/refuted-result/tests/carried-steps-as-saved.test.ts | missing: automationStudioFlowBootstrapJudgeUnfinished, automationStudioFlowBootstrapJudgementValue, automationStudioFlowBootstrapStepsNotRunInThisBuild, automationStudioFlowDraftSeedFromFlow, automationStudioReauthorBrief, automationStudioResultRepairHistoryEntry |
| S/framework/automation-service/tests/refuted-result/tests/carried-steps-between-rounds.test.ts | missing: automationStudioFlowBootstrapRepairSeed, automationStudioFlowBootstrapRoundEnding, automationStudioFlowBootstrapStepsNotRunInThisBuild, AutomationStudioFlowBootstrapUnfinishedStall, automationStudioFlowDraftSeedFromFlow, automationStudioBuildTestResultSummary |
| S/framework/automation-service/tests/refuted-result/tests/carried-steps-undeclared.test.ts | missing: automationStudioFlowBootstrapJudgeUnfinished, automationStudioFlowBootstrapStepsNotRunInThisBuild, automationStudioFlowDraftKeepSavedUntestedEdits, automationStudioFlowDraftSeedFromFlow |
| S/framework/automation-service/tests/refuted-result/tests/failed-step-reauthor.test.ts | missing: verifyAutomationStudioRuntimeSessionResult, AutomationStudioResultVerificationPorts, module ../../../service/runtime-adaptation/index.ts, module ../../../service/runtime-adaptation/tests/reauthor-proposal.ts |
| S/framework/automation-service/tests/refuted-result/tests/failed-step-store-read.test.ts | missing: AutomationStudioFailedStepRepairPort, verifyAutomationStudioRuntimeSessionResult, AutomationStudioResultVerificationPorts |
| S/framework/automation-service/tests/refuted-result/tests/reauthor-service.test.ts | missing: AUTOMATION_STUDIO_RUNTIME_SESSION_LLM_INTENTS, AutomationStudioRuntimeSessionLlmIntent, .runRuntimeSession |
| S/framework/automation-service/tests/refuted-result/tests/repair-context.test.ts | missing: buildAutomationStudioRuntimeRecoveryContext, automationStudioRefutedResultAttempt, repairAutomationStudioRefutedRunResult |
| S/framework/automation-service/tests/service-adaptation/tests/adaptive-loop.test.ts | missing: .runRuntimeSession, option resultCheckProviderResolver |
| S/framework/automation-service/tests/service-adaptation/tests/caller-paid-reauthor-check.test.ts | missing: AUTOMATION_STUDIO_RESULT_CHECK_CODES, option resultCheckProviderResolver, .runRuntimeSession |
| S/framework/automation-service/tests/service-adaptation/tests/iterating-recovery.test.ts | missing: AutomationStudioRuntimeSessionLlmIntent, .runRuntimeSession |
| S/framework/automation-service/tests/service-adaptation/tests/judged-promotion.test.ts | missing: option resultCheckProviderResolver, .runRuntimeSession |
| S/framework/automation-service/tests/service-adaptation/tests/judged-reauthor.test.ts | missing: option resultCheckProviderResolver, .runRuntimeSession |
| S/framework/automation-service/tests/service-adaptation/tests/judged-run-evidence.test.ts | missing: option captureSanitizedFailureEvidence, .runRuntimeSession |
| S/framework/automation-service/tests/service-adaptation/tests/llm-diagnosis.test.ts | missing: .runRuntimeSession, option captureSanitizedFailureEvidence, option selectForFreshEvidence |
| S/framework/automation-service/tests/service-adaptation/tests/promotion-tier.test.ts | missing: AutomationStudioRuntimeAdaptationContext, .resolveRuntimeAdaptationContext |
| S/framework/automation-service/tests/service-adaptation/tests/retry-result-verification.test.ts | missing: .verifyAutomationStudioRuntimeSessionResult, .runRuntimeSession |
| S/framework/automation-service/tests/service-adaptation/tests/runtime-patches.test.ts | missing: .runRuntimeSession, option captureSanitizedFailureEvidence |
| S/framework/automation-service/tests/service-adaptation/tests/unattended-repair-authority.test.ts | missing: AutomationStudioRuntimeSessionLlm, automationStudioRecoveryPermissionGate, module ../../../../../runtime/result-verification/check-authorization/index.ts, AUTOMATION_STUDIO_RESULT_CHECK_CODES, option resultCheckProviderResolver, .runRuntimeSession |
| S/framework/automation-service/tests/service-adaptation/tests/unattended-retry-verification.test.ts | missing: AutomationStudioRuntimeSessionLlm, module ../../../../../runtime/result-verification/check-authorization/index.ts, AUTOMATION_STUDIO_RESULT_CHECK_CODES, option resultCheckProviderResolver, .runRuntimeSession |
| S/framework/automation-service/tests/service-authoring/tests/build-call-admission.test.ts | ran, failed: the removed proposal build (see domain-hooks-through-a-build) |
| S/framework/automation-service/tests/service-authoring/tests/confirm-requests-build.test.ts | drives the removed proposal build: reads `adaptationId` of its result (7e7466ed6) |
| S/framework/automation-service/tests/service-authoring/tests/quantity-arrival-build.test.ts | ran, failed (60 s timeout): the removed proposal build |
| S/framework/automation-service/tests/service-authoring/tests/retained-rerun-feedback.test.ts | ran, failed (60 s timeout): the removed proposal build and its retained rerun |
| S/framework/automation-service/tests/service-bootstrap/tests/accounting.test.ts | ran, 13 of 13 failed: the removed proposal build (a rejected build that now resolves) |
| S/framework/automation-service/tests/service-bootstrap/tests/catalog.test.ts | ran, 3 of 3 failed: expects status `proposed` or a thrown diagnostic, gets `setup_needed` |
| S/framework/automation-service/tests/service-bootstrap/tests/cost-ceiling.test.ts | ran, failed: the removed proposal build's thrown diagnostic |
| S/framework/automation-service/tests/service-bootstrap/tests/creation-spend.test.ts | ran, 8 of 8 failed: the removed proposal build's thrown diagnostic |
| S/framework/automation-service/tests/service-bootstrap/tests/extend.test.ts | drives the removed proposal build: reads `adaptationId` of its result (7e7466ed6) |
| S/framework/automation-service/tests/service-bootstrap/tests/flow-call-limit.test.ts | ran, failed: the removed proposal build's thrown diagnostic |
| S/framework/automation-service/tests/service-bootstrap/tests/incomplete-draft.test.ts | missing: AutomationStudioFlowBootstrapIncompleteDraftStore |
| S/framework/automation-service/tests/service-bootstrap/tests/judged-build.test.ts | drives the removed proposal build and its judged trial: reads `adaptationId` (7e7466ed6) |
| S/framework/automation-service/tests/service-bootstrap/tests/permission-ask.test.ts | reads the proposal's `permissionRequest` and `adaptationId`, gone with the proposal build (7e7466ed6) |
| S/framework/automation-service/tests/service-bootstrap/tests/permission.test.ts | reads the proposal's `permissionRequest` and `adaptationId`, gone with the proposal build (7e7466ed6) |
| S/framework/automation-service/tests/service-bootstrap/tests/person-needed.test.ts | drives the removed proposal build: reads `adaptationId` (7e7466ed6) |
| S/framework/automation-service/tests/service-bootstrap/tests/plan-parameters.test.ts | drives the removed proposal build: reads `adaptationId` (7e7466ed6) |
| S/framework/automation-service/tests/service-bootstrap/tests/provider-unavailable.test.ts | ran, 3 of 3 failed: the removed proposal build's thrown diagnostic |
| S/framework/automation-service/tests/service-bootstrap/tests/rejections.test.ts | ran, 17 of 17 failed: the removed proposal build's thrown diagnostic |
| S/framework/automation-service/tests/service-bootstrap/tests/state-digest-and-trace.test.ts | drives the removed proposal build: reads `adaptationId` (7e7466ed6) |
| S/framework/automation-service/tests/service-bootstrap/tests/unfinished-build.test.ts | drives the removed proposal build: reads `adaptationId` (7e7466ed6) |
| S/framework/automation-service/tests/service-bootstrap/tests/unreadable-replies.test.ts | ran, 2 of 2 failed: the removed proposal build's thrown diagnostic |
| S/framework/automation-service/tests/service-flows/tests/requirement-gate.test.ts | missing: AUTOMATION_STUDIO_REQUIREMENT_IDS, AutomationStudioRunRequirementError, .runRuntimeSession |
| S/framework/automation-service/tests/training-modes.test.ts | missing: module ../../../runtime/adaptation/training-modes.ts |
| S/framework/persistence/automation/project/candidate-verification/tests/store.test.ts | missing: module ../index.ts, automationStudioCandidateRequirementsDigest |
| S/programs/_shared/key-access/tests/standing-result-check.test.ts | missing: automationStudioResultCheckAuthorizationFromMetadata, module ../../../../runtime/result-verification/check-authorization/index.ts |
| S/programs/_shared/tests/candidate-start-hook.test.ts | reads the generation readiness's `candidateTrial` field, removed with candidate mode (7e7466ed6) |
| S/programs/_shared/tests/offline-trial-installation.test.ts | missing: AutomationStudioOfflineTrialInstallation |
| S/programs/_shared/tests/runtime-result-check-authority.test.ts | missing: automationStudioResultCheckAuthorizationFromMetadata, module ../../../runtime/result-verification/check-authorization/index.ts, type-mismatch: Type '{ purpose: "loop_verification"; projectId: string; flowId: strin |
| S/programs/automation-studio/api/handlers/task/tests/run-again-route.test.ts | missing: AUTOMATION_STUDIO_ANSWER_FIRST_RUN_AGAIN_REFUSED_WORDS, .runTaskAgain |
| S/programs/automation-studio/api/handlers/tests/cancel-build.test.ts | ran, failed: the cancel-flow-bootstrap endpoint is no longer registered (7e7466ed6) |
| S/programs/automation-studio/api/handlers/tests/runtime-execution.test.ts | missing: AutomationStudioRunRequirementError, .runRuntimeSession |
| S/programs/automation-studio/tests/offline-trial-export.test.ts | missing: automationStudioOfflineTrialEvidenceResult, runAutomationStudioOfflineCandidateTrial, .runAutomationStudioOfflineCandidateTrial, .automationStudioOfflineTrialEvidenceResult |
| S/programs/automation-studio/tests/opaque-target-execution.test.ts | missing: executeAutomationStudioRuntimePatch |
| S/runtime/automation-activity/candidate/tests/offline-words.test.ts | missing: automationStudioActivityCandidateResult |
| S/runtime/automation-activity/candidate/tests/result.test.ts | missing: automationStudioActivityCandidateResult |
| S/runtime/automation-activity/candidate/tests/submission-steps.test.ts | missing: automationStudioActivityCandidateResult |
| S/runtime/automation-activity/folded-test/tests/folded-test.test.ts | ran, 2 of 4 failed: the submit-then fold's wording ("FluxIQ tested the saved version from its start because ...") was removed (550f13abe) |
| S/runtime/automation-activity/project/tests/cards.test.ts | missing: module ../../../project-agents/tests/fixtures.ts, emitAutomationStudioProjectBriefCard, emitAutomationStudioProjectPlanCard, emitAutomationStudioProjectReceiptCard, emitAutomationStudioProjectReturnCard |
| S/runtime/automation-activity/project/tests/return-words.test.ts | missing: module ../../../project-agents/tests/fixtures.ts, emitAutomationStudioProjectBriefCard, emitAutomationStudioProjectReturnCard, module ../return-words.ts |
| S/runtime/automation-activity/tests/person-facing-sweep.test.ts | missing: module ../../project-agents/supervisor/index.ts, module ../../project-agents/tests/fixtures.ts, emitAutomationStudioProjectPlanCard, emitAutomationStudioProjectReceiptCard |
| S/runtime/automation-activity/tests/scope.test.ts | missing: bindAutomationStudioActivityRun, withAutomationStudioRunActivity |
| S/runtime/automation-activity/wording/tests/run-ending.test.ts | missing: automationStudioActivityRunEnding, automationStudioActivityRunObjection |
| S/runtime/automation-activity/wording/tests/run-uncertain.test.ts | missing: automationStudioActivityRunUncertainEnding |
| S/runtime/conversations/commands/tests/answer-first-create-here.test.ts | missing: module ../build.ts |
| S/runtime/conversations/commands/tests/answer-first-explore.test.ts | conversation commands now start through `fluxNodes` and answer a FluxNode run (no `answered` outcome); the same commands are tested by `commands/tests/fluxnode-commands.test.ts` and `execute.test.ts` |
| S/runtime/conversations/commands/tests/answer-first-known-flow.test.ts | missing:  |
| S/runtime/conversations/commands/tests/answer-first-outcome.test.ts | missing: automationStudioConversationAttemptOutcome, module ../build.ts |
| S/runtime/conversations/commands/tests/answer-first-run-flow.test.ts | missing:  |
| S/runtime/conversations/commands/tests/build.test.ts | missing: module ../build.ts |
| S/runtime/conversations/commands/tests/provider-unavailable-ending.test.ts | missing: flowBootstrapEvidenceLoopFailure |
| S/runtime/conversations/commands/tests/run-flow.test.ts | missing:  |
| S/runtime/conversations/tests/whole-thread.test.ts | missing: automationStudioRecoveryConversationTurns |

## Core: behavior lives, the removed entry is what the test drove (not ported) (42)

| Deleted test | Why it cannot run today |
| --- | --- |
| S/framework/automation-service/service/command-context/tests/controller.test.ts | missing: .startRuntimeSession, .cancelRuntimeSession |
| S/framework/automation-service/service/command-execution/tests/controller.test.ts | missing: .startRuntimeSession |
| S/framework/automation-service/service/command-execution/tests/required-transport.test.ts | missing: .runRuntimeSession |
| S/framework/automation-service/service/command-run/tests/controller-withdraw.test.ts | missing: .startRuntimeSession |
| S/framework/automation-service/service/command-run/tests/controller.test.ts | missing: .startRuntimeSession, .cancelRuntimeSession |
| S/framework/automation-service/service/datasets/tests/intermediate-output.test.ts | missing: .runRuntimeSession |
| S/framework/automation-service/service/datasets/tests/service-wiring.test.ts | missing: .runRuntimeSession |
| S/framework/automation-service/service/project-parts/tests/pinned-flows.test.ts | missing: .runRuntimeSession |
| S/framework/automation-service/service/run-detail-read/tests/flow-run-detail-reader.test.ts | missing: .runRuntimeSession |
| S/framework/automation-service/service/summaries/tests/run-detail-preservation.test.ts | missing: .runRuntimeSession, .startRuntimeSession |
| S/framework/automation-service/tests/domain-hooks/tests/activity-control-hook.test.ts | missing: .runRuntimeSession |
| S/framework/automation-service/tests/importer-record-capture.test.ts | missing: .runRuntimeSession |
| S/framework/automation-service/tests/person-humanness/tests/run-session.test.ts | missing: .runRuntimeSession |
| S/framework/automation-service/tests/refuted-result/tests/flow-purse-chain.test.ts | missing: .runRuntimeSession |
| S/framework/automation-service/tests/refuted-result/tests/repair-purse-chain.test.ts | missing: .runRuntimeSession |
| S/framework/automation-service/tests/refuted-result/tests/repair-replay-chain.test.ts | missing: .runRuntimeSession |
| S/framework/automation-service/tests/run-session-humanness.test.ts | missing: .runRuntimeSession |
| S/framework/automation-service/tests/service-adaptation/tests/adaptive-retry-resume.test.ts | missing: .runRuntimeSession |
| S/framework/automation-service/tests/service-adaptation/tests/context-history-reads.test.ts | missing: .resolveRuntimeAdaptationContext, .runRuntimeSession |
| S/framework/automation-service/tests/service-adaptation/tests/durable-patches.test.ts | missing: .runRuntimeSession |
| S/framework/automation-service/tests/service-adaptation/tests/failed-start.test.ts | missing: .runRuntimeSession, .cancelRuntimeSession, .startRuntimeSession |
| S/framework/automation-service/tests/service-adaptation/tests/llm-run-caller.test.ts | missing: .runRuntimeSession, .startRuntimeSession |
| S/framework/automation-service/tests/service-adaptation/tests/modes.test.ts | missing: .runRuntimeSession, .resolveRuntimeAdaptationContext |
| S/framework/automation-service/tests/service-adaptation/tests/recovery-trace.test.ts | missing: .runRuntimeSession |
| S/framework/automation-service/tests/service-adaptation/tests/run-consequence-permission.test.ts | missing: .runRuntimeSession |
| S/framework/automation-service/tests/service-adaptation/tests/subflow.test.ts | missing: .runRuntimeSession |
| S/framework/automation-service/tests/service-flows/tests/cancel-parked-run.test.ts | missing: .startRuntimeSession, .cancelRuntimeSession |
| S/framework/automation-service/tests/service-flows/tests/canonical-persistence.test.ts | missing: .runRuntimeSession |
| S/framework/automation-service/tests/service-flows/tests/representation.test.ts | missing: .runRuntimeSession, .startRuntimeSession |
| S/framework/automation-service/tests/service-flows/tests/runs.test.ts | missing: .runRuntimeSession, .startRuntimeSession, .cancelRuntimeSession |
| S/framework/automation-service/tests/session-recovery/tests/service-wiring.test.ts | missing: .startRuntimeSession, .runRuntimeSession |
| S/programs/_shared/tests/late-action-result-wiring.test.ts | missing: .startRuntimeSession |
| S/programs/automation-studio/api/handlers/tests/assistant/tests/run-control-assistant.test.ts | missing: .getRuntimeRunControl, .pauseRuntimeSession, .resumeRuntimeSession |
| S/programs/automation-studio/api/handlers/tests/cancel-runtime-session.test.ts | missing: .cancelRuntimeSession, .startRuntimeSession |
| S/programs/automation-studio/api/handlers/tests/dataset-evidence-routes.test.ts | missing: .runRuntimeSession |
| S/programs/automation-studio/api/handlers/tests/llm-permission.test.ts | missing: .generateFlowBootstrapAdaptation, .runRuntimeSession |
| S/programs/automation-studio/api/handlers/tests/run-control.test.ts | missing: .pauseRuntimeSession, .getRuntimeRunControl, .resumeRuntimeSession, .startRuntimeSession, .runRuntimeSession, .cancelRuntimeSession |
| S/programs/automation-studio/api/handlers/tests/runs.test.ts | missing: .runRuntimeSession |
| S/programs/automation-studio/api/handlers/tests/trace/tests/run-control.test.ts | missing: .pauseRuntimeSession, .resumeRuntimeSession, .cancelRuntimeSession, .cancelFlowBootstrap |
| S/programs/automation-studio/api/tests/instruction-led-service.test.ts | missing: .runRuntimeSession, .startRuntimeSession |
| S/programs/automation-studio/tests/conversation-parking.test.ts | missing: .runRuntimeSession |
| S/tests/model-provider-disabled-run.test.ts | missing: .runRuntimeSession |

## Downstream: dead (125)

| Deleted test | Why it cannot run today |
| --- | --- |
| apps/extension/e2e/content/tests/part-run/tests/left-behind-job-board.spec.ts | subject removed: e2e/site-reset/index.ts |
| apps/extension/e2e/content/tests/part-run/tests/part-run-job-board.spec.ts | subject removed: e2e/site-reset/index.ts |
| apps/extension/e2e/content/tests/part-run/tests/pinned-calls-job-board.spec.ts | subject removed: e2e/site-reset/index.ts |
| apps/extension/e2e/site-reset/tests/completion-fingerprint/tests/installed.spec.ts | subject removed: e2e/site-reset/index.ts |
| apps/extension/e2e/site-reset/tests/feed-tested-value-no.spec.ts | subject removed: e2e/site-reset/index.ts |
| apps/extension/e2e/site-reset/tests/installed-project.spec.ts | subject removed: e2e/site-reset/change-proof.ts, e2e/site-reset/index.ts |
| apps/extension/e2e/site-reset/tests/job-failed-save.spec.ts | subject removed: e2e/site-reset/change-proof.ts, e2e/site-reset/index.ts |
| apps/extension/e2e/site-reset/tests/job-undo-redraws-on-load.spec.ts | subject removed: e2e/site-reset/change-proof.ts, e2e/site-reset/index.ts |
| apps/extension/e2e/site-reset/tests/job-unexplored-step.spec.ts | subject removed: e2e/site-reset/change-proof.ts, e2e/site-reset/index.ts |
| apps/extension/e2e/site-reset/tests/judged-change/tests/judged-change-add-to-cart.spec.ts | subject removed: e2e/site-reset/index.ts, e2e/site-reset/change-proof.ts |
| apps/extension/e2e/site-reset/tests/judged-change/tests/judged-change-address-carried.spec.ts | subject removed: e2e/site-reset/index.ts, e2e/site-reset/change-proof.ts |
| apps/extension/e2e/site-reset/tests/judged-change/tests/judged-change-cart-page.spec.ts | subject removed: e2e/site-reset/index.ts, e2e/site-reset/change-proof.ts |
| apps/extension/e2e/site-reset/tests/judged-change/tests/judged-change-like-loop.spec.ts | subject removed: e2e/site-reset/index.ts, e2e/site-reset/photo-build.ts, e2e/site-reset/change-proof.ts |
| apps/extension/e2e/site-reset/tests/judged-change/tests/judged-change-save-then-read.spec.ts | subject removed: e2e/site-reset/index.ts, e2e/site-reset/change-proof.ts, e2e/site-reset/photo-build.ts |
| apps/extension/e2e/site-reset/tests/office-address-confirm.spec.ts | subject removed: e2e/site-reset/change-proof.ts, e2e/site-reset/index.ts |
| apps/extension/e2e/site-reset/tests/office-buy-now.spec.ts | subject removed: e2e/site-reset/change-proof.ts, e2e/site-reset/index.ts |
| apps/extension/e2e/site-reset/tests/office-cross-brief.spec.ts | subject removed: e2e/site-reset/cross-brief-watch.ts, e2e/site-reset/change-proof.ts, e2e/site-reset/index.ts, e2e/site-reset/scripted-provider.ts |
| apps/extension/e2e/site-reset/tests/office-navigating-press.spec.ts | subject removed: e2e/site-reset/change-proof.ts, e2e/site-reset/index.ts |
| apps/extension/e2e/site-reset/tests/office-read-after-change.spec.ts | subject removed: e2e/site-reset/index.ts |
| apps/extension/e2e/site-reset/tests/office-reloading-confirm-undo.spec.ts | subject removed: e2e/site-reset/change-proof.ts, e2e/site-reset/index.ts |
| apps/extension/e2e/site-reset/tests/office-site-reverted-toggle.spec.ts | subject removed: e2e/site-reset/change-proof.ts, e2e/site-reset/index.ts |
| apps/extension/e2e/site-reset/tests/offline-first-job.spec.ts | subject removed: e2e/site-reset/index.ts, e2e/site-reset/offline-first-build.ts, e2e/site-reset/photo-build.ts, e2e/site-reset/scripted-provider.ts |
| apps/extension/e2e/site-reset/tests/offline-first-photo.spec.ts | subject removed: e2e/site-reset/index.ts, e2e/site-reset/offline-first-build.ts, e2e/site-reset/photo-build.ts, e2e/site-reset/scripted-provider.ts |
| apps/extension/e2e/site-reset/tests/photo-act-ledger.spec.ts | subject removed: e2e/site-reset/index.ts, e2e/site-reset/scripted-provider.ts, e2e/site-reset/photo-build.ts |
| apps/extension/e2e/site-reset/tests/photo-dialog-act.spec.ts | subject removed: e2e/site-reset/change-proof.ts, e2e/site-reset/index.ts, e2e/site-reset/photo-build.ts |
| apps/extension/e2e/site-reset/tests/photo-dialog-destination.spec.ts | subject removed: e2e/site-reset/change-proof.ts, e2e/site-reset/index.ts |
| apps/extension/e2e/site-reset/tests/photo-dialog-step.spec.ts | subject removed: e2e/site-reset/change-proof.ts, e2e/site-reset/index.ts |
| apps/extension/e2e/site-reset/tests/photo-first-row-toggle/tests/photo-first-row-toggle.spec.ts | subject removed: e2e/site-reset/change-proof.ts, e2e/site-reset/index.ts, e2e/site-reset/photo-build.ts |
| apps/extension/e2e/site-reset/tests/photo-looped-other-item.spec.ts | subject removed: e2e/site-reset/change-proof.ts, e2e/site-reset/index.ts, e2e/site-reset/photo-build.ts |
| apps/extension/e2e/site-reset/tests/photo-obstruction-toggle.spec.ts | subject removed: e2e/site-reset/change-proof.ts, e2e/site-reset/index.ts |
| apps/extension/e2e/site-reset/tests/photo-page-order-limit.spec.ts | subject removed: e2e/site-reset/index.ts, e2e/site-reset/photo-build.ts |
| apps/extension/e2e/site-reset/tests/photo-repair-from-step.spec.ts | subject removed: e2e/site-reset/index.ts, e2e/site-reset/offline-first-build.ts, e2e/site-reset/photo-build.ts, e2e/site-reset/scripted-provider.ts |
| apps/extension/e2e/site-reset/tests/photo-submit-then.spec.ts | subject removed: e2e/site-reset/index.ts, e2e/site-reset/offline-first-build.ts, e2e/site-reset/photo-build.ts, e2e/site-reset/scripted-provider.ts |
| apps/extension/e2e/site-reset/tests/photo-toggle.spec.ts | subject removed: e2e/site-reset/change-proof.ts, e2e/site-reset/index.ts |
| apps/extension/e2e/site-reset/tests/prior-nodes/tests/installed.spec.ts | subject removed: e2e/site-reset/index.ts |
| apps/extension/e2e/site-reset/tests/repair-first.spec.ts | subject removed: e2e/site-reset/change-proof.ts, e2e/site-reset/index.ts, e2e/site-reset/scripted-provider.ts |
| apps/extension/e2e/site-reset/tests/runtime-repeat/tests/native.spec.ts | subject removed: e2e/site-reset/index.ts |
| apps/extension/e2e/site-reset/tests/unbound-target/tests/native.spec.ts | subject removed: e2e/site-reset/index.ts |
| apps/extension/src/background/panel/tests/run-control.test.ts | the relay-context API it tests moved to `panel/fluxnode-run/run-control.ts` (SDK client); `fluxnode-run/tests/run-control.test.ts` already covers Stop, Take over and Hand back, and the removed Stop-a-build case called `cancel-flow-bootstrap` |
| domain/src/runtime/llm-evidence/script-examples/tests/candidate-schema.test.ts | typechecked and found `runAutomationStudioFlowCandidateAuthoringLoop` gone from `fluxiq/automation` (candidate authoring, 7e7466ed6) |
| domain/src/runtime/llm-evidence/script-examples/tests/parity.test.ts | typechecked: `automationStudioEvidenceFlowBootstrapCompletionSchema` and `renderAutomationStudioFlowScriptFormat` gone from `fluxiq/automation` |
| domain/src/runtime/llm-evidence/tests/control-intent/tests/paired.test.ts | typechecked: imports `./host`, which no longer exists |
| domain/src/runtime/llm-evidence/tests/repair-proposal.test.ts | typechecked: `validateWebRuntimeTargetOverrideEvidence` and `proposeAutomationStudioRuntimeTargetOverride` are gone |
| packages/test-runner/src/demo-llm-create-ui/tests/adaptation-lifecycle.test.ts | typechecked: `inspectAppliedCreation`, `parseAppliedExecutionDigest`, `rejectStalePendingCreationAdaptation` gone from `demo-llm-create-ui` |
| packages/test-runner/src/demo-llm-create-ui/tests/applied-binding.test.ts | subject removed: demo-llm-create-ui/applied-binding.ts |
| packages/test-runner/src/demo-llm-create-ui/tests/exploration-failure-evidence.test.ts | typechecked: `recordExplorationGenerationFailure` gone |
| packages/test-runner/src/demo-llm-create-ui/tests/exploration.test.ts | subject removed: demo-llm-create-ui/explore-proposal-ui.ts |
| packages/test-runner/src/demo-llm-create-ui/tests/provider-free-commands.test.ts | reads the `demo:llm:*` launcher scripts (run-demo-llm-creation.mjs, -settings, -readiness, inspect-demo-llm-pending-creation, revert-demo-llm-applied-creation): none exists any more, and `package.json` lists none of those commands |
| packages/test-runner/src/demo-llm-create-ui/tests/readiness-gate.test.ts | typechecked: `buildApproveApplyCreationViaUi`, `readProviderFreeGenerationReadiness` and Core's `AUTOMATION_STUDIO_FLOW_BOOTSTRAP_GENERATION_READINESS` gone |
| packages/test-runner/src/demo-workspace/adapting-run/tests/proposal-structure.test.ts | subject removed: demo-workspace/adapting-run/proposal-structure.ts |
| packages/test-runner/src/demo-workspace/adapting-run/tests/run-timeouts.test.ts | subject removed: demo-workspace/adapting-run/run-timeouts.ts |
| packages/test-runner/src/demo-workspace/tests/adaptation-lane.test.ts | subject removed: demo-llm-adaptation.ts, demo-workspace/adaptation-lane.ts |
| packages/test-runner/src/flow-lane/creation/answer/tests/lane-answer.test.ts | subject removed: flow-lane/creation/lane.ts |
| packages/test-runner/src/flow-lane/creation/chat/tests/build-deadline.test.ts | subject removed: flow-lane/creation/chat/build-deadline.ts |
| packages/test-runner/src/flow-lane/creation/chat/tests/build-from-chat.test.ts | subject removed: flow-lane/creation/chat/build-from-chat.ts |
| packages/test-runner/src/flow-lane/creation/tests/build-proposal-call-count.test.ts | typechecked: `createdFlowBuildFromDiagnostic` gone (the proposal build) |
| packages/test-runner/src/flow-lane/creation/tests/build-proposal.test.ts | subject removed: flow-lane/creation/build-proposal.ts |
| packages/test-runner/src/flow-lane/creation/tests/candidate-draft.test.ts | subject removed: flow-lane/creation/candidate-draft.ts, flow-lane/creation/candidate-outcome.ts |
| packages/test-runner/src/flow-lane/creation/tests/lane-candidate.test.ts | subject removed: flow-lane/creation/snapshot.ts |
| packages/test-runner/src/flow-lane/creation/tests/lane.test.ts | subject removed: flow-lane/creation/build-proposal.ts, flow-lane/creation/lane.ts, flow-lane/creation/snapshot.ts |
| packages/test-runner/src/flow-lane/creation/tests/readiness.test.ts | subject removed: flow-lane/creation/readiness.ts |
| packages/test-runner/src/flow-lane/creation/tests/review-proposal.test.ts | subject removed: flow-lane/creation/review-proposal.ts |
| packages/test-runner/src/flow-lane/repair/tests/apply-repair.test.ts | subject removed: flow-lane/repair/apply-repair.ts |
| packages/test-runner/src/flow-lane/repair/tests/prove-repair.test.ts | subject removed: flow-lane/repair/prove-repair.ts, flow-lane/repair/replay-repair.ts |
| packages/test-runner/src/flow-lane/repair/tests/replay-repair.test.ts | subject removed: flow-lane/repair/replay-repair.ts |
| packages/test-runner/src/flow-lane/repair/tests/run-repair-lane.test.ts | subject removed: flow-lane/repair/run-repair-lane.ts, flow-lane/repair/prove-repair.ts |
| packages/test-runner/src/flow-lane/replay/tests/provider-free-replay-run.test.ts | subject removed: flow-lane/replay/provider-free-replay-run.ts |
| packages/test-runner/src/flow-lane/tests/live-run-settlement.test.ts | typechecked: `executeRecordedFlowRun` and `PersistedFlowRunControl` gone from `persisted-flow-run` |
| packages/test-runner/src/flow-lane/tests/replay-settlement.test.ts | typechecked: `executeRecordedFlowRun` and `PersistedFlowRunControl` gone |
| packages/test-runner/src/flow-lane/tests/terminal-run-wait.test.ts | subject removed: flow-lane/terminal-run-wait.ts |
| packages/test-runner/src/live-llm/tests/authoring-mode-env.test.ts | typechecked: `labAuthoringModeValue`, `LAB_AUTHORING_MODE_ENV`, `LAB_AUTHORING_MODE_FLAG`, `labAuthorsAnswerFirst` gone (the Lab no longer picks an authoring mode) |
| packages/test-runner/src/live-llm/tests/build-usage.test.ts | subject removed: live-llm/build-usage.ts |
| packages/test-runner/src/live-llm/tests/canonical-judge-spend.test.ts | typechecked: `CreatedFlowBuild`, `buildAuthorizer`, `settleBuild`, `repairAuthorizer`, `settleRepair` gone from the Lab's run |
| packages/test-runner/src/offline-trial-experiment/oracle/tests/tier1-derivability.test.ts | subject removed: offline-trial-experiment/oracle/tier1-derivability.ts |
| packages/test-runner/src/offline-trial-experiment/rebuild/tests/differing-paths.test.ts | subject removed: offline-trial-experiment/rebuild/differing-paths.ts |
| packages/test-runner/src/offline-trial-experiment/rebuild/tests/rebuild-candidate.test.ts | subject removed: offline-trial-experiment/rebuild/rebuild-candidate.ts |
| packages/test-runner/src/offline-trial-experiment/rebuild/tests/record-processing-script.test.ts | subject removed: offline-trial-experiment/rebuild/record-processing-script.ts |
| packages/test-runner/src/offline-trial-experiment/rebuild/tests/recorded-resolution-binding.test.ts | subject removed: offline-trial-experiment/rebuild/recorded-resolution-binding.ts |
| packages/test-runner/src/offline-trial-experiment/rebuild/tests/recorded-resolutions.test.ts | subject removed: offline-trial-experiment/rebuild/recorded-resolutions.ts |
| packages/test-runner/src/offline-trial-experiment/rebuild/tests/script-extract-nodes.test.ts | subject removed: offline-trial-experiment/rebuild/script-extract-nodes.ts, offline-trial-experiment/rebuild/web-authoring-surroundings.ts |
| packages/test-runner/src/offline-trial-experiment/run/tests/declared-session-view.test.ts | subject removed: offline-trial-experiment/run/declared-session-view.ts |
| packages/test-runner/src/offline-trial-experiment/run/tests/not-judged-judge.test.ts | subject removed: offline-trial-experiment/run/not-judged-judge.ts |
| packages/test-runner/src/offline-trial-experiment/run/tests/run-offline-experiment-trial.test.ts | subject removed: offline-trial-experiment/run/not-judged-judge.ts, offline-trial-experiment/run/offline-trial/index.ts, offline-trial-experiment/run/run-offline-experiment-trial.ts |
| packages/test-runner/src/offline-trial-experiment/run/tests/stored-rows-comparison.test.ts | subject removed: offline-trial-experiment/run/stored-rows-comparison.ts |
| packages/test-runner/src/offline-trial-experiment/run/tests/trial-observation.test.ts | subject removed: offline-trial-experiment/run/trial-observation.ts |
| packages/test-runner/src/offline-trial-experiment/state-rule/engine/tests/summary.test.ts | subject removed: offline-trial-experiment/state-rule/engine/summary.ts, offline-trial-experiment/state-rule/engine/replay.ts |
| packages/test-runner/src/offline-trial-experiment/state-rule/tests/build-measure.test.ts | subject removed: offline-trial-experiment/state-rule/build-measure.ts, offline-trial-experiment/state-rule/corpus-summary.ts, offline-trial-experiment/state-rule/types.ts |
| packages/test-runner/src/offline-trial-experiment/state-rule/tests/state-rule.test.ts | subject removed: offline-trial-experiment/state-rule/build-measure.ts, offline-trial-experiment/state-rule/control.ts, offline-trial-experiment/state-rule/corpus-summary.ts, offline-trial-experiment/state-rule/flow-walk.ts, offline-trial-experiment/state-rule/lab-corpus.ts, offline-trial-experiment/state-rule/mutations.ts, offline-trial-experiment/state-rule/receipts.ts, offline-trial-experiment/state-rule/state-rule-arguments.ts, offline-trial-experiment/state-rule/types.ts |
| packages/test-runner/src/offline-trial-experiment/tests/cli-arguments.test.ts | subject removed: offline-trial-experiment/cli-arguments.ts |
| packages/test-runner/src/offline-trial-experiment/tests/lab-subflow-steps.test.ts | subject removed: offline-trial-experiment/lab-subflow-steps.ts |
| packages/test-runner/src/offline-trial-experiment/tests/offline-trial-request.test.ts | subject removed: offline-trial-experiment/offline-trial-request.ts |
| packages/test-runner/src/offline-trial-experiment/tests/project-build-state.test.ts | subject removed: offline-trial-experiment/project-build-state.ts |
| packages/test-runner/src/offline-trial-experiment/tests/traced-revisions.test.ts | subject removed: offline-trial-experiment/store-trace-manifests.ts, offline-trial-experiment/traced-revisions.ts |
| packages/test-runner/src/recorded-attempt-replay/capture/tests/command.test.ts | subject removed: recorded-attempt-replay/capture/command.ts, recorded-attempt-replay/capture/host-module.ts, recorded-attempt-replay/capture/request.ts |
| packages/test-runner/src/recorded-attempt-replay/capture/tests/entry-binding.test.ts | subject removed: recorded-attempt-replay/capture/entry-binding.ts, recorded-attempt-replay/capture/files.ts, recorded-attempt-replay/capture/request.ts |
| packages/test-runner/src/recorded-attempt-replay/capture/tests/service-entry.test.ts | subject removed: recorded-attempt-replay/capture/request.ts, recorded-attempt-replay/capture/service-entry.ts |
| packages/test-runner/src/recorded-attempt-replay/capture/tests/start.test.ts | subject removed: offline-trial-experiment/run/offline-trial/index.ts, recorded-attempt-replay/capture/request.ts |
| packages/test-runner/src/recorded-attempt-replay/capture/tests/transport.test.ts | subject removed: recorded-attempt-replay/capture/transport.ts |
| packages/test-runner/src/recovery-matrix/checks/tests/matrix-checks.test.ts | subject removed: recovery-matrix/checks/index.ts, recovery-matrix/records/index.ts, recovery-matrix/matrix-rows.ts |
| packages/test-runner/src/recovery-matrix/checks/tests/row-reacquired.test.ts | subject removed: recovery-matrix/checks/index.ts, recovery-matrix/records/index.ts, recovery-matrix/matrix-rows.ts |
| packages/test-runner/src/recovery-matrix/checks/tests/run-stop-code.test.ts | subject removed: recovery-matrix/checks/index.ts, recovery-matrix/matrix-rows.ts |
| packages/test-runner/src/recovery-matrix/compile/tests/compile-flow-script.test.ts | subject removed: recovery-matrix/compile/compile-flow-script.ts, recovery-matrix/effects/index.ts, recovery-matrix/flows/index.ts, recovery-matrix/matrix-rows.ts |
| packages/test-runner/src/recovery-matrix/flows/confirm/tests/opening.test.ts | subject removed: recovery-matrix/flows/confirm/index.ts |
| packages/test-runner/src/recovery-matrix/flows/tests/fault-targets.test.ts | subject removed: recovery-matrix/matrix-rows.ts, recovery-matrix/flows/index.ts |
| packages/test-runner/src/recovery-matrix/records/tests/attempt-records.test.ts | subject removed: recovery-matrix/records/attempt-records.ts |
| packages/test-runner/src/recovery-matrix/records/tests/model-calls.test.ts | subject removed: recovery-matrix/records/model-calls.ts |
| packages/test-runner/src/recovery-matrix/records/tests/recovery-activities.test.ts | subject removed: recovery-matrix/records/recovery-activities.ts |
| packages/test-runner/src/recovery-matrix/records/tests/site-state.test.ts | subject removed: recovery-matrix/records/site-state.ts |
| packages/test-runner/src/recovery-matrix/records/tests/trace-attempts.test.ts | subject removed: recovery-matrix/records/trace-attempts.ts |
| packages/test-runner/src/recovery-matrix/run/tests/activity-watch.test.ts | subject removed: recovery-matrix/run/activity-watch.ts |
| packages/test-runner/src/recovery-matrix/run/tests/requirement-refusal.test.ts | subject removed: recovery-matrix/run/requirement-refusal.ts |
| packages/test-runner/src/recovery-matrix/tests/command.test.ts | subject removed: recovery-matrix/command.ts |
| packages/test-runner/src/recovery-matrix/tests/matrix-rows.test.ts | subject removed: recovery-matrix/checks/index.ts, recovery-matrix/effects/index.ts, recovery-matrix/flows/index.ts, recovery-matrix/matrix-rows.ts, recovery-matrix/run-recovery-matrix.ts |
| packages/test-runner/src/recovery-matrix/tests/measures.test.ts | subject removed: recovery-matrix/checks/index.ts, recovery-matrix/measures.ts, recovery-matrix/records/index.ts |
| packages/test-runner/src/tests/demo-llm-adaptation-control.test.ts | subject removed: demo-llm-adaptation.ts, demo-llm-adaptation-control.ts |
| packages/test-runner/src/tests/demo-llm-adaptation-readiness.test.ts | subject removed: demo-llm-adaptation-readiness.ts |
| packages/test-runner/src/tests/demo-llm-adaptation.test.ts | subject removed: demo-llm-adaptation.ts |
| packages/test-runner/src/tests/demo-llm-creation.test.ts | subject removed: demo-llm-creation.ts, demo-llm-profile.ts |
| packages/test-runner/src/tests/demo-llm-exploration-adaptation-readiness.test.ts | subject removed: demo-llm-exploration-adaptation-readiness.ts |
| packages/test-runner/src/tests/demo-llm-exploration-adaptation-revert.test.ts | subject removed: demo-llm-adaptation.ts, demo-llm-exploration-adaptation-revert.ts |
| packages/test-runner/src/tests/demo-llm-exploration-adaptation-wait.test.ts | subject removed: demo-llm-exploration-adaptation-wait.ts |
| packages/test-runner/src/tests/demo-llm-exploration-adaptation.test.ts | subject removed: demo-llm-adaptation.ts, demo-llm-exploration-adaptation.ts |
| packages/test-runner/src/tests/demo-llm-exploration-apply.test.ts | subject removed: demo-llm-exploration-apply.ts |
| packages/test-runner/src/tests/demo-llm-exploration-request.test.ts | subject removed: demo-llm-exploration-request.ts |
| packages/test-runner/src/tests/demo-llm-profile.test.ts | subject removed: demo-llm-profile.ts |

