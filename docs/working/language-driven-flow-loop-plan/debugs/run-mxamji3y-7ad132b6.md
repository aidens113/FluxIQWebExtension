# Debug Report: `run-mxamji3y-7ad132b6` (eldorado-osrs-mining, Haiku live run #10)

- **Date:** 2026-12-05
- **Task:** `packages/test-runner/real-site-tasks/eldorado-osrs-mining.json` (`https://www.eldorado.gg/`, read-only)
- **Model:** `claude-haiku-5-5` (`--llm-max-cost-usd 0.25`)
- **Total billed:** `$0.2476` across 4 attempts (`buildsOverCeiling: 0`, `alerts: 0`)
  - Attempt 1: `$0.1975` (40 calls: 1 chat, 38 decide, 1 judge; 407.9 s; 199 rows across 10 pages; cache hit 54% — 1,456,420 read / 77,791 written)
  - Attempt 2: `$0.0467` (13 calls; 73.5 s; saved 6-node Flow `flow.26d19f01-a225-4836-a8b9-c0cac876dd15`; cache hit 50%)
  - Attempt 3: `$0.0034` (1 call; 122.8 s; continuation held; saved-Flow replay executed `browser-navigate`, `dom-click`, `browser-navigate`, `dom-type`, `merge`, `repeat`, and `dom-extract_list` with 0 model calls; cache hit 41%)
  - Attempt 4: `$0.0000` (0 calls; 145.2 s; continuation held; saved-Flow replay executed the same 6 steps including `dom-extract_list` with 0 model calls)

## Fixes Verified Live

1. **Saved-Flow `web.output.dom-extract_list` authorized (`fluxiq 0.84.3`, `flow-run.ts`):** Both Attempt 3 (`0140`) and Attempt 4 (`0153`) executed `web.output.dom-extract_list` inside `flow-run` with 0 model calls and succeeded (`capture.not_authorized` eliminated).
2. **Continuing Judge fenced/raw JSON accepted on call 1 (`fluxiq 0.84.3`, `messages.ts`):** Step `0102-judge` succeeded on its very first call (`$0.0611`, zero `tool_call_missing` retries) and accurately caught that Attempt 1's regex matched `"mining"` rather than `mining lvl > 30`.
3. **Clean stored column labels (`stored-label.ts` / `generated-label.ts`):** Chat output table headers rendered cleanly as `URL | Title | Seller | Rating | Price | Delivery`.

## Root Causes Exposed by Model-Visibility Audit

1. **9 wasted Haiku calls (`$0.031`) on `llm.provider_output_invalid` (`decision-from-tool-call.ts`):**
   - `0029` included `summary` both at top-level and inside `input`; `decision-from-tool-call.ts:52` only stripped `input.summary` when top-level `summary === undefined`, so strict validation rejected `response.decision.input.summary`.
   - `0003`, `0031`, and sibling failures occurred when Anthropic Haiku emitted `input` as a string containing `{"node":...}, "summary":"...", "act":"a1"}` (leaking sibling tool fields after the inner JSON object's closing brace). Strict `JSON.parse('{"input":' + trimmed)` recovers the exact `{ input, summary, ... }` structure cleanly.
2. **Attempt 1's 10-page Flow discarded at save time (`0104`: `record_output.replace_in_repeat`, causing `first_saved_nothing`):**
   - Haiku ran `extract_list` on page 1 with `recordOutput.writeMode: "replace"` (`0023`), then used `amend_draft` (`0051`) to wrap steps 8–10 into a 10-page `repeat` loop.
   - `amend_draft` has no verb to change `recordOutput.writeMode` on an already-recorded exploration step, so `assembleAutomationStudioFlowDraftPlan` copied `writeMode: "replace"` into the loop body and `record-replace-in-repeat.ts` refused the draft at save time (`0104`).
   - **Fix:** Normalize `recordOutput.writeMode: "replace"` to `"append"` for nodes inside a loop body when assembling from a draft in `assemble-draft.ts` (while keeping `record-replace-in-repeat.ts` strict for hand-authored scripts/JSON plans).
3. **Attempt 3/4 replay `web.output.dom-next_page` stopped on `core.step.effect_not_seen` (`0141`, `0154`):**
   - Observed after Attempt 2's saved 6-node Flow (repaired under low remaining budget after Attempt 1's draft was discarded by cause 2). With causes 1 and 2 fixed, Attempt 1 saves its proven 10-page Flow cleanly.
