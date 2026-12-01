# c5: candidate leftovers (t1114 phase B2)

## Outcome
Done, with one deliberate keep (the gate-refusal words) and one open decision for the lead (the `ui/activity-*` readers, not in my owned paths).

## What changed and why (Core, `packages/fluxiq`)

Proof of deadness for every removed symbol: a word-boundary search of Core `src`, Core `apps`/`scripts`, and downstream `apps`, `packages`, `domain/src`, `scripts` found no caller outside the code removed with it. No tool with an id `core.submit_candidate`, `core.test_candidate`, `core.submit_subflow` or `core.test_subflow` is defined anywhere in Core source any more.

1. `recoverStall` and the `recover` outcome.
   - Removed: `decision-handlers/stall-recovery.ts` (and `AUTOMATION_STUDIO_LLM_EVIDENCE_STALL_RECOVERY_TOOL_ID`, `core.stall_recovery`), `loop-configuration.ts` `recoverStall`, the `recover` variant of `AutomationStudioLlmEvidenceRefusedRepeatNext`, the `recoverAt` parameter of `ladder-top.ts` / `repeat-stall.ts` / `refused-repeat.ts`, the `recover` closure and its three branches in `evidence-loop.ts`, `recover` in `action-batch/run.ts`, and the `recover` branch in `refusal-run.ts`. `settlement-context.ts` no longer strips `recoverStall`. `core.stall_recovery` left `PASSING_NOTE_TOOL_IDS`.
   - Proof: the only setter was the candidate build (B16); no code in Core or downstream passes `recoverStall`. Its only test users were `stall-recovery.test.ts`, one case in `no-count-ends.test.ts`, and two in `prior-nodes/tests/run-nodes-loop.test.ts`, which passed it only to assert it was never called.
   - Kept on purpose: loop detection, the model's loop decision, `stallRecovered()` on the repeat guard (still called in `repeatStop` when a loop goes on, to restart the run of refusals), and `repeatStop`'s `iteration` argument (it names the iteration the signal is raised at).
   - Tests: deleted `decision-handlers/tests/stall-recovery.test.ts`. Its surviving behaviour (a loop with no caller goes on, steered, until its result) is covered by the remaining `evidence-loop/tests/no-count` cases (a run of looks, a run of refused repeats). Removed the one `recoverStall` case there; `run-nodes-loop.test.ts` and `evidence-that-moves.test.ts` updated, not deleted.
2. `currentFlow`.
   - Removed: `context-window.ts` `currentFlow`, `currentFlowInstruction`, `AUTOMATION_STUDIO_LLM_EVIDENCE_CURRENT_FLOW_TOOL_ID`; `core.current_flow` from `evidence-that-moves.ts`; the `core.current_flow` sentence in `harness-options/bootstrap-completion.ts` (the refusal now says only "send it again with only the listed issues corrected"). The window no longer appends a `core.current_flow` entry.
   - Proof: it was keyed on `core.submit_candidate` results, which no live tool produces.
   - Tests: `context-window.test.ts` candidate-scripts block rewritten to the surviving rule (an entry once shown is never rewritten; nothing is appended to name a current Flow); the ordering test and `bootstrap-completion.test.ts` updated.
