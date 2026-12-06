# Debug Report — `run-mxbuxg9f-bd00ea51` (`auction-marketplace-kestrel-auctions`, Wave 4)

## Run Summary

- **Run ID**: `run-mxbuxg9f-bd00ea51`
- **Lane / Instance**: `fix-am-r4`
- **Task**: `auction-marketplace/auction-marketplace-kestrel-auctions` (`workflow=kestrel-auctions`)
- **Model**: `anthropic / claude-haiku-5-5` (live LLM, `--llm-max-cost-usd 0.25`, `--attempts 2`)
- **Verdict**:
  - **Attempt 1**: **FAIL (stopped by live supervision on non-progressing spin loop)** at step 114 (`115-decide` in flight) via `pnpm.cmd lab stop fix-am-r4`.
  - **Attempt 2**: **NOT RUN** (stopped during Attempt 1; no Flow saved; Attempt 2 decision calls: N/A).
- **Settled Cost**: **`$0.103769`** across **53 LLM calls** (1 chat + 52 decide; 0 judge calls; saved ~$0.146 of the $0.25 cap by stopping the spin loop).
- **Prompt Cache Hit %**: **69.01%** overall (`1,528,813` cache hit / `2,215,279` total input tokens; `465,153` cache write; `686,466` cache miss; `16,410` output tokens).
- **Calls >100k Input Tokens / Judge Calls**: **0** calls >100k (max input: **47,865** tokens at step 0026); **0** judge calls.
- **Legacy `tN` IDs**: **0** across all 115 step folders (all node handles use Core hash IDs such as `nk2x4`, `n7gto`, `nvjvr`, `n4ols`).
- **Watcher Alerts Fired**: **0** (`watch-alerts.ndjson` remained empty/uncreated despite 114 steps, 7 loop triggers, 7 `change_approach` decisions, and `near_repeat x5`).

### Artifact Paths

