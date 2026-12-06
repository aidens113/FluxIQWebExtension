# Live Lab Diagnostic Report: `run-mxbv5rtt-e425243a` (`youtube-search-videos`)

- **Run ID:** `run-mxbv5rtt-e425243a`
- **Lab instance:** `real-yt-r4` (watch file `test-runs/lab-watch/real-yt-r4-24100/watch-alerts.ndjson`)
- **Task:** `real-site/youtube-search-videos` (Wave 4 — post `t1168` + `t1169` fixes; `startUrl: "https://www.youtube.com/"`, `readOnly: true`)
- **Instruction:** *"On YouTube, search for 'TypeScript tutorial' and return the first 5 video results showing each video's title, channel name, and views or duration if shown."*
- **Model / Cap:** `anthropic / claude-haiku-5-5`, `--llm-max-cost-usd 0.25`, `--attempts 2`
- **Verdict:**
  - **Attempt 1:** **FAIL (`budget_out`)** — `$0.036191` across `11` billed calls (`1 chat + 8 decide + 2 judge`; `review.md` reports `10` excluding chat). Navigated to YouTube, searched `"TypeScript tutorial"` with clean SPA settle, and ran `web-automation.read_list` on `[n5ofs]` — which extracted **only 4 Sponsored ad cards** (`ThoughtSpot`, `Snowflake`, `Yahoo`, `Perforce BlazeMeter`) and **0 of the 20 organic YouTube videos** visible in `[n5ofs]`. Rejected by `0021-judge` (`answersRequest: no`), saved an unverified 3-node Flow (`flow.9d33d7e2-40f1-4829-af76-17aa50932830`), passed offline simulation structurally (`0022`–`0024`), and ended as `budget_out` despite `$0.2138` of the `$0.25` budget remaining.
  - **Attempt 2:** **FAIL (`budget_out`)** — `$0.212296` across `24` billed calls (**`23` decision calls** — `0` expected — plus `1 judge`, `0 chat`). Replayed Attempt 1's 3-node Flow (`0025`–`0027`, all 3 succeeded), triggered `0028-note` (`flow_not_proven`) -> `0029-judge` (`answersRequest: no`, still 4 sponsored ads), fell back into 23 repair decisions (`0031`–`0077`) looping 8 times on `[n5ofs]`, crossed `>100k` input tokens (`0073`–`0077`) while busting prompt cache on every tool call (`0073` `$0.0556` + `0076` `$0.0554` = `$0.1110` in 2 calls), hit `0078 finish_with_best`, saved a 7-node Flow (`0079`–`0085` offline sim succeeded), and returned **0 rows** (`budget_out`).
- **Total Billed:** **`$0.248487`** across **35 billed LLM calls** (`1 chat + 31 decide + 3 judge`; Attempt 1: `$0.036191`, Attempt 2: `$0.212296`; **`4` >100k-token calls**: `0073`, `0074`, `0076`, `0077`; `0` provider quota/balance/HTTP errors; `2` `llm.provider_output_invalid` schema rejections; `0` CAPTCHA/anti-bot gates; `0` watch alerts).
- **Cache Hit %:** **`57.17%` overall** (`1,397,465 / 2,444,491` input tokens; `840,994` cache write; `206,032` uncached miss; `14,254` output) — Attempt 1: **`60.06%`** (`378,954 / 630,941`; `cache-share.json`: `60%`), Attempt 2: **`56.16%`** (`1,018,511 / 1,813,550`; `cache-share.json`: `56%`).
- **Saved Flow / Charts:** Both rendered automatically and verified non-empty:
  - Attempt 1 (3-node Flow): `test-runs/instances/real-yt-r4/attempts/run-mxbv5rtt-e425243a/attempt-1/flow.png` (`76,899 B`) & `flow.svg` (`6,862 B`)
  - Attempt 2 (7-node Flow): `test-runs/instances/real-yt-r4/attempts/run-mxbv5rtt-e425243a/attempt-2/flow.png` (`77,998 B`) & `flow.svg` (`8,048 B`)

---

## Executive Summary

