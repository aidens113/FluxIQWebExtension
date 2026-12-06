# Debug Report: `run-mxbqkc58-b1509738` (`github-search-playwright`, Wave 3)

## Metadata

- **Run ID:** `run-mxbqkc58-b1509738`
- **Task:** `real-site/github-search-playwright` (`https://github.com/`, `readOnly: true`)
- **Instance:** `real-gh-r3`
- **Model / Budget:** `anthropic` / `claude-haiku-5-5`, max `$0.25`, `--attempts 2`
- **Started / Stopped:** `2026-12-06T11:06:14Z` -> stopped via `pnpm.cmd lab stop real-gh-r3` at `~11:13:22Z` on `finish_not_ending` watch alert
- **Source Commits (`source.json`):**
  - Core: `ee66c93e4fb369ff3566b281373c032e1838a4492a6db65cc121599d8ec4ffa2`
  - Extension: `11aae7a89bab8d5684f7f0e25c4d76291122cb2ca4082e082f953abaac16ee85`
- **Artifacts:**
  - Steps index: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbqkc58-b1509738\steps\index.md`
  - Watch alerts: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbqkc58-b1509738\watch-alerts.ndjson`
  - Attempt 1 Flow charts:
    - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-gh-r3\attempts\run-mxbqkc58-b1509738\attempt-1\flow.png`
    - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-gh-r3\attempts\run-mxbqkc58-b1509738\attempt-1\flow.svg`
  - Attempt 1 answer JSON: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-gh-r3\attempts\run-mxbqkc58-b1509738\attempt-1\answer-turn.json`
  - `review.md` / `attempt.json`: Not generated (run was stopped during Attempt 2 spin loop before post-run summary generation).

---

## Executive Verdict & Metrics

| Metric | Attempt 1 (Steps 1–22) | Attempt 2 (Steps 23–95) | Total |
| --- | --- | --- | --- |
| **Runtime Verdict** | `achieved` (**false-positive PASS**) | **FAIL / STOPPED** (`finish_not_ending` loop) | **FAIL** |
| **Actual Task Quality** | **Incomplete** (names + stargazers URL only; **missing descriptions & star counts**) | Never finished; replay failed at step 2, repair spun | **FAIL** |
| **Total LLM Calls (completed)** | 10 (1 chat, 8 decide, 1 judge) | 34 (0 chat, 32 decide, 2 judge; 1 judge in-flight at stop) | 44 |
| **Decision Calls** | 8 | **32** (expected: **0**) | 40 |
| **Estimated Cost (USD)** | `$0.020125` | `$0.129054` (judge alone: `$0.058288`) | `$0.149179` |
| **Input Tokens** | 363,580 | 1,663,394 | 2,026,974 |
| **Cache Read Tokens (Hit %)** | 230,278 (**63.3%**) | 1,081,132 (**65.0%**) | 1,311,410 (**64.7%**) |
| **Cache Write Tokens** | 96,615 | 241,845 | 338,460 |
| **CAPTCHA / Balance Error** | None | None | None |
| **Watch Alerts** | 0 | 1 (`finish_not_ending`, steps 81–90, `$0.143616`) | 1 |

---

## Wave 3 Specific Verification Checks

### 1. Legacy `tN` IDs vs Core-minted `n…` IDs — **PASS (with 1 subtle error-string leak)**
- Automated scan across all `request.json`, `response.json`, `input.json`, and `output.json` files in steps `0001`–`0095` found **0 legacy `tN` node IDs**.
- All rendered page nodes use Core-minted base36 `n…` IDs (e.g., `[nsjpi]` Search button, `[njpy7]` Quick search input, `[n2joh]` repository results list, `[nkoic]` modal layer).
- **Subtle leak found in step `0044` (`web-automation.click.failed`):** the extension's action-blocked error message still exposes raw internal DOM refs (`ref 0:322`, `ref 0:349`):
  > `Action blocked: the point 981,77 landed on input.prc-components-Input-IwWrt (ref 0:322), which covers the target; it is part of the dialog "Quick search" (ref 0:349) headed "Quick search"...`
  These should be translated to Core-minted `n…` IDs (or omitted) rather than leaking browser-side ref strings.

### 2. Inline `<em>` Phrasing (`microsoft/playwright` without ` · `) — **PASS in `read_list` data; subtle split remains in `view-dom` tree**
- **In `read_list` extracted columns (step `0012` cols 0, 3, 5 and `attempt-1/answer-turn.json`):** PASS. All 5 repo names and descriptions are cleanly joined with **zero ` · ` splitting**:
  - `microsoft/playwright` — `"Playwright is a framework for Web Testing and Automation. It allows testing Chromium, Firefox and WebKit with a single API."`
  - `microsoft/playwright-mcp` — `"Playwright MCP server"`
  - `oss-invisible/playwright`
  - `microsoft/playwright-python`
  - `microsoft/playwright-cli`
- **Subtle defect remaining in `view-dom` page text (step `0012` view):** inline `<em>` elements are still emitted as separate indented child nodes, which splits and reorders inline text in the view snapshot:
  ```text
  [nhpt2d] link /microsoft/playwright-mcp · click
    [ncsy3] "microsoft/ -mcp"
      [n65ak] "playwright"
  [n5x3q] "MCP server"
    [nrk42] "Playwright"
  ```

### 3. Attempt 1 & Attempt 2 Replay (0 decisions on Attempt 2) — **FAIL**
- Attempt 1 saved a 4-node Flow (`navigate` -> `click` -> `type` -> `read_list`) and passed its offline simulation (`0019`–`0022`, ~135ms/step), but its saved output was incomplete (missing descriptions and star counts).
- Attempt 2 live replay failed on step 2 (`0024-flow-web-automation.click`: `core.step.effect_not_seen`), fell back into explore/repair mode, ran **32 decision calls**, triggered a `finish_not_ending` spin loop after `loop_decision: finish_with_best` (`0081`), and was stopped at step `0095`.

---

## Root Cause Analysis (Ordered by Severity)

### RC-1 (Blocker — Attempt 2 Replay Failure): False `core.step.effect_not_seen` on Flow Step 2 (`0024`) + Delayed/Stale Dialog Snapshot
- **What happened:**
  1. `0023-flow-web-automation.navigate` loaded `https://github.com/` (7,737 ms).
  2. `0024-flow-web-automation.click` clicked `[nsjpi]` (`button "Search or jump to, type / to search"`): `dispatch` took 4,509 ms, then `recorded-effect` checked for 2,099 ms and failed with `core.step.effect_not_seen` (`11:10:37.438Z`).
  3. **Yet the click HAD actually succeeded on GitHub:** in `0026-tool-core.show_more` (`11:10:38.349Z`, 133 ms) and `0030-tool-core.run_node` (`11:10:43.547Z`, 131 ms), `[nsjpi]` already showed `open focused` (`aria-expanded="true"`), and by `0038` (`11:10:58.820Z`, 3,536 ms), the Quick Search modal (`[nkoic]`/`[ntgnp]`/`[njpy7]`) appeared covering `[nsjpi]` (confirming `0044` could not re-click `[nsjpi]` because `input.prc-components-Input-IwWrt` inside `"Quick search"` was directly over it).
