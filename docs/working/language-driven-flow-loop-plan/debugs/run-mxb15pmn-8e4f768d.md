# Debug Report: `run-mxb15pmn-8e4f768d` (`everything-store-kettle-to-cart`, Haiku live test)

- **Date:** 2026-12-05
- **Task:** `everything-store / everything-store-kettle-to-cart`
- **Model:** `claude-haiku-5-5` (`--llm-max-cost-usd 0.25`)
- **Total billed:** `$0.0906` (Attempt 1: 38 calls — 1 chat, 5 judge, 32 decisions; 211 s; 71% cache hit; 0 decider provider-format errors; 14-node saved Flow)
- **Outcome:** `wrong` (`final_state, change`): `records` and `shown` matched the expected 2 cart rows (`Tidewell Electric Kettle ... Sage Green`, qty 2, `$44.99`; `Brightaisle Basics AA Alkaline Batteries, 48 Count`, qty 1, `$17.49`), but the Ridgeline phone case was never moved to Save for later on the live site (`site.json` recorded `"save for later failed L2"`).

## Fixes Verified Live

1. **Flattened non-colliding `tool_call` input properties (`fluxiq 0.84.5`, `decision-tools.ts`):** **0 / 32 decider `llm.provider_output_invalid`** across the entire run.
2. **All-round cart manipulation worked cleanly:** Haiku searched `"Tidewell electric kettle"`, selected `Sage Green` (`1.7 L`), added it to cart, increased quantity to 2, extracted the cart list, and formatted the exact output table (`item`, `quantity`, `price`).

## Root Causes Exposed by Audit

1. **WebExt `webPressSettled` returned immediately while page showed `LOADING busy progressbar "Updating"` (`0014` -> `0016`):**
   - When `step7.save_case` clicked `t1098` (`Save for later`), the site displayed an async busy overlay (`LOADING busy progressbar "Updating"`, `t1238 layer covers 9`).
   - Because the spinner DOM element changed the page (`!unchanged(after)`), `webPressSettled` (`domain/src/runtime/llm-evidence/node-run/press-effect/settled.ts`) exited in `0 ms` without waiting for `loading.busy` / `loading.pendingNavigation` to clear.
   - As a result, `step7.save_case` returned `status: "succeeded"` and Core's act record marked `"Save for later: Ridgeline Slim Case..."` as `state: "landed"` **before** the async request failed with `t1264 p "Something went wrong. We could not save this item."` + `t1265 clickable "Try again"` (`0016`).
   - When Haiku correctly noticed the error in `0016` and tried to retry in `0017`/`0018`, Core permanently blocked it with `attempt.act_already_done` ("Count it as done and carry on with what is left"), causing Haiku to hide the case via `core.set_result_processing` instead of retrying `"Try again"`.
2. **`core.loop_decision` did not supersede `core.repeat_check` (`0056`–`0061`):**
   - `packages/fluxiq/src/runtime/llm/decision-handlers/model-decision.ts:153` supersedes `core.loop_check`, but not `core.repeat_check`, causing Haiku to call `core.loop_decision` repeatedly after `change_approach`.
3. **Judge missing `summary` fallback from preceding text (`0040-judge`, wasted `$0.0043`):**
   - `packages/fluxiq/src/runtime/llm/anthropic/provider.ts:268` (`parseJudgeAnswer`) did not apply `fallbackSummaryFromText(call.precedingText)` when the judge put its explanation in assistant text and omitted `summary` from the tool call.
4. **Offline simulation failed step 1 with `output_dispatch.rejected` (`0071-flow-web.output.browser-navigate` -> `simulation: "inconclusive"`):**
   - `packages/fluxiq/src/framework/automation-service/service/recorded-trace-session/lifecycle.ts:32` did not scope `ClientGatewayRuntimeTransport.actingFor({ sessionId: session.sessionId }, ...)` around the virtual trace session. Under an authenticated FluxNode run, the outer `ACTING` AsyncLocalStorage still held the live browser's `sessionId` and `operatorUserId`, so `ClientGatewayRuntimeTransport.selectSession` rejected the virtual trace session on every offline simulation.

## What Changes Next

1. Fix `webPressSettled` in `domain/src/runtime/llm-evidence/node-run/press-effect/settled.ts` to wait out new `loading.busy` / `loading.pendingNavigation` before declaring a press settled.
2. Fix Core Bugs A (`model-decision.ts` supersede `core.repeat_check`), B (`provider.ts` `parseJudgeAnswer` summary fallback), D (refuse `complete` when declared `caller.inputs` are unbound in kept steps/processing), E (`movedNote` wording), and F (`recorded-trace-session/lifecycle.ts` `ClientGatewayRuntimeTransport.actingFor({ sessionId: session.sessionId })`).
3. Re-run `everything-store-kettle-to-cart` live on Haiku (`$0.25` cap) and verify Attempt 1 passes (`final_state, change` + `simulation: "pass"`) and Attempts 2–4 replay deterministically with 0 model calls.
