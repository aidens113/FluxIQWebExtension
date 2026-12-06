# Live Real-Site Debug Audit: `github-search-playwright` (`run-mxbv5rtv-a3864146`)

- **Wave:** Wave 4 (post-`t1168` + `t1169`)
- **Date:** 2026-12-06 (UTC 13:05–13:20)
- **Instance:** `real-gh-r4`
- **Task:** `packages/test-runner/real-site-tasks/github-search-playwright.json` (`https://github.com/`, read-only)
- **Model / Provider:** `anthropic` / `claude-haiku-5-5` (ceiling `$0.25`)
- **Saved Flow:** `flow.6f8d9b05-a579-4819-8176-9b66b70b5bcc` (5 nodes: `navigate` → `click` → `type` → `wait_for_text` → `read_list`)
- **Watch Alerts:** `0` (`watch-alerts.ndjson` empty; no CAPTCHA, no provider balance/quota error, no spin loop)

## Summary Verdict

| Metric | Attempt 1 (`explore`) | Attempt 2 (`run_flow`) | Total / Combined |
| --- | --- | --- | --- |
| Lab status | `achieved` (`needs_review`) | `achieved` (`needs_review`) | `needs_review` |
| Reviewer verdict | **PASS (with UX/efficiency defects)** | **PASS (0-decision replay; 1 `flow_not_proven` judge call)** | **PASS — data & replay solid; column-naming UX defect & subtle cost/cache issues remain** |
| Model calls | 13 billed (1 chat, 10 decide, 2 judge; `attempt.json` lists `12` excluding chat) | 1 billed (0 chat, **0 decide**, 1 judge) | 14 billed |
| Cost (USD) | `$0.024470` (decisions `$0.019791`, judge `$0.004123`, chat `$0.000556`) | `$0.005443` (judge `$0.005443`) | **`$0.029913`** (12.0% of `$0.25` ceiling) |
| Duration | `118.8 s` | `51.1 s` | `169.9 s` |
| Input tokens | `465,813` | `49,127` | `514,940` |
| Cache hit % | **66%** (`306,282` read / `118,051` written) | **0%** (`0` read / `7,392` written) | **59.5%** |
| Continuation proof | — | `fromAttempt: 1 -> 2, held: true, refused: []` | Held |

## Audit Checklist (Mandatory Wave 4 Criteria)

### 1. Column Names & Extracted Data Accuracy (post-`t1168`)

- **Data accuracy vs. live GitHub page (`attempt-1/answer-turn.jpg`, `attempt-2/answer-turn.jpg`): PASS.** All 5 rows match the live GitHub repository search results in exact order across both attempts:
  1. `microsoft/playwright` | `Playwright is a framework for Web Testing and Automation. It allows testing Chromium, Firefox and WebKit with a single API.` | `102k`
  2. `microsoft/playwright-mcp` | `Playwright MCP server` | `40.6k`
  3. `oss-invisible/playwright` | `invisible playwright: Playwright that anti-bots cannot see, so no captchas: same API, anti-detect stealth headless Firefox, undetected fi…` | `2.6k`
  4. `microsoft/playwright-python` | `Python version of the Playwright testing and automation library.` | `15.2k`
  5. `microsoft/playwright-cli` | `CLI for common Playwright actions. Record and generate Playwright code, inspect selectors and take screenshots.` | `15.7k`
