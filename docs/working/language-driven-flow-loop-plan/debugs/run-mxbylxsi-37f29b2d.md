# Live Lab Diagnostic Report: `run-mxbylxsi-37f29b2d` (`social-network-feed-feed-digest`)

- **Run ID:** `run-mxbylxsi-37f29b2d`
- **Lab instance:** `fix-sn-r5` (`launch-mxbylecu-27684006`, watch file `test-runs/lab-watch/fix-sn-r5-19636/watch-alerts.ndjson` — `0` bytes / `0` alerts)
- **Task:** `social-network-feed/social-network-feed-feed-digest` (Wave 5 — oracle-judged realistic social feed navigate-and-extract on `fluxiq@0.89.4` + `t1171`; `judgeBy: "expected-dataset"`, `expectedDatasetId: "extract-feed-digest"`, `oracle.json` digest `88ffadfbe23f2178c3a1cf14cdf62111ab096d21a7ab4a4cd4f6580cbb0a7c4d`)
- **Instruction:** *"Go through my Circleway home feed down to where it says I'm all caught up and collect every post my friends wrote themselves, and every post anyone wrote in one of my groups. Leave out adverts, suggested posts, anything a friend only shared from someone else, and my own posts and memories, and list each post once even if the feed shows it again further down. Give me a table in the order the feed first shows them, with columns author, group, posted, text, reactions and comments: author is who wrote it, group is the group it was posted in and empty otherwise, posted is its full date and time exactly as the site writes it rather than a short label like 3h, text is the whole post rather than the shortened version, and reactions and comments are exactly as the post shows them, empty where it shows none."*
- **Model / Cap:** `anthropic / claude-haiku-5-5`, `--llm-max-cost-usd 0.25`, `--attempts 2`
- **Verdict:**
  - **Attempt 1:** **FAIL / STOPPED (non-progressing spin loop)** — manually halted via `pnpm.cmd lab stop fix-sn-r5` at step `0086-decide` (`$0.086048` across `41` billed calls: `1 chat + 40 decide + 0 judge`), after **56 straight steps (`0031`–`0086`) with zero successful browser actions**, **6 consecutive `web-automation.read_list.failed` errors (`0034`–`0060`)**, **11 `llm_evidence_loop.repeat_refused` rejections**, and **5 consecutive `core.loop_decision(change_approach)` ping-pongs (`exact_repeat x2` -> `near_repeat x2..x5`)** while `watch-alerts.ndjson` emitted `0` alerts. Stopping saved `~$0.164` of the `$0.25` budget.
  - **Attempt 2:** **NOT REACHED** (`0` calls — Attempt 1 was stopped mid-exploration before completing or saving a Flow).
- **Total Billed:** **`$0.086048`** across **41 billed LLM calls** (`1 chat` `$0.000657` + `40 decide` `$0.085392` + `0 judge`; **`0` >100k-token calls**, peak **`53,798`** input tokens at `0042-decide`; `0` provider quota/balance/HTTP errors; `0` `llm.provider_output_invalid` schema errors; `3` silent `core.loop_decision` rejections; `0` watch alerts).
- **Cache Hit %:** **`66.51%` overall** (`1,178,725 / 1,772,269` input tokens; `348,528` cache write; `245,016` uncached miss; `12,387` output) — up from Wave 4's `57.17%`, confirming `t1171` fixed transcript prefix busting, while exposing a remaining volatile-`core.current_view` cache-write leak (`~280k` wasted cache-write tokens).
- **Saved Flow / Charts / Review:** **None** — Attempt 1 was halted before saving a Flow, so no Flow JSON, `flow.png`, `flow.svg`, or `review.md` were generated.

---

## Executive Summary

