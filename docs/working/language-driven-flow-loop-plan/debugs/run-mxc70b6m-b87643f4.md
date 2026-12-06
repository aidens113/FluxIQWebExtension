# Live Lab Audit — `run-mxc70b6m-b87643f4` (`social-network-feed-feed-digest`, Wave 7)

- **Run ID:** `run-mxc70b6m-b87643f4`
- **Scenario / Task:** `social-network-feed` / `social-network-feed-feed-digest` (`workflow=feed-digest`)
- **Instance / Launch:** `fix-sn-r7` / `launch-mxc6zpa5-397607cf` (PID `13296`)
- **Provider / Model / Cap:** `anthropic` / `claude-haiku-5-5` / `--llm-max-cost-usd 0.25` / `--attempts 2`
- **Source commits:** Core `38c6b72b46d831de026c54acdf22a11fa87569d06b7f01a9b61087d064779fab`, Extension `87198fc701543af1d815304a311d59e65ad42dd9af0ccdc5d26ad94e9ad27ef5`
- **Verdict:**
  - **Attempt 1:** **FAIL (`budget_out`)** — 43 steps (`0001`–`0043`), 23 LLM calls (1 chat, 21 decide, 1 judge), `$0.046103`, 0 rows produced.
  - **Attempt 2:** **FAIL / MANUALLY STOPPED (spin loop)** — 79 steps (`0044`–`0122`), **32 decide calls** (0 chat, 0 judge), `$0.073045`; manually stopped via `pnpm.cmd lab stop fix-sn-r7` after 68+ non-progressing steps and two full `change_approach` loop-iteration resets (`0089-loop`, `0116-loop`).
- **Total Cost:** **`$0.119148`** (55 LLM calls: 1 chat, 53 decide, 1 judge)
- **Overall Prompt Cache Hit %:** **`62.37%`** (`1,537,869` / `2,465,910` input tokens; `928,041` miss; `117,580` cache write; `16,051` output)

---

## 1. Wave 7 (`t1174` + `t1175`) Verification Matrix

