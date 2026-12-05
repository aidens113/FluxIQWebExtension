// A real attempt, driven from the real extension chat through the real service, and
// scored on the attempt itself: `lab attempt`. What ended is kept even when scoring it throws.
export * from "./attempt/index.js";
export { readAnswerTurnInDocument, type AnswerTurnDom } from "./answer-turn-dom.js";
export { followAttempt, type FollowAttemptInput } from "./follow-attempt.js";
export { attemptPersonFor, type AttemptPersonInput, type AttemptPersonRecords } from "./attempt-person.js";
export { liveAttemptDriver, type LiveAttemptDriverInput, type LiveAttemptEnded, type LiveAttemptPerson, type LiveAttemptPersonRun } from "./live-driver.js";
export { attemptModelRecord, type AttemptModelRecord } from "./model-record.js";
export { attemptModelHeader } from "./report-model-header.js";
export { attemptBalanceFailures, type ProviderFailureRecord } from "./balance-failures.js";
export { writePaidAttemptBundle } from "./paid-attempt-bundle.js";
export { awaitPanelAnswerTurn, panelAnswerPort, readPanelAnswerTurn } from "./panel-answer-port.js";
export { attemptResultLine } from "./result-line.js";
export { attemptCanGoOn } from "./can-go-on.js";
export { taskSpendOverBudget } from "./task-spend-over-budget.js";
export { runAttemptCommand, type AttemptCommandInput } from "./run-attempt-command.js";
export { runRealAttemptCommand, type RealAttemptCommandInput } from "./run-real-attempt-command.js";
export { shownAnswerOfDom } from "./shown-answer.js";
export { writeUnscoredAttemptEvidence } from "./unscored-attempt-evidence.js";
