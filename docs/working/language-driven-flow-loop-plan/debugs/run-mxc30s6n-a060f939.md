# Debug Audit: `run-mxc30s6n-a060f939` (`youtube-search-videos`, Wave 6)

## Run Summary

- **Run ID:** `run-mxc30s6n-a060f939`
- **Instance:** `real-yt-r6`
- **Task:** `real-site/youtube-search-videos` (`https://www.youtube.com/`, read-only)
- **Model / Provider:** `anthropic` / `claude-haiku-5-5` (`--llm-max-cost-usd 0.25 --attempts 2`)
- **Outcome:** **FAIL (`budget_out` on both Attempt 1 and Attempt 2)** — total settled cost **`$0.249073`** of `$0.25` ceiling (`$0.185003` Attempt 1 + `$0.064070` Attempt 2; 26 billed LLM calls; 65 total steps; 0 watch alerts; 0 CAPTCHAs).
- **Attempt 1 Verdict:** **FAIL (`budget_out`, `explore`, `391.7s`, `$0.185003`)** — 17 billed LLM calls (`1` chat `$0.000560`, `13` decide `$0.042458`, `3` judge `$0.141984`). Saved 5-node Flow `flow.82c7edb6-074d-4a87-82d5-934a48e44fe2`, but offline proof (`0037`–`0040`) failed `environment.target_ambiguous` x4 and the table held only 3 giant outer-section rows (62 columns) instead of 5 video rows.
- **Attempt 2 Verdict:** **FAIL (`budget_out`, `run_flow_then_explore`, `131.8s`, `$0.064070`)** — 9 billed LLM calls (`0` chat, **`3` decide** `$0.014967`, **`6` judge** `$0.049103`). **Crucial finding:** Attempt 2's 0-decision-call replay (`0041`–`0045`) **SUCCEEDED** and extracted **5 clean organic `<ytd-video-renderer>` videos (0 sponsored ads)**, and `0047-judge` **APPROVED** (`answersRequest: "yes"`, `defects: []`, `confidence: 0.9`). Core's `citationsNotMatched` validator rejected `0047`'s `yes` over exact title/CSS-slug column-name formatting, kicking Attempt 2 into 3 decision calls and 4 sequential cache-busting judge retries (`0057`–`0060`) before `0060-judge` approved and `0061`–`0065` offline proof **PASSED 5/5** — hitting `budget_out` at `$0.249073` right at the finish line.
- **Continuation proof:** Attempt 2 from Attempt 1 `held: true` (`refused: []`).
- **Artifacts:**
  - Steps index: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxc30s6n-a060f939\steps\index.md`
  - Review: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r6\attempts\run-mxc30s6n-a060f939\review.md`
  - Attempt 1 Flow charts:
    - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r6\attempts\run-mxc30s6n-a060f939\attempt-1\flow.png` (`85,959` bytes)
    - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r6\attempts\run-mxc30s6n-a060f939\attempt-1\flow.svg` (`7,968` bytes)
  - Attempt 2 Flow charts:
    - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r6\attempts\run-mxc30s6n-a060f939\attempt-2\flow.png` (`95,365` bytes)
    - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r6\attempts\run-mxc30s6n-a060f939\attempt-2\flow.svg` (`8,491` bytes)
  - Debug report: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxc30s6n-a060f939.md`

---

## Mandatory Checklist Verification

| Check | Result | Observed Evidence |
| --- | --- | --- |
| 1. Zero renderer freeze on search settle (`type(submit: true)` fast) | **PARTIAL (no freeze, still slow: 15–23s; `read_list` timed out x2)** | No renderer freeze/crash: `0004` (`type(target: "nf2qr", text: "TypeScript tutorial", submit: true)`) completed (`web-automation.type.done`) in **`23,396ms`**, and `0042` (A2 replay) completed in **`15,168ms`** (`dispatch=15,030ms`). However, YouTube actions remained very slow: `0006` & `0008` `read_list(norxc)` **timed out after `30,000ms`** (`37,652ms`, `37,686ms`), `0010` took `29,668ms`, `0023` `next_page(norxc)` hung **`126,299ms`**, `0025` `scroll(down)` took `30,556ms` (`0044`: `10,120ms`), `0027` took `22,482ms`, and A2 `0043`/`0045` `read_list` took `23,808ms` / `22,776ms`. |
| 2. `read_list` extracts organic `<ytd-video-renderer>` videos (NOT 4 sponsored ads) | **FAIL in A1 (`norxc` section wrapper); PASS in A2 replay (5/5 organic videos, 0 ads)** | In A1 (`0010`, `0027`), Haiku targeted outer `[norxc] list` (`ytd-section-list-renderer`), returning **3 giant section rows with 62 / 60 columns** (packing multiple videos + a leading `googleadservices.com` ad URL column into row 1). In A2 (`0043`, `0045`), replay resolved the list target to the inner organic `<ytd-video-renderer>` list (`18` rows, `12` columns), keeping **5 clean organic videos** (Mosh, freeCodeCamp 4h46m, Dave Gray, freeCodeCamp 2h6m, Traversy Media) with **0 sponsored ads**. Subtle gap: views (`2.3M`, `1.8M`, etc.) were not extracted as a stored column, and column IDs are 80–95 char CSS-class slugs. |
| 3. Attempt 1 & 2 PASS with 0 Attempt 2 decision calls | **FAIL (`budget_out` both attempts; 3 A2 decision calls)** | A1 ended `budget_out` (`$0.185003`). A2 replayed all 5 Flow steps with **0 decision calls** (`0041`–`0045`) and got `0047-judge` `answersRequest: "yes"`, but Core's `citationsNotMatched` rejected `0047`, triggering `0048-judge` (`unknown`) -> **3 A2 decision calls** (`0050`, `0053`, `0055`) -> 4 more judges (`0057`–`0060`) -> `0061`–`0065` offline proof **5/5 PASS** -> `budget_out` (`$0.064070`, total `$0.249073`). |
| 4. Prompt cache hit % & `0` >100k token calls | **FAIL (`47.06%` hit; `3` calls >100k)** | `922,023` hit / `1,959,458` total input (`47.06%`); `1,037,435` miss; `542,829` cache-write; `17,902` output across 26 billed LLM calls (`$0.249073`). **3 calls >100k** (all A1 judges): `0029` (`141,474` in, `$0.046687`), `0031` (`143,317` in, `$0.084040`!), `0033` (`144,181` in, `$0.011257`). |
| 5. Legacy `tN` IDs & Flow charts | **PASS (`0` legacy `tN` IDs; charts present)** | `0` legacy `tN` handles across all 65 step folders; all handles used Core hash IDs (`nf2qr`, `norxc`, `nnuu4`, etc.). Both `flow.png` and `flow.svg` exist and are non-empty for Attempt 1 and Attempt 2. |

---

## Attempt 2 Extracted Rows Audit (Organic Video Verification)

Attempt 2's Flow replay (`0043`, `0045`) with `where: title-and-badge..._url is present`, `dedupe by ..._aria-label`, `limit: 5` kept **5 organic `<ytd-video-renderer>` rows** (zero sponsored ads):

| # | Stored `aria-label` (Title + Duration) | Stored Channel | Live Page Views (in view, not a stored column) | Video URL |
| --- | --- | --- | --- | --- |
| 1 | TypeScript Tutorial for Beginners 1 hour, 4 minutes | Programming with Mosh | 2.3M | `/watch?v=d56mG7DezGs` |
| 2 | Learn TypeScript – Full Tutorial 4 hours, 46 minutes | freeCodeCamp.org | 1.8M | `/watch?v=30LWjhZzg50` |
| 3 | TypeScript Full Course for Beginners \| Complete All-in-One Tutorial \| 8 Hours 8 hours, 21 minutes | Dave Gray | 767K | `/watch?v=gieEQFIfgYc` |
| 4 | Learn TypeScript - Full Course for Beginners 2 hours, 6 minutes | freeCodeCamp.org | 355K | `/watch?v=SpwzRDUQ1GI` |
| 5 | TypeScript Crash Course 2027: Everything You Need To Know 21 minutes | Traversy Media | 79K | `/watch?v=NNS4a9_nY44&t=176s` |

All 5 rows match YouTube's live search results in order with no invented metadata and no sponsored ads.

---

## Root-Cause Diagnosis (Every Failure & Subtle Issue Traced to Source)

### 1. [P0 Blocker — Extension/Domain DOM List Detection] Outer `ytd-section-list-renderer` (`norxc`) Masqueraded as Primary Video List & Triggered 30s Timeouts + 62-Column Row Bloat + `target_ambiguous`

In `0004`'s post-search view, YouTube's search results DOM exposed three nested list layers plus 18 card-internal `read_list` nodes:
- `[norxc] list · read_list, next_page` — outer `ytd-section-list-renderer` (only **3 section items**, each wrapping 1–18 `<ytd-video-renderer>` cards!)
  - `[n657c] item` -> `[nnuu4] list · read_list` — inner `ytd-item-section-renderer #contents` (actual video list!)
  - `[nuqr4] list · read_list` — second section's inner video list
  - Plus 18 child `clickable · click, read_list` nodes inside individual video cards (`[nszak]`, `[n2z3v]`, `[nl2cp]`, ...).

