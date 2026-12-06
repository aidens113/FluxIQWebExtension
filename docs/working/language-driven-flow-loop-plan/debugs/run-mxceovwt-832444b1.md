# Debug Audit: `run-mxceovwt-832444b1` (`arxiv-agents-top3-drilldown`, Wave 9)

## Run Summary

- **Run ID:** `run-mxceovwt-832444b1`
- **Instance:** `real-arxiv-drill-r9` (`launch-mxceoesc-5f124c68`, launch pid `18272`, runner pid `5256`)
- **Task:** `real-site/arxiv-agents-top3-drilldown` (`packages/test-runner/real-site-tasks/arxiv-agents-top3-drilldown.json`)
- **Model / Provider:** `anthropic` / `claude-haiku-5-5` (`--llm-max-cost-usd 0.25 --attempts 2`)
- **CAPTCHA / Anti-Bot Gate:** **None** (arXiv served clean HTML on `https://arxiv.org/`, search results, and `/abs/2612.02298`).
- **Total Settled Cost:** **`$0.077754`** across **`42` completed LLM calls** (`1` chat `$0.000616`, `41` decide `$0.077138`, `0` judge `$0.000000`, `0` pending). Pre-spin (`0001–0038`): `19` calls / `$0.038110`; spin loop on `/abs/2612.02298` (`0039–0084`): `23` calls / `$0.039644` (`50.99%` of total spend).
- **Prompt Cache Hit Rate:** **`68.12%`** overall (`1,231,861` hit / `1,808,259` total input tokens; `576,398` miss, `61,782` write, `12,502` output). Decide calls (`41`): **`68.27%`** (`1,231,861` / `1,804,324`). Max single-call input tokens: **`69,873`** at `0037-decide` (2nd: `0007-decide` at `60,939`; **`0` calls `>100k`**).
- **Attempt 1 Verdict:** **STOPPED (FAIL — non-progressing 46-step spin loop on Paper 1 `/abs/2612.02298` from `0039–0084`)** — Haiku searched arXiv cleanly (`0006`), opened Paper 1 (`0008`, `/abs/2612.02298`), and read Paper 1's fields (`0010–0014`), but was then blocked from returning to search results because `web-automation.navigate` refuses URLs not linked on the current page (`0016` `environment.call_refused`) and no browser-back action exists. After a 17-step detour back via home (`0020–0036`), Haiku clicked Paper 1 a *second* time (`0038`, `ntnk5mw`) instead of Paper 2 (`nm2u2l`), then got permanently trapped on `/abs/2612.02298` across **46 steps (`0039–0084`)**, **`6` `change_approach` decisions**, **`2` invalid `ask_person` calls**, and **`11` `repeat_refused` blocks** with zero navigation off Paper 1. Stopped immediately via `pnpm.cmd lab stop real-arxiv-drill-r9` (zero leftover processes verified).
- **Attempt 2 Verdict:** **NOT RUN** (stopped during Attempt 1 spin loop).
- **Attempt 2 Decision Calls:** **`N/A` (Attempt 2 did not run)** (target: `0`).
- **Offline Proof Result:** **NOT RUN** (Attempt 1 never assembled a valid 3-row table or reached judge/offline proof).
- **Artifacts:**
  - Steps index: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxceovwt-832444b1\steps\index.md`
  - Review: `not generated (stopped during Attempt 1 before completion/review synthesis)`
  - Flow chart (PNG): `not generated (no Flow was saved; flows.status = "draft", graphNodes = 0, graphEdges = 0 in isolated project.sqlite)`
  - Flow chart (SVG): `not generated (no Flow was saved; flows.status = "draft", graphNodes = 0, graphEdges = 0 in isolated project.sqlite)`
  - Watch status: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxceovwt-832444b1\watch-status.json` (`steps: 63, lastStep: 63, loops: 1, loopDecisions: 4, alerts: 0`; launch alerts `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\real-arxiv-drill-r9-18272\watch-alerts.ndjson` stayed `0` bytes; run-local `watch-alerts.ndjson` not created)
  - Debug report: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxceovwt-832444b1.md`

---

## Mandatory Checklist Verification

| # | Check | Result | Observed Evidence |
| --- | --- | --- | --- |
| 1 | Genuinely opened ALL 3 `/abs/...` detail pages & accurately extracted `id`, `title`, `primarySubject`, `submittedV1` | **FAIL (`1/3` opened, `0/3` delivered in table)** | Search `https://arxiv.org/search/?query=web+browser+agent&searchtype=all&source=header` (`0006`, `0036`) returned 234 results with top 3 links `/abs/2612.02298`, `/abs/2611.40914`, `/abs/2611.40408`. Only Paper 1 (`/abs/2612.02298`) was opened (`0008`, reopened `0038`) and individually read (`0010` title, `0012` subjects, `0014` banner date). Papers 2 and 3 were never opened. `0064-decide` attempted `complete` with `processing.process: null` acknowledging only 1 paper was read; `0065` refused `answer_first.not_asked_table`. |
| 2 | Attempt 1 & Attempt 2 verdicts + Attempt 2 decision calls (target `0`) + offline proof | **FAIL (Attempt 1 stopped; Attempt 2 & offline proof not run)** | Attempt 1 stopped at step `0084` after 46 non-progressing steps on Paper 1. Attempt 2: `N/A` (did not run). Offline proof: `N/A` (never reached). |
| 3 | Settled cost, prompt cache hit %, max single-call input tokens (`0` `>100k` target) | **PASS on tokens/cache (`68.12%` hit, max `69,873`, `0` `>100k`)** | Settled cost **`$0.077754`** across `42` calls (`1` chat `$0.000616`, `41` decide `$0.077138`, `0` judge). Cache hit: **`68.12%`** overall (`1,231,861` / `1,808,259`; decide **`68.27%`**). Max single call: `0037-decide` at **`69,873`** input tokens (`0007-decide` 2nd at `60,939`). **`0` calls `>100k`**. |
| 4 | `0` legacy `tN` IDs & subtle issues / failure root-cause audit | **PASS on `0` `tN` IDs; 6 root causes/defects identified** | Regex scan across all `84` step folders (`call.json`, `result.json`, `request.json`, `response.json`) found **`0`** legacy `tN` IDs (all refs used Core hash IDs: `nu2zl`, `npv3k`, `ntnk5`, `nte65`, `nlml6`, `nazjg`, `n7vgx`, `npv3kg`, `ntnk5mw`, `nte65d`, `nz2fhe`). Found 2 P0 blockers, 2 P1 defects, and 2 P2 defects below. |
| 5 | Exact artifact paths & `flow.png`/`flow.svg` if Flow saved | **PASS (verified no Flow saved)** | Verified in isolated `project.sqlite` (`test-runs\instances\real-arxiv-drill-r9\.attempt-work\run-mxceovwt-832444b1\fluxiq-root\.fluxiq\artifacts\automation-studio\projects\959cf558-15d8-4c0c-8cc1-da3e362d31b0\project.sqlite`): `flows` has 1 row (`status: "draft"`, `graphNodes: 0`, `graphEdges: 0`). No saved Flow exists to chart. |

