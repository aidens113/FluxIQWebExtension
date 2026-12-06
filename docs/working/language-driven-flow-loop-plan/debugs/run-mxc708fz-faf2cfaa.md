# Debug Audit: `run-mxc708fz-faf2cfaa` (`mdn-array-reduce`, Wave 7)

## Run Summary

- **Run ID:** `run-mxc708fz-faf2cfaa`
- **Instance:** `real-mdn-r7`
- **Task:** `real-site/mdn-array-reduce` (`https://developer.mozilla.org/en-US/`, read-only)
- **Model / Provider:** `anthropic` / `claude-haiku-5-5` (`--llm-max-cost-usd 0.25 --attempts 2`)
- **Saved Flow:** `flow.cfa16995-382a-4180-bc45-f7b7f4760abd` (4 nodes: `navigate -> click("Search the site") -> type("Array.prototype.reduce", submit: true) -> read_list("list")`)
- **Total Settled Cost:** `$0.028631` across 7 LLM calls (`1` chat `$0.000550`, `4` decide `$0.011878`, `2` judge `$0.016203`; `0` watch alerts)
- **Attempt 1 Verdict:** **PASS (Engine: `achieved`, Auditor: PASS)** — `$0.022058` (`6` total LLM calls: `1` chat, `4` decide, `1` judge; `70.3 s`). Navigated to MDN, opened Search, typed `Array.prototype.reduce` with `submit: true` (landing directly on `Array.prototype.reduce()`), read the article list (`nrkej`, 20 sections), and returned an accurate `plain_answer` in chat (`text` non-null) covering syntax, parameter names (`callbackFn`, `initialValue`, plus callback args), return value summary, and `TypeError` exception. Judge 1 (`0010`) approved (`answersRequest: "yes"`, `defects: []`), and offline simulation (`0011–0014`) passed all 4 steps (`Checked offline: passed (1 passed, 0 failed, 0 not covered)`).
- **Attempt 2 Verdict:** **ENGINE `achieved` / AUDITOR FAIL (Answer-shape regression on `run_flow` + empty `Parameters` row + unexpected `flow_not_proven` judge)** — `$0.006573` (`1` call: **`0` decision calls**, `1` judge call `0020`; `44.3 s`). All 4 saved Flow nodes replayed cleanly (`0015–0018`, `0` `target_ambiguous`, `0` decision calls), **but**:
  1. Chat rendered **`kind: "rows"`, `headline: "Found 20 of 20"`, `text: null`** — dumping a raw 64-column × 20-row table of MDN sections instead of the prose answer!
  2. In that table, the **`Parameters` row has ZERO parameter data** (only heading `"Parameters"` and `#parameters` URL; MDN's `<dl><dt><dd>` definitions were not extracted by `read_list`).
  3. Step `0019-note` triggered `flow_not_proven` (`The saved Flow's replay was judged, because it deviated from the accepted run: flow_not_proven`) despite Attempt 1's offline check passing (`1 passed, 0 failed, 0 not covered`) and all 4 replay steps succeeding — incurring an extra `$0.006573` judge call (`0020`).
  4. Judge 2 (`0020`) false-passed Attempt 2 (`answersRequest: "yes"`, `defects: []`) by reading parameter names from the full 53.7 KB `endView` DOM and citing the heading cell `Parameters` (`h3_heading_a_heading-anchor`), even though the rendered chat answer had `text: null` and an empty `Parameters` row.
- **Attempt 2 Decision Calls:** **`0`** (target: `0`; `1` judge call ran due to `flow_not_proven`).
- **Artifacts:**
  - Steps index: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxc708fz-faf2cfaa\steps\index.md`
  - Review: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-mdn-r7\attempts\run-mxc708fz-faf2cfaa\review.md`
  - Flow chart (Attempt 1 PNG): `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-mdn-r7\attempts\run-mxc708fz-faf2cfaa\attempt-1\flow.png`
  - Flow chart (Attempt 1 SVG): `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-mdn-r7\attempts\run-mxc708fz-faf2cfaa\attempt-1\flow.svg`
  - Flow chart (Attempt 2 PNG): `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-mdn-r7\attempts\run-mxc708fz-faf2cfaa\attempt-2\flow.png`
  - Flow chart (Attempt 2 SVG): `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-mdn-r7\attempts\run-mxc708fz-faf2cfaa\attempt-2\flow.svg`
  - Watch alerts: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\real-mdn-r7-14148\watch-alerts.ndjson` (`0 bytes`, `0` alerts)
  - Debug report: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxc708fz-faf2cfaa.md`

---

## Mandatory Checklist Verification

| # | Check | Result | Observed Evidence |
| --- | --- | --- | --- |
| 1 | `<pre><code>` blocks disambiguate cleanly in offline sim & replay (`0` `target_ambiguous`) | **PASS (with path nuance)** | **`0` `target_ambiguous`** across all 20 steps (including offline sim `0011–0014` and Attempt 2 live replay `0015–0018`). All 24 `"Copy"` code blocks on `Array.prototype.reduce()` received distinct Core hash IDs (`nf57h`, `nmtpf`, `njjus`, ..., `nmuno`). **Nuance:** Haiku called `web-automation.read_list(list: "nrkej")` on the article `<section>` list (`0008`, `0014`, `0018`) rather than `web-automation.read` directly on a `<pre><code>` block, so direct `<pre><code>` target replay was not exercised on this path. |
| 2 | Accurate syntax, parameters, and return value summary rendered in chat (`answer-turn.json` `text` non-null) | **Attempt 1: PASS / Attempt 2: FAIL** | **Attempt 1 (`attempt-1/answer-turn.json`):** `kind: "plain_answer"`, `visible: true`, `text` non-null (`457 chars`), accurately covering `reduce(callbackFn)` / `reduce(callbackFn, initialValue)`, `callbackFn` (with `accumulator`, `currentValue`, `currentIndex`, `array`), `initialValue`, return value summary, and `TypeError`. Verified visually in `attempt-1/answer-turn.jpg`. **Attempt 2 (`attempt-2/answer-turn.json`):** **`kind: "rows"`, `headline: "Found 20 of 20"`, `text: null`**, dumping 20 raw MDN sections × 64 columns into chat, with **`Parameters` row completely empty** (`h3_heading_a_heading-anchor="Parameters"` + `#parameters` URL only; zero parameter names or descriptions!). Verified visually in `attempt-2/answer-turn.jpg`. |
| 3 | Attempt 1 & Attempt 2 PASS with `0` Attempt 2 decision calls | **PARTIAL (`0` A2 decision calls, but A2 answer regressed + `1` A2 judge call)** | Engine reported `achieved` on both attempts with **`0` Attempt 2 decision calls** (`path: "run_flow"`). However, Attempt 2 fails human/product acceptance because it rendered a 64-column raw table with `text: null` and an empty `Parameters` row, and incurred `1` judge call (`0020`, `$0.006573`) due to `flow_not_proven` (`0019-note`). |
| 4 | Prompt cache hit % & `0` `>100k` calls | **LOW CACHE HIT (`26.23%`), `0` `>100k` PASS** | Overall: `85,546` hit / `326,200` total input tokens (**`26.23%`**; Attempt 1: **`32.30%`** = `85,546 / 264,808`; Attempt 2: **`0.00%`** = `0 / 61,392`). Max single call: `0010-judge` at `86,032` input tokens (**`0` calls `>100k`**). |
| 5 | `0` legacy `tN` IDs & subtle issues audit | **`0` `tN` IDs PASS; 4 concrete defects found** | **`0`** legacy `tN` handles across all 20 step folders; every reference used Core hash IDs (`nypcz`, `n4g5h`, `nrkej`, etc.). Four concrete defects documented in Root-Cause Diagnosis below. |
| 6 | `flow.png` / `flow.svg` exist for saved Flow | **PASS** | Present and non-empty for both attempts: `attempt-1/flow.png` (`86,160 B`), `attempt-1/flow.svg` (`7,587 B`), `attempt-2/flow.png` (`82,780 B`), `attempt-2/flow.svg` (`7,638 B`). |

---

## Step-by-Step Audit (`0001–0020`)

### Attempt 1 (`0001–0014`, `explore`, `70.3 s`, `$0.022058`)

1. **`0001-chat` (`1,637 ms`, `$0.000550`):** Parsed instruction cleanly into `flow.createHere` with `acts: []` (read-only).
2. **`0002-tool-core.run_node` (`6,401 ms`):** Initial bootstrap `web-automation.navigate("https://developer.mozilla.org/en-US/")` -> `web-automation.navigate.done`.
3. **`0003-decide` (`3,941 ms`, `$0.001905`):** Selected `web-automation.click(target: { handle: "nypcz" })` (`button "Search the site"`).
4. **`0004-tool-core.run_node` (`3,434 ms`):** Click succeeded; search modal opened with `[n4g5h] "field[search]" "Search" value="" closed focused`.
5. **`0005-decide` (`2,251 ms`, `$0.001210`):** Selected `web-automation.type(target: { handle: "n4g5h" }, text: "Array.prototype.reduce", submit: true)`.
6. **`0006-tool-core.run_node` (`15,628 ms`):** Submitted search and landed directly on `https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce` (`title: "Array.prototype.reduce() - JavaScript | MDN"`). All 24 `"Copy"` code blocks received distinct Core hash IDs. Note that the full article text (Syntax, Parameters, Return value, Exceptions) was already present in `0006`'s `view` (`64,758` chars), though the Syntax `<pre><code>` block had its syntax-highlighted spans split across child lines (`[nhv2u] "callbackFn callbackFn initialValue"` with children `"reduce"`, `"("`, `")"`, `"reduce"`, `"("`, `","`, `")"`).
7. **`0007-decide` (`2,422 ms`, `$0.004032`):** Called `web-automation.read_list(list: "nrkej")` ("Read the reduce() syntax block from the reference page"), because the MDN `<article>` container was exposed as `[nrkej] list · read_list`.
8. **`0008-tool-core.run_node` (`13,048 ms`):** Captured 20 rows (`listKey: "list:734e29a6bc1e241d"`, `place: "offset=0"`, `64` columns) representing the 20 `<section>` blocks of the MDN article (`Try it`, `Syntax`, `Parameters`, `Return value`, `Exceptions`, `Description`, ...). **Crucially:**
   - Row 1 (`Syntax`) captured `mdn-code-example_js_notranslate = "js Copy reduce(callbackFn) reduce(callbackFn, initialValue)"` (including `"js Copy"` header chrome, duplicated in `mdn-code-example_1`).
   - Row 2 (`Parameters`) captured **only 2 non-empty cells**: `h3_heading_a_heading-anchor = "Parameters"` and `h3_heading_a_heading-anchor_url = "...#parameters"` (all 62 other columns `null` — MDN's `<dl><dt><dd>` list was skipped!).
   - Row 3 (`Return value`) captured `"The value that results from running the \"reducer\" callback function to completion over the entire array."` across 3 identical columns (`p`, `p_1_all_lines`, `p_all_lines`).
   - Row 4 (`Exceptions`) also captured only heading + URL (zero `TypeError` text).
9. **`0009-decide` (`4,159 ms`, `$0.004730`):** Completed with `kind: "complete"`, `processing: { process: null, why: "The task asks for words only (syntax, parameter names, return summary); no rows are produced." }`, and a concise, accurate `result.answer` synthesized from the page view (`0006`/`0008`).
10. **`0010-judge` (`5,604 ms`, `$0.009630`):** Approved (`answersRequest: "yes"`, `defects: []`, `answerRecords: { asked: false, siteShows: 0 }`). Note a minor hallucination in `0010-judge`'s `checked` array: it cited `{ row: "Parameters", column: "p_code", value: "callbackFn, initialValue, currentValue, currentIndex, accumulator, array" }`, even though row `Parameters` had `p_code: null` in `0008`!
11. **`0011–0014` Offline Proof (`node.bootstrap.6a0360ad734b87e4.main.s1..s4`, total `1,791 ms`):** All 4 steps (`navigate` `137 ms`, `click` `90 ms`, `type` `364 ms`, `read_list` `1,200 ms`) succeeded cleanly with `0` `target_ambiguous` (`Checked offline: passed (1 passed, 0 failed, 0 not covered)`).

### Attempt 2 (`0015–0020`, `run_flow`, `44.3 s`, `$0.006573`)

12. **`0015–0018` Live Replay (`node.bootstrap.733a5d0c011b4eea.main.s1..s4`, total `34,516 ms`):** All 4 saved Flow steps succeeded with `0` decision calls and `0` `target_ambiguous`:
    - `0015`: `web-automation.navigate` (`3,732 ms`, `succeeded`, `route: "success"`)
    - `0016`: `web-automation.click` (`3,610 ms`, `succeeded`, `route: "success"`, `on: "Search the site"`)
    - `0017`: `web-automation.type` (`9,597 ms`, `succeeded`, `route: "success"`, `on: "Search"`)
    - `0018`: `web-automation.read_list` (`17,577 ms`, `succeeded`, `route: "success"`, `on: "list"`, `captured: 20`, `listKey: "list:734e29a6bc1e241d"`)
13. **`0019-note` (`0 ms`):** `The saved Flow's replay was judged, because it deviated from the accepted run: flow_not_proven.`
14. **`0020-judge` (`2,927 ms`, `$0.006573`):** Standalone judge call (`continuation.used: false`, `reason: "no_decision_in_this_attempt"`, `61,392` input tokens, `0%` cache hit). Returned `answersRequest: "yes"`, `defects: []`, `answerRecords: { asked: false }`, and checked `{ row: "Parameters", column: "h3_heading_a_heading-anchor", value: "Parameters" }` — approving Attempt 2 even though `answerText` was absent (`has answerText? false`) and chat rendered `kind: "rows"` (`Found 20 of 20`, `text: null`) with an empty `Parameters` row.

---

## Root-Cause Diagnosis

### 1. [P0] Prose-Answer Flow Saved a Raw `read_list` Node (`s4`) With `processing: null` — Causing Attempt 2 (`run_flow`) to Dump a 64-Column Table (`text: null`) Instead of the Prose Answer

- **What happened:** In Attempt 1 (`0007–0009`), Haiku ran `web-automation.read_list(list: "nrkej")` (capturing 20 MDN sections into `rows-1`) and then completed with `processing: { process: null, why: "The task asks for words only..." }` + `result.answer` (the 457-char prose summary).
- **What broke on Attempt 2:** Attempt 1's chat UI rendered `kind: "plain_answer"` with `result.answer` (`text` non-null). However, the saved 4-node Flow (`flow.cfa16995-382a-4180-bc45-f7b7f4760abd`) ended at node `s4 = web-automation.read_list`, with **no prose-answer synthesis / extraction contract**. On Attempt 2 (`path: "run_flow"`), running `s1..s4` with 0 decision calls produced `20` raw rows and no `answer` text — so the panel rendered `kind: "rows"`, `headline: "Found 20 of 20"`, `text: null` (clearly visible in `attempt-2/flow.svg` OUTPUT and `attempt-2/answer-turn.json`).
- **Why it matters:** For a word/summary question (`processing: { process: null }`), a saved Flow that ends in an exploratory `read_list` produces a completely unusable 64-column raw table on replay rather than answering the user's question. Either:
  - an exploratory `read_list` discarded by `processing: { process: null }` must not become the Flow's raw `rows` output on replay, OR
  - word-answer Flows need a deterministic extraction/summary step (or targeted `read` nodes over Syntax, Parameters, Return value) rather than dumping an unfiltered 20-section `read_list`.

### 2. [P0] `web-automation.read_list` Drops `<dl><dt><dd>` Content on MDN Sections (Leaving `Parameters` & `Exceptions` Rows Completely Empty)

- In both `0008` (Attempt 1) and `0018` (Attempt 2), `read_list` on `[nrkej]` extracted `64` columns from `<p>`, `<code>`, `<a>`, `<mdn-code-example>`, and `<table>` elements across the 20 `<section>` items — **but extracted ZERO `<dl>` / `<dt>` / `<dd>` content**.
- Consequently:
  - Row 2 (`Parameters`) contains **only** `h3_heading_a_heading-anchor = "Parameters"` and `h3_heading_a_heading-anchor_url = "...#parameters"` (62/64 columns `null`). Neither `callbackFn` nor `initialValue` appears anywhere in the `Parameters` row!
  - Row 4 (`Exceptions`) contains **only** `h3_heading_a_heading-anchor = "Exceptions"` and `...#exceptions` (no `TypeError`).
  - Meanwhile, Row 1 (`Syntax`) includes UI chrome (`"js Copy reduce(callbackFn) reduce(callbackFn, initialValue)"`) duplicated across `mdn-code-example_js_notranslate` and `mdn-code-example_1`.
- Furthermore, why did Haiku call `read_list` on `<article>` in the first place? In `0006`'s `view` (lines 123–130), the Syntax `<pre><code>` block's syntax-highlighted spans were broken across lines as `[nhv2u] "callbackFn callbackFn initialValue"` followed by separate child lines `"reduce"`, `"("`, `")"`, `"reduce"`, `"("`, `","`, `")"` — making the raw code signature harder to read in the page view than in `read_list`'s concatenated cell.

### 3. [P1] `0020-judge` False-Passed Attempt 2 Because It Judged `endView` Rather Than the Rendered Output (`answerText` Absent & `Parameters` Row Empty)

- Judge 2 (`0020`) received `resultSummary` with **no `answerText` field** (`has answerText? false`), `resultEvidence.processing: undefined`, `recordSets` containing the 20 raw rows (with `Parameters` empty), AND the full 53.7 KB `endView` of the MDN page.
- Because `endView` contained the full MDN page text (including `callbackFn`, `accumulator`, `currentValue`, `currentIndex`, `array`, `initialValue`), Judge 2 wrote `observed: "The reduce() reference page was opened and its syntax (...) and parameters (callbackFn, accumulator, currentValue, currentIndex, array, initialValue) were read..."` and set `answersRequest: "yes"`, citing `{ row: "Parameters", column: "h3_heading_a_heading-anchor", value: "Parameters" }` (just the section heading!).
- Even in Attempt 1, `0010-judge` cited `{ row: "Parameters", column: "p_code", value: "callbackFn, initialValue, currentValue, currentIndex, accumulator, array" }` even though `p_code` on the `Parameters` row was `null`.
- A judge checking a `run_flow` replay should verify what the user actually receives (`answerText` or non-empty extracted fields in `recordSets`), not pass a run because the answer happened to exist somewhere in `endView` while the user received `text: null` and an empty `Parameters` row.

### 4. [P1] Unexpected `flow_not_proven` on Attempt 2 (`0019-note`) Triggered an Unnecessary `$0.006573` Judge Call (`0020`)

- Attempt 1's offline simulation (`0011–0014`) succeeded on all 4 nodes (`Checked offline: passed (1 passed, 0 failed, 0 not covered)` in `attempt-1/answer-turn.jpg`).
- Attempt 2's live replay (`0015–0018`) also succeeded on all 4 nodes (`status: "succeeded"`, `resultCode: null`, `route: "success"`).
- Yet `0019-note` still fired: `The saved Flow's replay was judged, because it deviated from the accepted run: flow_not_proven.`
- This forced a standalone `$0.006573` judge call (`0020`, `61,392` tokens, `0%` cache hit — 23% of total run cost), and `attempt-2/answer-turn.jpg` displayed `The offline check did not run: The offline engine had nothing to check in this run.` (Likely tied to the prose-answer vs `read_list`-only Flow shape mismatch or Flow proof state not persisting onto `flow.cfa16995-382a-4180-bc45-f7b7f4760abd` — worth inspecting in Core's replay-proof gate.)

### 5. [P2] Low Prompt Cache Hit Rate (`26.23%` Overall / `32.30%` Attempt 1 / `0.00%` Attempt 2)

- On `0007-decide`, landing on the large MDN `Array.prototype.reduce()` page (`64,758` chars) added `36,627` uncached input tokens (`35.9%` cache hit), and `0007` only wrote `1,744` tokens to cache.
- On `0009-decide`, `40,761` input tokens were again cache-missed (`35.3%` hit) because the large `0006`/`0008` page views sat past the cache breakpoint.
- On `0010-judge` (`continuation.used: true`), only `11,619 / 86,032` tokens (`13.5%`) hit cache while `72,011` were freshly written — likely because `0010` serialized a newly appended judge block/prefix mismatch relative to `0009`'s `22,240`-token cached prefix.
- On `0020-judge` (`continuation.used: false`, `reason: "no_decision_in_this_attempt"`), `0 / 61,392` (`0.0%`) hit cache.
- Still, total cost stayed very low (`$0.028631`, well under the `$0.25` cap) and `0` calls exceeded `100k` input tokens (max `86,032`).

---

## Step Accounting & Cost Breakdown

| Step | Kind | Attempt | Input Tokens | Cache Hit | Cache Hit % | Cache Miss | Cache Write | Output Tokens | Cost (USD) |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `0001-chat` | chat | 1 | 3,876 | 0 | 0.0% | 3,876 | 3,872 | 131 | $0.000550 |
| `0003-decide` | decide | 1 | 26,470 | 11,619 | 43.9% | 14,851 | 7,953 | 210 | $0.001905 |
| `0005-decide` | decide | 1 | 28,306 | 19,572 | 69.1% | 8,734 | 924 | 236 | $0.001210 |
| `0007-decide` | decide | 1 | 57,123 | 20,496 | 35.9% | 36,627 | 1,744 | 242 | $0.004032 |
| `0009-decide` | decide | 1 | 63,001 | 22,240 | 35.3% | 40,761 | 5,670 | 580 | $0.004730 |
| `0010-judge` | judge | 1 | 86,032 | 11,619 | 13.5% | 74,413 | 72,011 | 545 | $0.009630 |
| **Attempt 1 subtotal** | **6 calls** | **1** | **264,808** | **85,546** | **32.30%** | **179,262** | **92,174** | **1,944** | **$0.022058** |
| `0020-judge` | judge | 2 | 61,392 | 0 | 0.0% | 61,392 | 7,513 | 492 | $0.006573 |
| **Attempt 2 subtotal** | **1 call (`0` decide)** | **2** | **61,392** | **0** | **0.00%** | **61,392** | **7,513** | **492** | **$0.006573** |
| **Total** | **7 calls** | **1+2** | **326,200** | **85,546** | **26.23%** | **240,654** | **99,687** | **2,436** | **$0.028631** |

- **Max single call input tokens:** `0010-judge` = `86,032` (**`0` calls `>100k`**).
- **Watch alerts:** `0` (`watch-alerts.ndjson` = `0 bytes`).
- **Legacy `tN` IDs:** `0` across all 20 step folders.
- **`target_ambiguous` errors:** `0` across all 20 step folders.