Because `[norxc]` appeared first and was the only list advertising `next_page`, Haiku called `read_list(list: "norxc")` four times (`0006`, `0008`, `0010`, `0027`):
- `0006` and `0008` **timed out at `30,000ms`** (`37,652ms`, `37,686ms`, `code: "web.action.timeout"`) walking every video subtree inside the 3 outer sections.
- `0010` barely beat the timeout (`29,668ms`) and captured `captured: 3` section rows with **62 columns** (e.g. `title-and-badge_..._aria-label`, `_2`, `_3`, `_4`, `_5`, `_6`, plus a 2.5KB `googleadservices.com` tracking URL in row 1).
- `0023` (`next_page` on `norxc`) hung for **`126,299ms`** before returning `web.action.failed` (`"The list did not change within 10000ms..."`).
- Those 62-column rows bloated `0028-decide` to `99,478` tokens and `0029`/`0031`/`0033` judges to **`141k–144k` input tokens**.
- In Attempt 1 offline proof (`0037`–`0040`), the saved generic `list` target failed **`environment.target_ambiguous` x4** because `norxc`, `nnuu4`, and `nuqr4` are all indistinguishable unlabeled `list` nodes.
- In Attempt 2 live replay (`0043`, `0045`), Core resolved the saved target to the inner video list (`18` rows, `12` columns) instead of `norxc`, proving that reading the inner video list directly yields clean organic `<ytd-video-renderer>` rows with 0 ads.

