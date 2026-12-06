# Diagnostic Report: `run-mxbjmzhw-cb1350ef` (`amazon-search-products`)

## Outcome

- **Task:** `amazon-search-products` (`https://www.amazon.com/`, read-only)
- **Provider / Model / Cap:** `anthropic` / `claude-haiku-5-5` / `$0.25` max cost / `2` attempts
- **Instance:** `real-amazon` (`FLUXIQ_LAB_INSTANCE=real-amazon`)
- **Verdict:** **`failed`** (`Attempt 1`: `budget_out` on path `explore`; `Attempt 2`: `budget_out` on path `run_flow_then_explore`; continuation proof `held: true`, `refused: []`)
- **CAPTCHA / Anti-bot Wall:** **None encountered.** Amazon.com loaded normally in both attempts (geolocated to `Deliver to Canada`, displaying prices in `CAD`, with `International Shopping Transition Alert` / `Choose your Amazon website` overlays).
- **Total Billed Estimate:** **`$0.24444812`** (`$0.19661923` Attempt 1 + `$0.04782890` Attempt 2; `buildsOverCeiling: 0`, under the `$0.25` cap).
- **Total Model Calls:** **23** (`Attempt 1`: 11 calls — 1 chat, 9 decide, 1 judge; `Attempt 2`: 12 calls — 12 decide, 0 chat, 0 judge).
- **Total Steps:** **59** (`0001`–`0025` in Attempt 1; `0026`–`0059` in Attempt 2).
- **Live Watcher Alerts:** **1** (`no_act_after_loop` at step 35: 8 decisions with no act since step 13, `$0.209282`).

---

## Artifact Paths

- **Steps Index:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-05\run-mxbjmzhw-cb1350ef\steps\index.md`
- **Review Summary:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-amazon\attempts\run-mxbjmzhw-cb1350ef\review.md`
- **Attempt Manifest:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-amazon\attempts\run-mxbjmzhw-cb1350ef\attempt.json`
- **Flow Charts (Attempt 1, 4 saved nodes):**
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-amazon\attempts\run-mxbjmzhw-cb1350ef\attempt-1\flow.png` (73,322 bytes)
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-amazon\attempts\run-mxbjmzhw-cb1350ef\attempt-1\flow.svg` (7,194 bytes)
- **Flow Charts (Attempt 2, 4 saved nodes):**
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-amazon\attempts\run-mxbjmzhw-cb1350ef\attempt-2\flow.png` (79,539 bytes)
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-amazon\attempts\run-mxbjmzhw-cb1350ef\attempt-2\flow.svg` (7,633 bytes)
- **`built-flow.json`:** **Not present** in the run's evidence directory (`real-attempt` did not emit `built-flow.json` on `budget_out`; the saved 4-node Flow `flow.57005ebb-49d0-430c-8d82-96d876980b63` — `1 NAVIGATE` → `2 ACT: TYPE` → `6 WAIT` → `7 READ * RESULT` — is verified in both `flow.png`/`flow.svg` pairs).
- **Watch Alerts:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-05\run-mxbjmzhw-cb1350ef\watch-alerts.ndjson` (also `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\real-amazon-17124\watch-alerts.ndjson`)

---

## Attempt Summary, Replay, & Offline Simulation

| Metric | Attempt 1 | Attempt 2 | Total |
| --- | --- | --- | --- |
| Status | `budget_out` | `budget_out` | `failed` |
| Path | `explore` | `run_flow_then_explore` | — |
| Model calls | 11 (1 chat, 9 decide, 1 judge) | 12 (12 decide, 0 chat, 0 judge) | 23 |
| Billed USD | `$0.19661923` | `$0.04782890` | `$0.24444812` |
| Duration | `518.7 s` | `281.9 s` | `800.6 s` (+prelude) |
| Prompt cache hit % | `47%` (`389,842 / 834,092`) | `41%` (`301,757 / 729,032`) | — |
| Saved Flow replay | N/A (explore) | Stopped at step 2 (`client_gateway.command_running`) | — |
| End-of-attempt offline replay | Steps 24–25: step 1 ok, step 2 **failed `redacted_input`** | Step 59: step 1 **failed `web.navigation.unexpected`** | Both failed |