---

## Top-3 Search Results vs Observed Extraction

Search results at `0006` (`step3.type_query`) and `0036` (`step18.search_box_type`) on `https://arxiv.org/search/?query=web+browser+agent&searchtype=all&source=header` (`"Showing 1–50 of 234 results for all:"`):

| Rank | Search Link (`/abs/...`) | Opened? | Detail Page Ground Truth / Observed Values |
| ---: | --- | --- | --- |
| 1 | `arXiv:2612.02298` (`/abs/2612.02298`) | **YES** (`0008`, reopened `0038`) | Title (`[nte65]`): `"WebRelay: Plan-First Synthesis of Verifiable Long-Horizon Tasks for Browser Agents"`; Subjects (`[nlml6]`): `"Artificial Intelligence (cs.AI)"`; Header banner (`[nazjg]`): `"[Submitted on 1 Dec 2026]"`; Submission history (`[ns2yw]` / `[n3hfj]`): `"[v1] Tue, 1 Dec 2026 17:43:32 UTC"`. Read individually at `0010`, `0012`, `0014`, but **never captured into a structured 4-column table**. |
| 2 | `arXiv:2611.40914` (`/abs/2611.40914`) | **NO** | Search list snippet showed `"Access Control for Agentic AI: From Permissions to Effects"` (`cs.AI`, `cs.CR`; `"Submitted 1 December, 2026; v1 submitted 30 November, 2026"`). Never opened. |
| 3 | `arXiv:2611.40408` (`/abs/2611.40408`) | **NO** | Search list snippet showed `"Pushing the Error Frontier: Recursive Self-Improvement of Long-Horizon Agents via Frontier-Aligned Self-Distillation"` (`cs.AI`, `cs.CL`). Never opened. |