- Run directory: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbuxg9f-bd00ea51`
- Steps index: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbuxg9f-bd00ea51\steps\index.md`
- Review (`review.md`): not created (run stopped mid-Attempt 1 before finalization/evaluation)
- Flow charts (`flow.png`, `flow.svg`): not created (no Flow was saved before stop)
- Debug report: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxbuxg9f-bd00ea51.md`

---

## Audit Checklist Results (Wave 4 — Post `t1168` + `t1169`)

| # | Audit Check | Result | Observed Evidence |
| --- | --- | --- | --- |
| 1 | `read_list` on results list extracts 25/17 direct `<li>` listing cards (not Card #3's Sponsored badge) | **FAIL** | Outer results list (`[nk2x4]`, 26 direct `<li>` on P1, 26 on P2, 8 on P3) no longer extracts Card #3's `S/p/o/n/s/o/r/e/d` badge, **but instead descends inside Card #1 ONLY** and extracts 6 inner metadata `<div>` rows (`span_1`/`span_2`), dropping the listing title and all remaining cards (#2–#26 on P1/P2, #2–#8 on P3). |
| 2 | `next_page` offered cleanly | **FAIL** | `[nk2x4] list` offers `read_list, next_page`, **but `[nvjvr] link "›" name="Go to next search page"` only offers `click`**. Calling `web-automation.next_page({ list: "nk2x4", control: "nvjvr" })` at step 0019 failed with `environment.action_not_offered` (`Node nvjvr does not offer "next_page". It offers: click.`). Meanwhile `aside "Filters"` (`[nlpjs]`) and 5–8 inner card sub-containers spuriously offer `read_list, next_page`. |
| 3 | Oracle dataset accuracy | **NOT REACHED (0%)** | Never exited `creation/explore` because `read_list` never captured listing titles or multi-card rows; `set_result_processing` failed at step 0031 with `answer_first.processing_binding_missing`. |
| 4 | Improved prompt cache hit % & 0 >100k judge calls | **PARTIAL PASS** | **69.01%** overall cache hit (up to **94.1%** on unchanged-view steps) and **0** >100k calls (max **47,865** tokens). **Remaining bug**: mutating `core.current_view.groups[0].callId` inside `block[1]` busts the cache back to ~40–45% after every `read`/`read_list` even when the page DOM is unchanged. |
| 5 | Attempt 1 & Attempt 2 verdict + Attempt 2 decision calls (`0` expected) | **FAIL / NOT RUN** | Attempt 1 stopped at step 114 in a non-progressing spin loop; Attempt 2 never ran. |
| 6 | 0 legacy `tN` IDs & subtle issues | **PASS on `tN` (0 hits); 6 defects found** | Zero legacy `tN` handles anywhere in 115 step folders; see Root Causes & Subtle Defects below. |

---

## Root Causes & Detailed Findings

### 1. CRITICAL — `read_list("nk2x4")` Extracts 6 Inner Metadata Rows of Card #1 Instead of the Direct `<li>` Listing Cards

In the page views, the search results `<ul>` is `[nk2x4] list · read_list, next_page` (note: node hash is `nk2x4`, not `ntvhm`):
- **Page 1** (`0004-tool-core.run_node`): `[nk2x4]` has **26 direct `<li>` children** (`[n4ols]`, `[ngulg]`, `[njml5]`, ..., `[n3fvt]`).
- **Page 2** (`0021-tool-core.run_node`): `[nk2x4]` has **26 direct `<li>` children** (`[nyzkt]`, `[n3fvt]`, `[njml5c]`, ..., `[nbcg6f]`).
- **Page 3** (`0027-tool-core.run_node`): `[nk2x4]` has **8 direct `<li>` children** (`[nrroxv]`, `[nbcg6f]`, `[ngulgl]`, ..., `[niv6d6o]`).

Every single call to `web-automation.read_list({ list: "nk2x4" })` — across all 3 pages and with or without an explicit `recordOutput.schema` (steps **0006, 0012, 0014, 0023, 0029, 0053, 0055, 0059, 0074, 0093, 0104**) — returned **`captured: 6`** with columns `["span_1", "span_1_currency_amount", "span_1_2", "span_2", "span_2_2"]` containing **only the 6 detail lines inside Card #1**:

- **Page 1 (`rows-1`, `rows-3`, `rows-4`)** — Card #1 `[n4ols]` (`Kestrel 35S rangefinder camera, 40mm f/1.7`):
  1. `["Pre-owned", null, null, "Kestrel", null]`
  2. `["£88.00", "£88.00", null, "", null]`
  3. `["9 bids", null, "9 bids", "", null]`
  4. `["1d 0h left", null, "1d 0h left", "(Tue 22 Sep, 14:00)", "(Tue 22 Sep, 14:00)"]`
  5. `["+£5.20 postage", null, "+£5.20 postage", "", null]`
  6. `["", null, null, "26 watchers", null]`
- **Page 2 (`rows-5`)** — Card #1 `[nyzkt]` (`Kestrel 35 Rangefinder Camera`):
  - `Pre-owned / Kestrel`, `£41.00`, `4 bids`, `9h 5m left (Mon 21 Sep, 23:05)`, `Free postage`, `9 watchers` (6 rows; Cards #2–#26 dropped).
- **Page 3 (`rows-7` .. `rows-14`)** — Card #1 `[nrroxv]` (`Kestrel 35 rangefinder camera body + original leather case`):
  - `Pre-owned / Kestrel`, `£96.00`, `4 bids / or Buy it now £140.00`, `17h 14m left (Tue 22 Sep, 07:14)`, `+£6.50 postage`, `31 watchers` (6 rows; Cards #2–#8 dropped).

**Impact**:
- The listing **title** link is outside Card #1's detail block and never appears in any column.
- Cards #2–#26 (Page 1), #2–#26 (Page 2), and #2–#8 (Page 3) are completely omitted.
- When the model called `core.set_result_processing` at step 0030, Core rejected it at step 0031 with `answer_first.processing_binding_missing` (`"title"`, `"price"`, `"bids"`, `"postage"` are not in `["span_1", "span_1_currency_amount", "span_1_2", "span_2", "span_2_2"]`), which directly triggered the 83-step spin loop.
- **Additional `read_list` anomalies**:
  - Page 3 received a **different `listKey`** (`list:eea3d4bbd567eb4b`, `place: "offset=0"`, `allPartsCaptured: true`) than Pages 1–2 (`list:c8f192b187860e5d`, `place: "page=1"` / `"page=2"`, `listGoesOn: true`).
  - The view marks **`aside "Filters"` (`[nlpjs]`)** and **5–8 inner card containers** (`[neoiwy]`, `[nzwowb]`, `[nobvab]`, `[nkhq7]`, `[nw5yl]`, `[nzkw6]`, `[nqnlv]`, `[n6ply]` on P1; 7 on P2; 5 on P3) as `list · read_list, next_page`, showing that the card-inner detail container is itself being misclassified as a repeating list.

---

### 2. CRITICAL — `next_page` Contract Mismatch (`environment.action_not_offered`) + Page 2 Next-Link `href` Anomaly

- In `core.described_nodes`, `web-automation.next_page` declares parameters `list` (required) and `control` (optional: *"Show a list's next page, by its own Next control when that is named"*).
- On Page 1 (`0004`), `[n6vmm] nav "Results pagination"` renders:
  `[nvjvr] link "›" name="Go to next search page" "/scenarios/auction-marketplace/sch/i.html?_nkw=Kestrel+35&_pgn=2" · click`
- At step 0018/0019, the model called `web-automation.next_page({ list: "nk2x4", control: "nvjvr" })`. Core rejected it:
  ```json
  {
    "ok": false,
    "code": "environment.action_not_offered",
    "message": "Node nvjvr does not offer \"next_page\". It offers: click.",
    "parameter": "control"
  }
  ```
- Either `control` should accept nodes offering `click` (not `next_page`), or pagination "Next" controls (`nvjvr`) must offer `next_page`. Because of this refusal, the model abandoned `next_page` and hardcoded `web-automation.navigate` to `&_pgn=2` (step 0021) and `&_pgn=3` (step 0027).
- **Secondary pagination bug on Page 2 (`0021`)**: Look at Page 2's pagination nav in `0021-tool-core.run_node/result.json`:
  ```
  [ndziv] link "2" current marked "/scenarios/auction-marketplace/sch/i.html?_nkw=Kestrel+35&_pgn=2" · click
  [nhzzg] link "3" "/scenarios/auction-marketplace/sch/i.html?_nkw=Kestrel+35&_pgn=3" · click
  [nvjvr] link "›" name="Go to next search page" "/scenarios/auction-marketplace/sch/i.html?_nkw=Kestrel+35&_pgn=2" · click
  ```
  On Page 2, `[nvjvr]` STILL has href `&_pgn=2` instead of `&_pgn=3` (either a scenario-lab pagination bug on Page 2, or stale `href` caching on reused node ID `nvjvr`).

---

### 3. HIGH — Prompt Cache Prefix Busting on Every `core.run_node` Read (`core.current_view.groups[0].callId`)

Prompt caching improved substantially compared to earlier waves (**69.01%** overall hit rate; **0** >100k calls; max input **47,865** tokens), **but a clear ~20k-token cache-busting defect remains**:

- Whenever `core.current_view` is NOT rewritten (after `core.show_more`, `refused`, `core.loop_decision`, `set_result_processing`), cache hit is **85.9%–94.1%** (`36,274–41,275` tokens hit, costing `$0.00081–$0.00119`/call).
- Whenever ANY `core.run_node` tool executes — **even read-only `web-automation.read_list`, `web-automation.read`, or failed `environment.action_not_offered` where the DOM did not change** — cache hit drops sharply to **39.4%–45.5%** (`18,856` -> `18,407` tokens hit, rewriting `18,665–25,692` tokens at `$0.00307–$0.00394`/call).
- **Exact diff (`0009-decide` [93.1% hit] vs `0011-decide` [45.5% hit])**:
  - `block[0]` (`len=21162`, `cache=true`) is byte-for-byte identical.
  - `block[1]` (`core.current_view`, `len=23788`, `cache=true`) mutates at **char 108**:
    - `0009`: `"groups":[{"group":"top","callId":"read.results.list","value":{"view":...`
    - `0011`: `"groups":[{"group":"top","callId":"read.item.1","value":{"view":...`
  - Because `block[1]` sits **before** the stable append-only blocks (`core.described_nodes`, `core.route_state.*`, and earlier evidence history), updating `callId` inside `block[1]` invalidates the cache for `block[1]` and all subsequent blocks on every read step.

---

### 4. HIGH — 83-Step Spin Loop Uncaught by `watch-alerts.ndjson` + `ask_person` Rejected for Missing `why`

- After step 0031 (`answer_first.processing_binding_missing`), the run entered an 83-step non-progressing spin loop on Page 3 (steps 0032–0114, ~$0.063 spent):
  - **7** loop triggers (`near_repeat` escalating up to `x5` at step 0099).
  - **7** `change_approach` loop decisions (`approachesChanged: 7` by step 0110) — each promising to read individual cards or full columns, then immediately re-calling `read_list("nk2x4")` or `show_more` on the exact same 6 rows.
  - **13** refused calls (`llm_evidence_loop.already_answered` / `llm_evidence_loop.repeat_refused`).
- At **step 0094**, the model attempted to stop cleanly via `core.loop_decision` (`decision: "ask_person"` with `question` and `result.summary`), explaining that `read_list` only produces fragmentary span lines. Core rejected the call (`core.loop_decision.invalid`: `ask_person needs why`), and the model did not retry `ask_person` with `why` — instead it went straight back into `show_more` -> `read_list("nk2x4")` -> `near_repeat x5`.
- **Watcher blind spot**: Neither `test-runs\lab-watch\fix-am-r4-18092\watch-alerts.ndjson` (0 bytes) nor `run-mxbuxg9f-bd00ea51\watch-alerts.ndjson` (never created) emitted ANY alert, even after 114 steps, 7 loops, 7 `change_approach` decisions, and `near_repeat x5`.

---

### 5. LOW — `act_on_a_read` Draft Amendment Refusals on Read-Only Task

In step 0001, the chat planner correctly set `acts: []` (pure data-collection task). However, the model repeatedly tagged `web-automation.read_list` calls with `"act": "a1" | "a2" | "a3"` (steps 0013, 0020, 0022, 0052, 0058, 0073, 0075, 0077, 0082, 0088, 0103, 0107, 0113), producing repeated `core.amendment_check` refusals (`llm_evidence_loop.draft_amendments_refused`, reason `act_on_a_read`).

---

## Step-by-Step Phase Timeline

1. **Steps 0001–0004 (Search setup — clean)**: Chat parsed goal (`acts: []`), navigated to Hammerline home, typed `"Kestrel 35"` into `[n7gto]` with `submit: true`. Landed on Page 1 (`52 results for Kestrel 35`, 26 direct `<li>` under `[nk2x4]`).
2. **Steps 0005–0017 (Page 1 extraction failure)**: `read_list("nk2x4")` returned only 6 span rows of Card #1 (`rows-1`). Model inspected with `show_more`, tested single-item `web-automation.read("n4ols")` (which DID capture Card #1's full text in 1 string), then retried `read_list("nk2x4")` twice (with and without `recordOutput.schema`), hitting `near_repeat x2` and `change_approach` #1.
3. **Steps 0018–0029 (Pagination workaround + P2/P3 extraction failure)**: `next_page({ list: "nk2x4", control: "nvjvr" })` failed with `environment.action_not_offered` (step 0019). Model navigated directly to `_pgn=2` (step 0021) -> `read_list("nk2x4")` returned 6 span rows of P2 Card #1 -> read `nvjvr` (`"›"`) -> navigated to `_pgn=3` (step 0027) -> `read_list("nk2x4")` returned 6 span rows of P3 Card #1.
4. **Steps 0030–0031 (Processing binding failure)**: `set_result_processing` rejected (`answer_first.processing_binding_missing`: `title/price/bids/postage` missing from `span_1..span_2_2`).
5. **Steps 0032–0114 (Page 3 spin loop -> live stop)**: 83 steps of repeated `show_more`, `read_list("nk2x4")`, two single-item `read` calls (`nrroxv`, `nxnig`), 13 refusals, 6 more `change_approach` decisions, and 1 rejected `ask_person` (step 0094, missing `why`). Stopped manually via `pnpm.cmd lab stop fix-am-r4` during step 0115.
