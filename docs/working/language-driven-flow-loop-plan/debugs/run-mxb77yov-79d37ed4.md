# Live Haiku Debug Report — `run-mxb77yov-79d37ed4`

- **Scenario / Task:** `job-board` / `job-board-save-halvard-week`
- **Model / Cap:** `claude-haiku-5-5` / `$0.25` (stopped early by lead at `$0.086117`, 98 steps, Attempt 1)
- **Run Folder:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-05\run-mxb77yov-79d37ed4`
- **Verdict:** Verified Core `core.loop_decision.not_requested` (`fluxiq@0.84.8`) fix live twice; stopped early once Haiku began cycling on a toggle-state refusal (`0085`–`0091`).

## What Worked (Fix Verified Live)
1. **Unprompted `core.loop_decision` fix (`b4a914674`, `fluxiq@0.84.8`) verified live twice:**
   - Step `0048`: Haiku called `core.loop_decision` (`change_approach`) with no loop check awaiting -> Core refused it (`core.loop_decision.not_requested`, no fake `loop_decision` folder created) -> step `0049` immediately pivoted to `core.run_node` (`0050 web.action.succeeded`).
   - Step `0071`: Haiku again called `core.loop_decision` right after answering `0069-0070` -> Core refused it -> steps `0072`–`0075` immediately executed `web.action.succeeded` and `web.inspect.succeeded`.
   - Zero 4x consecutive `core.loop_decision` stalls and zero watch alerts across 98 steps.
2. `0085` (`candidate.toggle_state_required`) accurately returned both observed toggle signatures (`gains: ["css-0vrh7qz"]` vs `loses: ["css-0vrh7qz"]`).

## Minor Model Observations
- Step `0080`: Haiku hallucinated a non-existent `web.output.dom-capture_snapshot` node (`llm.provider_output_invalid`); Core rejected it cleanly and Haiku recovered on `0082`.
- After `0085`, Haiku repeated a refused click (`0087`, `0090`) instead of applying the observed `ensureState` signature, so the run was stopped at `$0.086`.
