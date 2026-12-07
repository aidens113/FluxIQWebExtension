# Wave 10 Verification Debug — `run-mxcih4yv-92f4fa1e` (`arxiv-agents-top3-drilldown`)

- **Run ID:** `run-mxcih4yv-92f4fa1e`
- **Instance:** `real-arxiv-drill-r10`
- **Task:** `real-site/arxiv-agents-top3-drilldown` (`https://arxiv.org/`, read-only)
- **Model / Provider:** `claude-haiku-5-5` / `anthropic` (max cost `$0.25`, `--attempts 2`)
- **Overall Verdict:** **FAILED** (`budget_out` on both Attempt 1 and Attempt 2; `NOT DETERMINISTIC`; **over budget** at `$0.278388` vs. `$0.25`)
- **Watch Alerts:** `0` (`test-runs/lab-watch/real-arxiv-drill-r10-20224/watch-alerts.ndjson` empty, 0 bytes)
- **CAPTCHA / Anti-Bot Gates:** `0` (clean live arXiv session; zero lasting acts)
- **Leftover `real-arxiv-drill-r10` Processes After Exit:** `0` verified via `Get-CimInstance Win32_Process`

---

## 1. Wave 10 (`t1180` + `t1181`) Verification Checklist

| Check | Target | Observed | Status |
| --- | --- | --- | --- |
| Visit all 3 `/abs/...` detail pages | All 3 visited | Visited `2612.02298` (`0012`, `0099`, `0105`), `2611.40914` (`0020`, `0034`), `2611.40408` (`0030`) | **PASS** |
| Navigate revisit refusals (`t1181`) | `0` | **`0`** — all 7 revisit `web-automation.navigate` calls (`0018`, `0022`, `0026`, `0034`, `0099`, `0103`, `0105`) succeeded. (`0004` was an unvisited fabricated search URL before searching, rightly refused.) | **PASS** |
| `web-automation.back` (`t1181`) | Works cleanly | **FAILED** on its only call (`0016`, `step8.back_to_results`): `web.action.failed` — `"Browser and extension pages cannot be automated."` (`1,272 ms`), forcing fallback to `web-automation.navigate` | **FAIL** |
| Multi-field `web-automation.read({ fields })` (`t1181`) | Extracts 4-column row per detail page | **Mechanically PASS** (8/8 valid calls returned structured 1-row 4-column tables; `0053` hit `environment.node.gone` using stale Paper 1 handles on Paper 2). **Content FAIL** due to arXiv DOM granularity (`[v1]` marker vs. full `.submission-history` container) and wrong target handles chosen by the model | **PARTIAL** |
| Core `record:` cross-page fan-out accumulation (`t1180`) | Accumulates 3 rows across 3 detail pages | **Mechanically PASS** — combined all 3 `/abs/...` reads into 1 dataset (`3 rows over 3 parts`, keyed by page URL hash) and updated parts in place on re-reads without row duplication. **Order caveat:** stored in read order (`1, 3, 2`) rather than search result order (`1, 2, 3`) | **PASS (with caveat)** |
| Accurate 3-row table (`id`, `title`, `primarySubject`, `submittedV1`) in search order | 3/3 accurate & ordered | **FAIL** on both attempts — row order `1, 3, 2`; row 2 `id` = `"Computer Science > Artificial Intelligence"` and `primarySubject` = full `Subjects:` line; `submittedV1` = `"[v1]"` / `"v1"` or full submission-history block; `title` prefixed with `"Title:"` | **FAIL** |
| Attempt 2 decision calls | `0` | **`11`** decide calls (`+ 3` judge calls; Flow replay ran `14/14` at 0 calls, then judged `flow_not_proven` -> `no` -> repair loop) | **FAIL** |
| Calls `> 100k` input tokens | `0` | **`3` calls `> 100k`** — `0090-judge` (**116,444**), `0113-judge` (**123,454**), `0115-judge` (**124,941**), triggering 5x long-context pricing (`$0.176003` for 3 judge calls alone!) | **FAIL** |
| Legacy `tN` node IDs | `0` | **`0`** across all 135 step folders (`n...` Core hash IDs exclusively) | **PASS** |

