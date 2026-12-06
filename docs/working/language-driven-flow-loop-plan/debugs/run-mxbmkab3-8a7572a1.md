# Live Real-Site Lab Diagnostic: `hackernews-top-stories` (`run-mxbmkab3-8a7572a1`)

## Summary

- **Run ID:** `run-mxbmkab3-8a7572a1`
- **Task:** `hackernews-top-stories` (`https://news.ycombinator.com/`, read-only)
- **Stack:** New `defineEnvironment` + `t1164`/`t1165`/`loading.ts` stack
- **Model / Provider:** `claude-haiku-5-5` (`anthropic`), budget cap `$0.25`, `--attempts 2`, instance `real-hn-r2`
- **Verdict:** `failed` (exit code `1`; Attempt 1 ended `budget_out` on `explore` and saved 6-node Flow `flow.948361c1-2281-4c61-b365-f16ef9de2d32`; Attempt 2 ended `budget_out` on `run_flow`; **`continuations[0].held = true`**, `refused: []`)
- **Total Billed Cost (estimated):** `$0.246100115` (`buildsOverCeiling: 0`, under `$0.25` cap)
  - **Attempt 1:** `$0.2392779` — **40 billed model calls** (1 chat `$0.000560`, 33 decision calls `$0.079683`, 6 judge calls `$0.159034`; `attempt.json` reports `modelCalls: 39` because step `0053-judge` returned `error: llm.provider_output_invalid` while still billed), `2,004,062` input tokens (`1,118,103` cache read / **`56%` hit rate**, `482,886` cache write), `13,977` output tokens, `178.6 s`, path `explore`
  - **Attempt 2:** `$0.006822215` — **1 billed model call** (`0102-judge` `$0.006822`, **0 chat calls**, **0 decision calls**), `66,882` input tokens (`3,334` cache read / **`5%` hit rate**, `5,003` cache write), `618` output tokens, `15.6 s`, path `run_flow`