---

## Root-Cause Diagnosis

### 1. [P0] Fan-Out Drill-Down Architecture Gap — No Back/Session-URL Navigation & Single-List Result-Table Contract

This task is a canonical **list -> top-N detail-page fan-out -> unified table** workflow, and two structural Core/domain gaps combined to make it fail outright:

1. **Trapped on detail pages (`web-automation.navigate` refuses previously-visited session URLs + no `web-automation.back`):**
   - After reading Paper 1 on `/abs/2612.02298` (`0010–0014`), Haiku attempted to return to the search results page it had *just visited* at `0006` via `web-automation.navigate("https://arxiv.org/search/?query=web+browser+agent&searchtype=all&source=header")` (`0015–0016`).
   - Core/domain rejected it with `environment.call_refused`: **`"Cannot go to an address that is not shown on this page."`**
   - The 17 offered `web-automation.*` nodes (`read, click, type, keypress, dialog, read_list, next_page, select, check, clear, download, hover, navigate, scroll, tab, upload, wait_for_text`) include **no browser history back (`web-automation.back`)** action, and `web-automation.navigate` does not allow returning to URLs already visited earlier in the same exploration session.
   - Haiku hit this exact refusal **10 times** across the run (`0016`, `0024`, `0030` directly, then `repeat_refused` at `0040`, `0047`, `0057`, `0069`, `0077`, `0081`, `0084`).
2. **Single-list table contract (`answer_first.not_asked_table`) cannot represent cross-page fan-out tables:**
   - Look at `0065-answer-unusable/result.json` (`answer_first.not_asked_table`): Core enforces that when a request names table columns (`id, title, primarySubject, submittedV1`), the result must come from *"the draft's last read step not marked intermediate ... The table asked for is a list of its own: a read names its list by one of that list's own lines, on the view that shows it"*.
   - On arXiv, `primarySubject` full label (`Subjects:` table row) and `v1` submission date (`Submission history`) live on **three separate `/abs/...` detail pages**, not in one single-page DOM list. Because the toolset (`complete`, `amend_draft`, `core_show_more`, `core_run_node`, `core_describe_nodes`, `core_set_result_processing`, `core_run_offline`, `core_run_flow`, `action_batch`) has **no `for_each` / detail-page fan-out primitive and no cross-page row-assembly mechanism**, Core's `0065` feedback actively pushed Haiku to keep trying `web-automation.read_list` on a page that has no results list at all!

---

### 2. [P0] Non-Terminating `repeat_refused` -> `change_approach` Spin Loop (`0039–0084`) + Silent Watchdog (`alerts: 0`)