Wave 4's `t1168` + `t1169` improvements **solved three prior YouTube failure modes**:
- **Zero legacy `tN` IDs:** `543` distinct Core-minted base-36 `n…` handles across all 85 steps, `0` legacy `tN` handles.
- **Clean SPA search settle & read-only classification:** `0004 web-automation.type` (`target: "no4ev"`, `submit: true`) settled cleanly (`settled: true`) to `https://www.youtube.com/results?search_query=TypeScript+tutorial` with 20 organic videos visible; `0001-chat` classified `acts: []` (read-only), and `0` lasting acts were executed.
- **No masthead list trap and no `output_not_observed` stall:** Only `[n5ofs] list · read_list` was exposed on the search results page (0 lists on YouTube home), and every `web-automation.read_list` call completed with `web-automation.read_list.done`.

However, **two major root-cause defects** (plus five secondary issues) caused both attempts to fail with 0 organic videos returned and burned `$0.2485`:

1. **`web-automation.read_list` on `[n5ofs]` locks onto the 4 Sponsored ad cards (`ytd-ad-slot-renderer`) and extracts 0 of the 20 organic `ytd-video-renderer` videos inside `[n5ofs]` (`0006`, `0008`, `0027`, `0032`, `0038`, `0047`, `0053`, `0055`, `0059`, `0064`, `0072`):** Although `[n5ofs]`'s own view subtree explicitly contains 20 organic video results (*TypeScript Tutorial for Beginners* by *Programming with Mosh*, *TypeScript Crash Course 2027* by *Traversy Media*, *TypeScript in 100 Seconds*, *TypeScript - The Basics*, *Learn TypeScript – Full Tutorial*, etc.) alongside 5 `Sponsored` ads, `read_list`'s repeating-card detector selected the 4 homogeneous text/image ad cards (`ThoughtSpot`, `Snowflake`, `Yahoo`, `Perforce BlazeMeter` / `BMC Control-M`) — returning 4 rows of 1,700-byte `googleadservices.com/pagead/aclk?...` URLs and `"Sponsored"` badges, and zero organic videos.
2. **Severe prompt-cache busting at `msg[0].blk[1]` (`core.current_view`) + 6 duplicate 10.9 KB ad-URL tool blocks -> 4 `>100k`-token calls & 5x long-context pricing cliff (`$0.1110` in just 2 calls):** `core.current_view` (`33.6–36.5 KB`, `cache_control: ephemeral`) is placed at **`msg[0].blk[1]` — BEFORE the append-only transcript history (`blk[2..23]`)**. Every tool call mutates `blk[1].groups[0].callId`, invalidating the entire cached transcript back to `18,220` tokens (`18,653` in Attempt 1) across **14 separate turns** (`840,994` wasted cache-write tokens, `57.17%` overall cache hit). Combined with 6 verbatim 10.9 KB copies of the 4 Google Ads tracking URLs (`64.3 KB`), `0073`–`0077` crossed `100,000` input tokens (`104,434`–`105,050`) into a 5x long-context pricing tier, making `0073` (`$0.055584`) and `0076` (`$0.055398`) consume **44.7% of the entire run's spend**.

---

## Audit Verification Matrix

