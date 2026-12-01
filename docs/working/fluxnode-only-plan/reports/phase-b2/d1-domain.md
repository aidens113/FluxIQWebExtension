# d1 domain (t1114 phase B2): report

## Outcome
Partial. Part 1 (domain build) is done and verified. Part 2 (rewriting the six FluxNode-door tests) is NOT done: I stopped before editing them because they cannot be rewritten as a mechanical door swap; see "Open questions".

## What changed and why
- Added `domain/src/runtime/llm-evidence/runtime-contract/target-check.ts`: `WebTargetCheckFailedAction` and `WebTargetCheckValidation`, read off Core's still-exported `AutomationStudioLlmEvidenceRuntimeBinding["validateTargetOverrideEvidence"]` (its 3rd parameter and return type). Core's `fluxiq/automation` no longer publishes the two named types because the `live-patch` barrel left `framework/automation-service/index.ts` in 7e7466ed6; the binding the domain implements still uses them, so the feature is live, not dead. Nothing was re-added to Core.
- Exported both from `runtime-contract/index.ts`; used them in `runtime-contract/runtime.ts`, `target/override.ts`, `target/equivalence.ts` (imports go through the barrel, as the structure audit requires), and in `tests/recovery-selector-hints.test.ts` (aliased import, so the test body is unchanged).

## Commands run and observed results
- `node scripts/build-cache/cli.mjs domain:build` -> exit 0 (`echo exit=$?` printed `exit=0`; last line "not stamped, because inputs changed while it ran (core:packages/fluxiq/src)", i.e. another worker edited Core during the run; the build itself emitted dist).
- `npx tsc -p tsconfig.json --noEmit` (domain src) -> no output, clean.
- `node scripts/structure-audit.mjs` -> after fixing barrel imports, no FAIL lines in my files (only advisory warnings elsewhere; "11 baseline entries can be lowered", not mine to record).
- `pnpm --filter @fluxiq-web-extension/domain check` -> exit 1 before tsc runs: "FluxIQ Core's build ... is not current with its source" (Core is being edited; I was told not to rebuild it). The same two tsc passes were run directly instead: src clean (above); `npx tsc -p tsconfig.test.json --noEmit` lists errors in test files, none from the type fix (`recovery-selector-hints.test.ts` no longer errors).
- Domain test run (`DOMAIN_TEST_BUILD_LABEL=b2-d1 ... test-domain.mjs`): NOT run, since the six tests still do not compile.

## Not verified
- All six tests of part 2; the llm-evidence test run.

## Open questions or contradictions found
Remaining `tsconfig.test.json` errors, by file.
Mine (part 2, still calling the removed `runRuntimeSession`): `io/tests/gateway-output-dispatcher-definition.test.ts:134`, `io/tests/gateway-output-dispatcher-durable-reconcile.test.ts:125`, `io/tests/required-context.ts:48`, `runtime/tests/carried-row-service-repair.test.ts:246`, `runtime/tests/carried-service-repair.test.ts:242,294,324`; `runtime/tests/paging-progress/tests/playback.test.ts:122` (same call, not in the tsc head output but present in source).
Not mine, same type cause as part 1 (fix is a one-line import swap to `WebTargetCheckFailedAction` from `../../runtime-contract`): `runtime/llm-evidence/target/tests/equivalence.test.ts:6`, `target/tests/renamed-control.test.ts:6`.
Not mine, other removed Core exports: `output-nodes/tests/trial-close-handler.test.ts` (`automationStudioCandidateExploredLayerHandlers`), `runtime/failure/tests/codes.test.ts` (`buildAutomationStudioRuntimeDeterministicDiagnosis`), `harness-options/tests/options.test.ts` (`resolveAutomationStudioExplorationBudget`, `runAutomationStudioRuntimeExploration`), `script-examples/tests/*` and `script-guidance/tests/guidance.test.ts` (`automationStudioEvidenceFlowBootstrapCompletionSchema`, `renderAutomationStudioFlowScriptFormat`, `runAutomationStudioFlowCandidateAuthoringLoop`), `tests/control-intent/tests/host.ts` (`AutomationStudioFlowCandidateSubmissionController`), `tests/repair-proposal.test.ts` (`proposeAutomationStudioRuntimeTargetOverride`), `tests/tools.test.ts` (`AUTOMATION_STUDIO_FLOW_CONDITION_RULES`).

Why part 2 was not a door swap (for the next brief):
1. Core has no `commandOutcomeMode` anywhere now; the old "required" mode is gone. What these tests proved (a refused or lost required web command settles its context and ledger; reconcile by command id; retry history of NO_EFFECT) is now done by Core's environment dispatcher (`framework/environments/dispatch/dispatcher.ts`, `ClientGatewayRequiredCommandContext.stop` on every refusal, `port.execute` with the context) when a saved Flow is replayed, not by the web IO plus `createWebAutomationRuntimeAdapter` path these tests wire.
2. A FluxNode run of a hand-written Flow has no direct entry. Core's lane (`fluxnode/tests/library-lane.ts`, `evidence-import-bind.test.ts`) gets a replayable Flow by one scripted exploring run, or by `importFlow` of an export whose `flow.saved.steps` carry `{position, actionId, input}`, whose `stepsDigest` is `automationStudioAnswerFirstStepsDigest(steps)` and whose spec hash is `fluxNodeSpecHash(spec)`. The web steps' shape, and which environment/runtime the web FluxNode run would select (domain `defineEnvironment` from t1113 vs the native-node runtime these tests bind), is what a rewrite must decide first.
3. `carried-service-repair` and `carried-row-service-repair` prove the runtime session's own repair loop (carried selector fresh test, missing declaration, unresolved binding). Core's own note says the run's live patch "went with `runRuntimeSession` (t1114 B8b)", and the exploration/candidate-loop exports their harness used are gone too. Those cases most likely prove something that no longer exists in that form; they need a supervisor decision (delete, or re-prove through the offline engine repair) rather than a worker guess.
Suggested next step: a design brief at worker-heavy tier that fixes (a) the web environment's replay path and (b) one shared fixture that builds a FluxNode export from two click steps, then the four required-mode tests follow from it; the two carried-repair files wait on the decision in point 3.