- Between steps `0039` and `0084` (`46` steps, `23` LLM calls, `$0.039644`), the browser never left `https://arxiv.org/abs/2612.02298`.
- Haiku executed **`6` `core.loop_decision(change_approach)` calls (`0043`, `0049`, `0055`, `0061`, `0073`, `0079`)** interleaved with **`11` `llm_evidence_loop.repeat_refused` refusals** (`0040`, `0047`, `0051`, `0053`, `0057`, `0059`, `0069`, `0075`, `0077`, `0081`, `0084`).
- **Why Core let it spin forever:**
  1. `core.loop_decision(change_approach)` blindly returned `ok: true, code: "core.loop_decision.carried_out"` even when Haiku's stated `approach` literally proposed the exact refused action (`0054`, `0060`, `0072`, `0078`: *"Navigate directly to the arXiv search results URL..."*), and there is no cap/escalation when consecutive `change_approach` cycles make zero view/draft/row progress.
  2. **Watchdog missed the entire spin loop:** `test-runs\lab-watch\real-arxiv-drill-r9-18272\watch-alerts.ndjson` stayed **`0` bytes** (`alerts: 0`), run-local `watch-alerts.ndjson` was never created, and `watch-status.json` froze at `steps: 63` (`loops: 1, loopDecisions: 4, alerts: 0`) because `0063` (`read_list` refused as `action_not_offered`) and `0067` (`read nz2fhe` succeeded on the same page) reset `stepsSinceEvidence` and `decisionsWithoutAct` despite zero actual progress toward leaving Paper 1.

---

### 3. [P1] Hash-ID Lengthening Across Re-Visited Pages + Model Re-Opening Paper 1 (`0037–0038`) & Misidentifying `nte65d` as a List

- On visit 1 (`0004`, `0006`, `0008`), nodes received 5-char hash IDs (`npv3k`, `ntnk5`, `nte65`, `nlml6`, `nazjg`, `nz2fh`, `nynjo`).
- Upon revisiting `https://arxiv.org/` (`0020`, `0028`), re-searching (`0036`), and reopening `/abs/2612.02298` (`0038`), Core lengthened most IDs to 6–7 chars (`npv3kg`, `ntnk5mw`, `nm2u2l`, `n5wtkr`, `nynjom`, `nte65d`, `nlml6q`, `nazjgb`, `nz2fhe`) while leaving header links (`nu2zl`, `n7vgx`) at 5 chars.
- **Cascading effects:**
  1. On `0021–0022`, Haiku tried typing into the old handle `npv3k` (before reopening the search overlay) -> `environment.node.gone`, then tried typing into link `nu2zl` (`0026` `action_not_offered`), then clicked `nu2zl` (`0028`, opening the overlay), then clicked `nu2zl` *again* (`0032` `web.action.failed` — covered by `div#ds-search-overlay`), wasting **17 steps (`0020–0036`)** just to get back to the search results page.
  2. At `0037-decide` on the fresh search results page (`0036`, where all 3 paper links `[ntnk5mw]` `2612.02298`, `[nm2u2l]` `2611.40914`, `[n5wtkr]` `2611.40408` and the list `[nynjom] list · read_list, next_page` were visible), Haiku clicked **`ntnk5mw` (`step19.open_paper1_again`)** — re-opening Paper 1 instead of opening Paper 2 (`nm2u2l`)!
  3. Immediately afterward, `core.amendment_check.18` moved `act: "a1"` from step 4 to step 19, and Haiku hallucinated that `[nte65d]` (`h1 "WebRelay..."` on `/abs/2612.02298`) was the search results list, attempting `web-automation.read_list(list: "nte65d")` **4 times** (`0045`, `0050`, `0063`, `0074` -> `environment.action_not_offered` / `repeat_refused`).

---

### 4. [P1] Rejected `ask_person` Decisions (`0071`, `0082`) Logged No Step Folder & Failed to Exit