**Fix direction:** Do not expose `ytd-section-list-renderer` (a structural wrapper of `ytd-item-section-renderer` containers) or card-internal wrappers as `read_list` targets when a child homogeneous item list (`<ytd-video-renderer>`) exists underneath, and give list descriptors distinguishing attributes so offline replay cannot hit `target_ambiguous`.

---

### 2. [P0 Blocker — Core Cache-Busting Bug] Switching `tool_choice` on Judge Retry (`0031`) Invalidated `127,584` Cached Tokens (`$0.08404` in ONE Call!)

In Attempt 1, 3 judge calls burned **`$0.141984`** (**57% of the entire `$0.25` two-attempt budget!**):
- `0029-judge`: `141,474` in (`78,606` hit, `60,484` cache write, `$0.046687`) — failed `llm.provider_output_invalid` (`response.answerRecords is not a key this object takes`). Used `tool_choice: {"type":"auto","disable_parallel_tool_use":true}`.
- **`0031-judge`:** `143,317` in (`11,619` hit, **`131,698` miss**, **`127,584` cache write**, **`$0.084040`**!) — failed `llm.provider_output_invalid` (`response.summary is missing`).
  - Diffing `0029/request.json` vs `0031/request.json` proved `system`, `tools`, `messages[0]` (all 21 blocks, 279,441 chars), and `messages[1]` were **byte-for-byte identical**.
  - The **ONLY** prefix difference was `tool_choice`:
    - `0029`: `{"type":"auto","disable_parallel_tool_use":true}`
    - `0031`: `{"type":"tool","name":"core_check_answer","disable_parallel_tool_use":true}`
  - On Anthropic's prompt-cache hierarchy, changing `tool_choice` invalidated the entire messages-level cache prefix (leaving only `11,619` system/tool tokens cached), forcing a **$0.084** 127k-token cache rewrite just 64ms after `0029` had already written the cache!