- **No 100-char truncated CSS collisions: PASS.** Step `0016` emitted `38` columns with **0 duplicate names** and **0 columns >= 100 chars** (max length `98` chars; `t1168` trimmed leading wrapper segments rather than truncating the tail at 100 chars).
- **Clean semantic column names: DEFECT (not yet clean).** The 38 raw columns from `read_list` are still verbose CSS-selector slugs, and the final user-facing table in `review.md`, `answer-turn.json`, the extension chat UI (forcing a horizontal scrollbar), and `flow.png` displays:
  - `div_resultrow_div_resultcontent_h3_header_div_headerrow_div_search-title_title_a_link` (85 chars)
  - `div_resultrow_div_resultcontent_div_content_span_text_search-match_searchmatchtext_all_lines` (92 chars)
  - `div_resultrow_div_resultcontent_ul_footer_li_2_a_link_stargazerslink_span` (73 chars)
  - In `flow.png`, all 3 headers truncate identically to `div_resultrow_div_res... | div_resultrow_div_res... | div_resultrow_div_res...`.
  - Notably, the decider explicitly passed a clean `recordOutput.schema` (`full_name` / `"Full name"`, `description` / `"Description"`, `stars` / `"Stars"`) in Steps `0015`/`0016`, which `read_list` did not use to name or map output columns, and `core.set_result_processing` preserved the raw CSS slugs verbatim.
  - **Measured downstream cost of raw CSS column names in this run:**
    1. **Extra `set_result_processing` turn (Steps `0019`–`0020`, `+$0.000985`):** In Step `0017`, the model first chose `div_resultrow_div_resultcontent_ul_footer_li_2_span_div_truncate_span_title` (empty/null for all 5 rows) out of 38 visually similar slugs, and had to spend a second `set_result_processing` call in Step `0019` to switch to `..._ul_footer_li_2_a_link_stargazerslink_span`.
    2. **Double Attempt 1 judge call (Step `0023`, `+$0.002056`):** In Step `0022`, the judge cited `"column": "full name / stars"` instead of the 73-char slug; Core's citation check rejected all 5 rows (`citationsNotMatched`) and forced a retry (`0023-judge`) purely so the judge would copy-paste the 73-char slug verbatim.
- **Positional `li:1` vs. `li:2` stargazers fragility (subtle risk):** `read_list` split stargazers into `ul_footer_li_1_a_link_stargazerslink_span` (when a repository has no primary language badge, e.g. `mxschmitt/awesome-playwright` in rows 6–10) vs. `ul_footer_li_2_a_link_stargazerslink_span` (when a language badge occupies `li:1`). All top 5 rows had a language badge so all 5 star counts populated, but any top-5 repo without a language badge would return `null` under the `li_2` column.

### 2. Quick Search Modal & Attempt 2 Replay (post-`t1169`)

- **PASS.** Attempt 2 executed all 5 saved Flow steps cleanly (`0029-flow-web-automation.navigate` 11.2s → `0030-flow-web-automation.click` 10.0s → `0031-flow-web-automation.type` 12.3s → `0032-flow-web-automation.wait_for_text` 4.3s → `0033-flow-web-automation.read_list` 4.8s).
- **Attempt 2 decision calls:** **`0`**.
- **`effect_not_seen` count across all 35 steps:** **`0`**.
- The Quick Search modal opened on `click`, accepted `"playwright"` + Enter (`submit: true`), waited cleanly via `wait_for_text("repositories")`, and extracted the exact 5 repository rows with no repair or fallback.

### 3. >100k Judge Calls & Prompt Cache Hit %

- **Judge calls > 100k input tokens: `0` (PASS).**
  - `0022-judge`: `54,307` input tokens (`42,245` cache hit, `0` write, `$0.002067`)
  - `0023-judge`: `54,919` input tokens (`42,245` cache hit, `0` write, `$0.002056`)
  - `0035-judge`: `49,127` input tokens (`0` cache hit, `7,392` write, `$0.005443`)
- **Subtle finding — Attempt 1 prompt cache plateau at `18,641` tokens (Steps `0005`–`0017`):**
  - Across Steps `0005`, `0007`, `0009`, `0011`, `0013`, `0015`, `0017`, `cacheHitInputTokens` stayed flat at `18,641` while `cacheWriteInputTokens` grew from `9,204` to `20,477` on every turn.
  - Diffing `0005-decide/request.json` vs. `0007-decide/request.json` shows the exact root cause: `block[0]` (`20,590` chars, `[CC]`) is static, while mutable `core.current_view` is placed at `block[1]` (`[CC]`) **before** all immutable historical tool results (`block[2..13]`). Every DOM change mutates `block[1]` and busts the prefix cache for the entire growing history.
  - Only in Steps `0019` and `0021` (after `core.set_result_processing`, which left `core.current_view` unchanged) did cache hits jump to `39,118` (91.6%) and `40,568` (91.3%). Moving `core.current_view` to the mutable tail (with `core.evidence_history`, `core.flow_draft`, `core.budget`, `core.result`) would raise Attempt 1 cache hit from 66% to >85%.

### 4. Legacy `tN` IDs & Raw `ref 0:...` Leaks