| Check | Status | Observed Evidence |
| --- | --- | --- |
| **(1) Non-retryable `web.validation.text_incomplete` fail-fast (`t1174`)** | **PASS** | `0006-tool-core.run_node` (`read.feed.1`, item #3 "Riverside Allotment Society") failed in **3,824 ms**; `0022-tool-core.run_node` (`read.feed.3`, item #7 "Hannah Okafor") failed in **2,840 ms** (`code: "web.action.failed"`, `message: "incomplete_text: field div_2 requires source-changing disclosure (button \"See more\" ...)"`). **Zero 85s retry stalls** (slowest step in entire 122-step run: `0002` navigate at `5,525 ms`). |
| **(2a) 0 judge calls >100k tokens (`t1175`)** | **PASS** | Single judge call `0039-judge` used **66,612 input tokens** (487 output, `$0.006494`, `4,090 ms`). Max call across entire run: `66,612` tokens. |
| **(2b) Constant judge `tool_choice` (`t1175`)** | **FAIL** | `0037-decide` sent `tool_choice: {"type":"auto","disable_parallel_tool_use":true}`, while `0039-judge` sent `tool_choice: {"type":"tool","name":"core_check_answer","disable_parallel_tool_use":true}`. Despite byte-identical `tools`, `system`, and `messages[0].content[0..37]` (`firstDiff = -1`), changing `tool_choice` broke Anthropic's `messages` prompt cache: `cacheHitInputTokens` plunged from **`36,765` (70.0% on `0037`)** to **`11,619` (17.44% — `tools + system` only)**, incurring **`25,393` cache-write** + **`54,993` cache-miss** tokens. |
| **(2c) Deduped `trail.entries` (`t1175`)** | **PARTIAL** | `0039-judge` `resultSummary.trail.shownAbove` omitted only **2 of 13** calls (`"2 of the attempt's calls are in its evidence above"`). **11 entries** remained in `trail.entries` (**14,042 chars** out of `25,230`-char `resultSummary`), including `entry[6]` (2,890 chars) and `entry[10]` (4,962 chars) repeating `read.feed.2` / `read.feed.4` column/row metadata already present in `messages[0]`. |
| **(3) Oracle dataset accuracy & A1/A2 PASS with 0 A2 decide calls** | **FAIL** | 0 output rows produced. Attempt 1 ended `budget_out`; Attempt 2 made **32 decide calls** (target: 0) and looped until manually stopped. `review.md` was not generated because the run was halted mid-Attempt 2. |
| **(4a) Prompt cache hit %** | **DEGRADED** | Total **62.37%** (`64.06%` A1 total / `67.82%` A1 decide / **`17.44%` A1 judge** / `61.27%` A2 decide). Degraded by (a) judge `tool_choice` cache bust at `0039`, and (b) two `change_approach` context compactions in Attempt 2 (`0091`, `0118`) dropping hit tokens from `33,996` back down to `18,403`. |
| **(4b) Legacy `tN` IDs** | **PASS (0 hits)** | Scanned all `.json` and `.txt` files across all 122 step folders: **0** `[tN]` view tokens and **0** `"tN"` tool parameters. All handles use Core hash IDs (`na6ei`, `nyq5i`, `nj33p`, `nazix`, `nazixd`, `nbw7j`, `nsjdk`). |

---

## 2. Token, Cost, and Cache Breakdown

| Slice | Calls | Cost (USD) | Input Tokens | Cache Hit | Cache Miss | Cache Write | Output | Cache Hit % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Attempt 1 — Chat (`0001`) | 1 | $0.000681 | 4,054 | 0 | 4,054 | 4,050 | 349 | 0.00% |
| Attempt 1 — Decide (`0003`–`0037`) | 21 | $0.038928 | 894,569 | 606,737 | 287,832 | 25,280 | 6,890 | 67.82% |
| Attempt 1 — Judge (`0039`) | 1 | $0.006494 | 66,612 | 11,619 | 54,993 | 25,393 | 487 | **17.44%** |
| **Attempt 1 Subtotal** | **23** | **$0.046103** | **965,235** | **618,356** | **346,879** | **54,723** | **7,726** | **64.06%** |
| Attempt 2 — Decide (`0054`–`0122`) | 32 | $0.073045 | 1,500,675 | 919,513 | 581,162 | 62,857 | 8,325 | 61.27% |
| **Total** | **55** | **$0.119148** | **2,465,910** | **1,537,869** | **928,041** | **117,580** | **16,051** | **62.37%** |

---

## 3. Chronological Execution Walkthrough

### Attempt 1 (`0001`–`0043`)
1. **`0001`–`0004`**: Chat parsed task -> navigated to Circleway feed (`5,525 ms`) -> declined optional cookies (`nyq5i`, `3,673 ms`).
2. **`0005`–`0012`**: First `read_list(na6ei)` (`0006`) failed fast (`3,824 ms`) with `incomplete_text` on item #3 ("Riverside Allotment Society", button "See more"). Expanding it at `0008` failed (`1,935 ms`) because the `"Turn on notifications?"` modal covered the page; `0010` dismissed notifications (`nj33p`, `3,034 ms`) and `0012` expanded item #3 (`nazix`, `3,813 ms`).
3. **`0013`–`0014`**: Model called `read_list(na6ei)` **with `recordOutput.schema`** naming 8 semantic fields (`author, group, posted, text, reactions, comments, shared_from, audience`). `read_list` succeeded (`3,435 ms`, `run: "rows-1"`, `captured: 5`, `shown: 5`, `coverage: {complete: true, allPartsCaptured: true}`), returning **67 raw DOM-path columns** (`1_h3_strong_a`, `1_h3_a`, `div_2`, `div_4_div_2_span`, etc.). Because none of the 67 columns matched the requested schema names, `core.result` reported **`0 rows`** (`5 rows kept before result processing`).
4. **`0015`–`0022`**: Model scrolled twice (`0016`, `0020`), inspected `rows-1` (`0018`), and ran `read_list(na6ei)` (`0022`), which failed fast (`2,840 ms`) on item #7 ("Hannah Okafor", button "See more").
5. **`0023`–`0027`**: Model called `core.loop_decision(ask_person)` unprompted (`0023`, refused), then expanded Hannah Okafor (`0025`, `3,382 ms`) and re-ran `read_list(na6ei)` (`0027`, `3,941 ms`) -> succeeded (`run: "rows-2"`, `captured: 10`, `shown: 5`, `coverage: {complete: true, allPartsCaptured: true}`).
6. **`0028`–`0038` (Deadlock & `core.loop_decision` spiral)**:
   - Immediately after `0027`, `core.result` simultaneously told Haiku:
     - `"the list ended after unplaced read 2 (all rows across all parts captured; no paging needed)"` (**FALSE** — `"I'm all caught up"` was never reached!), AND
     - `"Data processing needs evidence: Contributing source validation is incomplete: read.feed.4 (step read.feed.2, version 1: source coverage incomplete). Retain the safe originals and repair/re-read the exact affected source; an unrelated read cannot replace it."`
   - Haiku never called `core.set_result_processing` and never scrolled further. Instead it tried unprompted `core.loop_decision` (`0028` -> `not_requested`), re-read `read_list(na6ei)` (`0029` -> `0030 repeat_refused: changed_nothing`), then burned **6 consecutive `core.loop_decision` calls** (`0031`, `0032`, `0034`–`0037`, including 4 rejected `ask_person` calls missing `why`) before `0037` submitted `finish_with_best` -> `0038-loop_decision`.
7. **`0039`–`0043`**: Judge (`0039`, `$0.006494`, 17.44% cache hit) correctly diagnosed `answersRequest: "no"`. Core saved an 8-node partial Flow and ran verify (`0040`–`0043`), failing at `0043` (`web-automation.click`, `state_changed_by_act`, `57 ms`). Attempt 1 ended with `answer-turn.json` `kind: "budget_out"` ("I reached this task's budget.") even though `core.budget.21` reported `decisionsLeft: 99, costLeftUsd: $0.2109`.

### Attempt 2 (`0044`–`0122`, halted)
1. **`0044`–`0052` (Saved Flow replay)**: Replayed all 8 nodes of Attempt 1's Flow (`0045` cookies click skipped `environment.target_not_found`, expected; `0047`–`0052` all succeeded, including `read_list` at `0048` and `0052`).
2. **`0053`–`0057` (Missing replay row handles)**: `core.result` cited `unplaced read 1 (5), unplaced read 2 (10)`, but `rowsKept.handles` was `"none"`. When Haiku called `core.show_more({run: "rows-1"})` at `0054`–`0055`, Core returned `core.show_more.unknown_rows: Valid row handles: none`. Haiku repeated it at `0056` -> `0057 repeat_refused`.
3. **`0058`–`0122` (Unbounded spin loop — 30 more decide calls)**:
   - Haiku re-ran `read_list(na6ei)` at `0059` (`rows-1`, 10 rows) and `0061` (`rows-2`, 10 rows). `core.result` STILL asserted BOTH `"the list ended ... no paging needed"` AND `"Contributing source validation is incomplete: read.feed.5 (step read.feed.2, version 1: source coverage incomplete). Retain the safe originals and repair/re-read the exact affected source"`.
   - From `0062` to `0122`, Haiku stayed trapped in the exact same deadlock: calling `read_list(na6ei)` -> `repeat_refused (changed_nothing)`, inspecting `show_more` -> `already_answered`, calling `core.loop_decision(change_approach)` (`0069`, `0071`, `0076`, `0080`, `0082`, `0100`, `0108`).
   - At `0102-decide`, the one time Haiku tried to close the covering Elena Sokolova chat dialog (`web-automation.click`, `target: nbw7j`), it emitted `act: ""` (empty string) and was rejected with `llm.provider_output_invalid (content_off_shape: response.decision.act)`.
   - At **`0089-loop`** (`change_approach near_repeat x5`, iteration 18) and **`0116-loop`** (`change_approach near_repeat x4`, iteration 12), Core ran `core.show_more.view` and **reset `iteration` back to 1** (and compacted context, dropping cache hit tokens from `33,996` to `18,403`), letting Attempt 2 spin through **32 decide calls ($0.073045)** with `decisionsLeft` still at `85` until manually stopped via `pnpm.cmd lab stop fix-sn-r7`.

---

## 4. Root Causes & Subtle Issues Found

1. **[P0] Contradictory `core.result` deadlock (`source coverage incomplete` + false `"the list ended"` vs `repeat_refused`):**
   - `read_list` returned `coverage: {complete: true, allPartsCaptured: true}` when only 5 or 10 feed items were loaded in DOM (`"I'm all caught up"` never reached!), causing `core.result` to falsely tell the model `"the list ended ... no paging needed"`.
   - Simultaneously, `core.result` emitted `"Contributing source validation is incomplete: read.feed.4/5 (step read.feed.2, version 1: source coverage incomplete) ... repair/re-read the exact affected source"`, directly causing the model to repeat `read_list(na6ei)` into `repeat_refused (changed_nothing)`.
   - Meanwhile, `0014` attached a semantic `recordOutput.schema` (`author, group, posted, text, reactions, comments`) while `read_list` emits 67 raw DOM-path columns (`1_h3_strong_a`, `div_2`, ...), yielding `0 rows` forever because Haiku never invoked `core.set_result_processing`.
2. **[P0] `change_approach` loop escalation resets iteration count -> unbounded spin loop:**
   - Both `0089-loop` (`near_repeat x5`) and `0116-loop` (`near_repeat x4`) reset the decider loop via `core.show_more.view`, resetting `iteration` to `1` without advancing toward `finish_with_best`, causing repeated 12–18 iteration stalls and blowing prompt cache (`33,996` -> `18,403` hit tokens).
3. **[P0 / `t1175` regression] Judge `tool_choice` not constant -> 17.44% cache hit on `0039-judge`:**
   - `0039-judge` sent `tool_choice: {"type":"tool","name":"core_check_answer","disable_parallel_tool_use":true}` instead of `0037-decide`'s `{"type":"auto","disable_parallel_tool_use":true}`, invalidating the entire `messages[0]` prefix cache (`36,765` -> `11,619` hit tokens) despite byte-identical `tools`, `system`, and `messages[0].content[0..37]`.
   - Also `resultSummary.trail.entries` still carried 11 of 13 calls (`14,042` chars; `shownAbove` only deduped 2).
4. **[P1] Lab watchdog (`watch-alerts.ndjson`) produced 0 alerts during a 68-step spin loop:**
   - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\fix-sn-r7-13296\watch-alerts.ndjson` stayed `0 bytes` (`alerts: 0`) through 32 Attempt-2 decide calls, 14+ `repeat_refused`/`already_answered` refusals, 6 `loop_decision` calls, and 3 `loop` events, because `core.show_more` / `read_list` kept resetting `decisionsWithoutAct`.
5. **[P1] Attempt 2 Flow replay `read_list` rows not exposed to `core.show_more`:**
   - Replay `0048` and `0052` succeeded and `core.result` referenced `unplaced read 1 (5), unplaced read 2 (10)`, yet `rowsKept.handles` was `"none"` and `0055` failed with `core.show_more.unknown_rows`.
6. **[P1] `core.loop_decision` abuse & misleading `budget_out` verdict:**
   - Model called `core.loop_decision` when not requested (`0023`, `0028`) and looped 4 times on `ask_person` missing `why` (`0031`, `0034`–`0036`). Attempt 1 ended via `finish_with_best` + `0043` verify failure (`state_changed_by_act`) yet surfaced `kind: "budget_out"` despite `decisionsLeft: 99, costLeftUsd: $0.2109`.
7. **[P2] Empty-string `act: ""` triggers `llm.provider_output_invalid` (`0102-decide`):**
   - Haiku emitted `act: ""` on `core_run_node` (`web-automation.click` to close the Elena Sokolova chat dialog `nbw7j`), rejecting the only useful recovery click in 40 steps instead of normalizing empty `act` to omitted.

---

## 5. Artifacts & Exact Paths

- **Steps Index:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxc70b6m-b87643f4\steps\index.md`
- **Review:** not generated (run manually stopped during Attempt 2 spin loop via `pnpm.cmd lab stop fix-sn-r7`; expected path would be `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxc70b6m-b87643f4\review.md`)
- **Debug Report:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxc70b6m-b87643f4.md`
- **Flow Charts (runDir, generated via `pnpm.cmd lab flow-chart` — 10-node draft):**
  - `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxc70b6m-b87643f4\flow.png`
  - `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxc70b6m-b87643f4\flow.svg`
- **Flow Charts (Attempt 1 saved 8-node Flow):**
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\fix-sn-r7\attempts\run-mxc70b6m-b87643f4\attempt-1\flow.png`
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\fix-sn-r7\attempts\run-mxc70b6m-b87643f4\attempt-1\flow.svg`