- `0033-judge`: kept `tool_choice: {"type":"tool","name":"core_check_answer"}` -> immediately hit `139,203` cached tokens (`$0.011257` — 7.5x cheaper than `0031`!).

**Fix direction:** Use a consistent `tool_choice` across initial judge calls and retries (or force `core_check_answer` from the start on judge calls) so judge retries never bust the messages cache.

---

### 3. [P0 Blocker — Core `citationsNotMatched` + Cache-Busting Bug] Rejected 4 Valid `yes` Verdicts (`0047`, `0057`, `0058`, `0059`) & Rewrote 66k Cache Tokens 4 Times (`$0.0378`)

Attempt 2 **ALREADY SUCCEEDED with 0 decision calls** at step `0047`:
1. `0041`–`0045` replayed the saved Flow cleanly (`0` LLM calls) and captured 5 organic video rows.
2. `0047-judge` returned **`answersRequest: "yes"`, `defects: []`, `confidence: 0.9`**!
3. Core **rejected `0047`'s `yes`** via `citationsNotMatched` because:
   - Stored title cell is YouTube's concatenated `aria-label` (`"TypeScript Tutorial for Beginners 1 hour, 4 minutes"`), while the judge cited `"TypeScript Tutorial for Beginners"`.
   - Stored channel column ID is the 90-char CSS slug `2_ytd-channel-name_long-byline_style-scope_ytd-video-renderer_style-scope_ytd-channel-name`, while the judge cited `"channel"`.
4. On retry (`0048-judge`), Haiku saw `citationsNotMatched` and flipped to `answersRequest: "unknown"`, ejecting Attempt 2 out of 0-decision-call replay into 3 explore decisions (`0050`, `0053`, `0055`) + `finish_with_best` (`0056`).
5. On `finish_with_best`, Core then ran **FOUR sequential judges (`0057`, `0058`, `0059`, `0060`)** — **ALL FOUR** said `answersRequest: "yes"`, yet `0057`, `0058`, and `0059` were **all rejected by `citationsNotMatched`** for the exact same row-title/column-slug string mismatch!
6. Worse, Core mutated `citationsNotMatched` **inside `messages[0].content[12]`** (the 53KB `cache_control: ephemeral` payload block!), causing **four consecutive ~66k-token cache rewrites**:
   - `0057`: `hit=26,045`, `write=65,792` (`$0.009406`)
   - `0058`: `hit=26,045`, `write=66,568` (`$0.009495`)
   - `0059`: `hit=26,045`, `write=66,444` (`$0.009292`)
   - `0060`: `hit=26,045`, `write=66,419` (`$0.009577`) -> finally cited the exact 90-char column slug and `"TypeScript Tutorial for Beginners 1 hour, 4 minutes"` -> **ACCEPTED** -> `0061`–`0065` offline proof **SUCCEEDED 5/5** (`59ms`–`240ms`), and then Attempt 2 hit `budget_out` at `$0.249073`!

**Fix direction:**
- Append `citationsNotMatched` as a **new trailing user turn** after the cached block (never mutate inside the cached `block[12]` JSON!).
- Match row citations by prefix/substring or row index as well as exact cell text, and normalize `read_list` column IDs instead of emitting 90-char Polymer CSS class chains (`2_ytd-channel-name_long-byline_style-scope_ytd-video-renderer_style-scope_ytd-channel-name`). (Those grotesque slugs also caused `0054` `core.set_result_processing` to fail `result_processing.invalid` on a 1-token prefix typo!)

---

### 4. [P1 Performance] YouTube Live Actions Still Take 15–30s (`dispatch`) & `read_list` Still Hits 30s Action Timeout

