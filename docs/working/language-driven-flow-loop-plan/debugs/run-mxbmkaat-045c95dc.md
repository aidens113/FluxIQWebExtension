# Live Lab Diagnostic Report: `run-mxbmkaat-045c95dc` (`youtube-search-videos`)

- **Run ID:** `run-mxbmkaat-045c95dc`
- **Lab instance:** `real-yt-r2`
- **Task:** `youtube-search-videos` (`https://www.youtube.com/`, read-only)
- **Instruction:** *"On YouTube, search for 'TypeScript tutorial' and return the first 5 video results showing each video's title, channel name, and views or duration if shown."*
- **Model / Cap:** `anthropic / claude-haiku-5-5`, `--llm-max-cost-usd 0.25`, `--attempts 2`
- **Outcome:** **FAILED** (`budget_out` on both Attempt 1 and Attempt 2; exit code 1)
- **Total Billed:** `$0.248985` across 24 billed LLM calls (64 steps total; 0 watch alerts; 0 CAPTCHAs; 0 API quota errors)
- **Saved Flow:** `flow.7f497c87-47f5-4799-a2a3-93033d166019` (5 nodes)

## Executive Summary

The model successfully navigated to YouTube, searched for `'TypeScript tutorial'`, and **visually read and accurately listed all 5 organic video results** (title, channel, views, duration, sponsored ads excluded) in its prose answers (`0015`, `0017`, `0049`, `0055`, `0057`).

However, the run failed on budget (`$0.2490 / $0.25`) because **three compounding root-cause defects prevented structured `read_list` extraction from ever capturing organic video rows**:

1. **`read_list` heterogeneous-child prototype lock on Ad #0 (`0028`, `0030`, `0054`):** Although `<ytd-section-list-renderer>` unwrapped cleanly in the page view into **25 direct children** under `[n4kmi]` (5 Sponsored ads + 20 organic videos, 28.4 KB total — **no 3 MB mega-row!**), child `#0` (`[nxd2b]`) was a Sponsored ad (`<ytd-ad-slot-renderer>`). Every `read_list` on `[n4kmi]` locked onto the ad-slot prototype and returned **only the 5 Sponsored ad rows (`googleadservices.com`) and 0 of the 20 organic `<ytd-video-renderer>` rows**, falsely reporting `coverage.complete: true`.
2. **Premature `settled: true` after YouTube SPA search submit (`0008`, `0010`):** `loading.ts` eliminated the old 15–40s spinner stalls (every browser step ran in 3.9–8.8 s), **but** after submitting search at `0008` (`5.1 s`), `settled: true` fired while the URL had changed to `/results?search_query=TypeScript+tutorial` yet the DOM still rendered the stale `1,085`-char homepage shell (`"Try searching to get started"`). Only `[nlqgx]` (YouTube's top masthead bar) was offered as a list, anchoring the model onto `[nlqgx]` for 5 wasted reads.
3. **5x–7x pricing cliff above 100k input tokens (`0018`, `0027`, `0029`, `0031`, `0034`, `0058`):** Once prompt size crossed `100,000` input tokens, per-call cost jumped from `~$0.004` to `$0.029–$0.036`. Those 6 calls alone consumed **`$0.191504` (76.9% of total spend)**.

---

## Audit Verification Matrix

| Check | Verdict | Observed Evidence |
| --- | --- | --- |
| **(a) Core-minted `n…` IDs (no `tN`)** | **PASS** | **482 distinct base-36 `n…` handles** (`nlqgx`, `nbgff`, `nncpc`, `njyyf`, `n4kmi`, `nakkj`, `nztzd`, …) across all 64 steps; **0 legacy `tN` handles** in any `request.txt`, `call.json`, or `result.json`. |
| **(b) `<ytd-section-list-renderer>` unwrapping** | **PARTIAL** | **View unwrapped cleanly (no 3 MB mega-row):** search results view was `28.4 KB` (430 lines) in Attempt 1 and `27.6 KB` (432 lines) in Attempt 2; max `read_list` `result.json` was `62.6 KB`; max single row was `2,608 bytes` (`n4kmi`) / `843 bytes` (`nlqgx`). **Broken in `read_list` extraction:** `[n4kmi]` exposed 25 children (5 ads + 20 videos) in `view`, but `read_list(n4kmi)` returned **only the 5 Sponsored ads and 0 videos**. |
| **(c) `loading.ts` spinner waits** | **PARTIAL** | **No 15–40s spinner stalls:** all 17 live browser actions finished in `3.9–8.8 s` (`navigate`: `7.3–8.8 s`, `type`: `3.9–5.1 s`, `read`: `6.9–7.1 s`, `read_list`: `5.8–8.7 s`). **Premature settle:** `0008 type` (`5.1 s`) and `0010 read_list` (`7.6 s`) both returned `settled: true` on the stale `1,085`-char homepage shell while `/results?search_query=TypeScript+tutorial` had not finished rendering. |
| **(d) Cache hit % & per-call cost** | **MIXED** | Total **58.4% cache hit** (`970,169 / 1,662,195` input tokens): Attempt 1 **64.9%** (`$0.1879`, 17 billed calls), Attempt 2 **40.0%** (`$0.0611`, 7 billed calls). Early cached decide calls (`0005`, `0007`, `0009`) hit **89.9–91.6%** at `$0.00051–$0.00054/call`. Calls **>100k tokens** spiked 5x–7x to `$0.0289–$0.0364/call` (76.9% of total spend). |
| **(e) Offline sim & Attempt 2 replay** | **PASS (mech) / FAIL (data)** | Offline sim ran twice and succeeded in milliseconds (`0036–0040`: `441 ms`, `0060–0064`: `547 ms`, 0 calls). Attempt 2 continuation **held**, replayed all 5 saved Flow nodes live (`0041–0045`, `33.6 s`) with **0 decision calls**, then triggered judge (`0047`, `flow_not_proven`), fell back to `explore`, and spent **5 decision calls + 2 judge calls (7 total calls)**. |
| **(f) Safety / Guardrails** | **PASS** | Read-only preserved (step `0006` blocked `send_or_publish`), 0 watch alerts, 0 CAPTCHAs, 0 API errors. Network guard blocked 1 YouTube service worker destination (no visible breakage). |

---

## Detailed Findings

### (a) Core-Minted `n…` Node IDs
- Regex scan over every `request.txt`, `result.json`, and `call.json` across steps `0001–0064`:
  - Core-minted `n[0-9a-z]{4}` handles: **482 unique IDs** (e.g., masthead list `nlqgx`, search field `nbgff`, search button `nncpc`, Home link `njyyf`, search results list `n4kmi`, organic video items `nakkj`, `nv4os`, `nztzd`, `nrg2d`, `npygm`, `nss2k`).
  - Legacy `t\d+` handles: **0 occurrences**.

### (b) YouTube `<ytd-section-list-renderer>` Unwrapping & The Ad-Slot Prototype Bug
1. **View unwrapping succeeded:** In `0012-tool-core.run_node/result.json` (`view` = `28,441` bytes, 430 lines), `[n4kmi] list · read_list` had **25 direct children**:
   - **5 Sponsored ads (`#0, #3, #6, #12, #18`):** `[nxd2b]` (*"6-Week MIT Online AI Course"*), `[ncgzm]` (*"The Next Layer of AI Analytics"*), `[ngmho]` (*"Scale Testing Without Rewriting Scripts"*), `[njw3i]` (*"Your personal research analyst"*), `[n6rtk]` (*"Agentic coding for all"*).
   - **20 organic videos (`#1, #2, #4, #5, #7–#11, #13–#17, #19–#24`):** `#1` `[nakkj]` *"TypeScript Tutorial for Beginners"* (Programming with Mosh, `1:04:28`, `2.3M`), `#2` `[nv4os]` *"TypeScript Crash Course 2027..."* (Traversy Media), `#4` `[nztzd]` *"TypeScript in 100 Seconds"* (Fireship, `2:25`, `1.2M`), `#5` `[nrg2d]` *"Learn TypeScript – Full Tutorial"* (freeCodeCamp.org, `4:46:25`, `1.8M`), `#7` `[npygm]` *"TypeScript - The Basics"* (Fireship, `12:01`, `1.7M`), etc.
   - Zero mega-rows: no single row exceeded `2,608` bytes.
2. **Why `read_list(n4kmi)` failed (`0028`, `0030`, `0054`):**
   - `result.json` returned `captured: 5, shown: 5, coverage: { complete: true, allPartsCaptured: true }`, `listKey: "list:58c22d5f494c2b1e"`.
   - All 5 rows were `https://www.googleadservices.com/pagead/aclk?...` ad links with ad-specific columns (`span.ytAttributedStringHost.ytAttributedStringWhiteSpacePreWrap.ytwAdDetailsLineViewModelHostTextStyleStandard`, `div.ytBadgeShapeText`, etc.).
   - **Root cause:** Because child `#0` of `[n4kmi]` is a `<ytd-ad-slot-renderer>` rather than `<ytd-video-renderer>`, `read_list`'s row-extraction classifier locked onto the first child's tag/DOM signature and filtered out all 20 `<ytd-video-renderer>` siblings.
3. **Why `read_list(nlqgx)` returned masthead chrome (`0010`, `0014`, `0021`, `0026`, `0032`):**
   - `[nlqgx]` is YouTube's top masthead (`ytd-masthead`), exposed as a 3-item `list · read_list` (`Guide/Logo/Skip`, `Search + 50+ autocomplete tokens`, `Settings/Sign in`), yielding **3 rows × 58 columns** with raw CSS class column names (`yt-searchbox_yt-searchbox-filled-query_..._55`).

### (c) `loading.ts` Timing & Premature SPA Settle
- **All live browser action durations (ms):**
  - Attempt 1: `0002 navigate` `8,824` | `0004 type (refused)` `3,331` | `0008 type (submit)` `5,116` | `0010 read_list` `7,649` | `0012 read` `7,071` | `0014 read_list` `6,294` | `0021 read_list` `7,034` | `0026 read_list` `7,011` | `0028 read_list` `7,342` | `0030 read_list` `6,859` | `0032 read_list` `5,769`.
  - Attempt 2: `0041 flow.navigate` `7,334` | `0042 flow.type` `3,880` | `0043 flow.read` `6,856` | `0044 flow.read_list` `7,911` | `0045 flow.read_list` `7,575` | `0054 read_list` `8,742`.
- **Zero 15–40s spinner stalls** (max live action was `8.82 s`).
- **Premature settle bug on YouTube Polymer SPA navigation:** At `0008` (`5,116 ms`), `url` had already updated to `https://www.youtube.com/results?search_query=TypeScript+tutorial`, but `settled: true` returned the stale homepage DOM (`title: YouTube`, `"Try searching to get started"`, `1,085` chars, only `[nlqgx]`). That stale state persisted through `0010` (`+7,649 ms` = `12.8 s` post-submit) and only resolved by `0012` (`title: "TypeScript tutorial - YouTube"`, `28,441` chars, `[n4kmi]` mounted).

### (d) Cache Hit % & Per-Call Cost Breakdown

| Step | Att | Kind | Duration | Req KB | Input | Cache Hit | Hit % | Cache Write | Output | Cost (USD) | $/M Input |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0001 | 1 | chat | 1,540 ms | 12.4 | 3,809 | 0 | 0.0% | 3,805 | 158 | $0.000555 | $0.1457 |
| 0003 | 1 | decide | 2,062 ms | 59.9 | 19,747 | 11,451 | 58.0% | 7,995 | 215 | $0.001251 | $0.0634 |
| 0005 | 1 | decide | 4,364 ms | 62.2 | 20,650 | 18,881 | 91.4% | 926 | 288 | $0.000533 | $0.0258 |
| 0007 | 1 | decide | 2,090 ms | 63.1 | 21,003 | 19,242 | 91.6% | 709 | 248 | $0.000510 | $0.0243 |
| 0009 | 1 | decide | 3,084 ms | 64.5 | 21,563 | 19,386 | 89.9% | 872 | 212 | $0.000539 | $0.0250 |
| 0011 | 1 | decide | 3,634 ms | 103.3 | 40,812 | 19,627 | 48.1% | 16,098 | 245 | $0.002840 | $0.0696 |
| 0013 | 1 | decide | 3,152 ms | 136.2 | 56,713 | 35,094 | 61.9% | 19,762 | 374 | $0.003194 | $0.0563 |
| 0015 | 1 | decide | 4,604 ms | 170.3 | 74,176 | 38,635 | 52.1% | 30,086 | 736 | $0.005061 | $0.0682 |
| 0017 | 1 | decide | 4,051 ms | 170.8 | 74,349 | 52,500 | 70.6% | 16,346 | 568 | $0.003403 | $0.0458 |
| **0018** | **1** | **judge** | **7,510 ms** | **284.5** | **129,324** | **68,846** | **53.2%** | **0** | **1,092** | **$0.036411** | **$0.2816** |
| 0020 | 1 | decide | 3,087 ms | 179.9 | 78,788 | 52,500 | 66.6% | 24,291 | 393 | $0.003958 | $0.0502 |
| 0023 | 1 | decide | 4,172 ms | 210.6 | 93,625 | 52,500 | 56.1% | 38,944 | 404 | $0.005813 | $0.0621 |
| 0025 | 1 | decide | 3,466 ms | 208.2 | 92,862 | 66,299 | 71.4% | 24,382 | 375 | $0.004116 | $0.0443 |
| **0027** | **1** | **decide** | **2,979 ms** | **236.2** | **106,845** | **66,389** | **62.1%** | **38,091** | **243** | **$0.028916** | **$0.2706** |
| **0029** | **1** | **decide** | **4,836 ms** | **249.6** | **118,517** | **80,188** | **67.7%** | **35,804** | **578** | **$0.029094** | **$0.2455** |
| **0031** | **1** | **decide** | **3,404 ms** | **263.1** | **130,197** | **91,700** | **70.4%** | **35,795** | **280** | **$0.029008** | **$0.2228** |
| **0034** | **1** | **decide** | **4,944 ms** | **294.0** | **145,143** | **103,201** | **71.1%** | **39,021** | **673** | **$0.032691** | **$0.2252** |
| 0047 | 2 | judge | 4,687 ms | 160.7 | 83,158 | 0 | 0.0% | 7,402 | 601 | $0.008801 | $0.1058 |
| 0049 | 2 | decide | 4,911 ms | 101.2 | 41,464 | 11,451 | 27.6% | 27,793 | 738 | $0.004180 | $0.1008 |
| 0051 | 2 | decide | 2,076 ms | 102.1 | 41,756 | 23,821 | 57.0% | 15,548 | 203 | $0.002522 | $0.0604 |
| 0053 | 2 | decide | 2,617 ms | 102.8 | 42,057 | 23,821 | 56.6% | 15,692 | 240 | $0.002574 | $0.0612 |
| 0055 | 2 | decide | 5,348 ms | 121.4 | 55,901 | 23,965 | 42.9% | 29,145 | 895 | $0.004609 | $0.0825 |
| 0057 | 2 | decide | 4,672 ms | 121.3 | 55,879 | 37,562 | 67.2% | 15,548 | 850 | $0.003021 | $0.0541 |
| **0058** | **2** | **judge** | **6,154 ms** | **240.5** | **113,857** | **53,110** | **46.6%** | **0** | **942** | **$0.035384** | **$0.3108** |

- **Attempt 1 totals:** 17 billed calls (`1 chat + 15 decide + 1 judge`), `1,228,123` input tokens, `796,439` cache hits (**64.9%**), `332,927` cache writes, `7,082` output tokens, **`$0.187894`**.
- **Attempt 2 totals:** 7 billed calls (`0 chat + 5 decide + 2 judge`), `434,072` input tokens, `173,730` cache hits (**40.0%**), `111,128` cache writes, `4,469` output tokens, **`$0.061091`**.
- **Grand total:** 24 billed calls, `1,662,195` input tokens, `970,169` cache hits (**58.4%**), `444,055` cache writes, `11,551` output tokens, **`$0.248985`**.
- **Long-context cost cliff (>100k input tokens):** Bold rows (`0018`, `0027`, `0029`, `0031`, `0034`, `0058`) averaged `$0.0319/call` (`$0.22–$0.31/M`) vs `$0.0030/call` (`$0.02–$0.10/M`) for the 18 calls under 100k tokens.

### (e) Offline Simulation & Attempt 2 Replay
- **Saved Flow (`flow.7f497c87-47f5-4799-a2a3-93033d166019`, 5 nodes):**
  1. `web-automation.navigate` (`"https://www.youtube.com/"`)
  2. `web-automation.type` (`target: field`, `"TypeScript tutorial"`, bound parameter)
  3. `web-automation.read` (`target: Home` — residual exploration step from `0012`)
  4. `web-automation.read_list` (`target: list` — `n4kmi`, ads only)
  5. `web-automation.read_list` (`target: list` — `nlqgx`, masthead chrome — overwrote output!)
- **Offline simulations:**
  - `0036–0040` (end of Attempt 1): all 5 nodes succeeded in **441 ms** (`56 / 27 / 104 / 127 / 127 ms`), **0 LLM calls**.
  - `0060–0064` (end of Attempt 2): all 5 nodes succeeded in **547 ms** (`41 / 23 / 79 / 144 / 260 ms`), **0 LLM calls**.
- **Attempt 2 live replay & fallback:**
  - Continuation from Attempt 1 **held**.
  - `0041–0045` replayed all 5 nodes live on YouTube in **33,556 ms** (`7,334 / 3,880 / 6,856 / 7,911 / 7,575 ms`) with **0 decision calls**.
  - `0046-note` triggered `0047-judge` (`flow_not_proven`), which accurately rejected the 3 masthead rows and handed back to `explore`.
  - Attempt 2 then executed **5 decision calls** (`0049`, `0051`, `0053`, `0055`, `0057`) + **2 judge calls** (`0047`, `0058`) before hitting the shared `$0.25` cap (`$0.248985` cumulative).

---

## Complete Defect & Waste Log (by Step)

| # | Severity | Steps | Defect / Waste | Cost / Time Impact |
| --- | --- | --- | --- | --- |
| 1 | **Critical** | `0028`, `0030`, `0054` | **`read_list(n4kmi)` locked onto Ad #0 (`<ytd-ad-slot-renderer>`)**, extracting only the 5 Sponsored ad URLs and dropping all 20 `<ytd-video-renderer>` rows while claiming `coverage.complete: true`. Primary cause of both attempt failures. | Forced loop exhaustion & both `budget_out` failures |
| 2 | **High** | `0008`, `0010` | **Premature `settled: true` on YouTube SPA search submit:** returned `1,085`-char homepage shell (`"Try searching to get started"`) for `12.8 s` after submit even though URL was already `/results?search_query=TypeScript+tutorial`. Caused model to anchor on `[nlqgx]` masthead and spend `0011–0012` probing `Home`. | `+$0.0034`, `+14.7 s`, poisoned Flow with `read(Home)` + `nlqgx` |
| 3 | **High** | `0018`, `0027`, `0029`, `0031`, `0034`, `0058` | **>100k token long-context pricing cliff (5x–7x jump):** unpruned repeated `read_list` payloads (33–62 KB each) and 240–285 KB judge prompts pushed 6 calls past `100k` input tokens. | **`$0.191504` (76.9% of total spend)** |
| 4 | **Medium** | `0010`, `0014`, `0021`, `0026`, `0032` | **YouTube masthead `[nlqgx]` offered as top-level `list · read_list` (3 rows × 58 CSS-class columns):** model read it 5 times, overwriting `n4kmi` at `0032` and baking masthead chrome into the final Flow output. | 5 redundant reads (`~33.7 s` + prompt bloat) |
| 5 | **Medium** | `0015–0016`, `0049–0050`, `0055–0056` | **3× `result_processing.invalid` refusals:** model tried `processing.process: null` ("answer in words") while a prior `read_list` declaration existed (`Action-only N/A cannot erase an existing data declaration`). | `$0.013850`, `14.9 s` |
| 6 | **Medium** | `0036–0045`, `0060–0064` | **Saved Flow retained exploratory `read(Home)` + duplicate `read_list` (`n4kmi` then `nlqgx`):** Flow compaction failed to drop `0012` (`read` on `Home`) and the non-useful `nlqgx` overwrite. | Wasted `~14.4 s` per Attempt 2 replay; guaranteed wrong replay output |
| 7 | **Low** | `0003–0004` | Model passed `type` to search button `[nncpc]` instead of search input `[nbgff]` (`environment.action_not_offered`). | `$0.001251`, `5.4 s` |
| 8 | **Low** | `0005–0006` | Model tagged search submit as `consequences: ["send_or_publish"]` (`answer_first.outside_scope`). | `$0.000533`, `4.4 s` |
| 9 | **Low** | `0051–0052` | Model called `core.show_more` with `run: "initial.core.show_more"` (`core.show_more.unknown_run`). | `$0.002522`, `2.2 s` |
| 10 | **Info** | Run-wide | Network guard blocked 1 YouTube service worker request (`https://www.youtube.com`); no functional impact on results page. | None observed |

---

## Artifact Paths

- **Steps index (64 steps):** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbmkaat-045c95dc\steps\index.md`
- **Lab review:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r2\attempts\run-mxbmkaat-045c95dc\review.md`
- **Attempt telemetry JSON:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r2\attempts\run-mxbmkaat-045c95dc\attempt.json`
- **Attempt 1 Flow chart (PNG / SVG):**
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r2\attempts\run-mxbmkaat-045c95dc\attempt-1\flow.png`
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r2\attempts\run-mxbmkaat-045c95dc\attempt-1\flow.svg`
- **Attempt 1 answer screenshot:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r2\attempts\run-mxbmkaat-045c95dc\attempt-1\answer-turn.jpg`
- **Attempt 2 Flow chart (PNG / SVG):**
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r2\attempts\run-mxbmkaat-045c95dc\attempt-2\flow.png`
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r2\attempts\run-mxbmkaat-045c95dc\attempt-2\flow.svg`
- **Attempt 2 answer screenshot:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r2\attempts\run-mxbmkaat-045c95dc\attempt-2\answer-turn.jpg`
- **Watch alerts (0 alerts):** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\real-yt-r2-21596\watch-alerts.ndjson`

---

## Not Verified / Open Questions

- Did not inspect source code of `read_list` row-prototype selection or `loading.ts` (read-only audit brief; no source files touched).
- Confirmed empirically from artifacts that `[n4kmi]` had 5 ads + 20 videos in `view` while `read_list(n4kmi)` extracted only the 5 ads — recommending direct inspection of `read_list` heterogeneous-child grouping (picking majority tag/card shape or unifying heterogeneous children instead of locking onto child `#0`) and SPA route-change settle detection in `loading.ts` (waiting for title/main-content swap after URL change on `/results`).
