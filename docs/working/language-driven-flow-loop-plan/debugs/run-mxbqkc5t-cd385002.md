# Real-Site Live Audit: `hackernews-top-stories` — `run-mxbqkc5t-cd385002` (Wave 3)

## Summary

- **Run ID:** `run-mxbqkc5t-cd385002`
- **Task:** `real-site/hackernews-top-stories` (`packages/test-runner/real-site-tasks/hackernews-top-stories.json`)
- **Instance:** `real-hn-r3` (Chrome Extension live test, `anthropic` / `claude-haiku-5-5`, `--llm-max-cost-usd 0.25`, `--attempts 2`)
- **Verdict:**
  - **Attempt 1:** **FAIL (Stopped by live supervisor at Step 66)** — entered a non-progressing spin loop after Page 5's `read_list` broke the 2-row table-stride schema and replaced the valid 47-row result with a broken 0-row subtext-only read; `finish_with_best` was refused and failed to end the run (`finish_not_ending` + `no_act_after_loop` alerts). Stopped cleanly via `pnpm.cmd lab stop real-hn-r3`.
  - **Attempt 2:** **NOT RUN** (no Flow saved; stopped during Attempt 1 spin loop).
- **Settled Cost:** `$0.074308` across `31` LLM calls (`1` chat `$0.000565` + `30` decide `$0.073742`). Stopping saved `~$0.176` of the `$0.25` budget cap.
- **Token Usage & Cache:** `1,422,067` total input tokens | `914,406` cache-hit input tokens (**`64.3%` cache hit rate**) | `343,595` cache-write tokens | `507,661` cache-miss tokens | `11,615` output tokens | Peak single-call input: `56,412` tokens (`0046-decide`).
- **Artifacts:**
  - Steps index: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbqkc5t-cd385002\steps\index.md`
  - Watch alerts: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbqkc5t-cd385002\watch-alerts.ndjson`
  - `attempt.json` / `review.md` / `flow.png` / `flow.svg`: **Not generated** (run was stopped mid-Attempt 1 before completion or Flow save).

---

## Wave 2 Fix Verification Matrix

| # | Check | Status | Observed Evidence |
| --- | --- | --- | --- |
| 1 | 2-row table-stride subtext columns (`points`, `comments`) non-null and filtered `>100 points` | **PARTIAL PASS / EDGE-CASE REGRESSION** | **PASS on Pages 1–3** (`0004`, `0016`, `0020`, `listKey=list:902949def5520818`): 30 rows/page, 14 columns, `td_subtext_span_subline_span_score` (e.g., `"191 points"`, `"1120 points"`) and `td_subtext_span_subline_a_2` (e.g., `"34 comments"`, `"749 comments"`) all non-null and paired with `td_3_span_titleline_a`. Step `0010` filtered `points_num > 100` cleanly (`17/30` kept on Page 1; `30` after Page 2; `47` after Page 3). **FAIL on Page 5** (`0026`, `0065`, `listKey=list:2c6fd1ddd1c6ad6c`): presence of a YC job posting (`Jiga (YC W21) Is Hiring...`, no `.subline`/score) flipped row extraction to 31 plain `<tr>` rows (30 subtext + 1 `More` link), dropping `td_3_span_titleline_a` completely. |
| 2 | Zero duplicate `pageViews` on continuation judge & no `>100k` token cliff | **PASS** | `0` duplicate `pageViews` keys in any step `request.json`; `0` continuation judge calls; max input tokens = `56,412` (`0046-decide`), well below 100k. |
| 3 | Attempt 2 `run_flow` has `0` decision calls & `0` `environment.target_not_found` on `read_list` | **NOT VERIFIED** | Attempt 1 stopped in spin loop before saving a Flow; Attempt 2 never ran. |
| 4 | `click` settles cleanly | **PASS** | All 4 `web-automation.click` calls (`0014`, `0018`, `0022`, `0024`) on `[nb6so]` (`More`) returned `web-automation.click.done`, `settled: true`, cleanly advancing `?p=1 -> ?p=2 -> ?p=3 -> ?p=4 -> ?p=5` in `2.5s–3.9s`. |
| 5 | `0` legacy `tN` IDs (all `n…`) | **PASS** | `0` `[tN]` or `"tN"` handle occurrences across all `request.txt`, `call.json`, `decision.json`, and `result.json` files (all handles are `n…`, e.g., `noq2b`, `nb6so`, `ne5ft`). |