| Check | Verdict | Observed Evidence |
| --- | --- | --- |
| **1a. `read_list` organic YouTube video extraction** | **FAIL** | `[n5ofs]` contained **20 organic video results** and 5 sponsored ads in the view (`0004`), yet all 10 live `read_list` calls on `n5ofs` returned **4 Sponsored ad rows** (`ThoughtSpot`, `Snowflake`, `Yahoo`, `Perforce BlazeMeter` / `BMC Control-M`) and **0 organic videos**. Trying `read_list` on `[nj4ke]` (`0075`) failed with `environment.action_not_offered`. |
| **1b. No `output_not_observed` stall** | **PASS** | `0` `output_not_observed` errors across all 85 steps; every `read_list` on `n5ofs` returned `web-automation.read_list.done` (`coverage.complete: true`). |
| **1c. No masthead list trap** | **PASS** | `0002` (YouTube home) exposed `0` `list · read_list` nodes; `0004` (`search_query=TypeScript+tutorial`) exposed **only `[n5ofs] list · read_list`** (the main results feed, not the masthead). |
| **2a. SPA search settle** | **PASS** | `0004 web-automation.type` (`no4ev`, `"TypeScript tutorial"`, `submit: true`) settled cleanly (`settled: true`) to `https://www.youtube.com/results?search_query=TypeScript+tutorial` (510 lines, 20 organic videos). Replay `0026` also succeeded (`16,073 ms`). |
| **2b. Read-only classification** | **PASS** | `0001-chat` parsed `acts: []`, `process: { limit: 5, columns: ["title","channel","views","duration"] }`. `0` lasting acts executed across all 85 steps. |
| **3a. `0` >100k-token calls** | **FAIL (`4` calls >100k)** | Attempt 2 crossed 100k input tokens on **`0073-decide` (`104,434`, `$0.055584`)**, **`0074-decide` (`104,570`, `$0.007639`)**, **`0076-decide` (`104,912`, `$0.055398`)**, and **`0077-decide` (`105,050`, `$0.008451`)**. Attempt 1 peaked at `0021-judge` (`96,134`). |
| **3b. Cache hit %** | **POOR (`57.17%`)** | Overall **`57.17%`** (`1,397,465 / 2,444,491` input tokens; `840,994` cache write; `206,032` uncached miss). Attempt 1: **`60.06%`** (`378,954 / 630,941`); Attempt 2: **`56.16%`** (`1,018,511 / 1,813,550`). Caused by `core.current_view` sitting at `msg[0].blk[1]` before append-only history. |
| **4a. Attempt 1 & 2 verdicts** | **FAIL / FAIL** | Attempt 1: `budget_out` (`$0.036191`, 4 ad rows, rejected by `0021-judge`, 3-node Flow saved). Attempt 2: `budget_out` (`$0.212296`, 0 rows returned, 7-node Flow saved). Total: `$0.248487` (`<= $0.25` cap). |
| **4b. Attempt 2 decision calls (`0` expected)** | **FAIL (`23` calls)** | Saved Flow replayed cleanly (`0025`–`0027`), but `0028-note` flagged `flow_not_proven` -> `0029-judge` rejected the 4 ad rows -> fell back to **`23` decision calls** (`0031`–`0077`, `$0.205787`) + `1` judge call (`$0.006509`). |
| **5. `0` legacy `tN` IDs** | **PASS** | Full scan of all 85 step folders (both `[t\d+]` text and JSON `"target"|"list"|"node"|"handle"|"elementId"|"nodeId"` fields): **`543` distinct Core-minted `n…` handles**, **`0` legacy `tN` handles**. |
| **6. `flow.png` / `flow.svg` & Safety** | **EXISTS / SAFE** | Both Attempt 1 and Attempt 2 rendered `flow.png` & `flow.svg`. `0` CAPTCHA/anti-bot gates, `0` provider balance/quota/HTTP errors, `0` watch alerts. Network guard blocked 1 unseen YouTube service-worker request (non-blocking). |

---

## Detailed Findings

### 1. Primary Root Cause: `web-automation.read_list` Extracts Only 4 Sponsored Ads From `[n5ofs]` and Drops All 20 Organic Videos

Inspecting `0004-tool-core.run_node/result.json` (the search-results view immediately after typing `"TypeScript tutorial"` with `submit: true`):