While `t1172`/`t1173` eliminated hard renderer freezes (`0004` `type(submit: true)` completed without hanging the tab), live YouTube `dispatch` times remain dangerously close to or above the `30,000ms` action timeout:
- `0002` `navigate`: `15,987ms` (`0041`: `9,705ms`)
- `0004` `type(submit: true)`: `23,396ms` (`0042`: `15,168ms`, `dispatch=15,030ms`)
- `0006` / `0008` `read_list(norxc)`: **`37,652ms` / `37,686ms` (`web.action.timeout` after `30,000ms`)**
- `0010` / `0027` `read_list(norxc)`: `29,668ms` / `22,482ms`
- `0043` / `0045` `read_list` (inner video list!): **`23,808ms` / `22,776ms`** (`dispatch=23,628ms` / `22,615ms`)
- `0025` `scroll`: `30,556ms` (`0044`: `10,120ms`, `dispatch=9,716ms`)
- `0023` `next_page`: **`126,299ms`** (`web.action.failed`)

Even on Attempt 2's inner video list (`0043`, `0045`), `dispatch` took `22.6s–23.6s` (leaving only ~6s of headroom before the 30s timeout). Trail snapshots (`0047-judge` `trail.2`/`trail.3`) show an auto-playing sponsored ad video (`div "YouTube Video Player"`, `"Time elapsed 0:01"` / `"0:11"` / `"0:13"`) plus `[n2yxw] tp-yt-paper-spinner "loading"`, likely keeping settle/mutation waits pinned alongside expensive YouTube DOM extraction.

---

### 5. [P2 Subtle Issues]

1. **Views metadata not extracted into a `read_list` column:** YouTube's view count (`"2.3M"`, `"1.8M"`, `"767K"`, `"355K"`, `"79K"`) appeared in the page view text (`[ndzhd] "2.3M"`), so Haiku included it in prose answers, but `read_list`'s 12 extracted columns omitted the view-count span entirely.
2. **Polymer CSS-class column names broke `core.set_result_processing` (`0054`):** Haiku mistyped `yt-formatted-string_metadata-snippet-text_style-scope_ytd-video-renderer_all_lines` as `ytd-video-renderer_yt-formatted-string_metadata-snippet-text_style-scope_ytd-video-renderer_all_lines`, causing `record_output.process_unknown_field`.
3. **3 `llm.provider_output_invalid` schema errors (`0011`, `0029`, `0031`):**
   - `0011-decide`: `response.decision.processing` must be an object (`$0.005173`)
   - `0029-judge`: `response.answerRecords` is not a key this object takes (`$0.046687`)
   - `0031-judge`: `response.summary` is missing (`$0.084040`)
4. **Network guard:** Blocked 1 service worker destination (`https://www.youtube.com`) — noted by Lab, no visible functional break on search results.

---

## Token, Cost, and Cache Summary (All 26 Billed Calls)

| Attempt | Chat | Decide | Judge | Total Input | Cache Hit | Cache Hit % | Cache Write | Output | Cost (USD) | >100k Calls |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Attempt 1 | 1 (`$0.000560`) | 13 (`$0.042458`) | 3 (`$0.141984`) | `1,276,588` | `749,051` | `58.68%` | `258,903` | `9,397` | `$0.185003` | `3` (`0029`, `0031`, `0033`) |
| Attempt 2 | 0 | 3 (`$0.014967`) | 6 (`$0.049103`) | `682,870` | `172,972` | `25.33%` | `283,926` | `8,505` | `$0.064070` | `0` (max `94,997`) |
| **Total** | **1** | **16** | **9** | **`1,959,458`** | **`922,023`** | **`47.06%`** | **`542,829`** | **`17,902`** | **`$0.249073`** | **`3`** |

**Cost concentration:** Just **two Core cache-busting bugs** (`0031` `tool_choice` flip `$0.084040` + `0057`–`0060` `citationsNotMatched` in cached block `$0.037770`) plus `0029` oversized `norxc` judge (`$0.046687`) accounted for **`$0.1685` (67.6% of total run cost)**. Fixing outer-list suppression (`norxc` -> `nnuu4`), consistent judge `tool_choice`, and `citationsNotMatched` matching/placement would bring this entire 2-attempt YouTube run well under `$0.05` with **0 Attempt 2 decision calls**.