- **Core-Minted Node IDs (`n…` vs legacy `tN`):** **PASS.** `22,308` bracketed Core-minted `[n…]` IDs (`[niz2c]`, `[nmkzh]`, `[nyh53]`, `[nw32c]`, `[nwqat]`, etc.) across all `request.json` files and **0** legacy `tN` handles. The old `@1.` / `@"OpenSSH..."` table-header context noise is also completely gone; HN `pageView` shrunk from ~47 KB (`run-mxbjmzhw-2f72b55c`) to ~19.9 KB.
- **HN 2-Row Story+Subtext Stride Extraction:** **SCHEMA PASS / VALUE EXTRACTION FAIL.** `web-automation.read_list` cleanly detected all 14 columns across the 2-row story+subtext stride (eliminating the prior run's 30×59 sparse diagonal matrix and 4×64 outer-table bug), **but all 7 subtext columns (`td_subtext_span_subline_span_score`, `td_subtext_span_subline_a_2`, etc.) had `type: "unknown"` and extracted `null` on 100% of rows** (0/30 on page 1, 0/5 shown on pages 2–3; 0 non-null across all 90 captured rows). Only the 7 columns from `<tr class="athing">` populated, leaving the output with only `td_3_span_titleline_a` (titles) and making `points > 100` impossible to filter.
- **Attempt 2 Replay Decision-Call Count:** **`0` decision calls** (`path: "run_flow"`, `flowId: flow.948361c1-2281-4c61-b365-f16ef9de2d32`, `continuations[0].held = true`). Only 1 judge call (`0102-judge`, `$0.006822`) ran after live replay deviated (`flow_not_proven` due to 4 `environment.target_not_found` failures on `read_list`).
- **Offline Simulation / Flow Verification Results:**
  - **Attempt 1 end-of-attempt (steps `0086–0092`, ~`767 ms` total):** Ran all 6 Flow steps (`navigate` `114 ms` ok -> `read_list` `117 ms` ok -> `click` `109 ms` ok -> `read_list` `48 ms` **failed `environment.view_not_settled`** -> retry `read_list` `110 ms` ok -> `click` `110 ms` ok -> `read_list` `159 ms` ok).
  - **Attempt 2 live replay (steps `0093–0100`):** `navigate` ok (`1603 ms`), `read_list` **failed `environment.target_not_found`** (`0094`), `click` ok (`0095`), `read_list` **failed `environment.target_not_found` ×2** (`0096`, `0097`), `click` ok (`0098`), `read_list` **failed `environment.target_not_found`** (`0099`) then succeeded on retry (`0100`, capturing only page 3's 30 title-only rows).
  - **Attempt 2 end-of-attempt (steps `0104–0108`):** `navigate` ok (`129 ms`), followed by **4 consecutive `read_list` failures (`environment.target_not_found`)** at `41 ms`, `31 ms`, `42 ms`, `28 ms`.
- **Watch Alerts:** `0` alerts (`watch-alerts.ndjson` empty).
- **Site Safety:** Read-only preserved (only navigation and `"More"` pagination clicks; no login, upvote, comment, or lasting act; no CAPTCHA/anti-bot wall; no API balance/quota failures — `provider-failures.local.json` absent).

---

## Artifact Paths

- **Steps Index:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbmkab3-8a7572a1\steps\index.md`
- **Review Summary:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-hn-r2\attempts\run-mxbmkab3-8a7572a1\review.md`
- **Attempt Manifest:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-hn-r2\attempts\run-mxbmkab3-8a7572a1\attempt.json`
- **Watch Alerts:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\real-hn-r2-11168\watch-alerts.ndjson` (0 alerts)
- **Watch Status:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbmkab3-8a7572a1\watch-status.json`
- **Built Flow (`built-flow.json`):** **Not emitted as a standalone file** in the attempt or lab-run directory (the 6-node Flow `flow.948361c1-2281-4c61-b365-f16ef9de2d32` was saved inside the isolated Core runtime and rendered to `flow.png`/`flow.svg`).
- **Flow Charts (saved Flow, 6 nodes):**
  - Attempt 1 PNG: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-hn-r2\attempts\run-mxbmkab3-8a7572a1\attempt-1\flow.png`
  - Attempt 1 SVG: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-hn-r2\attempts\run-mxbmkab3-8a7572a1\attempt-1\flow.svg`
  - Attempt 2 PNG: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-hn-r2\attempts\run-mxbmkab3-8a7572a1\attempt-2\flow.png`
  - Attempt 2 SVG: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-hn-r2\attempts\run-mxbmkab3-8a7572a1\attempt-2\flow.svg`
- **Cache Share Reports:**
  - Attempt 1: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-hn-r2\attempts\run-mxbmkab3-8a7572a1\attempt-1\cache-share.json`
  - Attempt 2: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-hn-r2\attempts\run-mxbmkab3-8a7572a1\attempt-2\cache-share.json`
- **Answer Turn Evidence:**
  - Attempt 1: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-hn-r2\attempts\run-mxbmkab3-8a7572a1\attempt-1\answer-turn.json` & `answer-turn.jpg`
  - Attempt 2: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-hn-r2\attempts\run-mxbmkab3-8a7572a1\attempt-2\answer-turn.json` & `answer-turn.jpg`

---

## Comparison Against Prior Run (`run-mxbjmzhw-2f72b55c`)

| Metric | Prior Run (`real-hn`, legacy) | This Run (`real-hn-r2`, new stack) | Delta |
| --- | --- | --- | --- |
| Node IDs in model view | Legacy `tN` (`t781`, `t40`) | Core-minted `[n…]` (`[niz2c]`, `[nmkzh]`) | **Fixed** (0 legacy `tN`) |
| HN `pageView` size | ~47 KB (with `@1.` / `@"OpenSSH..."` noise) | ~19.9 KB (clean tree, no `@` noise) | **-58% size** |
| `read_list` table detection | Broken 4×64 layout table (`t781`) & 30×59 diagonal matrix (`t40`) | Clean 30×14 schema on `[niz2c]` | **Schema fixed; subtext values all `null`** |
| Avg decision-call cost | `$0.010105` (24 calls = `$0.2425`) | **`$0.002415`** (33 calls = `$0.0797`) | **-76% per decision call** |
| Attempt 1 cache hit rate | `39%` | **`56%`** (`61.6%` on decisions) | **+17 pp** |
| Flow assembled & saved | No (bootstrap parameter resolution failed) | **Yes** (`flow.948361c1-2281-4c61-b365-f16ef9de2d32`, 6 nodes) | **Fixed** |
| Attempt 2 continuation / decision calls | `held = false` (`explore`, 1 decision call) | **`held = true` (`run_flow`, 0 decision calls)** | **Fixed** (though replay `read_list` hit `target_not_found`) |
| Largest cost sink | 4 deadlocked >100k decision calls (`$0.1571`, 63.8%) | **4 bloated >100k judge retries (`$0.1506`, 61.2%)** | Shifted from decider to judge |

---

## Root Causes & Systemic Defects

### 1. [Critical / Primary] HN 2-Row Stride Schema Detects All 7 Subtext Columns, but Row Extraction Returns `null` for 100% of Them (Steps `0004`, `0006`, `0008`, `0031`, `0071`, `0087`, `0090`, `0092`, `0100`)
- At step `0004` (`web-automation.read_list({ list: "niz2c" })`), `read_list` returned `captured: 30` with **14 clean columns**:
  - **7 columns from `<tr class="athing">` — 100% populated (`30/30` non-null in steps `0004` + `0006`, `5/5` shown in `0031` and `0071`):**
    `td_1_span_rank`, `td_votelinks_center_a_url`, `upvote`, `td_3_span_titleline_a`, `td_3_span_titleline_a_url`, `td_3_span_titleline_span_comhead_sitebit_a_url`, `td_3_span_titleline_span_comhead_sitebit_a_span_sitestr` (all `type: "string"`).
  - **7 columns from the companion subtext `<tr>` — `0%` populated (`0/30` non-null on page 1, `0/5` shown on page 2, `0/5` shown on page 3; every cell is `null`):**
    `td_subtext_span_subline_span_score` (`td.subtext > span.subline > span.score`), `td_subtext_span_subline_a_1`, `td_subtext_span_subline_a_1_url`, `td_subtext_span_subline_span_age_a`, `td_subtext_span_subline_span_age_a_url`, `td_subtext_span_subline_a_2` (`td.subtext > span.subline > a:2`), `td_subtext_span_subline_a_2_url` (all `type: "unknown"`).
- **Why this is a clear split-brain bug in stride extraction:** Column discovery clearly walked both `<tr>` elements in each 2-row (or 3-row with spacer) stride to synthesize the `td.subtext > span.subline > …` selectors, **yet the per-row cell reader only queried descendants of the anchor `<tr class="athing">`** (or failed to resolve selectors against the companion sibling `<tr>`), producing `null` for every subtext column on every story!
- **Downstream cascade:**
  - At step `0008`, `core.set_result_processing` validly bound `["td_3_span_titleline_a", "td_subtext_span_subline_span_score", "td_subtext_span_subline_a_2"]`, but because both subtext columns held `null` on all 30 rows, their inferred `columnTypes` were `"json"` and all row objects emitted only `{ "td_3_span_titleline_a": "..." }`.
  - No `points > 100` filter could ever be applied; both the decider (`0083`) and the judge (`0051–0060`, `0084`, `0102`) accurately saw that points and comment counts were missing from the captured rows, trapping Attempt 1 until `budget_out`.

### 2. [Critical / Cost Explosion] Judge Retry Appends `pageViews` (`62,981` chars) & Repeats Blindly Above the 100k-Token 5x Pricing Cliff — Burning `$0.150550` (61.2% of Total Run Cost) in 4 Calls (Steps `0051–0061`)
- At step `0050`, `core.loop_decision(finish_with_best)` invoked the completion judge (`0051-judge`).
- **Step `0051-judge`** (`76,806` input tokens: `42,677` hit / `34,129` miss, `581` out) cost only **`$0.004130`** and produced syntactically valid JSON (`status: "ok"` in `decision.json`), with `answersRequest: "no"`, `siteShows: 60`, and two `defects` with `kind: "other"`.
- **Step `0052-note`** rejected `0051-judge`'s valid JSON with an **opaque message** (`"Your last reply to this check could not be read: it was JSON, but it did not fit the answer asked for"`) — omitting *which* post-parse rule failed (compare step `0084-judge`, which used `kind: "asked_missing"` instead of `kind: "other"` and was accepted on the first try for `$0.004354`).
- **Payload explosion on retry (`0053`, `0055`, `0057`, `0060`):** When retrying inside the decider's conversation (`judgeAnswersInConversation: true`), Core appended **`resultSummary.pageViews` (`62,981` chars)** onto `msg[0].content[22]` (`63,786` -> `127,103` chars) **after the last cache breakpoint**, jumping input tokens from `76,806` to **`110,605–111,367`** and crossing Anthropic's **100,000-token 5x long-context pricing cliff**:
  - `0051-judge`: `76,806` in (`34,129` miss) -> **`$0.004130`**
  - `0053-judge`: `110,605` in (`67,928` miss, `siteShows: null` -> `llm.provider_output_invalid`) -> **`$0.037600`** (**9.1x jump!**)
  - `0055-judge`: `111,367` in (`68,690` miss, fixed `siteShows: 0` via `core_check_answer` tool, still rejected with generic `unreadableReply`) -> **`$0.038234`**
  - `0057-judge`: `110,605` in (`67,928` miss, `siteShows: 0`, still `kind: "other"` defects -> `steer exact_repeat x2`) -> **`$0.037698`**
  - `0060-judge`: `110,731` in (`68,054` miss, fell back to `answersRequest: "unknown"`, `defects: []` -> `refused answer_first.judged_unsure`) -> **`$0.037018`**
- **Impact:** Just those 4 judge retries burned **`$0.150550`** (**61.2%** of the entire `$0.246100` run, and **1.89x** the cost of all 33 decision calls combined!). Had those 4 retries stayed under 100k tokens or stated the exact validation failure on `0052`, Attempt 1 would have cost under `$0.09`.

### 3. [Critical / Navigation Settle Race] `web-automation.click` on Page-Navigating Links Returns the Pre-Navigation Snapshot with `settled: true`, Triggering `environment.node.gone` Loops (Steps `0012–0029`, `0043–0069`, `0089`)
- Twice during Attempt 1, the model clicked HN's `"More"` link (`[nmkzh] link "More" "/?p=2"` at step `0012`, and `/?p=3` at step `0043`):
  - **Step `0012`** (`click("nmkzh")`, `2860 ms`): returned `settled: true` with `url: https://news.ycombinator.com/`, `firstRank: "1."`, and `[nmkzh] link "More" focused "/?p=2"` — **the old page right before navigation committed!**
  - **Step `0014`** (`2.5 s` later): model called `read_list("niz2c")` and immediately got **`environment.node.gone`** (`61 ms`, `"Node niz2c is gone from the environment."`), even though `/?p=2` had the exact same structural list ID `[niz2c]`!
  - Because the view was never refreshed, the model entered a **15-step `node.gone` / `repeat_refused` loop** (`0014–0028`, trying `[niz2c]` and even hallucinated/stale `[nnmge]` at `0023`), until `0028-loop (change_approach near_repeat x5)` auto-invoked **`0029-tool-core.show_more`** (`194 ms`), which finally fetched the settled `url: "https://news.ycombinator.com/?p=2"` view (`firstRank: "31."`, `[niz2c] list · read_list`). At `0031`, the **exact same `read_list("niz2c")` call immediately succeeded!**
  - **Exact same bug repeated on page 2 -> page 3 (`0043–0071`):** Step `0043` (`click("nmkzh")`, `2123 ms`) returned `settled: true` on the old `/?p=2` snapshot (`firstRank: "31."`, `More` focused); step `0045` (`read_list("niz2c")`) immediately failed with `environment.node.gone` (`121 ms`); 22 steps later (`0068–0069`) `core.show_more` refreshed to `/?p=3` (`firstRank: "61."`, `[niz2c]`), and `0071` (`read_list("niz2c")`) immediately succeeded!
  - **Same race surfaced in Attempt 1's end-of-attempt Flow verification (step `0089`):** immediately after `0088-flow-web-automation.click`, `0089-flow-web-automation.read_list` failed with **`environment.view_not_settled`** (`48 ms`) before succeeding on retry at `0090` (`110 ms`).

### 4. [High / Replay Target Resolution] Saved Flow Replay (`Attempt 2`, `run_flow`) Fails `read_list` with `environment.target_not_found` 8 Times (Steps `0094`, `0096`, `0097`, `0099`, `0105–0108`)
- Although Attempt 2's continuation held cleanly (`path: "run_flow"`, **0 decision calls**) and both `navigate` (`0093`) and both `"More"` `click` steps (`0095`, `0098`) succeeded, `web-automation.read_list` failed with **`environment.target_not_found`**:
  - Live replay: failed on page 1 (`0094`, `131 ms`), failed twice on page 2 (`0096` `373 ms`, `0097` `79 ms`), failed once on page 3 (`0099` `363 ms`), and only succeeded on page 3's second attempt (`0100`, `1352 ms`), leaving Attempt 2 with only 30 page-3 titles (0 stories from pages 1–2!) and triggering `0101-note` (`flow_not_proven`) + `0102-judge` (`$0.006822`).
  - End-of-attempt replay after `0103-show_more`: `0104` `navigate` succeeded (`129 ms`), then `0105–0108` failed **`environment.target_not_found` 4 consecutive times** (`41 ms`, `31 ms`, `42 ms`, `28 ms`).
- Likely cause: the saved Flow's list target locator captured dynamic/volatile attributes (e.g., first-story text or mutable node attributes from Attempt 1's HN front page, which shifts live as stories/points update, or unsettle/timing race on `read_list` right after `navigate`/`click`), causing Core's attribute-scoring matcher to drop below threshold on replay.

### 5. [High / Scope Over-Pagination & Missing `next_page` Capability] Model & Judge Chased Pages 2–3 on a "Front-Page" Task, and `web-automation.next_page` Failed (Steps `0009–0012`, `0043`, `0051`)
- The instruction asked for `"the front-page stories"` (on Hacker News, the front page is page 1: ranks `1.`–`30.`). Because `read_list` reported `coverage: { complete: true, listGoesOn: true }` and `"More"` was visible, the model decided at step `0009` to paginate to pages 2 and 3 (90 rows total), and the judge at step `0051` even penalized Attempt 1 for `"page 3 was not read"`.
- At step `0009–0010`, the model attempted `web-automation.next_page({ list: "niz2c", control: "nmkzh" })`, which failed with **`environment.action_not_offered`** (`"Node niz2c does not offer \"next_page\". It offers: read_list."`), wasting 1 decision call (`$0.002062`) before falling back to `web-automation.click("nmkzh")` at `0011–0012`.

### 6. [Medium / Loop Friction, Tool-Arg Error & Telemetry Mis-Attribution]
- **Post-`change_approach` repeat churn (10 `repeat_refused` steps: `0016`, `0021`, `0025`, `0027`, `0033`, `0037`, `0041`, `0047`, `0063`, `0065`, `0067`, `0075`, `0079` — 13 total!):** Repeatedly after calling `core.loop_decision(change_approach)` (`0019`, `0035`, `0039`, `0077`, `0081`), the model immediately re-emitted a refused `core.run_node` call (`changed_nothing` or `failed`) on the very next turn, wasting ~`$0.030` across ~13 decision calls.
- **Malformed `core.set_result_processing` call (Steps `0072–0073`):** Model omitted both `process` and `clear: true`, receiving `result_processing.invalid` (`$0.002404` wasted).
- **Attempt attribution bug in `0102-judge/meta.json`:** Step `0102-judge` ran during Attempt 2 (and is correctly listed under Attempt 2 in `attempt.json` and `review.md`), but its `meta.json` records `"attempt": 1`.

---

## Token Usage, Cache Hit %, & Per-Call Cost Breakdown

| Attempt | Kind | Calls | Total Input Tokens | Cache Read (`Hit %`) | Cache Write | Output Tokens | Cost (USD) | Avg Cost / Call |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | `chat` | 1 | 3,805 | 0 (`0.0%`) | 3,801 | 169 | `$0.000560` | `$0.000560` |
| 1 | `decide` | 33 | 1,401,767 | 863,489 (`61.6%`) | 479,085 | 10,487 | `$0.079683` | `$0.002415` |
| 1 | `judge` (under 100k: `0051`, `0084`) | 2 | 155,182 | 83,908 (`54.1%`) | 0 | 1,035 | `$0.008484` | `$0.004242` |
| 1 | `judge` (**>100k cliff**: `0053`, `0055`, `0057`, `0060`) | 4 | 443,308 | 170,708 (`38.5%`) | 0 | 2,286 | **`$0.150550`** | **`$0.037638`** |
| **Attempt 1 Total** | — | **40** (`39` ok + `1` err) | **2,004,062** | **1,118,103 (`55.8%` / `56%`)** | **482,886** | **13,977** | **`$0.239278`** | `$0.005982` |
| 2 | `decide` | **0** | 0 | 0 (`—`) | 0 | 0 | `$0.000000` | — |
| 2 | `judge` (`0102`) | 1 | 66,882 | 3,334 (`5.0%`) | 5,003 | 618 | `$0.006822` | `$0.006822` |
| **Run Total** | — | **41** | **2,070,944** | **1,121,437 (`54.2%`)** | **487,889** | **14,595** | **`$0.246100`** | `$0.006002` |

- **Caching win on decisions:** Decision calls stayed cleanly at `32k–47k` input tokens with **`55%–69%` cache hit rates** (dipping only to `29.9%` at `0030` and `44.7%` at `0070` right after `core.show_more` replaced the page view), keeping normal decision turns at **`$0.0020–$0.0027` each** — a **4.2x cost reduction** per decision vs the prior run!

---

## Ground-Truth Comparison (HN Front Page at Step `0002`)

From `0002-tool-core.run_node/result.json` (`view`, `https://news.ycombinator.com/`), page 1 held **30 front-page stories**, of which **16 had strictly `> 100` points**:

1. `#1` OpenSSH adds support for composite ML-DSA 87 / ECDSA p384 — `123` pts, `22` comments
2. `#2` MAI Transcribe 2.5: The new frontier of speech recognition — `204` pts, `56` comments
3. `#3` Joint statement from Anthropic and OpenAI on recent advances in cryptography — `1090` pts, `733` comments
4. `#5` The bitter lesson for agent memory — `309` pts, `103` comments
5. `#6` Gaia unveils two-billion-star map of our galaxy and beyond — `152` pts, `52` comments
6. `#8` Open Music Theory — `153` pts, `26` comments
7. `#9` I gave Claude a $100 drone and some instructions — `183` pts, `56` comments
8. `#10` OpenBridge, a modern standard for industrial UIs — `300` pts, `60` comments
9. `#12` The need for at least a third mobile OS option — `259` pts, `173` comments
10. `#15` Linux 7.3 on a stock 4 MB Macintosh Plus — `122` pts, `35` comments
11. `#16` Mistral Vibe: The coding agent for chonky codebases — `407` pts, `140` comments
12. `#18` DKIM was introduced at a unlucky time; or, happy 20 years of CVE-2008-0166 — `211` pts, `35` comments
13. `#19` Yes, P-256 is probably cooked — `319` pts, `167` comments
14. `#23` Owls in Towels — `458` pts, `47` comments
15. `#26` Cryptography rumors are getting more specific — `193` pts, `128` comments
16. `#27` Science fiction for people who hate science fiction — `118` pts, `185` comments

- **Attempt 1 output (`attempt-1/answer-turn.json`):** `budget_out` showing 50 of 90 rows (pages 1–3 unfiltered, single column `td_3_span_titleline_a` only; no points, no comments, includes all `<= 100`-point stories).
- **Attempt 2 output (`attempt-2/answer-turn.json`):** `budget_out` showing 30 rows from **page 3 only** (single column `td_3_span_titleline_a` only; 0 page-1 front-page stories due to `target_not_found` at step `0094`).

---

## Priority Fix Recommendations

1. **Fix 2-row stride cell extraction in `web-automation.read_list` (`domain` / `extension`):** Column discovery already synthesizes `td.subtext > span.subline > span.score` and `a:2` from the companion sibling `<tr>`, so the per-row extractor must query each stride's **full companion-row group** (not only the primary `<tr class="athing">`) when populating cells.
2. **Fix judge retry payload bloat + opaque rejection reasons (Core):** Never append `63 KB` of uncached `pageViews` onto a retry that pushes total input tokens over the 100k 5x pricing cliff, and always include the exact failing validation rule in `unreadableReply` (as step `0054` did for `siteShows`) so the judge does not guess blindly for 4 consecutive `$0.038` calls.
3. **Wait for navigation commit / settle after `web-automation.click` before capturing the post-click view (`extension` / `loading.ts`):** Clicking an `<a href="/?p=2">` link returned the pre-navigation page with `settled: true`, directly causing `environment.node.gone` (`0014`, `0045`) and `environment.view_not_settled` (`0089`).
4. **Stabilize `read_list` target matching on replay (`domain` / Core):** Investigate why the saved Flow's `read_list` locator failed `environment.target_not_found` 8 times during Attempt 2 replay (`0094`, `0096`, `0097`, `0099`, `0105–0108`) on the live HN table.