### Per-Step Token & Cost Breakdown

| Step | Kind | Summary | Total In | Cache Hit | Cache Miss | Cache Write | Out | Cost USD |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0001 | chat | ok | 4,199 | 0 | 4,199 | 4,195 | 181 | $0.000615 |
| 0003 | decide | `dom-type` search | 52,922 | 12,304 | 40,618 | 13,824 | 276 | $0.004668 |
| 0005 | decide | `dom-extract_list` (`t1`) | 28,215 | 26,128 | 2,087 | 1,107 | 238 | $0.000617 |
| 0007 | decide | `dom-wait_for_text` | 30,843 | 27,235 | 3,608 | 2,415 | 267 | $0.000827 |
| 0009 | decide | `dom-wait_for_selector` | 31,795 | 29,650 | 2,145 | 506 | 238 | $0.000643 |
| 0012 | decide | `core.loop_decision` | 45,313 | 30,156 | 15,157 | 12,285 | 390 | $0.002319 |
| 0014 | decide | `dom-wait_for_text` `"results for"` | 44,650 | 42,441 | 2,209 | 90 | 227 | $0.000761 |
| 0016 | decide | `dom-extract_list` (`t2432`) | 86,552 | 42,531 | 44,021 | 409 | 378 | $0.005027 |
| **0018** | **decide** | **`set_result_processing`** | **120,876** | **42,940** | **77,936** | **1,369** | **318** | **$0.042081** |
| **0020** | **decide** | **`complete`** | **122,681** | **44,309** | **78,372** | **1,765** | **936** | **$0.043962** |
| **0021** | **judge** | **`judged_no` (4 vs 5 rows)** | **141,639** | **46,074** | **95,565** | **0** | **719** | **$0.051884** |
| **0023** | **decide** | **`complete` (last decision)** | **124,407** | **46,074** | **78,333** | **0** | **698** | **$0.043215** |
| 0031 | decide | `error llm.provider_output_invalid` | 58,321 | 12,304 | 46,017 | 13,756 | 197 | $0.005167 |
| 0033 | decide | `dom-wait_for_text` `"results for"` | 59,425 | 26,060 | 33,365 | 0 | 236 | $0.003715 |
| 0035 | decide | `error llm.provider_output_invalid` | 59,785 | 26,060 | 33,725 | 921 | 248 | $0.003780 |
| 0037 | decide | `dom-wait_for_text` (repeat_refused) | 60,595 | 26,981 | 33,614 | 0 | 224 | $0.003743 |
| 0040 | decide | `core.loop_decision` | 62,129 | 26,981 | 35,148 | 0 | 325 | $0.003947 |
| 0042 | decide | `error llm.provider_output_invalid` | 60,714 | 26,981 | 33,733 | 87 | 225 | $0.003758 |
| 0044 | decide | `dom-wait_for_text` (repeat_refused) | 60,748 | 27,068 | 33,680 | 0 | 226 | $0.003752 |
| 0046 | decide | `error llm.provider_output_invalid` | 61,446 | 27,068 | 34,378 | 0 | 219 | $0.003818 |
| 0048 | decide | `dom-wait_for_selector` (no target) | 61,479 | 27,068 | 34,411 | 0 | 227 | $0.003825 |
| 0050 | decide | `dom-wait_for_text` kettle (timeout) | 61,623 | 27,068 | 34,555 | 1,111 | 373 | $0.003940 |
| 0054 | decide | `error llm.provider_output_invalid` | 60,812 | 20,100 | 40,712 | 7,918 | 272 | $0.004606 |
| 0056 | decide | `error llm.provider_output_invalid` | 61,955 | 28,018 | 33,937 | 0 | 206 | $0.003777 |

---

## Root Causes & Defects Found

### 1. Catastrophic Cost Explosion ($0.1811 in 4 Calls = 74% of Budget) from Uncached `core.current_view` + `dom-extract_list` Bloat Triggering the 100k-Token 5× Long-Context Cliff (Steps 17–23, 31–56)

