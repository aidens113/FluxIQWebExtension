# Brief c3: carry-on defects (t1114 phase B2)

Tier: worker-heavy. Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ`, package `packages/fluxiq` (paths below are under its `src/`).

**Goal.** Fix two defects phase B's lane B14 found, at their cause.
1. `framework/automation-service/service/answer-first/attempt/run-attempt.ts`, `carriedOn()`: when the attempt holds a data declaration, it always restores the earlier segment's published result. When the earlier segment published nothing, the restore marks the result's source unavailable for the rest of the attempt, so a carried-on attempt that published nothing cannot complete (it ends `answer_first.processing_source_missing` with 0 rows). Restore only when there is something to restore. Confirm the cause yourself before changing code; if the real cause differs, fix that and say so.
   Then turn the `it.fails` case in `framework/automation-service/service/fluxnode/carry-on/tests/resume-carry-on.test.ts` into an ordinary `it` and check it reaches `achieved`. Add a case for a carry-on whose earlier segment did publish a result, proving the restore still happens there.
2. `programs/automation-studio/api/tests/answer-first-run-task-flow.test.ts`, its "Carry on" test: it wraps `lane.fluxNodes.start({ resumeHandle, addBudgetUsd: 1 })` in `automationStudioAnswerFirstCarryOn` itself, so the inner resume is refused `resume.live`. Drop the outer wrapper and assert on the resume directly (`const carried = await lane.fluxNodes.start(ANA, { resumeHandle, addBudgetUsd: 1 }); const ended = await lane.ended(ANA, carried.value.runId);`, expect `{ status: "achieved", attemptId }`), keeping the budget and spend assertions on `getTaskAttempt`.

**Owned:** `service/answer-first/attempt/**` (source and tests), `service/fluxnode/carry-on/tests/resume-carry-on.test.ts`, `programs/automation-studio/api/tests/answer-first-run-task-flow.test.ts`.

**Must not touch:** other `service/fluxnode/**` files, `programs/_shared/**`, `framework/environments/**`, `runtime/llm/**`, `public/index.ts`, versions, baselines, git (never run mutating git), working docs other than your report.

**Context:** downstream `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/phase-b/b14-resume-carry-on.md`, lines 95-110 and 165-195.

**Rules:** file tools only for writes (no shell redirects, no `sed -i`). Both repositories are public: write no exploit steps or descriptions of past weaknesses. Never raise a timeout or add a cap as a fix.

**Acceptance (quote each command and its output):**
- `npx vitest run src/framework/automation-service/service/answer-first src/framework/automation-service/service/fluxnode/carry-on src/programs/automation-studio/api/tests/answer-first-run-task-flow.test.ts` in `packages/fluxiq` -> all pass, no `it.fails` left in the carry-on test;
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` -> no errors in your files (others work in parallel; list errors outside yours, do not fix);
- `node scripts/structure-audit.mjs` at the Core root -> no new violation in your files.

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/phase-b2/c3-carry-on-defects.md`: the cause as you confirmed it, the change, commands and output. End with the return contract.