- Twice when genuinely stuck (`0071-decide`, `0082-decide`), Haiku called `core.loop_decision(decision: "ask_person", question: "...", result: {...})` without the `why` field (which the `core_loop_decision` schema requires for both `continue` and `ask_person`).
- Core rejected both calls with `core.loop_decision.invalid: "ask_person needs why: name what is impossible under the person's instructions and why..."`.
- **Two problems:**
  1. Core did not record an `answer` or `loop_decision` step folder for the invalid call (`steps/index.md` shows back-to-back `0071-decide -> 0072-decide` and `0082-decide -> 0083-decide` with no intervening failure record, hiding the rejection from step-level triage).
  2. Instead of supplying `why` on retry, Haiku abandoned `ask_person` on the next turn (`0072` fell back to `change_approach`, `0083` fell back to `web-automation.navigate` -> `0084 repeat_refused`), prolonging the spin loop.

---

### 5. [P2] Additional Subtle Defects Observed

1. **`0014` read the page header banner (`[nazjg] "[Submitted on 1 Dec 2026]"`) instead of the Submission history section (`[ns2yw]` / `[n3hfj]` `"[v1] Tue, 1 Dec 2026 17:43:32 UTC"`):** For Paper 1 (single version), both carry `1 Dec 2026`, masking the error; for Paper 2 (`2611.40914`, which has v1 on `30 Nov 2026` and v2 on `1 Dec 2026`), reading only the header banner risks reporting the wrong version date unless parsed carefully.
2. **Search results view token spikes (`60,939` at `0007-decide`, `69,873` at `0037-decide`):** Both visits to arXiv's 50-result search page (`~59 KB` text each) injected `~39k` uncached input tokens (`$0.004380` and `$0.004347` per single turn). Well below the `100k` cap (`0` calls `>100k`), but repeating full-50-item search renders on every back-navigation multiplies cost on drill-down tasks.
3. **Overlay state blindspot (`0028` -> `0032`):** After `0028` opened `div#ds-search-overlay` (`[nxpty4]`) with `[npv3kg] "field[search]" focused`, Haiku still re-clicked covered `[nu2zl]` at `0032`, triggering `web.action.failed`.

---

## Step Timeline Summary

- `0001–0006`: Chat admitted -> navigated to `https://arxiv.org/` (`0002`) -> clicked Search (`0004`, `nu2zl`) -> typed `"web browser agent"` + submitted (`0006`, `npv3k`) -> landed on `https://arxiv.org/search/?query=web+browser+agent&searchtype=all&source=header` (234 results).
- `0007–0014`: Clicked Paper 1 (`0008`, `ntnk5` -> `/abs/2612.02298`) -> read title `nte65` (`0010`), subjects `nlml6` (`0012`), submitted banner `nazjg` (`0014`).
- `0015–0036`: Tried `navigate` back to search URL (`0016` refused `environment.call_refused`) -> read `nu2zl` (`0018`) -> clicked `n7vgx` back to `https://arxiv.org/` (`0020`) -> `npv3k` gone (`0022`) -> `navigate` refused (`0024`) -> `type nu2zl` refused (`0026`) -> clicked `nu2zl` (`0028`, opened search overlay) -> `navigate` refused (`0030`) -> re-clicked covered `nu2zl` (`0032` failed) -> read `npv3kg` (`0034`) -> typed `"web browser agent"` + submitted (`0036`) -> back on search results.
- `0037–0038`: Clicked Paper 1 **again** (`0038`, `ntnk5mw` -> `/abs/2612.02298`) instead of Paper 2 (`nm2u2l`).
- `0039–0084`: Non-progressing 46-step spin loop on `/abs/2612.02298` (`11x repeat_refused`, `6x change_approach`, `2x action_not_offered` on `read_list(nte65d)`, `1x answer_first.not_asked_table` at `0065`, `1x read nz2fhe` at `0067`, `2x invalid ask_person` at `0071`/`0082`). Stopped cleanly via `pnpm.cmd lab stop real-arxiv-drill-r9`.