---

## 2. Attempt Verdicts, Determinism, Offline Proof & Cost / Cache Metrics

### Attempt Summary

| Metric | Attempt 1 | Attempt 2 | Total / Combined |
| --- | --- | --- | --- |
| Verdict / Ended | `budget_out` | `budget_out` | **`failed`** (over `$0.25` budget) |
| Path | `explore` | `run_flow_then_explore` (`NOT DETERMINISTIC`) | continuation `1 -> 2`: **held** (`refused: []`) |
| LLM calls (`steps/` meta) | `31` (`1` chat, `27` decide, `3` judge; `attempt.json` reports `modelCalls: 30` excluding chat) | `14` (`0` chat, **`11` decide** [target `0`], `3` judge) | `45` (`1` chat, `38` decide, `6` judge) |
| Recorded step folders | `74` (`0001`–`0074`) | `61` (`0075`–`0135`) | `135` |
| Rows stored / shown | `3` / `3` | `3` / `3` | `3` (wrong order & cell defects) |
| Settled cost (USD) | `$0.081320` | `$0.197068` | **`$0.278388`** (`0` pending/unpriced/unreadable; budget `$0.25`) |
| Cost breakdown | decisions `$0.063862`, judge `$0.016839`, chat `$0.000619` | decisions `$0.021065`, **judge `$0.176003`**, chat `$0.000000` | decisions `$0.084926`, judge `$0.192843`, chat `$0.000619` |
| Input tokens | `1,766,043` | `790,926` | `2,556,969` |
| Cache hit tokens / % | `1,164,783` (**65.95%**; `66%` in `cache-share.json`) | `311,291` (**39.36%**; `39%` in `cache-share.json`) | `1,476,074` (**57.73%**) |
| Cache write tokens | `84,286` | `46,391` | `130,677` (`58,137` decide, `68,585` judge, `3,955` chat) |
| Output tokens | `14,878` | `8,058` | `22,936` |
| Wall time | `214.9 s` | `146.6 s` | `361.5 s` (total CLI `18m27s` incl. prelude/build lock) |
| Saved Flow | `flow.4bd40075-f757-4bca-853f-dbaac6de557f` (14 nodes) | same Flow extended to **19 nodes** | unproven (`flow_not_proven`) |

### Offline Proof & Flow Replay Result

- **Attempt 1 offline replay (`0061`–`0074`):** All **14/14** saved Flow nodes executed and succeeded offline (`40–655 ms` per node, `2,815 ms` total), but the Flow remained **unproven** (`flow_not_proven`) because Attempt 1 ended `finish_with_best` -> judge `answersRequest: "no"` -> `budget_out`.
- **Attempt 2 live replay (`0075`–`0088`):** Replayed all **14/14** nodes live with **`0` LLM calls** (`340–9,802 ms` per node), then `0089-note` triggered replay judging (`flow_not_proven`) -> `0090-judge` (`answersRequest: "no"`) -> entered repair exploration (`0091`–`0116`, adding 5 more nodes: `0093`, `0099`, `0101`, `0103`, `0105`, `0111`).
- **Attempt 2 offline replay (`0117`–`0135`):** All **19/19** saved Flow nodes executed and succeeded offline (`45–603 ms` per node, `3,485 ms` total), still **unproven** (`budget_out` after `0115-judge` returned `answersRequest: "no"`).

### Cache Hit % by Call Kind & All Calls `> 100k`

