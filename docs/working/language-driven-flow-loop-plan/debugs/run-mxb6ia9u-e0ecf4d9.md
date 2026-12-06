# Live Haiku Debug Report — `run-mxb6ia9u-e0ecf4d9`

- **Scenario / Task:** `job-board` / `job-board-save-halvard-week`
- **Model / Cap:** `claude-haiku-5-5` / `$0.25` (stopped early by lead at `$0.088302`, 94 steps, Attempt 1)
- **Run Folder:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-05\run-mxb6ia9u-e0ecf4d9`
- **Verdict:** Stopped early after catching a real Core bug where unprompted `core.loop_decision` calls were accepted as `carried_out` 4 times in a row (`0082`–`0088`).

## What Worked
1. First 8 live steps (`0002`–`0016`) executed cleanly with zero errors (`web.action.succeeded`), applying the Halvard Systems search and Last 7 days filter, saving jobs, and reading the list (`0018`).
2. Double-act guard caught a duplicate save cleanly (`0057`: `attempt.act_already_done`).
3. Haiku accurately distinguished `Halvard Systems` from `Halvard Labs` and `Oakridge Freight`, noticed its accidental unsave of `Product Designer` at step 16, and navigated to `/myjobs` to reconcile.

## Root Cause Found (Core)
- **Unprompted `core.loop_decision` calls accepted forever (`packages/fluxiq/src/runtime/llm/decision-handlers/model-decision.ts` + `repeat-guard/loop-detection/attempt-record.ts`):**
  - Because `core.loop_decision` remains in the fixed tool list for prompt caching (`t1153`), Haiku called `core.loop_decision` voluntarily (`decision: "change_approach"`) as a planning scratchpad after no loop check was standing (`0082`, `0084`, `0086`, `0088`, and earlier `0066`–`0071`).
  - `model-decision.ts` fell back from `context.loops.standing()` (`undefined`) to stale `context.loops.record.lastNoted` (never cleared after a decision), accepted every unprompted call with `ok: true, code: "core.loop_decision.carried_out"`, emitted fake `change_approach on exact_repeat x2` step folders, and reset `unusableInARow = 0`.
- **Secondary note (`0063`):** Haiku guessed `ensureState: { via: "class", gains: ["css-0vrh7qz"], loses: [] }` on an unobserved control; Core rightly refused with `candidate.toggle_state_unobserved`.

## Fix Applied
- Added `awaitingDecision: boolean` on `AutomationStudioLlmLoopAttemptRecord` (set `true` on `noted()`, cleared `false` on `decided()`).
- In `automationStudioLlmEvidenceHandleLoopDecision`, when no loop decision is pending (`!standing && !record.awaitingDecision`), `change_approach` and `continue` are refused with `core.loop_decision.not_requested` instead of being accepted as `carried_out`.