- **Why it broke:** Either GitHub's lazy-loaded Quick Search modal took longer than `recorded-effect`'s 2,099 ms window to mount, or `0024`/`0026`/`0030` read a stale/non-refreshed view snapshot (notice `0026` took 133 ms and `0030` took 131 ms with `hasDialog=False`, whereas `0038` took 3,536 ms and suddenly saw `hasDialog=True, hasNjpy7=True` without any click between `0024` and `0038`).

### RC-2 (Blocker — Both Attempts): 38 Unlabelled, 100-Char-Truncated CSS-Module Column Names in `read_list`
- **What happened:** GitHub's Primer CSS-module DOM produced **38 columns** in `web-automation.read_list` (`0012`, `0055`, `0093`), nearly all sharing an identical 98-char prefix truncated to 100 chars with `_2`/`_3`/`_4` disambiguators:
  - Col 0 (`...h3_header__zqtg4w_div_headerrow__gj2q1__div_search-t`): `"microsoft/playwright"` (name)
  - Col 4 (`...div_content__agxlbn_span_prc-text-text-9mhv3_search-`): `"Playwright"` (only the `<em>` highlight!)
  - Col 5 (`...div_content__agxlbn_span_prc-text-text-9mhv3_searc_2`): `"Playwright is a framework for Web Testing..."` (**actual description**)
  - Col 27 (`...ul_footer__evnobn_li_2_a_prc-link-link-9zwdx_stargaz`): `"https://github.com/microsoft/playwright/stargazers"` (URL, not count!)
  - Col 29 (`...ul_footer__evnobn_li_2_span_div_prc-truncate-trunc_2`): `""` (empty!)
  - Col 30 (`...ul_footer__evnobn_li_2_a_prc-link-link-9zwdx_starg_3`): `"102k"` (**actual star count**)