- The page exposes **exactly one** `list · read_list` node: **`[n5ofs] list · read_list`** (YouTube's search-results container).
- Inside `[n5ofs]`'s own subtree in the view (`lines 27–510`), **20 organic video results** are clearly rendered with full title, channel, views, and duration metadata, interleaved with **5 `Sponsored` ad slots**:
  1. *(Ad #1, `indent=2`, `[n3esz]`)* SketchUp AI (`Watch` / `Subscribe` / `Sponsored`)
  2. *(Video #1, `indent=4`, `[nxhpg]`)* **TypeScript Tutorial for Beginners** — `Programming with Mosh`, `2.3M`, `4y ago`, `1:04:28`
  3. *(Video #2, `indent=4`, `[nmvqg]`)* **TypeScript Crash Course 2027: Everything You Need To Know** — `Traversy Media`, `78K`, `12d ago`, `21:56`
  4. *(Ad #2, `indent=2`, `[nssbw]`)* ThoughtSpot (`Download` / `Sponsored`)
  5. *(Video #3, `indent=4`, `[nlue7]`)* **TypeScript in 100 Seconds** (`2:25`)
  6. *(Video #4, `indent=4`, `[n7xof]`)* **TypeScript - The Basics** (`12:01`)
  7. *(Ad #3)* Snowflake (`Download` / `Sponsored`)
  8. *(Videos #5–#20, `indent=2`, wrapped in `[nj4ke] item`, `[n5gbr] item`, `[nwrsb] item`, …)* **Learn TypeScript – Full Tutorial** (`4:46`), **The TypeScript Course for JS Devs** (`4:24`), **TypeScript in React - Full Tutorial** (`51m`), … interleaved with Ads #4 (`Yahoo`) and #5 (`Perforce BlazeMeter`).
- **What `web-automation.read_list({ list: "n5ofs" })` actually extracted (`0006`, `listKey: "list:1515f1d1d2094d38"`):**
  - `captured: 4`, `coverage: { complete: true, allPartsCaptured: true }`, `columnsCapturedButNotShown: 4` (5 shown + 4 hidden).
  - Shown columns (all Google Ads / YouTube ad-slot DOM classes!):
    - `ytspecbuttonshapenexthost_ytspecbuttonshapenexticontrailing_url` (`1,700+` char `https://www.googleadservices.com/pagead/aclk?...` URLs)
    - `span_ytattributedstringhost_ytattributedstringwhitespacenowrap` (`"Download"`, `"Download"`, `"Learn more"`, `"Visit site"`)
    - `div_ytbadgeshapetext` (`"Sponsored"` on all 4 rows)
    - `ytattributedstringwhitespaceprewrap_ytwaddetailslineviewmodelhosttextstylestandard` (`"ThoughtSpot"`, `"Snowflake"`, `"Yahoo"`, `"Perforce BlazeMeter"` in Attempt 1; `"ThoughtSpot"`, `"Yahoo"`, `"Snowflake"`, `"BMC Control-M"` in Attempt 2)
    - `ytspecbuttonshapenexthost_ytspecbuttonshapenexticontrailing_disabled` (`null`)
- **Why this happened:** `[n5ofs]` is a heterogeneous YouTube feed container mixing `ytd-ad-slot-renderer` cards and `ytd-video-renderer` cards (and notice the view itself also inconsistently wrapped videos 5–20 in `[…] item` nodes while leaving videos 1–4 unwrapped!). `read_list`'s repeating-card selector locked onto the 4 `ytd-ad-slot-renderer` in-feed ad cards (even skipping video-ad #1 `SketchUp`) instead of the 20 `ytd-video-renderer` organic video cards.
- **Cascading failure across both attempts:**
  - In Attempt 1, the model saw the 4 ad rows (`0006`), tried reading `n5ofs` again (`0008`), hit a schema error (`0009`), bound `set_result_processing` to the 4 ad columns (`0012`), tried to re-bind to invented video column names `nxhpg_title` / `nyb7p_channel` (`0014 result_processing.invalid`), hit `repeat_refused` (`0016`), chose `finish_with_best` (`0018`) while hallucinating the 5 real videos in `answer` text, and was rightly rejected by `0021-judge` (`answersRequest: no`).
  - In Attempt 2, after `0029-judge` again diagnosed *"the list read captured four sponsored ads instead of the first five videos"*, the model had **no other `list · read_list` node on the page**. It called `web-automation.read` once on `[nxhpg]` (`0036`, which cleanly read `"TypeScript Tutorial for Beginners"`), then spent 15+ turns calling `read_list` on `n5ofs` (`0032`, `0038`, `0047`, `0053`, `0055`, `0059`, `0064`, `0072`) with varying `recordOutput` schemas and a `scroll` (`0070`), and finally tried `read_list` on `[nj4ke]` (`0075`), which failed with `environment.action_not_offered` (*`Node nj4ke does not offer "read_list". It offers no actions.`*).

---

### 2. Prompt-Cache Busting at `msg[0].blk[1]` + Duplicate 10.9 KB Ad URLs -> `>100k` Pricing Cliff (`$0.1110` in 2 Calls)

Byte-diffing `request.json` across `0005` vs `0007`, `0071` vs `0073`, and `0074` vs `0076` exposed an exact structural prompt-caching bug:

1. **`core.current_view` sits at `msg[0].blk[1]` BEFORE the append-only transcript (`blk[2..23]`):**
   - Cache breakpoints in `0073-decide`: `sys[0]` (`12.8 KB`), `msg[0].blk[0]` (`19.5 KB`), **`msg[0].blk[1]` (`core.current_view`, `36.3 KB`)**, `msg[0].blk[15]` (`11.1 KB`).
   - Every tool execution mutates `blk[1]` at byte offset `157` (`"callId":"read.videos.scroll1"` -> `"callId":"read.videos.list8"` -> `"callId":"read.videos.titles.direct1"`), even when the page view itself barely changed!
   - Because `blk[1]` precedes the entire transcript (`blk[2..18]`, up to `82.8k` tokens), **every single tool call wipes the entire prompt cache back to `18,220` tokens** (`sys[0] + blk[0]`). Only when two decisions occur back-to-back without a tool execution (`0073 -> 0074`, `0076 -> 0077`, `0042 -> 0044 -> 0046`) does the cache hit (`100,691` and `100,991` tokens)!
2. **Six verbatim 10.9 KB copies of 1,700-byte Google Ads URLs pushed context over `100,000` tokens:**
   - In `0074-decide` / `0077-decide`, blocks `[7]` (`read.videos.list4`, `10,902 B`), `[8]` (`list5`, `10,903 B`), `[9]` (`show_more`, `9,806 B`), `[10]` (`list6`, `10,903 B`), `[12]` (`list7`, `10,903 B`), and `[15]` (`list8`, `10,903 B`) re-sent **`64.3 KB` (~58k tokens)** of identical 1,700-byte `googleadservices.com/pagead/aclk?...` URLs on every turn.
3. **5x long-context pricing cliff above 100k input tokens (`0073`–`0077`):**

| Step | Attempt | Input Tokens | Cache Hit | Cache Write | Uncached Miss | Output | Cost | Note |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `0071-decide` | 2 | `94,851` | `18,220` | `73,068` | `3,563` | `249` | `$0.009796` | `<100k` tier; cache busted at `blk[1]` |
| **`0073-decide`** | 2 | **`104,434`** | `18,220` | **`82,471`** | `3,743` | `503` | **`$0.055584`** | **`>100k` 5x tier + cache bust at `blk[1]`** |
| **`0074-decide`** | 2 | **`104,570`** | `100,691` | `136` | `3,743` | `259` | **`$0.007639`** | `>100k` tier, cache hit (no tool ran after `0073`) |
| **`0076-decide`** | 2 | **`104,912`** | `18,220` | **`82,771`** | `3,921` | `318` | **`$0.055398`** | **`>100k` 5x tier + cache bust at `blk[1]`** |
| **`0077-decide`** | 2 | **`105,050`** | `100,991` | `137` | `3,922` | `542` | **`$0.008451`** | `>100k` tier, cache hit (no tool ran after `0076`) |

Just `0073` + `0076` alone burned **`$0.110983` (44.7% of total run spend)** solely because crossing `100,000` tokens coincided with `blk[1]` cache invalidation!

---

### 3. Additional Subtle Defects Observed

1. **Two `llm.provider_output_invalid` schema rejections (`0009-decide` `$0.005404`, `0019-judge` `$0.004320`):**
   - `0009-decide`: `content_off_shape` — `response.decision.processing must be an object; response.decision.why is not a key this object takes`.
   - `0019-judge`: `claude-haiku-5-5` invoked `core_check_answer` without top-level `response.kind` (`response.kind is missing`), triggering `0020-note` and a `$0.010348` retry at `0021-judge` (which also dropped cache hit from `64,202` in `0019` down to `11,619` in `0021`!).
2. **Broken Flow saved & Attempt 1 falsely reported as `budget_out` at `$0.0362`:**
   - At `0017`, `core.budget.8` showed **`decisionsLeft: 190, costLeftUsd: 0.2281`**. After `0018 finish_with_best` was rejected by `0021-judge` (`answersRequest: no`), Attempt 1 immediately ran offline simulation (`0022`–`0024`), saved the 3-node ad-extracting Flow (`flow.9d33d7e2-40f1-4829-af76-17aa50932830`), and terminated with `kind: "budget_out"` (*"I reached this task's budget."*) even though 85.5% of the dollar budget remained.
   - Offline simulation (`0022`–`0024` in Attempt 1; `0079`–`0085` in Attempt 2) passed every step (`succeeded`) because it only checks action execution, not that `read_list` returned organic videos instead of ads. Then Attempt 2 replayed that unverified Flow (`0025`–`0027`), immediately hit `0028-note: flow_not_proven`, and fell back into 23 repair decisions.
3. **Silent `core.loop_decision.invalid` on `0073` & `0076` (missing step rows in `steps/index.md`):**
   - Both `0073` and `0076` called `core.loop_decision` with `decision: "ask_person"` without a `why` field. Core rejected both (`core.loop_decision.invalid: "ask_person needs why"`), feeding the rejection into `0074`/`0077`'s prompt blocks (`blk[16]`/`blk[18]`), but emitted **no `answer` or `loop_decision` step folder**, leaving bare back-to-back `decide` rows (`0073 -> 0074`, `0076 -> 0077`) in `steps/index.md`.
4. **Watch-alert blind spot (`0` alerts in `watch-alerts.ndjson`):**
   - Despite Attempt 2 executing `read_list` on `n5ofs` 8 times, hitting `repeat_refused` 5 times and `near_repeat x4`, and burning `$0.2123`, `watch-alerts.ndjson` recorded `0` alerts (`"alerts": 0`).
5. **Network guard service-worker warning:**
   - `review.md` recorded 1 blocked destination: `a service worker the guard could not see to https://www.youtube.com`. This did not prevent YouTube search results or video cards from loading.

---

## Complete LLM Call & Cost Breakdown

| Metric | Attempt 1 (`0001`–`0024`) | Attempt 2 (`0025`–`0085`) | Overall (`0001`–`0085`) |
| --- | ---: | ---: | ---: |
| Billed LLM calls | `11` (`1 chat + 8 decide + 2 judge`) | `24` (`0 chat + 23 decide + 1 judge`) | **`35`** (`1 chat + 31 decide + 3 judge`) |
| Input tokens | `630,941` | `1,813,550` | **`2,444,491`** |
| Cache hit tokens (`%`) | `378,954` (`60.06%`) | `1,018,511` (`56.16%`) | **`1,397,465` (`57.17%`)** |
| Cache write tokens | `169,124` | `671,870` | **`840,994`** |
| Pure uncached miss tokens | `82,863` | `123,169` | **`206,032`** |
| Output tokens | `5,950` | `8,304` | **`14,254`** |
| Calls `>100k` input tokens | `0` | **`4`** (`0073`, `0074`, `0076`, `0077`) | **`4`** |
| Estimated cost (USD) | **`$0.036191`** | **`$0.212296`** | **`$0.248487`** |
| Duration | `159.2 s` | `319.3 s` | **`478.5 s`** |

---

## Key Artifact Paths

- **Steps index:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbv5rtt-e425243a\steps\index.md`
- **Review:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r4\attempts\run-mxbv5rtt-e425243a\review.md`
- **Debug report:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxbv5rtt-e425243a.md`
- **Attempt 1 Flow charts:**
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r4\attempts\run-mxbv5rtt-e425243a\attempt-1\flow.png`
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r4\attempts\run-mxbv5rtt-e425243a\attempt-1\flow.svg`
- **Attempt 2 Flow charts:**
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r4\attempts\run-mxbv5rtt-e425243a\attempt-2\flow.png`
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r4\attempts\run-mxbv5rtt-e425243a\attempt-2\flow.svg`

---

## Open Questions & Recommended Root-Cause Fixes

1. **`web-automation.read_list` heterogeneous feed extraction (Extension/Domain):** Why did `read_list` on YouTube's `[n5ofs]` feed lock onto 4 `ytd-ad-slot-renderer` cards instead of the 20 `ytd-video-renderer` organic video cards (and why did the view leave videos 1–4 unwrapped while wrapping videos 5–20 in `[…] item`)? Fix item-group ranking/detection so organic content cards outrank sparse ad slots (or expose heterogeneous repeating item groups / dominant card type accurately).
2. **Prompt cache prefix ordering (Core):** Move mutable `core.current_view` from `msg[0].blk[1]` to the **tail** of the prompt (after the append-only transcript history), and deduplicate/compact repeated `read_list` tool results (especially 1.7 KB ad tracking URLs) so prompt size stays well below `100k` tokens and cache hit stays >85%.
3. **Unverified Flow persistence & `budget_out` labeling (Core):** Avoid saving/replaying an unverified (`flow_not_proven`) Flow whose judge verdict was `answersRequest: no`, and distinguish `finish_with_best` rejection from actual `budget_out` when 85% of budget remains.
