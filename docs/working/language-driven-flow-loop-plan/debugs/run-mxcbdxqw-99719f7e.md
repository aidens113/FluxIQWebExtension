# Debug Report: `run-mxcbdxqw-99719f7e` (`auction-marketplace-kestrel-auctions`, Wave 8)

## Summary

- **Task:** `auction-marketplace/auction-marketplace-kestrel-auctions`
- **Lab Instance:** `fix-am-r8` (`--live-llm --llm-provider anthropic --llm-model claude-haiku-5-5 --llm-max-cost-usd 0.25 --attempts 2`)
- **Run ID:** `run-mxcbdxqw-99719f7e`
- **Verdict:**
  - **Attempt 1:** **FAIL (`budget_out`)** — 43 LLM calls (1 interpretation/chat, 2 judge, 40 decisions), **$0.144228**, 223.0 s, 9 rows stored/shown (**5/10 oracle recall**, 4 false positives, unsorted). Saved an unproven 15-node Flow (`flow.e6a85555-3b35-456e-8465-5dcdbfb98e8e`); offline proof passed 15/15 steps (Steps `0084`–`0098`).
  - **Attempt 2:** **FAIL (`budget_out`, NOT DETERMINISTIC)** — replayed all 15 saved Flow steps with **0 decision calls during replay** (Steps `0099`–`0113`), then triggered `flow_not_proven` judge (`0114`–`0115`) and entered repair (`run_flow_then_explore`), spending **17 LLM calls** (0 interpretation, 2 judge, **15 decisions**), **$0.100713**, 98.9 s, ending `budget_out` with the exact same 9 rows (**5/10 oracle recall**, 4 false positives, unsorted). Saved an unproven 16-node Flow.
- **Total Settled Cost:** **$0.244940** across 60 LLM calls (`$0.25` cap; `buildsOverCeiling: 0`). Two single judge calls (`0083-judge` `$0.041400` + `0132-judge` `$0.058168`) consumed **$0.099568 (40.7% of total spend)**.
- **Prompt Cache Hit %:** **66.13%** overall (`2,354,353 / 3,560,136` input tokens) — Attempt 1: **71.27%** (`1,935,426 / 2,715,561`), Attempt 2: **49.60%** (`418,927 / 844,575`).
- **Max Single-Call Input Tokens / >100k Calls:** **2 calls > 100k** — Step `0083-judge` (**115,820** input tokens, `$0.041400`) and Step `0132-judge` (**100,250** input tokens, `$0.058168`). All 55 `decide` calls stayed under 90k (max `0081-decide`: `89,192`).
- **Legacy `tN` IDs:** **0** across all 163 completed step folders (all DOM handles use hash IDs such as `ncwfx`, `no4l3`, `ncx5b`, `nmohe`, `ndjjm`).
- **Watch Alerts (`watch-alerts.ndjson`):** **0 alerts** emitted throughout the run.

## Artifacts