- **Chat (1 call):** `3,959` in, `0` hit (`0.00%`), `3,955` write, `$0.000619`.
- **Decide (38 calls):** `1,945,360` in, `1,320,674` hit (**67.89%**), `58,137` write, `$0.084926`. Max decide call: **`85,000`** input tokens (`0029-decide`, `$0.005321`).
- **Judge (6 calls):** `607,650` in, `155,400` hit (**25.57%**), `68,585` write, **`$0.192843`** (**69.3% of total run cost**):
  - `0048-judge` (Att 1): `78,935` in (`11,659` hit / `39,482` write), `$0.008431` — **error `llm.provider_output_invalid`** (missing `response.diagnosis.checked`)
  - `0050-judge` (Att 1): `80,382` in (`51,141` hit / `0` write), `$0.004111` — `answersRequest: "no"`
  - `0060-judge` (Att 1): `83,494` in (`51,141` hit / `740` write), `$0.004297` — `answersRequest: "no"`
  - `0090-judge` (Att 2): **`116,444` in (`> 100k`)** (`0` hit / `10,222` write), **`$0.062157`** — `answersRequest: "no"`
  - `0113-judge` (Att 2): **`123,454` in (`> 100k`)** (`11,659` hit / `18,141` write), **`$0.061826`** — **error `llm.provider_output_invalid`** (missing `response.summary`, stray `response.answerRecords`)
  - `0115-judge` (Att 2): **`124,941` in (`> 100k`, run max)** (`29,800` hit / `0` write), **`$0.052021`** — `answersRequest: "no"`

---

## 3. Ground Truth vs. Extracted 3-Row Table

From `0028-tool-core.run_node` (`read_list` of search results for `'web browser agent'`, All fields) and the three live `/abs/...` views (`0012`, `0020`, `0030`):

| Search # | Ground Truth `id` | Ground Truth `title` | Ground Truth `primarySubject` | Ground Truth `submittedV1` (from Submission history) |
| --- | --- | --- | --- | --- |
| **1** | `arXiv:2612.02298` | `WebRelay: Plan-First Synthesis of Verifiable Long-Horizon Tasks for Browser Agents` | `Artificial Intelligence (cs.AI)` | `Tue, 1 Dec 2026 17:43:32 UTC` |
| **2** | `arXiv:2611.40914` | `Access Control for Agentic AI: From Permissions to Effects` | `Artificial Intelligence (cs.AI)` | `Mon, 30 Nov 2026 11:07:21 UTC` |
| **3** | `arXiv:2611.40408` | `Pushing the Error Frontier: Recursive Self-Improvement of Long-Horizon Agents via Frontier-Aligned Self-Distillation` | `Artificial Intelligence (cs.AI)` | `Mon, 30 Nov 2026 04:23:32 UTC` |

### What Attempt 1 & Attempt 2 Actually Returned

