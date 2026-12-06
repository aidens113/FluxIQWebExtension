# Debug Report: `run-mxb56k01-03c5b3bd` (`everything-store-kettle-to-cart`, Haiku live test — Attempt 1 PASSED!)

- **Date:** 2026-12-06
- **Task:** `everything-store / everything-store-kettle-to-cart`
- **Model:** `claude-haiku-5-5` (`--llm-max-cost-usd 0.25`)
- **Total billed:** Attempt 1 `~$0.05` (**PASSED all oracle checks: `records`, `shown`, `final_state`, `change`!**); Attempt 2 stopped at `~$0.062` by lead supervisor after repairing an unresolved `extract` step from Attempt 1 (`fix-shared-problem-before-more-runs`).
- **Outcome:** **Attempt 1 PASSED 100% on Haiku** (first full Attempt 1 pass on `everything-store`!), exposing one clean WebExt shorthand-parameter assembly mismatch on `web.output.dom-extract` that prevented Attempt 1's draft from assembling for offline simulation and Attempt 2's 0-call replay.

## Fixes Verified Live

1. **WebExt `webPressErrorLayer` (`2279080db`):** Worked **3 for 3**! Step `0028` (`Save for later`) reported `no_effect` naming `"Try again"`, step `0030` clicked `"Try again"` and succeeded, moving the phone case to Saved for later.
2. **All Attempt 1 oracle assertions passed:** Sage Green 1.7 L kettle at quantity 2 (`$44.99`), Brightaisle AA Batteries at quantity 1 (`$17.49`), phone case moved to Saved for later, exact cart table returned and confirmed by Judge `0050`.

## Root Cause Exposed by Audit

1. **Draft assembly refused `web.output.dom-extract` shorthand `extract: "text"` (`step 0012` -> `0051`):**
   - On step `0012`, Haiku called `web.output.dom-extract` with `parameters: { target: { handle: "t848" }, extract: "text" }`.
   - Live execution silently defaulted to `{ mode: "text" }` and returned `web.inspect.succeeded`, leaving the raw string `extract: "text"` in the saved draft step.
   - At draft assembly (`step 0051`), `extractReadSchema` (`type: "object", required: ["mode"]`) rejected `extract: "text"` with `bootstrap.handle_unresolved at plan.subflows.0.nodes.5.parameters.extract`, so the Flow was kept as un-assembled steps only and Attempt 2 had to enter a repair loop instead of replaying deterministically with 0 model calls.

## What Changes Next

1. Normalize `extract: "text" | "value" | "html"` to `{ mode }` (and strip `ensureState: null`) in `domain/src/runtime/llm-evidence/node-run/handle-shape/with-handle-shape.ts` before resolution, live dispatch, trace recording, and Flow saving, with unit tests.
2. Re-run `everything-store-kettle-to-cart` live on Haiku (`$0.25` cap) and verify Attempt 1 passes + offline simulation passes + Attempts 2–4 replay deterministically with 0 model calls.