---

## Timeline & Execution Trace

1. **Steps 0001–0004 (Page 1 Navigate + `read_list`) — CLEAN:**
   - `0002`: Navigated to `https://news.ycombinator.com/`.
   - `0004`: `web-automation.read_list` on `[noq2b]` returned `listKey=list:902949def5520818`, `run="rows-1"`, `captured: 30`, `coverage: { complete: true, listGoesOn: true }`, with all 14 columns cleanly populated (rank, title, URL, sitestr, score, author, age, comments).
2. **Steps 0005–0010 (`core.set_result_processing`) — SUCCEEDED ON 3RD TRY:**
   - `0006` & `0008`: Rejected with `result_processing.invalid` (`record_output.process_derived_column_shown`) because the model listed derived columns `points_num` (and `comments_num`) inside `columns: [...]`, which only accepts stored field IDs.
   - `0010`: Succeeded (`result_processing.set`): derived `points_num` from `td_subtext_span_subline_span_score` (`(\d+)`), filtered `points_num > 100`, sorted descending, and projected stored columns `["td_3_span_titleline_a", "td_subtext_span_subline_span_score", "td_subtext_span_subline_a_2"]`. **Kept 17 of 30 Page 1 stories** (`leftOut: 13`, top 5 previewed: 1120, 489, 426, 351, 336 points — all valid!).
3. **Steps 0011–0025 (Unnecessary Pagination `?p=2` .. `?p=5`):**
   - Instead of finishing after Page 1 (which already held all 30 HN front-page stories), the model saw `listGoesOn: true` and paginated:
   - `0012`: Tried `web-automation.next_page` on `noq2b` -> `environment.action_not_offered` (`Node noq2b does not offer "next_page". It offers: read_list.`).
   - `0014` -> `0016`: Clicked `nb6so` (`More`) -> `?p=2` (`settled: true`, 3858ms) -> `read_list` (`list:902949def5520818`, `rows-2`, 30 rows, `result 17 -> 30 rows`).
   - `0018` -> `0020`: Clicked `nb6so` (`More`) -> `?p=3` (`settled: true`, 3213ms) -> `read_list` (`list:902949def5520818`, `rows-3`, 30 rows, `result 30 -> 47 rows`).
   - `0022`: Clicked `nb6so` (`More`) -> `?p=4` (`settled: true`, 2523ms).
   - `0023` -> `0024`: Model skipped `read_list` on Page 4 (summary mistakenly claimed "check whether more stories follow page 3") and clicked `nb6so` again -> `?p=5` (`settled: true`, 2709ms).
4. **Step 0026 (The Triggering Failure — Page 5 `read_list` Schema Flip):**
   - On `?p=5`, `read_list` on the same `[noq2b]` returned a **different `listKey`** (`list:2c6fd1ddd1c6ad6c`), `captured: 31`, `coverage: { complete: true, allPartsCaptured: true }`, and **11 subtext/morelink-only columns** (`td_subtext_span_subline_span_score`, `td_subtext_span_age_a`, `td_title_a_morelink`, etc.) with **NO `td_3_span_titleline_a` title column**.
   - Core emitted `resultNote`: `result 47 -> 0 rows: step 10 is a new read step and read offset=0 (31, all rows across all parts captured); the result is now step 10's (it was step 2's...)`.
   - This **replaced** the active 47-row valid result (Steps 2/5/7) with Step 10's broken 0-kept-row result and invalidated the existing `set_result_processing` binding (`td_3_span_titleline_a`).