- **PASS (`0` found across all 35 step directories).**
  - Regex scan across every `request.json`, `request.txt`, `response.json`, `response.txt`, `call.json`, `result.json`, `decision.json`, and `meta.json` found:
    - `0` matches for `ref 0:...` or bare `0:\d+` node refs.
    - `0` matches for legacy `[tN]` / `"handle": "tN"` / `"list": "tN"` IDs.
  - All tool-call handles were clean Core hash IDs: `ns532`, `nujpd`, `ngm2p`.

### 5. Subtle Issues Found Even on PASS

1. **Unexpected `flow_not_proven` judge trigger on Attempt 2 (`0034-note` → `0035-judge`, `$0.005443`):**
   - Attempt 1's offline verification replay (`0024`–`0028`, ~1.3s total) succeeded on all 5 nodes and the UI reported `Checked offline: passed (1 passed, 0 failed, 0 not covered).`.
   - Attempt 2's live replay (`0029`–`0033`) also succeeded on all 5 nodes with `0` decision calls and produced identical rows.
   - Yet Step `0034-note` logged: `The saved Flow's replay was judged, because it deviated from the accepted run: flow_not_proven.`, triggering a standalone cold judge call (`0035-judge`) that cost `$0.005443` — **more than both Attempt 1 judge calls combined (`$0.004123`)**.
   - **Why `0035-judge` was `49,127` tokens:** `block[6]` (`88,644` chars) serialized three overlapping page views inside `resultSummary`: `endView` (`13,833` chars), `resultEvidence.pages` (`30,426` chars), and `pageViews` (`39,375` chars) — 83.6k chars of page views for a 5-row result.
   - Additionally, `0035-judge` returned `"answerRecords": { "asked": false }` despite citing 5 rows in `checked` (inconsistent with `0022`/`0023`, which returned `asked: true, siteShows: 5`).
2. **Spurious `"act": "a1"` on read-only search submit (`0007-decide` / `flow.png`):**
   - `0001-chat` correctly parsed `"acts": []` (read-only task), yet `0007-decide` attached `"act": "a1"` to typing `"playwright"` into the search input (rendered as `4 WEB AUTOMATION TYPE (does a1)` in `flow.png`). Its prose summary (`"without submitting yet"`) also contradicted its own parameters (`"submit": true`).
3. **Attempt 1 exploration friction (3 non-Flow tool calls, ~`$0.0064`):**
   - Step `0003`/`0004`: tried `web-automation.type` on the header search button `ns532` (which only offered `click, hover`) → `environment.action_not_offered`. Recovered immediately in Step `0005`/`0006` by clicking `ns532`.
   - Steps `0009`–`0012`: tried `web-automation.read_list` twice while the GitHub search results view still reported `loading: "spinner · spinner · spinner · spinner"` → `environment.view_not_settled` twice (`0010`, `0012`), before calling `web-automation.wait_for_text("repositories")` in Step `0013`/`0014`. Because `wait_for_text` was saved into the Flow, Attempt 2 did not hit `view_not_settled`.
4. **Prelude build-cache write contention (non-blocking):**
   - During concurrent Wave 4 startup, `extension:build` logged `EPERM: operation not permitted, unlink '...\fluxiq-build-cache\v1\...\files\691'` when trying to store its stamp, so it did not persist the shared cache entry (the build itself verified 26 files and ran cleanly).

## Complete Step-by-Step Timeline (Steps `0001`–`0035`)

