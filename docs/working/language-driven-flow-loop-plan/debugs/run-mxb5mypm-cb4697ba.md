# Debug Report: `run-mxb5mypm-cb4697ba` (`everything-store-kettle-to-cart`, Haiku live test — Attempt 1 PASSED + 13/13 Offline Simulation PASSED!)

- **Date:** 2026-12-06
- **Task:** `everything-store / everything-store-kettle-to-cart`
- **Model:** `claude-haiku-5-5` (`--llm-max-cost-usd 0.25`)
- **Total billed:** Attempt 1 `~$0.039` (**PASSED all oracle checks + 13/13 offline simulation steps succeeded!**); Attempt 2 replayed deterministically (`0` decision calls for 10 steps) before Judge `0061` flagged 4 kettles in the same-workspace cart, then stopped cleanly at `$0.043` during Attempt 2 repair.
- **Outcome:** **Attempt 1 PASSED 100% + Offline Simulation PASSED 13/13 steps** (first full live + offline-simulation pass on `everything-store` on Haiku!).

## Fixes Verified Live

1. **Core `offline-engine/world.ts` `datasetCaptureReader` (`fluxiq 0.84.7`) + `recorded-trace-session/lifecycle.ts` `actingFor` (`fluxiq 0.84.6`):** All 13 steps of the offline simulation (`0037`–`0049`) ran and **succeeded**, including `0049 web.output.dom-extract_list succeeded` in `44 ms`!
2. **WebExt `with-handle-shape.ts` (`95bf5ac76`) + `node-call.ts` (`4d289f6c4`) + `error-layer.ts` (`2279080db`) + `settled.ts` (`c5ab8da29`):** Zero assembly errors, zero `missing_transition` errors, zero decider format errors on Attempt 1, and clean `flow.png`/`flow.svg` generation (`13` nodes).
3. **Attempt 2 deterministic replay:** Attempt 2 executed steps `0050`–`0059` directly from the saved Flow with `0` decision model calls.

## Findings Exposed by Audit (Even on a Passing Attempt 1)

1. **Judge `0034` emitted extra top-level keys (`llm.provider_output_invalid`, `$0.0045`):**
   - `0034-judge` put `stillAchievable`, `deterministicRecoveryPossible`, `explorationNeeded`, and `patchNeeded` at the top level instead of nested under `diagnosis`; Core recovered cleanly on `0036-judge` (`$0.0043`).
2. **Attempt 1 exploratory detour saved into Flow (`L3` kettle Save for later -> Try again -> Move to cart):**
   - Haiku initially clicked `Save for later` on the wrong row (the kettle, `L3`), retried it, then saved the phone case (`L2`) and moved the kettle back to cart. Leaving those detour steps in the saved Flow caused Attempt 2 step `0058` (`Try again`) to hit `web.target.not_found`, and replaying `Add to Cart qty 2` on the unreset same-workspace cart raised kettle quantity from 2 to 4.
3. **Attempt 2 repair hit `attempt.act_row_unclear` (`0074`, `0092`) when trying to adjust kettle quantity down from 4 to 2** on the cart page.

## What Changes Next

1. Run `company-website / company-website-gas-engineers` and `job-board / job-board-save-halvard-week` live on Haiku (`$0.25` cap each, watched live) to verify 4/4 deterministic 0-call replays across multiple Web Extension scenarios before proceeding to the `defineEnvironment` migration.