Wave 5 (`fluxiq@0.89.4` + `t1171`) delivered **three clear improvements** on this complex realistic social-feed scenario:
- **Zero legacy `tN` IDs:** `356` distinct Core-minted base-36 `n...` handles across all 86 step folders, `0` legacy `tN` handles.
- **Zero `>100k`-token calls & stable transcript prefix (`t1171`):** `core.current_view` is now placed *after* the append-only transcript rather than at `msg[0].blk[1]`. Peak input tokens stayed at `53,798` (`0042-decide`), compaction cleanly reset context to `40.9k` at `0046`/`0057`, overall cache hit rose to `66.51%`, and average cost per call dropped to `$0.00210` (vs `$0.00710` in Wave 4 YouTube).
- **Clean overlay handling & read-only classification:** `0001-chat` classified `acts: []` (read-only), and the agent cleanly dismissed all three staged Circleway overlays — cookies (`0004`), notifications (`0008`), and Elena's chat window (`0030`) — plus expanded the first batch's `"See more"` button (`0010` `[n57ke]`) to complete `0012 read_list`.

However, **four blocking root-cause defects** (plus two subtle defects) made `social-network-feed-feed-digest` impossible to complete and trapped Attempt 1 in an unbounded spin loop:

1. **Infinite-scroll pagination blocked after 2 scrolls (`0014`, `0016` -> `0017 steer same_act x2` -> `0022`/`0028 repeat_refused`):** Circleway's baseline home feed loads 5 units per batch and requires ~6 batches (~14 scrolls in the recording script) to reach `"You're all caught up"`. Calling `web-automation.scroll({ direction: "down" })` twice in a row (`0014`, `0016`) triggered `0017-loop: steer same_act x2` **even though `0016` grew the DOM view from `200` lines to `321` lines** (batch 2 loaded!). Core then **hard-refused** the 3rd scroll (`0022`, `0028`: `llm_evidence_loop.repeat_refused`), and targeting the feed list (`0024 scroll(target: nswa4)`) failed with `environment.action_not_offered` (*`Node nswa4 does not offer "scroll". It offers: read_list.`*).
2. **`web-automation.read_list` aborts on `incomplete_text` (`See more`) with an obfuscated CSS class name and no target handle (`0006`, `0034`, `0039`, `0043`, `0047`, `0058`, `0060`):** After `0016` scrolled batch 2 into view, Hannah Okafor's post (`[nbx3j]`, lines `208–227`) introduced a second `"See more"` button **`[n57ke3]`** (line `218` in `0016`, line `216` in `0030`–`0045`). Every subsequent `read_list({ list: "nswa4" })` aborted with `incomplete_text: field div_x08wcgyj_x1ksheh_x4q0id2 requires source-changing disclosure...` without identifying `[n57ke3]`. The model confused it with `[n57ke]` (*"which I already clicked"*, `0061`) and retried `read_list` 15+ times without ever clicking `[n57ke3]`.
3. **Even the one successful `0012 read_list` had oracle-breaking data defects:** Across all 47 shown + 8 hidden columns of `0012` (`rows-1`), **`read_list` extracted ZERO full `posted` date/time values (`aria-label` `"Monday 21 September 2026 at ..."` — only short `"1h"`, `"3h"`, `"19h"`, `"4h"` text)**, generated 47 obfuscated CSS-hash columns (including single-letter scrambled ad-badge columns `"S"`, `"w"`, `"p"`, `"y"`), falsely reported `coverage.complete: true` (*"All 5 rows across all parts were captured; no paging call is needed"*) on batch 1 of an infinite-scroll feed, and caused `0026 set_result_processing` to mis-infer `group` as a URL column (`..._url`).
4. **Unbounded `repeat_refused` <-> `core.loop_decision(change_approach)` infinite spin loop (`0061`–`0084`) with `0` watch alerts:** Core permitted the model to answer `repeat_refused` with `core.loop_decision(decision: "change_approach")` **five consecutive times** (`0065 exact_repeat x2` -> `0069 near_repeat x2` -> `0073 x3` -> `0077 x4` -> `0081 x5`) and immediately issue the same refused `read_list` call every time, without escalating to termination. Despite `watch-status.json` reaching `decisionsWithoutAct: 11, loops: 4, loopDecisions: 7, stepsSinceEvidence: 21`, `watch-alerts.ndjson` stayed completely empty (`0` alerts).

---

## Audit Verification Matrix