- **Impact:**
  - Even though `0012` passed a `recordOutput.schema` with semantic field IDs (`full_name`, `description`, `stars`), `read_list` still exposed only the 38 truncated CSS-selector column IDs (`0057` rejected `full_name`/`description`/`stars` as unknown fields).
  - Haiku repeatedly selected the wrong suffix in **both** attempts:
    - Attempt 1 (`0016`) selected col 0 (name) + col 27 (stargazers URL) + col 29 (empty), dropping both description (col 5) and star count (col 30).
    - Attempt 2 (`0059`–`0091`) spent 7+ `set_result_processing` calls repeatedly picking col 4 (`"Playwright"` em) and col 24 (`li_1_...stargaz`, empty) instead of col 5 and col 30.
  - The user-facing Flow chart and `answer-turn.json` also rendered raw truncated CSS-module identifiers as table headers (`div_resultrow__bjr5xh…`).

### RC-3 (High — Attempt 1 False-Positive Pass): `0018-judge` Self-Contradiction Approved an Incomplete Answer
- In step `0018-judge`, the judge's own JSON output explicitly diagnosed the missing data:
  - `"observed"`: `"The request also asked for the description and star count, which the stored columns carry only as a stargazers link and a truncated star title, not as the description text."`
  - `"summary"`: `"The first five repository results are captured with full names and star-count links, but the descriptions were not kept as a column, so the answer is only partly complete."`
  - `"patchNeeded": true`
- **Yet it simultaneously returned `"answersRequest": "yes"` and `"defects": []`**, so Core accepted Attempt 1 as `achieved` and saved the broken 2-column Flow (repo name + stargazers URL). Core should not treat `patchNeeded: true` + `answersRequest: "yes"` as an unconditional pass (or judge schema/gating should enforce consistency).

### RC-4 (Blocker — Attempt 2 Spin Loop): `loop_decision: finish_with_best` (`0081`) Followed by `change_approach` (`0082`) Reset State Instead of Ending
- **Exact sequence (`0078`–`0095`):**
  1. `0076`: `refused answer_first.judged_unsure` (from `0075-judge`).
  2. `0077`–`0079`: model tried `complete` again -> `0078` `steer near_repeat x2`, `0079` `refused answer_first.same_evidence`.
  3. `0080`–`0081`: model called `core.loop_decision` -> chose **`finish_with_best`** on `near_repeat x2`.
  4. `0082`: **immediately after `finish_with_best`**, Core emitted `change_approach near_repeat x3` on `core.completion_check`, resetting exploration to `iteration: 1` (`draftRevisionBefore: 0`) and discarding captured rows (`rows-2`).
  5. `0085`: model tried to complete, refused with `result_processing.invalid` (`"Action-only N/A cannot erase an existing data declaration..."`), because the data declaration survived the reset even though `rows-2` was gone (`0089` `core.show_more.unknown_rows`).
  6. Model re-ran `set_result_processing` (`0087`, `0091`) and `read_list` (`0093`) and re-entered `judge` (`0095`), triggering watch alert `finish_not_ending` (`steps 81–90, $0.143616`), where we stopped the run.