- **Mechanism (verified from `request.json` and `meta.json`):**
  1. In step 16, the model called `web.output.dom-extract_list` asking for ONLY `fields: { title: "title", price: "price" }`.
  2. Step 17 (`0017-tool-core.run_node/result.json`) returned **35 raw CSS-class columns** across 12 rows (`estimatedTokens: 18,466`, ~55.6 KB of JSON), including:
     - `asin-faceout-container`: full duplicated card text + ~2,500 characters of Global Recycled Standard legal certification prose per certified product;
     - TWO ~800-character raw Amazon `/sspa/click?...` tracking URLs per row (`a_a-link-normal_s-no-outline_url` and `a_a-link-normal_a-text-normal_s-line-clamp-3_url`), contradicting the prompt's statement that tracking attributes and long address parameters are omitted from display;
     - `certification-recipe`, `reviews-block`, `delivery-recipe`, `span_a-*`, etc.
  3. Core placed that entire 55.6 KB extracted payload **plus** the 90.6 KB Amazon search-results `pageView` into a single **146,204-char `core.current_view` block placed AFTER the final `cache_control: ephemeral` breakpoint** (`0018-decide/request.json`, `0020-decide/request.json`, `0021-judge/request.json`, `0023-decide/request.json`).
  4. Total input tokens jumped from **`86,552`** (step 16, `$0.005027`) to **`120,876`** (step 18, `$0.042081` — an **8.4× price jump**), **`122,681`** (step 20, `$0.043962`), **`141,639`** (step 21 judge, `$0.051884`), and **`124,407`** (step 23, `$0.043215`).
  5. Crossing the **100,000-token threshold** triggered Anthropic's **5× long-context pricing tier** (`~$0.50/M` uncached vs `~$0.10/M` base on `claude-haiku-5-5`) across **77k–95k uncached tokens on every single call**. Those 4 calls burned **`$0.1811`** (74% of the `$0.25` budget), leaving Attempt 1 with zero budget to fix the missing organic results after the judge's step 21 refusal.
- **Same cache placement bug in Attempt 2 (steps 31–56):** Even below 100k tokens, `core.current_view` (54,582 chars) and `core.flow_draft` (13,726 chars) sat AFTER the final `cache_control: ephemeral` marker, causing all 12 Attempt 2 decisions to re-pay full uncached input price on ~33,000 byte-for-byte identical tokens (`hitPercent: 41%`).

### 2. `dom-extract_list` Split Amazon Search Results by Ad Class Signature — Capturing Only 12 Sponsored Ads and Missing All ~36 Organic Products (Steps 16–17, 21)

- **Mechanism:** In step 16, the model targeted `extractList: { handle: "t2432" }`, which was the first search result card (a Sponsored card).
- Amazon's Sponsored cards carry `AdHolder` / `puis-sponsored-label-text` classes, whereas organic `data-component-type="s-search-result"` siblings in the same results container do not.
- `dom-extract_list` (`list.015f77f0dff9880c8648ab78b6c6`) matched ONLY the 12 Sponsored cards (`data-index` 2, 3, 4, 5, 16, 17, 18, 26, 27, 28, 29, ...) and excluded every organic result visible in the same list — including `Cosori Stainless Steel Electric Kettle` (`CAD 51.42`), `Amazon Basics Electric Stainless Steel Kettle` (`CAD 34.37`), `Hamilton Beach 1 Liter` (`CAD 35.70`), `Small Gooseneck` (`CAD 42.84`), `Amazon Basics 1L` (`CAD 35.99`), `Cosori White` (`CAD 38.56`), etc.
- Only 4 of the 12 Sponsored cards were priced under 60 CAD, so the judge (step 21) correctly refused completion (`answer_first.judged_no`): the page clearly had 5+ qualifying items under 60.
- **Secondary extraction quality defects on the 4 captured rows:**
  - `title` was polluted with `"SponsoredSponsored You’re seeing this ad based on the product’s relevance to your search query. Leave ad feedback "` prepended to every product title.
  - `price` was polluted with duplicated accessibility + split-span text (`"Price, product page CAD 52.84 CAD52 . 84"`).
  - **Currency mismatch:** Amazon geolocated the browser to Canada (`Deliver to Canada`, prices in `CAD`), and `where: [{ field: "price", lessThan: 60 }]` compared numerically against CAD rather than USD (`$60`).

### 3. Snapshot Capture Timeout Storm (`send.capture_snapshot timed_out` after 28–39.7 s) on Amazon DOM (Steps 4, 6, 8, 10, 26, 27, 28)