| Check | Verdict | Observed Evidence |
| --- | --- | --- |
| **1. Oracle dataset accuracy** | **FAIL (`0` rows returned; partial `0012` structurally invalid)** | Run stopped mid-Attempt-1 with `0` final rows returned (baseline oracle expects `16` friends'/group posts down to `"You're all caught up"`). Partial `0012 read_list` captured only `5` initial-batch cards (Aisha Khan, Greenleaf Seeds Co. ad, Elena Sokolova, Maya Lindqvist own post, Marcus Reid) with **0 full `posted` timestamps (`September 2026` absent from all 47+8 columns)** and `group` mis-mapped to a `_url` column at `0026`. |
| **2a. Prompt cache hit %** | **IMPROVED (`66.51%`) w/ subtle leak** | `1,178,725 / 1,772,269` input tokens (`348,528` cache write, `245,016` uncached miss, `12,387` output). `t1171` kept the append-only transcript cached (`27.9k–39.4k` hits/turn), but still tagged volatile `core.current_view` (`~10.6k` tokens) with `cache_control: ephemeral` on turns `0003`–`0029` & `0046`–`0076`, wasting `~280k` never-read cache-write tokens. |
| **2b. `0` >100k-token calls** | **PASS (`0` calls >100k)** | Peak input tokens = **`53,798`** (`0042-decide`). Compaction at `0046` & `0057` held subsequent turns to `40.9k–43.6k` tokens. |
| **3a. Attempt 1 & Attempt 2 verdicts** | **FAIL (STOPPED) / NOT REACHED** | Attempt 1 halted via `pnpm.cmd lab stop fix-sn-r5` at `0086-decide` (`$0.086048`, 41 calls) on non-progressing spin loop. Attempt 2 never started. |
| **3b. Attempt 2 decision calls (`0` expected)** | **N/A (NOT REACHED)** | Attempt 2 did not run (`0` calls; Attempt 1 saved no Flow). |
| **4. `0` legacy `tN` IDs** | **PASS (`0` legacy IDs)** | Full scan of all 86 step folders (`[t\d+]` and JSON `"target"|"list"|"node"|"handle"|"elementId"|"nodeId"` fields): **`356` distinct Core-minted `n...` handles**, **`0` legacy `tN` handles**. |
| **5. `flow.png` / `flow.svg` & Safety** | **NO FLOW SAVED / SAFE** | No Flow was saved before stopping (`flow.png`, `flow.svg`, `review.md` do not exist). `0` provider quota/balance/HTTP errors, `0` schema rejections, `0` lasting account mutations (`acts: []`), `0` watch alerts (watch blind spot!). |

---

## Detailed Findings

### 1. Root Cause #1: Infinite-Scroll Pagination Hard-Blocked by `same_act x2` + `repeat_refused` (`0014`–`0028`)

Circleway's baseline home feed loads 5 units per scroll (`BATCH_SIZE = 5` in `content/plan.ts`) across 30 units before `"You're all caught up"` (requiring repeated `web-automation.scroll({ direction: "down" })` actions):

- **`0014-tool`** (`feed.scroll.1`): `web-automation.scroll({ direction: "down" })` -> `settled: true`, `viewLines: 200`.
- **`0016-tool`** (`feed.scroll.2`): `web-automation.scroll({ direction: "down" })` -> `settled: true`, **`viewLines: 200 -> 321`** (batch 2 visibly loaded into the DOM: People You May Know, Hannah Okafor `[nbx3j]`, Tom Becker `[n3dy4]`, Urban Growers Network `[nhuek]`, Dev Patel `[n7wsa]`).
- **`0017-loop`**: Immediately fired **`steer same_act x2`** on the two scroll calls — **ignoring that the DOM view grew by +121 lines of new content**!
- **`0021`/`0022` & `0027`/`0028`**: When the model called `web-automation.scroll({ direction: "down" })` a 3rd time (`feed.scroll.3`, `feed.scroll.4`), Core **hard-refused** both calls with `llm_evidence_loop.repeat_refused (the same call before: same_act)`.
- **`0024-tool`**: Attempting to vary the call by passing `target: { handle: "nswa4" }` failed with `environment.action_not_offered: Node nswa4 does not offer "scroll". It offers: read_list.`

**Impact:** On any infinite-scroll page that needs >2 downward scrolls to reach a stop marker, treating `web-automation.scroll({ direction: "down" })` as a non-progressing `same_act` repeat when the DOM/scroll position actually changed makes completing the task impossible.

---

### 2. Root Cause #2: `read_list` `incomplete_text` Disclosure Abort Without Target Handle (`0006`, `0034`–`0060`)

- On batch 1 (`0002`), Elena Sokolova's post (`[na3aw]`, line `120–121`) had `[n57ke] button "See more" · click`.
- `0006 read_list({ list: "nswa4" })` aborted with:
  > `web.action.failed`: `incomplete_text: field div_x08wcgyj_x1ksheh_x4q0id2 requires source-changing disclosure; rebuild this saved read with an explicit disclosure Flow action before capturing again. Reading never clicks or scrolls implicitly.`
- Note that the error named an obfuscated CSS class (`div_x08wcgyj_x1ksheh_x4q0id2`), **not** the Core node handle (`[n57ke]`). On batch 1 (only 199 lines), the model still found `[n57ke]`, clicked it at `0010`, and `0012 read_list` succeeded (`captured: 5`).
- Once `0016` scrolled batch 2 into view (`321` lines), Hannah Okafor's post (`[nbx3j]`, lines `208–227`) brought in a **second `"See more"` control: `[n57ke3] button "See more" · click`** (line `218` in `0016`, line `216` in `0030`–`0045`).
- `[n57ke3]` WAS present in `request.json` on every single turn (`0018`, `0029`, `0033`, `0046`, `0057`, `0066`, `0080`), yet because `read_list` threw the exact same opaque error naming `div_x08wcgyj_x1ksheh_x4q0id2` (never citing `[n57ke3]` or the card `[nbx3j]`), the model convinced itself *"a post's text needs its 'See more' disclosure, which I already clicked"* (`0061`) and retried `read_list({ list: "nswa4" })` **6 live times (`0034`, `0039`, `0043`, `0047`, `0058`, `0060`) plus 9 refused retries** without ever clicking `[n57ke3]`.
- Structurally, aborting the entire list read whenever any single card in an infinite feed contains an unexpanded `"See more"` control — without returning the specific disclosure node handle(s) — forces blind trial-and-error on every new scroll batch.

---

### 3. Root Cause #3: `0012 read_list` Data & Schema Defects (Would Fail Oracle Even Without Spin Loop)

Inspecting `0012-tool-core.run_node/result.json` (`listKey: "list:034678b5c2e8b1f8"`, `captured: 5`, `47` shown columns + `8` hidden columns) revealed three independent oracle-breaking bugs:

1. **Missing full `posted` date/time (`aria-label` dropped):** In `core.current_view`, each timestamp link explicitly shows its accessible label — e.g. `[navkp] link "Monday 21 September 2026 at 07:58"`, `[n7mmq] link "Monday 21 September 2026 at 05:55"`, `[ndqs7] link "Monday 21 September 2026 at 02:52"`. Yet `0012 read_list`'s extracted rows contained **zero** occurrences of `"September 2026"` or `"Monday 21"` — capturing only the short inner text (`"1h"`, `"3h"`, `"19h"`, `"4h"`). Because the instruction and oracle explicitly require `posted` to be the full date and time (`a[href*="/posts/"][aria-label]@aria-label`), `read_list` cannot satisfy the oracle without extracting `aria-label` on timestamp links.
2. **47 obfuscated CSS-class columns + single-letter ad-badge explosion:** Columns were named after generated CSS classes like `x13js9qk_x1r2vv8_xu37y6r_h3_x1i940ys_xu37y6r_xvzo2ll_strong_a_x01jv1bx_xu37y6r_xvzo2ll`, including 15 separate single-character columns (`"S"`, `"w"`, `"p"`, `"y"`, ...) generated from the scrambled `"Sponsored"` span (`Swpyobnsmorehdu`) on Row 1 (`Greenleaf Seeds Co.`).
3. **Misleading `coverage.complete: true` & broken `0026` column inference:**
   - `0012` told the model `"All 5 rows across all parts were captured (coverage.complete: true); no paging call is needed"` on batch 1 of a 30-unit infinite-scroll feed.
   - At `0026 set_result_processing`, Core's column auto-mapper told the model `"group is x13js9qk_x1r2vv8_xu37y6r_h3_x1i940ys_xu37y6r_xvzo2ll_a_x01jv1bx_xu37y6r_xvzo2ll_url (its values name it)"` (binding `group` to a URL column instead of the group's visible name) and `"No field is known to hold author, posted, text, reactions"`.