### RC-5 (High — Cost Spike): >100k-Token Judge Context Cliff + Uncached Double-Judge Retry (`$0.0583` for 2 calls)
- `0018-judge` (69,320 input tokens: 44,951 hit, 24,369 miss, 0 write) cost **`$0.003280`**.
- `0074-judge` (101,723 input tokens: 51,939 hit, 49,784 miss, 0 write) cost **`$0.029199`** (~9x higher due to crossing 100k-token pricing + ~50k uncached tail).
- Because `0074-judge` hallucinated `checked` citations for description and star count that were not present in the processed rows, Core immediately retried with `0075-judge` (`"Cite only cells the stored rows contain, or cite nothing."`, 102,543 input tokens, 51,939 hit, 50,604 miss, 0 write) for another **`$0.029089`**.
- Those two judge calls alone (`$0.058288`) accounted for **39% of the entire run's cost**, and `0095-judge` was about to spend a third `$0.029` when stopped.

### RC-6 (Medium — Attempt 2 Recovery Friction & Minor Attempt 1 Stumbles)
- **Attempt 2 early repair thrash (`0027`–`0048`, 11 wasted decisions):** Because `0026`/`0030` did not show the open Quick Search dialog yet, the model tried invalid `show_more` run names (`step5.read_results_v2`, `core.current_view`, `top`), stale Attempt 1 node ID `n2joh` (`environment.node.unknown`), unlinked `navigate` URL (`environment.call_refused` x2), typing directly on button `nsjpi` (`action_not_offered`), and clicking covered `nsjpi` (`web.action.failed`) before `0047` (`core.loop_decision`) nudged it to type into `njpy7` (`0049`).
- **`0006` `answer_first.outside_scope` (Attempt 1):** model passed `consequences: ["modify_existing"]` for typing in a search box on a `readOnly` task, costing 1 extra decision (`0007` retried with `consequences: []`).
- **`0010` & `0053` `environment.view_not_settled`:** in **both** attempts, the first `web-automation.read_list` immediately after search submission failed `view_not_settled`, costing 1 extra decision per attempt.
- **`0060`/`0061` `llm.provider_output_invalid` (`tool_call_check_only`):** 1 malformed decision turn during Attempt 2.

---

## Step Timeline Summary

- **Attempt 1 (`0001`–`0022`, `$0.020125`, 8 decide + 1 chat + 1 judge):**
  - `0001` chat -> `0002` navigate `github.com` -> `0004` click `[nsjpi]` -> `0006` type refused (`modify_existing`) -> `0008` type `"playwright"` + submit -> `0010` `read_list` refused (`view_not_settled`) -> `0012` `read_list` succeeded (10 rows, 38 columns; clean repo names & descriptions, star counts in col 30) -> `0014`/`0016` `set_result_processing` picked wrong columns (name + stargazers URL + empty col) -> `0017` complete -> `0018` judge returned contradictory `answersRequest: "yes"` + `patchNeeded: true` -> `0019`–`0022` offline Flow check succeeded -> Attempt 1 marked `achieved`, Flow saved (`flow.png` / `flow.svg`).
- **Attempt 2 (`0023`–`0095`, `$0.129054`, 32 decide + 2 judge + 1 in-flight judge):**
  - `0023` Flow `navigate` succeeded -> `0024` Flow `click` failed `core.step.effect_not_seen` (despite click actually opening the search dialog) -> `0025` note -> `0026`–`0048` 11-decision repair thrash while dialog was absent from `0026`/`0030` views -> `0049` `type` `"playwright"` succeeded -> `0053` `view_not_settled` -> `0055` `read_list` succeeded -> `0056`–`0073` repeated `set_result_processing` picking wrong truncated CSS-module column suffixes -> `0074`–`0075` double >100k-token judge (`$0.0583`), `0076` `judged_unsure` -> `0080`–`0081` `loop_decision: finish_with_best` -> `0082` `change_approach` reset iteration to 1 and wiped `rows-2` -> `0083`–`0095` restarted loop -> `watch-alerts.ndjson` fired `finish_not_ending` -> stopped cleanly via `pnpm.cmd lab stop real-gh-r3`.