- **Attempt 1 (steps 4–10):**
  - Step 4 (`dom-type` with `submit: true`, total `42,160 ms`): typing succeeded in `4,020 ms`, then post-action `send.capture_snapshot` (`look.after`) timed out at `35,060 ms`, returning `pageUnreadable: true`, `pageView: null`.
  - Steps 6 (`35,107 ms`), 8 (`40,485 ms`), and 10 (`38,190 ms`) all failed in `look.before` (`send.capture_snapshot` timed out at `35,049 ms`, `39,675 ms`, `37,328 ms`) with `web.action.rejected.page_unreadable`.
  - This forced 3 wasted decisions + a `core.refusal_run` (`steer no_progress x3`, step 11) + `core.loop_decision` (steps 12–13) and burned >2.5 minutes of wall clock before step 15's `send.capture_snapshot` finally succeeded (`11,915 ms`; `page.capture_snapshot` alone took `7,027 ms` on Amazon's search results DOM).
  - Note also that in step 5, when `pageView` was `null`, the model guessed `handle: "t1"` for `dom-extract_list`.
- **Attempt 2 Replay (steps 26–28):**
  - Step 26 (`browser-navigate`, `71,034 ms`): `send.navigate` timed out at `35,014 ms` and `send.capture_snapshot` timed out at `28,026 ms` → `executor.fault.transient_text`.
  - Step 27 (`browser-navigate` retry, `49,902 ms`): `host.before` `send.capture_snapshot` timed out at `28,021 ms`, then `host.after` succeeded in `21,770 ms`.
  - Step 28 (`dom-type`, `53,672 ms`): `send.type` timed out at `35,019 ms` → **`client_gateway.command_running`** (with Amazon showing `COVERING t9946 covers 100 · t9947 "Choose your Amazon website" covers 22` over `t9335 field[search] "Search Amazon"`). That terminated Attempt 2's saved-Flow replay at step 2 and dropped into exploration (`run_flow_then_explore`).

### 4. Prompt / Schema Contradiction (`web.output.dom-capture_snapshot` Advertised in `nodeCatalog` but Rejected by `core.run_node` Enum) — 6 Refused Calls in Attempt 2 (Steps 31–32, 35–36, 42–43, 46–47, 54–55, 56–57)

- `flowBootstrap.nodeCatalog.web` explicitly advertises:
  `"web.output.dom-capture_snapshot(expectedState?): Capture a structured DOM snapshot."`
- Yet `core.run_node`'s JSON schema enum excludes `web.output.dom-capture_snapshot`.
- When rejected (`core.decision_check`), the refusal:
  1. Truncates the enum list (`must be one of "web.output.browser-download", ..., "web.output.dom-clear" or 14 more the schema lists`) without explicitly stating that `web.output.dom-capture_snapshot` is disallowed; and
  2. Prints raw JSON wrapper instructions (`kind: "evidence_tool_decision", decision: { oneOf: [...] }`) instead of the actual Anthropic tool-use schema.