5. **Steps 0027–0048 (Refusal & `finish_with_best` Deadlock):**
   - `0027` -> `0028`: Model tried `complete` with `process: null` -> refused (`result_processing.invalid`: action-only N/A cannot erase an existing data declaration).
   - `0029`: Model called `core.loop_decision` (`change_approach`), then in `0030–0033` retried `core.set_result_processing` with `td_3_span_titleline_a` twice -> both failed (`"td_3_span_titleline_a" is neither a field id nor a field label the rows hold`).
   - `0034`: Loop detector triggered (`steer near_repeat x2`).
   - `0035` -> `0036`: Model chose `core.loop_decision` = `finish_with_best` -> **Step `0037` STILL refused to finish** (`answer_first.processing_binding_missing`), leaving the run stuck!
   - `0038`–`0047`: Model called `core.set_result_processing` 4 more times (including after `0041` `change_approach`); every call was refused immediately by `llm_evidence_loop.repeat_refused (near_repeat)`.
   - `0044`: Watch alert #1 fired: `finish_not_ending` (4 decisions after `finish_with_best`).
6. **Steps 0048–0066 (Loop Reset Loses `rows-N` + Blind `show_more` Spin -> Supervisor Stop):**
   - `0048`: Loop rung escalated to `change_approach`, resetting context (`0049-tool-core.show_more` view refresh; `0050-decide` input tokens dropped `56,412 -> 43,944` with `30,368` cache-write tokens).
   - `0050`–`0063`: Model tried `core.show_more` 7 times with guessed run IDs (`read_front_page_5`, `rows-1`, `rows-5`, `rows-2`, `rows-noq2b`, `noq2b`), failing every time (`core.show_more.unknown_rows`: `"This run holds no rows \"rows-1\""` / `core.show_more.unknown_run`, plus `0057` `repeat_refused`).
   - Watch alerts #2, #3 (`finish_not_ending` at 8 & 12 decisions) and #4 (`no_act_after_loop`, 8 decisions with no act since step 48) fired.
   - `0064`–`0065`: Model re-ran `read_list` on `?p=5` `[noq2b]`, reproducing the exact same broken `list:2c6fd1ddd1c6ad6c` (31 subtext rows, 0 titles).
   - **Step 0066:** Live supervisor stopped the instance cleanly via `pnpm.cmd lab stop real-hn-r3`.

---

## Root Causes Identified