| Row # | Returned `id` | Returned `title` | Returned `primarySubject` | Returned `submittedV1` (Att 1 / Att 2) | Defects |
| --- | --- | --- | --- | --- | --- |
| **1** (Paper #1) | `arXiv:2612.02298v1` | `Title:WebRelay: Plan-First Synthesis of Verifiable Long-Horizon Tasks for Browser Agents` | `Artificial Intelligence (cs.AI)` | `[v1]` / `[v1]` | `submittedV1` has no date (bare `[v1]` marker); `title` has `Title:` descriptor prefix; `id` has `v1` suffix |
| **2** (Paper **#3** — wrong order!) | `Computer Science > Artificial Intelligence` | `Title:Pushing the Error Frontier: Recursive Self-Improvement of Long-Horizon Agents via Frontier-Aligned Self-Distillation` | `Subjects: Artificial Intelligence (cs.AI); Computation and Language (cs.CL)` | `Submission history From: Yuyang Hu [view email] [v1] Mon, 30 Nov 2026 04:23:32 UTC (464 KB) [v2] Wed, 2 Dec 2026 03:59:47 UTC (464 KB)` (both) | **Out of order** (Paper #3 before Paper #2); wrong `id` (category heading `[nz6pd]`); `primarySubject` is full `<tr>` text (`[nenaupw]`) incl. secondary subject; `submittedV1` is full history block (`[nydv3]`) |
| **3** (Paper **#2** — wrong order!) | `arXiv:2611.40914` | `Title:Access Control for Agentic AI: From Permissions to Effects` | `Artificial Intelligence (cs.AI)` | Att 1: full `Submission history From: Feng Wei ...` block; Att 2: `v1` | **Out of order** (Paper #2 after Paper #3); Att 1 `submittedV1` unisolated; Att 2 `0093` regressed it to bare `"v1"` (`[n272d]`) |

---

## 4. Root Causes of Failure

### Root Cause 1 — Attempt 2 Judge `> 100k` Token Blowup from Uncompacted Flow-Replayed `resultEvidence.working` (`$0.176003` for 3 calls)
- In Attempt 1 (`0048-judge`), `resultSummary.resultEvidence.working[0]` (`step14.read_results`, 50 search result rows) was compacted to **`1,229` chars** (`sourceStage`/`sourcePreview` metadata without raw `rows`), keeping `0048`/`0050`/`0060` at `78.9k–83.5k` input tokens (`$0.0041–$0.0084` each).
- In Attempt 2 (`0090-judge`, `0113-judge`, `0115-judge`), after the Flow replayed `step14.read_results` (`0084-flow-web-automation.read_list`), `resultSummary.resultEvidence.working[0]` lacked `sourceCapture`/`sourceStage`/`sourcePreview` and serialized **`135,966` chars** of raw 50-row search-list JSON directly into the judge's `loop_verification` block (`0090-judge` also included `63,343` chars of `pageViews`, `54,301` chars on `trail.10` alone!).
- This pushed all 3 Attempt 2 judge calls past `100k` input tokens (`116,444`, `123,454`, `124,941`), tripping `claude-haiku-5-5`'s **5x >100k pricing cliff** (`$0.10/M -> $0.50/M` uncached input; verified exact: `106,222 * $0.50/M + 10,222 * $0.625/M + 1,063 * $2.50/M = $0.06215725` on `0090-judge`), burning `$0.176003` on 3 judge calls and pushing total cost to `$0.278388` (`> $0.25` ceiling).

### Root Cause 2 — arXiv Detail Page DOM Has No Isolated Node for `v1` Submission Date (Structural Extraction Gap)
- On arXiv `/abs/...` pages, the `Submission history` section is a single container (`[nfpzd]` / `[nvwsm]` / `[nydv3]`) with raw text nodes (`Tue, 1 Dec 2026 17:43:32 UTC (3,412 KB)`) sitting as siblings of `<strong>[v1]</strong>` (`[nvm5l]`) or `<a href="...v1">[v1]</a>` (`[nmjv7]`).
- Because `web-automation.read({ fields })` reads `textContent` of a single target DOM node per field:
  - Targeting `[nvm5l]` / `[nmjv7]` / `[n272d]` yields only `"[v1]"` or `"v1"` (no date!).
  - Targeting the container `[nfpzd]` / `[nvwsm]` / `[nydv3]` yields the entire multi-version `"Submission history From: ... [v1] ... [v2] ..."` block, which the judge (`0050`, `0060`, `0090`, `0115`) strictly rejects as unisolated.
  - Even `h1.title` (`[nao3w]`, `[nsfiu]`, `[n6jkb]`) includes arXiv's `<span class="descriptor">Title:</span>` inside `textContent`, yielding `"Title:WebRelay: ..."` even though the DOM view renders `h1 "WebRelay: ..."` without `"Title:"`.
- Without either text-node/line-level extraction in `web-automation.read` or a regex/substring field extractor in `core.set_result_processing` (or judge tolerance for the full `[v1]` date line), a deterministic `web-automation.read` cannot isolate the bare v1 date string from arXiv's Submission history DOM.

### Root Cause 3 — `web-automation.back` Failed (`"Browser and extension pages cannot be automated."`)
- At step `0016` (`step8.back_to_results`), `web-automation.back` failed after `1,272 ms` (retry ladder `250 ms + 1,000 ms` on retryable `web.action.failed`) with `"Browser and extension pages cannot be automated."`, leaving the tab on `https://arxiv.org/abs/2612.02298`.
- **Code path observed (`apps/extension/src/runtime/action-runner.ts`):**
  - `isNavigateType` (line 150) only matches `web.browser.navigate` and `web-automation.navigate`, so `isNavigation` is `false` for `web-automation.back`.
  - Line 196 runs `unsupportedPageReasonFor(action, request, tabId, false)` **before** the `web-automation.back` branch (line 201), and `isMutatingAction("web-automation.back")` is `true` (line 735). Because `web-automation.back` carries no `target` or `tabId`, `tabRequestFor` (line 356) falls back to `request.activeTabId` whenever `leased !== true`, and `unsupportedPageReasonFor` (line 400) returns `request.unsupportedPageReason` (`"Browser and extension pages cannot be automated."`) when the active/focused tab is a browser/extension page. Furthermore, line 202 passes `isNavigation = true` to `unsupportedPageReasonFor(action, request, tabId, true)` even though `action.url` is always `undefined` on `back`.
- Fortunately, `t1181` revisit `web-automation.navigate` worked with **`0` refusals** (`0018`, `0022`, `0026`, `0034`, `0099`, `0103`, `0105`), unblocking the agent to return to the search results page.

### Root Cause 4 — Model Target Mis-Selection, Out-of-Order Fan-Out, and Never Repairing Row 2 (`2611.40408`)
- After opening Paper 2 (`2611.40914`) at `0020`, the model navigated back to search results (`0022`) **without reading Paper 2**, failed a non-clickable click on `n4gy2` (`0024`), ran `read_list` (`0028`), opened **Paper 3** (`2611.40408`) at `0030` thinking its callId was `step15.open_paper2`, and read Paper 3 (`0032`) using `[nz6pd]` (`h1 "Computer Science > Artificial Intelligence"`) for `id` and `[nenaupw]` (whole `Subjects:` `<tr>`) for `primarySubject`!
- Because it read Paper 1 (`0014`) -> Paper 3 (`0032`) -> Paper 2 (`0036`/`0040`/`0055`), Core's `record:` fan-out stored rows in read order (`1, 3, 2`), and the model **never revisited `2611.40408`** in either Attempt 1 or Attempt 2 to fix Row 2's broken `id`/`primarySubject` or restore search order.
- In Attempt 2, it made Row 3 *worse* (`0093` switched `submittedV1` from the full history string back to bare `"v1"` via `[n272d]`) and burned steps `0099–0111` re-reading Paper 1 (`2612.02298`) three times (including `0101` temporarily setting Paper 1's `id` to `[nz6pd]` `"Computer Science > Artificial Intelligence"` before reverting at `0111`).

---

## 5. Subtle Issues & Contradictions Observed

1. **Stray `core_loop_decision` & `core_check_answer` calls (`6` wasted turns):** Both `core_loop_decision` and `core_check_answer` were offered unconditionally in `tools[]` on every decide step (unlike Wave 9 where `core_loop_decision` was gated to loop-steer turns). Result:
   - `0037-decide` called `core_check_answer` -> `0038` refused `llm.provider_output_invalid` (`tool_call_check_only`).
   - `0041`, `0043`, `0108` called `core.loop_decision` (`ask_person` without `why`) -> `0042`, `0044`, `0109` refused `core.loop_decision.invalid`.
   - `0094`, `0096` called `core.loop_decision` (`change_approach`) with no active loop steer -> `0095`, `0097` refused `core.loop_decision.not_requested`.
2. **Two judge off-shape schema errors (`0048-judge`, `0113-judge`):**
   - `0048-judge` (`$0.008431`): omitted `response.diagnosis.checked`, requiring retry `0050-judge` (`$0.004111`).
   - `0113-judge` (`$0.061826`!): omitted `response.summary` and put `answerRecords` at top level (`response.answerRecords`), forcing a second `> 100k` retry `0115-judge` (`$0.052021`) — **this single schema miss alone wasted `$0.061826`!**
3. **False `primarySubject` defect flagged by 3 judges (`0050`, `0060`, `0090`):** All three judges flagged Paper 2 (`arXiv:2611.40914`)'s `primarySubject: "Artificial Intelligence (cs.AI)"` as `wrong_value` even though it is the exact primary subject from the `Subjects:` line (and `0050`/`0115` checked the identical string `"Artificial Intelligence (cs.AI)"` as valid on Paper 1!).
4. **Judge hallucination on `0090-judge`:** Claimed `"The search list page 2 was read rather than the top of the results"` and `"the search results list was reordered only by the read of page 2"` — false (`step14.read_results` read page 1, items 1–50; no page 2 was ever visited). Also set `answerRecords.asked: false` on a table-return task (`0050`, `0060`, `0115` correctly set `asked: true, siteShows: 3`).
5. **Two `result_processing.invalid` refusals on `complete` (`0046`, `0107`):** On both `0045-decide` and `0106-decide`, the model omitted/cleared `processing` on `complete` (action-only N/A), refused with `"Action-only N/A cannot erase an existing data declaration"`.
6. **Redundant `navigate` and `read_list` baked into the saved Flow:** The saved 19-node Flow (`flow.4bd40075-f757-4bca-853f-dbaac6de557f`) contains duplicate visits to the search page (`0066`, `0068`, `0069`, `0133`), unused `read_list` (`0070` / `0084` / `0126`, which also caused the Attempt 2 judge `> 100k` bloat!), and 3 re-reads of Paper 1 (`0121`, `0132`, `0135`), while still never fixing Paper 3.
7. **`web-automation.read` `Title:` descriptor mismatch with DOM view:** The DOM view strips/hides `<span class="descriptor">Title:</span>` and displays `[nao3w] h1 "WebRelay: ..."`, whereas `web-automation.read` returns `textContent` `"Title:WebRelay: ..."`.
8. **Shared build-cache EPERM warning in prelude:** `extension:build` could not store its stamp due to `EPERM: operation not permitted, unlink 'C:\Users\osrs_\AppData\Local\fluxiq-build-cache\v1\8dbd35ef...\files\8'`, adding `234 s` to prelude.
9. **`entry.json` `costUsd: null`:** `lab-runs/.../entry.json` recorded `"costUsd": null` even though settled cost was `$0.278388` (`watch-status.json` and `attempt.json` recorded it accurately).

---

## 6. Exact Artifact Paths

- **Steps Index:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcih4yv-92f4fa1e\steps\index.md`
- **Review:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-arxiv-drill-r10\attempts\run-mxcih4yv-92f4fa1e\review.md`
- **Debug Report:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxcih4yv-92f4fa1e.md`
- **Flow Charts (Attempt 1 — 14 nodes):**
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-arxiv-drill-r10\attempts\run-mxcih4yv-92f4fa1e\attempt-1\flow.png`
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-arxiv-drill-r10\attempts\run-mxcih4yv-92f4fa1e\attempt-1\flow.svg`
- **Flow Charts (Attempt 2 — 19 nodes):**
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-arxiv-drill-r10\attempts\run-mxcih4yv-92f4fa1e\attempt-2\flow.png`
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-arxiv-drill-r10\attempts\run-mxcih4yv-92f4fa1e\attempt-2\flow.svg`
- **Watch Alerts & Status:**
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\real-arxiv-drill-r10-20224\watch-alerts.ndjson`
  - `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcih4yv-92f4fa1e\watch-status.json`