- Run directory: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcbdxqw-99719f7e`
- Steps index: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcbdxqw-99719f7e\steps\index.md`
- Review: `not generated` (summary report: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\fix-am-r8\attempts\run-mxcbdxqw-99719f7e\attempt-report.txt`)
- Flow charts (run draft, 16 nodes, generated via `pnpm.cmd lab flow-chart`):
  - `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcbdxqw-99719f7e\flow.png`
  - `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcbdxqw-99719f7e\flow.svg`
- Flow charts (evidence directory, saved Flow, 16 nodes):
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\fix-am-r8\attempts\run-mxcbdxqw-99719f7e\flow.png`
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\fix-am-r8\attempts\run-mxcbdxqw-99719f7e\flow.svg`
- Answer snapshots:
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\fix-am-r8\attempts\run-mxcbdxqw-99719f7e\attempt-1\answer-turn.json`
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\fix-am-r8\attempts\run-mxcbdxqw-99719f7e\attempt-2\answer-turn.json`

## Check-by-Check Audit Findings

### 1. `listKey` Pagination Continuity (`t1176`) — **PASS (FIXED)**

- **0 Page 1 drops across every multi-page read in both attempts:**
  - **Pass 1 (unfiltered search, Attempt 1):**
    - Step `0006` (`?_nkw=kestrel+35&_sacat=0`, `place="page=1"`, 26 rows): `listKey: "list:cb193296d6db901e"`.
    - Step `0010` (`?_nkw=kestrel+35&_pgn=2`, `place="page=2"`, 26 rows): **`listKey: "list:cb193296d6db901e"`** — unified cleanly (`"step 3 (also step 5, the same list read the same way) read page=2 (26)"`).
    - Step `0014` (`?_nkw=kestrel+35&_pgn=3`, `place="page=3"`, 8 rows): **`listKey: "list:cb193296d6db901e"`** — unified cleanly (all **60 raw rows / 56 deduped rows** across Pages 1–3 preserved).
  - **Pass 2 (Auction-filtered search, Attempt 1 & Attempt 2):**
    - Step `0053` (`?_nkw=kestrel+35&LH_Auction=1`, `place="page=1"`, 26 rows): `listKey: "list:450efed642c96a7a"`.
    - Step `0059` (`?_nkw=kestrel+35&LH_Auction=1&_pgn=2`, `place="page=2"`, 20 rows): **`listKey: "list:450efed642c96a7a"`** — unified cleanly (all **46 raw rows** across Pages 1–2 preserved; `result 13 -> 22 rows`).
    - Step `0077` & Attempt 2 Step `0124` (re-reads of Page 2): retained **`listKey: "list:450efed642c96a7a"`** cleanly without dropping Page 1.

### 2. Primary Item `_price` Auto-Binding (`t1177`) & Oracle Accuracy — **AUTO-BIND PASS (FIXED) / ORACLE FAIL (5/10)**

- **Auto-binding (`t1177`) PASS:** At Step `0016` (and Step `0020`, `0030`) — before any column-order declaration — Core cleanly auto-bound `price` to the primary listing price column despite 3 `_price`-suffixed columns (`2_3_1_price`, `2_3_2_price`, `2_6_2_price`):
  > `The request's columns on these rows: bids is 2_4_1 (its values name it), postage is 2_6_1 (its values name it), price is 2_3_1_price. The answer shows each under the request's name, and processing may name either. No field is known to hold title: list columns in the request's order, or name the field that holds each.`
- **Oracle Accuracy FAIL (5/10 recall, 4 false positives, unsorted) on both Attempt 1 and Attempt 2:**
  - Returned 9 rows (`attempt-1/answer-turn.json` & `attempt-2/answer-turn.json` are identical):
    - **5 true positives kept:**
      1. `Kestrel 35 Rangefinder Camera` (`£64.00`, `11 bids`, `1h 35m left`)
      2. `Kestrel 35 Kamera Messsucher 45mm 2.8 — sehr gut` (`EUR 169,00` / `approx. £146.68`, `12 bids`, `4d 0h left`)
      3. `Kestrel 35 rangefinder — collection only, Sheffield` (`£35.00`, `2 bids`, `4d 20h left`)
      4. `Kestrel 35 Rangefinder Camera` (`£41.00`, `4 bids`, `9h 5m left`)
      5. `Kestrel 35 — CLA'd 2025, shutter accurate, lovely example` (`US $189.00` / `approx. £141.05`, `13 bids`, `1d 9h left`)
    - **5 true positives MISSED:**
      1. `KESTREL 35 45mm f/2.8 Voss-Anastigmat — film tested, new seals` (`EUR 109,00` / `approx. £94.60`, `5h 12m left`) — dropped by anchored prefix regex `^kestrel 35( rangefinder| camera| ...)` because next token is `45mm`.
      2. `Kestrel 35 rangefinder camera body + original leather case` (`£96.00`, `17h 14m left`) — dropped by blanket `not:true` exclusion `case`.
      3. `Vintage Kestrel 35 35mm film camera, working, light meter dead` (`£27.50`, `1d 10h left`) — dropped by `^kestrel 35` start anchor.
      4. `Kestrel 35 rangefinder, 45mm f/2.8 lens, film tested` (`£78.00`, `2d 4h left`) — dropped by blanket `not:true` exclusion `lens`.
      5. `Kestrel 35 camera with flash & manual — refurbished by seller` (`£122.00`, `3d 0h left`) — dropped by blanket `not:true` exclusions `flash` and `manual`.
    - **4 false positives KEPT:**
      1. `Kestrel 35, early serial 10xxx, beautiful` (`EUR 175,00` = `approx. £151.88` **>= £150**)
      2. `Kestrel 35 Mark 2 Kamera` (`EUR 95,00`, **Mark 2** — `not:true` regex omitted `Mark 2`)
      3. `Kestrel 35 rangefinder, untested, sold as seen` (`£18.00`, condition `2_2_1 = "For parts or not working"` — condition column never filtered)
      4. `Kestrel 35 rangefinder, tested, ships worldwide` (`US $210.00` = `approx. £156.72` **>= £150**)
    - **Ordering:** Unsorted (no `sort` declared in `set_result_processing`, nor site's `Sort: Best Match -> Ending soonest` used).

### 3. Root Causes of Wave 8 Failure (`budget_out` on Both Attempts)

#### Root Cause A (Critical): Judge Hallucinated a Mandatory "Buy it now" Requirement (Steps `0036` & `0083`)
- The task prompt explicitly states: `"Auctions that also offer Buy it now count; fixed-price listings do not."` (Buy it now is *permitted*, NOT required).
- At **Step `0036-judge`**, Haiku 5.5 inverted this clause into a mandatory filter:
  - `expected`: `"...current bid under £150 in pound equivalent, **has Buy it now option**"`
  - `defect`: `kind: "asked_missing", row: "Buy it now requirement", value: "not applied", requestWords: "Auctions that also offer Buy it now count; fixed-price listings do not"`
- This single hallucinated defect derailed the entire second half of Attempt 1 (Steps `0043`–`0083`, ~25 LLM calls): the decider changed approach to hunt for Buy-it-now evidence, clicked `Auction` (`0046`) -> `Buy it now` (`0048`) -> `Auction` (`0051`), re-read Pages 1–2 (`0053`, `0059`), tried clicking a listing card (`0071`), read the `Auction` filter link (`0075`), asked the person whether to open every auction page for Buy it now (`0080`), and finally gave up with `finish_with_best` (`0082`).
- At **Step `0083-judge`**, the judge repeated the exact same hallucination (`"the Buy it now condition was never applied"`), locking Attempt 1 into `budget_out` with an unproven 15-node Flow. (Notably, Step `0115-judge` in Attempt 2 read the clause accurately and did NOT require Buy it now.)

#### Root Cause B (Critical): Two >100k Judge Calls Burned $0.0996 (40.7% of Entire Budget)
- **`0083-judge`: `115,820` input tokens -> `$0.041400`** (`cacheHit=48,457`, `cacheMiss=67,363`, `cacheWrite=20,569`, `out=1,090`).
  - Request payload (`280,998` chars) carried the **entire 56-block Attempt 1 exploration transcript** (~170 KB, including 18.9 KB `core.current_view`, 13.3 KB `core.show_more`, and 13 `set_result_processing` calls) plus `block[56]` (`48,215` chars `resultSummary`). Crossing 100k tokens triggered a ~4–5x cost jump per token.
- **`0132-judge`: `100,250` input tokens -> `$0.058168`** (`cacheHit=11,619`, `cacheMiss=88,631`, `cacheWrite=86,229`, `out=997`).
  - Despite Attempt 2 only having 9 decision calls (~75 KB transcript), `block[18]` (`resultSummary`) exploded to **`99,818` chars** because `resultSummary.resultEvidence` bloated **3.7x** compared to Attempt 1 (`70,049` chars vs `19,006` chars):
    - `resultEvidence.working`: **`41,319` chars** — dumped full raw rows of the **superseded** 3-page unfiltered read (`read.kestrel35.list1/2/3`, 60 rows × 23 raw columns) even though Attempt 1's active result was replaced by `read.kestrel35.auction1/2`!
    - `resultEvidence.pages`: **`21,870` chars** (vs `8,929` in `0083`).
    - `block[18]` also carried `cache_control: {"type":"ephemeral"}` at the end of a >100k prompt, causing an **86,229-token cache write** that was never read again — costing **$0.058168** on one call and exhausting the remaining budget.
- **`0115-judge` (Attempt 2 replay judge):** `88,419` input tokens (`$0.009577`), where `resultSummary` was **`157,452` chars** (`resultEvidence: 77,357` chars + `pageViews: 41,355` chars + `endView: 14,885` chars), with only **4.0% cache hit**.

#### Root Cause C (High): Multi-Currency `< £150` Threshold & Soonest-Ending Sort Never Expressed
- Even with `price -> 2_3_1_price` auto-bound, `columnTypes` reports `price: "string"` (mixed currency strings `£64.00`, `US $189.00`, `EUR 175,00`), while GBP conversions for non-GBP rows live in a separate sparse column `2_3_2_price` (`"approx. £151.88"`, absent on GBP rows).
- Across all **16** `set_result_processing` calls in Attempt 1 and Attempt 2, the model **never once** added a numeric `< 150` predicate on `price` or `2_3_2_price` (only regex `matches: "^(£|US \\$|EUR )"`), never used Hammerline's own `£ Max` filter (`n5dto`) or `Sort: Best Match -> Ending soonest` (`n553k`), and never sorted by `2_5_1` (time-left duration) or `2_5_2` (end timestamp).

#### Root Cause D (Medium): Over-Broad Exclusion Regexes + Missing Condition Column Filter
- Step `0020` failed (`result_processing.invalid`) because the model's negative-lookahead regex was 240 chars (over Core's 200-char limit).
- Thereafter, the model alternated between overly permissive title regexes (keeping accessories, Mk II, for-parts) and overly blunt `not:true` keyword lists `(case|box|strap|lens|flash|...|manual|...)` (Steps `0069`, `0144`) that violated `"a camera that comes with a case, flash or other extras still counts"`.
- The model never filtered on the condition column `2_2_1` (`!= "For parts or not working"`), allowing `Kestrel 35 rangefinder, untested, sold as seen` (`£18.00`, `2_2_1 = "For parts or not working"`) into the final 9 rows.

### 4. Additional Subtle Issues Found Across Steps `0001`–`0163`

1. **4x stray `core.loop_decision` calls when no loop check was pending:** Steps `0049` (`not_requested`), `0080` (`invalid`), `0119` (`invalid`), `0120` (`not_requested`) wasted 4 decision calls (~$0.0089). `core.loop_decision` should only be exposed in the tool schema while a loop check is actively waiting for a decision.
2. **4x identical no-op `set_result_processing` calls (`changed: false`):** Steps `0028`, `0065`, `0067`, `0130` re-submitted unchanged processing rules, burning calls and contributing to `steer no_progress x12` at Step `0042`.
3. **Stale `rows-1` handle after Flow replay (Step `0118`):** Entering Attempt 2 repair after `0115-judge`, the model called `core.show_more({ run: "rows-1" })` and received `core.show_more.unknown_rows` (`"Valid row handles: none"`), wasting Step `0117` (`$0.002943`) and triggering redundant re-reads (`0124`, `0126`, `0135`, `0140`, `0146`).
4. **Unproven noisy 15-node Flow saved and blindly replayed in Attempt 2:** Attempt 1's saved Flow preserved all exploration dead-ends (3 unfiltered `read_list` pages + `Auction` -> `Buy it now` -> `Auction` clicks + `read` on `Auction` link + redundant Page 2 re-read). Attempt 2 replayed all 15 steps cleanly (0 calls), only to immediately fail `flow_not_proven` and re-enter exploration.
5. **Stale node ID (`0122`) & non-clickable card target (`0071`):** Step `0071` tried clicking `li` card `ncb3nuql2` (`environment.action_not_offered`); Step `0122` called `next_page` with Page 1's handle `ncx5b7e` while already on Page 2 (`environment.node.unknown`, where next arrow `nyugj7p` is disabled).
6. **Silent `watch-alerts.ndjson` (0 alerts):** Despite 12 consecutive `set_result_processing` calls (`no_progress x12`), 7 `repeat_refused` refusals, 2 `near_repeat` steers, and 2 judge calls exceeding 100k tokens, `watch-alerts.ndjson` stayed empty.

## Commands Run & Observed Results

- `$env:FLUXIQ_LAB_INSTANCE='fix-am-r8'; pnpm.cmd lab attempt auction-marketplace --task auction-marketplace-kestrel-auctions --live-llm --llm-provider anthropic --llm-model claude-haiku-5-5 --llm-max-cost-usd 0.25 --attempts 2`
  - Exited with code 1 (`status: "failed"`, `answerVerdict: "budget_out"` on both attempts).
  - Attempt 1: `budget_out`, 43 calls (1 interpretation, 2 judge, 40 decisions), 71% cache hit, `$0.1442`, 223 s, 9 rows stored/shown, 15-node unproven Flow saved.
  - Attempt 2: `budget_out`, `run_flow_then_explore`, 17 calls (0 interpretation, 2 judge, 15 decisions), 50% cache hit, `$0.1007`, 99 s, 9 rows stored/shown, 16-node unproven Flow saved.
  - Total settled cost: `$0.244940` (`buildsOverCeiling: 0`), 163 steps recorded.
- `pnpm.cmd lab flow-chart 'C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcbdxqw-99719f7e'`
  - Exited with code 0; generated `flow.png` and `flow.svg` (draft, 16 nodes) inside the run directory.

## Not Verified

- No source code changes were made or tested (read-only audit brief).
- `review.md` was not generated by `pnpm.cmd lab attempt` (`attempt-report.txt` and `attempt.json` were inspected in full).

## Open Questions / Recommendations

1. **Judge prompt clarity on inclusive clauses (`"Auctions that also offer Buy it now count"`):** Clarify in judge guidance (or verification instructions) that `"X that also offer Y count"` means Y is *permitted*, not mandatory, to prevent judge hallucinations from derailing valid explorations.
2. **Cap judge input below 100k & prune superseded `resultEvidence.working`:** Stop dumping full raw rows of superseded reads (`41 KB` in `0132-judge`) into `resultSummary.resultEvidence.working`, avoid appending `cache_control: ephemeral` onto one-shot >100k judge payloads, and compact the prior decision transcript before judge invocation.
3. **Price normalization / GBP-equivalent helper or UI filter guidance:** Expose or guide numeric comparison over `(2_3_2_price ?? 2_3_1_price)` (or encourage using site-native `£ Max` + `Sort: Ending soonest` + `Condition` filters) so multi-currency `< £150` and duration sorting work deterministically.
4. **Gate `core.loop_decision` tool exposure:** Only include `core.loop_decision` in the active tool schema when a loop check is waiting for a decision.
