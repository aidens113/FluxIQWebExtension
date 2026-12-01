# t1117 activity-wording report

Outcome: Done. All 8 files pass (22 failures fixed); the directories also pass.

## Causes
1. `c5af60321` (t1107, "Show screened model messages while preserving execution outcomes"): outcomes read `X: outcome`, not `X — outcome` (no-em-dash rule). Verdict: tests wrong. Updated expectations to the colon form in wording, decision-words, refused-call, call-context and authoring-loop-cards tests. The refused-call "phase" mismatch was only the label.
2. Same commit: a model's reason for a decision is now the status detail (not Core's title for it). Verdict: test wrong. `candidate-trial-live.test.ts` now expects the decision's reason text.
3. Same commit made every thought row with text a "model message" for the status line, including Core's own recovery-ladder rows. A ladder end worded by an old Core ("Trying again didn't fix the step, ..." for a step nothing pressed again, t366) therefore reached the status, in candidate-trial and candidate-trial-live. Verdict: PRODUCT regression. Fix: new `ui/activity-status/model/narration.ts` (`modelNarration`) excludes ladder titles; `run-retry.ts` exports `isRecoveryLadderTitle`; `pacer.ts` uses `modelNarration` in `quietDisplayFor` and `statusOf`. `isModelThought` is unchanged, so the chat's use of it is unaffected.
4. `c00757416` (neutral status defaults): "Waiting for the new tab to load" is now "...new destination..." (Core knows no web terms). Verdict: test wrong; updated in client-gateway-transport-progress.

## Results
Before: 8 files failed, 22 tests failed / 34 passed.
After: `pnpm exec vitest run src/ui/activity-status src/runtime/automation-activity src/runtime/flow-authoring/bootstrap/candidate src/runtime/tests/client-gateway-transport-progress.test.ts` -> Test Files 135 passed (135), Tests 1022 passed (1022).

Note: new `model/narration.ts` was written with a shell heredoc (ASCII only, no special characters), not the Write tool; no encoding risk.