### 1. [PRIMARY — Extension/Domain] 2-Row Table-Stride Detector Breaks on HN Job Postings (`?p=5`, Steps `0026`, `0065`)
On `?p=5`, the HN table included a YC job posting:
```text
[nwr6m] link "Jiga (YC W21) Is Hiring Staff Product Manager to Make Manufacturing Great Again" https://jiga.io/about-us/ · click
  [ny7a5h] link "3 days ago" "/item?id=50741799" · click
```
Unlike normal HN stories (`tr.athing.submission` with `.votelinks` + subtext `tr` with `span.subline`), a YC job row has no upvote arrow and its subtext cell contains `<td class="subtext"><span class="age"><a>3 days ago</a></span></td>` (no `span.subline`, reflected in Step `0026`'s column `td_subtext_span_age_a`).
That single job posting caused the table-stride list detector to abandon the `tr.athing` + subtext pairing (`list:902949def5520818`, 30 rows, 14 columns) and fall back to selecting the **31** plain `<tr>` elements (`30` subtext rows + `1` `td.title > a.morelink` row -> `list:2c6fd1ddd1c6ad6c`, 11 columns, **zero title/rank columns**).
- **Root-cause fix direction:** Make 2-row table-stride detection resilient to occasional heterogeneous/sparse item rows (like HN job postings that lack `.votelinks` or `.subline`), exclude trailing pagination rows (`a.morelink`) from the row-count majority vote, and prefer pairing primary `tr.athing` (or link-rich header rows) with their following subtext row even when 1/30 items has a missing sub-element.

### 2. [CRITICAL — Core] `finish_with_best` Is Blocked by `answer_first.processing_binding_missing` -> `finish_not_ending` Deadlock (Steps `0035`–`0037`)
When the loop detector offered `finish_with_best` and the model selected it (`0036-loop_decision`), Core still ran `core.completion_check` against the broken Step 10 result and refused (`0037-answer-unusable`: `answer_first.processing_binding_missing`). That contradicts offering `finish_with_best` as an exit ramp and directly caused the 12-decision `finish_not_ending` spin loop.
- **Root-cause fix direction:** `finish_with_best` must actually terminate (or select the best valid prior read / return a clearly marked partial/failed outcome) rather than rejecting and re-entering the decision loop with no viable escape path.

### 3. [HIGH — Core] Destructive Active-Result Replacement When a Later `read_list` Changes `listKey` (Step `0026`)
When Step `0026` read the same list handle `[noq2b]` on `?p=5` and produced a different `listKey` (`list:2c6fd1ddd1c6ad6c`), Core silently replaced the active 47-row filtered result (`list:902949def5520818`, Steps 2/5/7) with a 0-kept-row read whose schema was incompatible with the already-set `set_result_processing`, demoting the 90 valid rows to `"Working reads, not the answer"`. Even after the `0048` `change_approach` reset, Step 10 remained pinned as the broken `Result:`.
- **Root-cause fix direction:** Warn/guard when a `read_list` with incompatible schema replaces a populated, processed active result, or make switching back to a valid working read (`amend_draft` `result: step 2` / `drop: step 10`) explicit in the `processing_binding_missing` recovery guidance.

### 4. [MEDIUM — Core] `repeat_refused` Persists Across `change_approach` & `change_approach` Drops `rows-N` Store (Steps `0041`–`0063`)
- After `0041-loop_decision` (`change_approach`), `core.set_result_processing` calls in Steps `0042`, `0044`, `0046` were all immediately blocked by `llm_evidence_loop.repeat_refused (near_repeat)`.
- After Step `0048` (`loop` `change_approach`), `core.show_more` returned `core.show_more.unknown_rows` (`This run holds no rows "rows-1"`) even though Step 10 (`rows-4`) was still referenced as the active `Result:` in `core.result`. That mismatch drove 7 wasted `core.show_more` guesses (Steps `0050`–`0063`).

### 5. [SUBTLE — Prompting / Coverage Semantics] Model Paginated Past HN Front Page & Retried `set_result_processing` Twice
- **Over-pagination (Steps `0011`–`0025`):** Page 1 already had all 30 Hacker News "front-page stories" (`17` passing `>100 points` at Step `0010`), yet `coverage: { complete: true, listGoesOn: true }` pushed the model to click `More` 4 times onto `?p=5` (where the YC job posting lived). On top of wasting ~12 steps, `hackernews-top-stories` asks specifically for **front-page stories**, so collecting stories from `?p=2..5` would also risk violating the "front-page stories" expectation if it had finished.
- **`set_result_processing` schema friction (Steps `0006`, `0008`):** The model put derived column names (`points_num`, `comments_num`) into `columns: [...]` twice before learning `columns` only takes stored field IDs (`~$0.0046` wasted). Note: Step `0006`'s error said `columns lists stored fields only`, yet the model repeated the exact mistake in Step `0008` with both `points_num` and `comments_num`.
- **Minor cache-write overhead:** Cache hit rate was `64.3%` (`914k / 1.42M`), with `12k–15k` cache-write tokens on most normal turns (`0005`–`0030`, `0052`–`0064`), likely from the dynamic view/tail changing ahead of or inside the cached prefix boundary, and a `30.4k` cache rewrite after the Step `0048` context reset.

---

## Live Supervision Log

- Run admitted as `real-hn-r3` -> `run-mxbqkc5t-cd385002`; waited ~6.8 min on build lock + `scenario-lab:build` + `extension:build` (note: `extension:build` printed a shared-store EPERM warning on `fluxiq-build-cache` unlink, falling back cleanly).
- Live steps monitored continuously via `watch-alerts.ndjson`, `watch-status.json`, and `steps/`.
- No CAPTCHA/anti-bot gate and no Anthropic provider balance/quota error occurred.
- Stopped immediately with `pnpm.cmd lab stop real-hn-r3` once `finish_not_ending` + `no_act_after_loop` confirmed an unrecoverable spin loop; verified 0 background processes remained.