| Step | Kind | Action / Tool | Result / Summary | Input Tokens (Cache Hit) | Cost | Time |
| --- | --- | --- | --- | --- | --- | --- |
| 0001 | chat | — | Parsed task (`acts: []`, `limit: 5`, `columns: [full name, description, star count]`) | 3,844 (0) | `$0.000556` | 1.2s |
| 0002 | tool | `web-automation.navigate` | `https://github.com/` done | — | — | 15.4s |
| 0003 | decide | `core.run_node` | `type("playwright", submit: true)` on `ns532` | 27,708 (11,619) | `$0.002238` | 2.5s |
| 0004 | tool | `core.run_node` | `environment.action_not_offered` (`ns532` offers `click, hover`) | — | — | 4.5s |
| 0005 | decide | `core.run_node` | `click` `ns532` | 28,685 (18,641) | `$0.001533` | 2.5s |
| 0006 | tool | `core.run_node` | `web-automation.click.done` (Quick search modal open) | — | — | 7.7s |
| 0007 | decide | `core.run_node` | `type("playwright", submit: true)` on `nujpd` (spurious `act: "a1"`) | 30,903 (18,641) | `$0.001827` | 2.6s |
| 0008 | tool | `core.run_node` | `web-automation.type.done` (navigated to search results, 4 spinners still loading) | — | — | 15.0s |
| 0009 | decide | `core.run_node` | `read_list(ngm2p)` | 31,834 (18,641) | `$0.001915` | 2.5s |
| 0010 | tool | `core.run_node` | `environment.view_not_settled` | — | — | 3.8s |
| 0011 | decide | `core.run_node` | `read_list(ngm2p)` with `recordOutput.schema` (`full_name`, `description`, `stars`) | 33,823 (18,641) | `$0.002245` | 3.5s |
| 0012 | tool | `core.run_node` | `environment.view_not_settled` | — | — | 3.4s |
| 0013 | decide | `core.run_node` | `wait_for_text("repositories")` | 34,265 (18,641) | `$0.002203` | 2.4s |
| 0014 | tool | `core.run_node` | `web-automation.wait_for_text.done` (spinners cleared) | — | — | 5.5s |
| 0015 | decide | `core.run_node` | `read_list(ngm2p)` with `recordOutput.schema` | 35,460 (18,641) | `$0.002425` | 2.7s |
| 0016 | tool | `core.run_node` | `web-automation.read_list.done` (10 rows captured, 38 CSS-slug columns) | — | — | 5.3s |
| 0017 | decide | `core.set_result_processing` | `limit: 5`, 3 CSS columns (wrong star column `..._truncate_span_title`) | 42,906 (18,641) | `$0.003327` | 3.1s |
| 0018 | tool | `core.set_result_processing` | `result_processing.set` (star column null on all 5 rows) | — | — | 0.05s |
| 0019 | decide | `core.set_result_processing` | Fixed 3rd column to `..._ul_footer_li_2_a_link_stargazerslink_span` | 42,723 (39,118) | `$0.000985` | 2.8s |
| 0020 | tool | `core.set_result_processing` | `result_processing.set` (all 5 rows have name, description, stars) | — | — | 0.01s |
| 0021 | decide | — | `complete` | 44,436 (40,568) | `$0.001092` | 3.3s |
| 0022 | judge | — | `answersRequest: yes`, but cited `"full name / stars"` → `citationsNotMatched` | 54,307 (42,245) | `$0.002067` | 6.2s |
| 0023 | judge | — | Re-judged with verbatim 73-char star column slug → `answersRequest: yes` | 54,919 (42,245) | `$0.002056` | 4.9s |
| 0024–0028 | flow | `navigate`, `click`, `type`, `wait_for_text`, `read_list` | Attempt 1 offline verification replay: all 5 succeeded (`1.28s` total) | — | — | 1.3s |
| 0029–0033 | flow | `navigate`, `click`, `type`, `wait_for_text`, `read_list` | Attempt 2 live replay: all 5 succeeded (`42.5s` total, **0 decide calls**) | — | — | 42.5s |
| 0034 | note | — | `The saved Flow's replay was judged, because it deviated from the accepted run: flow_not_proven.` | — | — | 0s |
| 0035 | judge | — | Standalone replay judge (`answersRequest: yes`, 83.6k duplicated page views) | 49,127 (0) | `$0.005443` | 4.3s |

## Artifact Paths

- **Steps Index:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbv5rtv-a3864146\steps\index.md`
- **Review:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-gh-r4\attempts\run-mxbv5rtv-a3864146\review.md`
- **Debug Report:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxbv5rtv-a3864146.md`
- **Attempt 1 Flow Charts:**
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-gh-r4\attempts\run-mxbv5rtv-a3864146\attempt-1\flow.png`
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-gh-r4\attempts\run-mxbv5rtv-a3864146\attempt-1\flow.svg`
- **Attempt 2 Flow Charts:**
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-gh-r4\attempts\run-mxbv5rtv-a3864146\attempt-2\flow.png`
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-gh-r4\attempts\run-mxbv5rtv-a3864146\attempt-2\flow.svg`
- **Answer Screenshots:**
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-gh-r4\attempts\run-mxbv5rtv-a3864146\attempt-1\answer-turn.jpg`
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-gh-r4\attempts\run-mxbv5rtv-a3864146\attempt-2\answer-turn.jpg`