- The model consequently called `web.output.dom-capture_snapshot` **6 separate times** in Attempt 2 (steps 31, 35, 42, 46, 54, 56), wasting **`$0.024906`** (52% of Attempt 2's total spend) on zero-progress `llm.provider_output_invalid` refusals.

### 5. Attempt 2 Handoff Deadlock (`may_have_landed` + Masked Failure Cause) — 12 Decisions, 0 Acts (Steps 29–58)

- After step 28 failed with `client_gateway.command_running`, `core.attempt_note.1` told the model:
  - `happened: "The step failed for a reason the page did not make clear."` (masking `client_gateway.command_running` and the 35 s timeout), and
  - Two `may_have_landed` acts (`"Pressed a control that changed the view"` and `"Search Amazon"`, both `lookedSince: false`), even though step 30 already captured `https://www.amazon.com/` with `t9335 field[search] "Search Amazon" =""` proving the search never submitted.
- Trying to satisfy the `"read where its effect would show"` rule for `may_have_landed`, the model spiraled through 12 observation-only calls with **zero acts**:
  - 6× `web.output.dom-capture_snapshot` → `llm.provider_output_invalid` (steps 31, 35, 42, 46, 54, 56)
  - 3× `web.output.dom-wait_for_text "results for"` → timed out on homepage (step 34), then refused `repeat_refused` (steps 38, 45)
  - 1× `web.output.dom-wait_for_selector` without `target` → `target_unobserved` (step 49)
  - 1× `web.output.dom-wait_for_text "stainless steel electric kettle"` → timed out on homepage (step 51)
  - 1× `core.loop_decision` (`change_approach`, step 40 — planned to click Dismiss `t9375`, then immediately reverted to `dom-capture_snapshot` at step 42!)
- Watcher fired `no_act_after_loop` at step 35; Attempt 2 hit `budget_out` at step 58 with 0 rows.

### 6. End-of-Attempt Offline Simulation Failures (Steps 24–25 and Step 59)

- **Attempt 1 offline replay (steps 24–25, `ms=69` / `ms=26`):**
  - Step 24 (`web.output.browser-navigate`): `succeeded`.
  - Step 25 (`web.output.dom-type`): **`failed redacted_input`** — the saved Flow's step 2 search input failed offline replay as redacted even though `read.validation.redacted` was `false` during live execution (step 4).
- **Attempt 2 offline replay (step 59, `ms=24`):**
  - Step 59 (`web.output.browser-navigate`): **`failed web.navigation.unexpected`**.

### 7. Additional Waste / Environment Observations

- **`state.page.controls` bloat in `core.route_state`:** `core.route_state.1` (9,724 chars) and `core.route_state.2` (22,764 chars) serialize every homepage carousel item and every search-result product card's full title, rating, and price into a single pipe-delimited string (~32.5 KB across two route-state entries).
- **Network guard:** Blocked 1 destination — `a service worker the guard could not see to https://www.amazon.com`.

---

## What Changed and Why

- Created only this diagnostic report (`docs/working/language-driven-flow-loop-plan/debugs/run-mxbjmzhw-cb1350ef.md`). No source files, other reports, or git state were modified.

## Commands Run and Observed Results

1. `$env:FLUXIQ_LAB_INSTANCE="real-amazon"; pnpm.cmd lab real-attempt --task-file packages/test-runner/real-site-tasks/amazon-search-products.json --live-llm --llm-provider anthropic --llm-model claude-haiku-5-5 --llm-max-cost-usd 0.25 --attempts 2`
   - Observed: exited with code `1` after `24m52s` (prelude `457.8 s`, Attempt 1 `518.7 s`, Attempt 2 `281.9 s`).
   - Recorded `runId: run-mxbjmzhw-cb1350ef`, `verdict: failed`, `totalEstimatedCostUsd: 0.24444812`, `buildsOverCeiling: 0`, `steps: 59`, `alerts: 1`.
2. Read-only inspection of `steps/index.md`, `review.md`, `attempt.json`, `cache-share.json`, `watch-alerts.ndjson`, `attempt-{1,2}/flow.{png,svg}`, and step `request.json`/`response.txt`/`result.json`/`meta.json` payloads.

## Not Verified

- No source-code fixes or re-runs were attempted (out of scope for this diagnostic brief).
- `answer-turn.jpg` screenshots were not visually opened; chat output and DOM structure were verified from `review.md`, `attempt.json`, and `steps/` payloads.

## Open Questions or Contradictions Found

1. **Why did offline replay step 25 fail with `redacted_input` when step 4 reported `"redacted": false`?** Likely an offline-recording sanitization or parameter-binding mismatch on `dom-type` inputs.
2. **Why does `flowBootstrap.nodeCatalog.web` list `web.output.dom-capture_snapshot` when `core.run_node`'s schema enum forbids it?** Removing it from `nodeCatalog` (or adding an explicit refusal message naming the disallowed node) would have saved 6 wasted calls (`$0.0249`) in Attempt 2 alone.
3. **Why does `core.current_view` sit after the final `cache_control: ephemeral` breakpoint, and why does `dom-extract_list` emit all 35 raw CSS-class columns + 800-char `/sspa/click` tracking URLs when only `{ title, price }` were requested?** Fixing both would have kept Attempt 1 well under 100k tokens (avoiding the 5× long-context rate cliff) and cut total cost by ~5–8×.
