# Debug Report: `run-mxb4pav6-e7155a94` (`everything-store-kettle-to-cart`, Haiku live re-test, stopped at `$0.09`)

- **Date:** 2026-12-06
- **Task:** `everything-store / everything-store-kettle-to-cart`
- **Model:** `claude-haiku-5-5` (`--llm-max-cost-usd 0.25`)
- **Total billed:** `~$0.097` (stopped early by lead supervisor via `pnpm.cmd lab stop default` after Attempt 1 succeeded on step 25 for `~$0.025`, then offline simulation repeated `missing_transition at parameters.ensureState` 5 times)
- **Outcome:** Stopped intentionally to fix the `ensureState: null` offline-canonicalization mismatch before spending more tokens (`fix-shared-problem-before-more-runs`).

## Fixes Verified Live

1. **WebExt `webPressErrorLayer` (`2279080db`):** Worked 2 for 2! Haiku handled the `"Save for later"` transient failure (`"Try again"`) cleanly on the first try and passed Judge `0026` in 25 steps (`~$0.025`).

## Root Cause Exposed by Audit

1. **Offline simulation step 4 (`dom-click`) failed `missing_transition at parameters.ensureState` (`0030`, `0039`, `0049`, `0065`, `0080`):**
   - During exploration (`step 0008`), Haiku passed `"ensureState": null` in `web.output.dom-click` parameters.
   - The live gateway stripped `null` (an absent toggle signature) before recording the command in the trace, whereas `webNodeFlowParameters` kept `ensureState: null` in the saved step's `ranWith.parameters`.
   - During offline simulation, `webTraceStateCanonicalKey` (`domain/src/runtime/offline-reads/state-domain/canonical-operation.ts:79`) did not strip `ensureState: null`, causing step 4 to fail `missing_transition at parameters.ensureState` on every round.

## What Changes Next

1. Omit `ensureState: null` in `webNodeFlowParameters` (`domain/src/runtime/llm-evidence/node-run/node-call.ts`) and treat `parameters.ensureState === null` as absent in `canonical-operation.ts`, add regression tests, rebuild `domain` + `host:build`, and re-run `everything-store-kettle-to-cart` live on Haiku (`$0.25` cap) to verify Attempt 1 + offline simulation + Attempts 2–4 deterministic 0-call replays all pass.