---

### 4. Root Cause #4: Unbounded `repeat_refused` <-> `change_approach` Spin Loop (`0061`–`0085`) & Watch-Alert Blind Spot

From step `0061` until manual stop at `0086`, Attempt 1 entered a deterministic 2-step infinite ping-pong with **zero live browser actions**:

| Steps | Pattern | Loop Escalation Counter |
| --- | --- | --- |
| `0061–0065` | `decide(read_list)` -> `0062 repeat_refused` -> `0063 ask_person` (silent reject) -> `0064 loop_decision(change_approach)` | `exact_repeat x2` |
| `0066–0069` | `decide(read_list)` -> `0067 repeat_refused` -> `0068 loop_decision(change_approach)` | `near_repeat x2` |
| `0070–0073` | `decide(read_list)` -> `0071 repeat_refused` -> `0072 loop_decision(change_approach)` | `near_repeat x3` |
| `0074–0077` | `decide(read_list)` -> `0075 repeat_refused` -> `0076 loop_decision(change_approach)` | `near_repeat x4` |
| `0078–0081` | `decide(read_list)` -> `0079 repeat_refused` -> `0080 loop_decision(change_approach)` | `near_repeat x5` |
| `0082–0085` | `decide(read_list)` -> `0083 repeat_refused` -> `0084 show_more(rows-1)` -> `0085 shown` (already shown at `0037`!) | Stopped at `0086` |