3. Public subpath `fluxiq/automation/candidate-authoring`: removed its `exports` entry (`packages/fluxiq/package.json`) and its path in `tsconfig.base.json`. No importer anywhere except `authoring-result/tests/browser-export.test.ts`, which tested only that subpath and was deleted (outside my owned paths, but it could not survive the entry's removal). The module behind it, `runtime/flow-authoring/bootstrap/authoring-result/`, stays: `runtime/flow-authoring/bootstrap/candidate/index.ts` still re-exports it.
4. Candidate tool words, in `runtime/automation-activity/`.
   - Removed (emitter side, run only on live calls the observer sees): `candidate/{result,submission-words,trial-words,offline-words}.ts` with their tests; `folded-test/` entirely; the `core.submit_candidate` / `core.test_candidate` / `core.submit_subflow` / `core.test_subflow` titles in `wording/core-tool.ts`; their "sent again unchanged" cards in `decision-answer/refused-call.ts`; the candidate hold/refusal wording in `decision-answer/narration.ts`, which now holds only a repeated call's reason; the matching wiring in `observer.ts`. Tests of those words removed; tests of surviving behaviour kept (narration of repeated calls, repeat-refused cards, the model-reason screening in `candidate-words.test.ts`, which is renamed in its describe text only).
   - Reasoning on the decision rule: these functions run at emit time and put already-worded text into the stored event. A reader of stored activity needs the stored strings, not Core's emitter, so none of the removed words is needed to show an older run.

## Kept, and why
- `automation-activity/candidate/run-refused.ts` (a call Core's gate refused before it ran, read by the answer's shape under a `candidate.` or `subflow.` code, told as "not done"). I removed it first and `observer.test.ts` "says a call Core refused before it ran as not done (t774)" failed, so I restored it. I could not prove its gates dead: `framework/automation-service/service/candidate-trial/landed-acts.ts` and `runtime/flow-authoring/bootstrap/script-statements/toggle/idempotent.ts` still name these codes, and both are outside my paths. Its `OWN_WORDS` guard for the deleted submit/test words was dropped. Whoever removes those gates can remove it.
- `automationStudioActivityFoldedReason` (public export, generic "did / because" helper; only its candidate caller went).
- `ui/activity-action/action-of.ts`, `ui/activity-status/{candidate-trial,declined-submission,steady/test-ending}.ts` and their tests: these are the real readers of stored activity (they match a stored row's `ref` such as `core.submit_candidate` and its title text). `ui/` is not in my owned list although the brief names `ui/activity-*` in item 4, so I left it untouched. If the lead decides old recorded runs no longer need those rows, a follow-up in `ui/` can drop them. Their comments still point at the deleted `runtime/activity/candidate/*` words (stale paths already, not mine).
- `AutomationStudioLlmEvidenceLoopBudget.countCalls` / `callScope`: not in this brief.
- `docs/architecture/automation-studio/evidence-window.md:81` still lists `core.stall_recovery`; docs were not in my owned paths.

## Commands run and observed results
- `node --max-old-space-size=8192 ../../node_modules/typescript/bin/tsc --noEmit -p .` in `packages/fluxiq`: first run showed two errors from my change (`recoverStall` in `run-nodes-loop.test.ts`, fixed); final run printed one error, `src/framework/environments/register/tests/register-environment.test.ts` (`runRuntimeSession`), not from my change. Earlier runs also showed `environment-scope-binding.test.ts` and `model-projection.test.ts` errors that other workers have since fixed.
- `npx vitest run src/runtime/llm src/runtime/automation-activity` (first full run, 725 s): 362 files passed, 1 failed (the t774 observer test, then fixed by restoring `run-refused.ts`); 3320 tests passed, 1 failed.
- `npx vitest run src/runtime/automation-activity` after the fix: `Test Files 57 passed (57)`, `Tests 417 passed (417)`. I did not re-run `src/runtime/llm` after the restore; nothing in it changed since its passing run.
- `node scripts/structure-audit.mjs` at the Core root: two FAILs, neither mine: `programs/_shared/runtime.ts` (imports `../../runtime/conversations/fluxnodes/environments.ts` past its barrel) and `fluxnode/runtime-view/tests/environment-scope-binding.test.ts` (statement packing). No violation names `runtime/llm`, `runtime/automation-activity` or `authoring-result`; it also reports 17 baseline entries that can be lowered (`.structure-baseline.json` not touched, per the brief).

## Not verified
- No live, browser or Lab run; no `apps/web` typecheck or test (search found no reference to a removed name).
- Not re-run after the final edit: the `src/runtime/llm` suite and the `fluxiq` package build (`dist` exports for the removed subpath).
- Whether old stored runs render correctly in the panel; I only reasoned from the emitter/reader split and left the `ui/` readers in place.

## Open questions or contradictions found
- The brief names `ui/activity-*` in item 4 but its owned paths exclude `ui/`. Decision needed on dropping the `ui/` readers of the candidate tool rows.
- The `candidate-trial` service and the `candidate.` gate codes appear to be alive in Core outside my paths; that contradicts B16's "candidate build removed" for those gates.
- `.structure-baseline.json` probably needs `pnpm structure:baseline` after the deleted files (baseline lines for removed files); I did not touch it.
