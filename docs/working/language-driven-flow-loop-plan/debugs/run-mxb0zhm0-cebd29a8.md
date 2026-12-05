# Debug Report: `run-mxb0zhm0-cebd29a8` (`company-website-gas-engineers`, Haiku live re-test)

- **Date:** 2026-12-05
- **Task:** `company-website / company-website-gas-engineers`
- **Model:** `claude-haiku-5-5` (`--llm-max-cost-usd 0.25`)
- **Total billed:** `$0.0348` (Attempt 1: 17 calls — 1 chat, 15 decisions, 1 judge; 96 s; 64% cache hit; 0 provider-format errors; 7-node saved Flow)
- **Outcome:** `wrong` (`records, not_shown`): 6 of 8 qualifying engineers captured and shown (`Tomasz Wierzbicki`, `Priya Anand`, `James Whitlock`, `Grace Lindqvist`, `Owen Castellane`, `Farah Qureshi`); missing the final 2 Hollins Cross engineers (`Ruth Abernethy`, `Stefan Novak`) on the unclicked final `"Show more people"` batch (24 of 26 people captured).

## Fixes Verified Live

1. **Flattened non-colliding `tool_call` input properties (`fluxiq 0.84.5`, `decision-tools.ts`):** **0 / 15 `llm.provider_output_invalid`** (down from 44% on `job-board` and repeated failures on the earlier `company-website` run).
2. **Cost & loop drop:** Completed Attempt 1 in 17 calls / `$0.0348` / 96 s (down from `$0.118+` stuck loop before), capturing both Eastmoor (`Tomasz Wierzbicki` included) and Hollins Cross in one unified dataset with clean columns (`name`, `role`, `branch`, `gasSafeId`).

## Root Causes Exposed by Audit

1. **Stopped 1 `"Show more people"` click short (24 of 26 people):**
   - `dom-next_page` ran twice (`8 -> 16 -> 24` cards), then Haiku called `core.set_result_processing` twice (`0027`, `0029`) to refine field names, triggering `steer near_repeat x2` (`0031`). Haiku chose `finish_with_best` (`0032`) instead of paging the last 2 people (`24 -> 26`), even though `"Show more people"` was still present on the page.
2. **Continuing Haiku Judge (`0034-judge`) accepted an incomplete 24/26 capture:**
   - The judge explicitly noted `"The page showed 26 people under 'Everyone'; the capture covered 24 cards"`, yet still returned `answersRequest: "yes"` instead of refusing for the missing 2 unloaded people.
3. **Offline simulation `inconclusive` (`0035-flow-web.output.browser-navigate`):**
   - Root cause confirmed: `packages/fluxiq/src/framework/automation-service/service/recorded-trace-session/lifecycle.ts` ran the virtual trace session without `ClientGatewayRuntimeTransport.actingFor({ sessionId: session.sessionId }, ...)`, so the outer FluxNode `ACTING` scope (bound to the live browser's `sessionId` and `operatorUserId`) caused `ClientGatewayRuntimeTransport.selectSession` to reject the virtual trace session with `output_dispatch.rejected` on step 1.

## What Changes Next

1. Audit and run `everything-store / everything-store-kettle-to-cart` live on Haiku (`$0.25` cap) to finish the 3-scenario Web Extension diagnostic sweep before landing the next Core fix batch (including `model-decision.ts` superseding `core.repeat_check` found in `run-mxb0p628-cc480257`, unused-declared-input completion gating, and judge completeness check when a visible `"Show more"` / total count exceeds captured rows).