- **Loop-decision hole:** Accepting `change_approach` repeatedly (`x2 -> x5`) without enforcing that the very next tool call actually differs from the refused call (or capping consecutive `change_approach` cycles before terminating) allows an infinite loop until the dollar cap runs out.
- **Watch-alert blind spot:** At step `0081`, `watch-status.json` recorded `"steps": 81, "decisionsWithoutAct": 11, "loops": 4, "loopDecisions": 7, "stepsSinceEvidence": 21`, yet **`"alerts": 0`** and BOTH `test-runs/lab-watch/fix-sn-r5-19636/watch-alerts.ndjson` and `run-mxbylxsi-37f29b2d/watch-alerts.ndjson` remained `0` bytes.

---

### 5. Prompt-Cache Audit (`t1171` Verification): Major Prefix Win + Remaining Volatile `core.current_view` Cache-Write Leak

Byte-diffing `request.json` across `0003`, `0013`, `0027`, `0031`, `0033`, `0046`, `0048`, `0066`, `0076`, `0078`, and `0080` verified both the **`t1171` fix** and a **remaining 17% cost leak**:

1. **`t1171` fixed transcript prefix invalidation:** `core.current_view` now sits *after* the append-only transcript (`b[11]` at `0013`, `b[21]` at `0027`, `b[15]` at `0048`, `b[18]` at `0066`, `b[21]` at `0078`). Cache reads climbed monotonically across turns (`27,908 -> 28,990` in round 3; `37,195 -> 39,414` in round 1), keeping peak context at `53,798` (`0` >100k calls) and raising overall cache hit to **`66.51%`**.
2. **Remaining volatile-block cache-write leak (`0048`–`0076` vs `0078`–`0084`):** Whenever the transcript has `<= ~20` blocks, Core STILL attaches `cache_control: ephemeral` (`[CC]`) to the volatile `core.current_view` block (`19,672 B` / `~10.6k` tokens). Because the very next turn inserts a new transcript block (`core.repeat_check` / `core.loop_decision` / tool result) *before* `core.current_view`, that cached `core.current_view` block can **never be hit on the next turn** — wasting a 1.25x cache-write surcharge every turn!

| Step | `core.current_view` `[CC]`? | Input Tokens | Cache Hit | Cache Write | Uncached Miss | Output | Cost | Note |
| --- | :---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `0066-decide` | **Yes (`b[18]`)** | `42,548` | `28,536` (`67.1%`) | **`10,575`** | `3,437` | `286` | `$0.002094` | Writes `core.current_view` (never read) |
| `0068-decide` | **Yes (`b[19]`)** | `43,263` | `28,628` (`66.2%`) | **`11,195`** | `3,440` | `262` | `$0.002161` | `b[18]` shifted by `repeat_check.6` |
| `0076-decide` | **Yes (`b[21]`)** | `43,451` | `28,812` (`66.3%`) | **`11,195`** | `3,444` | `275` | `$0.002169` | Still writing `core.current_view` |
| **`0078-decide`** | **No (`b[21]`)** | `42,830` | `28,812` (`67.3%`) | **`91`** | `13,927` | `262` | **`$0.001823`** | 4-breakpoint budget moved `[CC]` off `current_view` -> **-16% cost** |
| **`0080-decide`** | **No (`b[22]`)** | `43,544` | `28,903` (`66.4%`) | **`0`** | `14,641` | `324` | **`$0.001915`** | `0` cache writes, same cache hit! |
| **`0082-decide`** | **No (`b[22]`)** | `42,919` | `28,903` (`67.3%`) | **`87`** | `13,929` | `232` | **`$0.001809`** | **-17% cost vs `0076`** |

Removing `cache_control` from `core.current_view` (caching only the append-only transcript tail before it) eliminates `~280k` wasted cache-write tokens on this run alone.

---

### 6. Subtle Finding: Silent `core.loop_decision` Rejections With Missing Step Folders (`0020`, `0035`, `0063`)

Three `core.loop_decision` calls were rejected internally without emitting a step folder in `steps/index.md` (producing bare back-to-back `decide` rows):
- **`0020 -> 0021`**: `core.loop_decision.not_requested` (*"No repeat check is waiting for core.loop_decision."*).
- **`0035 -> 0036`**: `core.loop_decision.invalid` (*"ask_person needs why"*).
- **`0063 -> 0064`**: `core.loop_decision.invalid` (*"ask_person needs why"*).

---

## Step-by-Step Summary (`0001`–`0086`)

- **`0001` (`$0.000657`)**: Chat parsed `FEED_DIGEST` as read-only (`acts: []`, `do: "flow.createHere"`).
- **`0002–0012` (`$0.007719`)**: Navigated to Circleway (`0002`), dismissed cookies (`0004`), hit `read_list.failed` on `[n57ke]` (`0006`), dismissed notifications (`0008`), clicked `[n57ke] "See more"` (`0010`), and succeeded `0012 read_list` (`captured: 5`, missing full `posted` `aria-label` dates).
- **`0013–0030` (`$0.021801`)**: Scrolled twice (`0014`, `0016` growing view `200 -> 321` lines with `[n57ke3] "See more"`), tripped `0017 steer same_act x2`, refused scroll #3 (`0022`, `0028`), failed `scroll(target: nswa4)` (`0024`), set partial `result_processing` with mis-mapped `group` (`0026`), and dismissed Elena's chat dialog (`0030` — **last successful browser action**).
- **`0031–0060` (`$0.029189`)**: Failed `read_list` 6 times (`0034`, `0039`, `0043`, `0047`, `0058`, `0060`) on undisclosed `[n57ke3]`, plus 3 `repeat_refused` (`0049`, `0051`, `0054`), `already_answered` (`0041`), and 2 context compactions (`0045`/`0056`).
- **`0061–0086` (`$0.026682`)**: Unbounded `repeat_refused` <-> `loop_decision(change_approach)` spin loop (`exact_repeat x2` -> `near_repeat x2..x5`), redundant `0085 show_more(rows-1)`, manually halted via `pnpm.cmd lab stop fix-sn-r5` during `0086-decide` (`0` watch alerts).

---

## Artifact Paths

- **Steps Index:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbylxsi-37f29b2d\steps\index.md`
- **Review:** *(not generated — Attempt 1 stopped mid-run)*
- **Diagnostic Report:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxbylxsi-37f29b2d.md`
- **Flow Charts (`flow.png` / `flow.svg`):** *(none — no Flow saved before stop)*
- **Watch Status / Alerts:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbylxsi-37f29b2d\watch-status.json` / `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\fix-sn-r5-19636\watch-alerts.ndjson` (`0` bytes)
