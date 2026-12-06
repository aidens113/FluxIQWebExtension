# Wave 9 Verification Debug — `run-mxcf6mmk-2e1e4cf4` (`auction-marketplace-kestrel-auctions`)

- **Run ID:** `run-mxcf6mmk-2e1e4cf4`
- **Instance:** `fix-am-r9`
- **Task:** `auction-marketplace` / `auction-marketplace-kestrel-auctions`
- **Model / Provider:** `claude-haiku-5-5` / `anthropic` (max cost `$0.25`, `--attempts 2`)
- **Overall Verdict:** **FAILED** (`budget_out` on both Attempt 1 and Attempt 2; `NOT DETERMINISTIC`)
- **Watch Alerts:** `0` (`test-runs/lab-watch/fix-am-r9-12016/watch-alerts.ndjson` empty)
- **Leftover `fix-am-r9` Processes After Exit:** `0` verified via `Get-CimInstance Win32_Process`

---

## 1. Wave 9 / `t1178` Verification Checklist

| Check | Target | Observed | Status |
| --- | --- | --- | --- |
| Calls `> 100k` input tokens | `0` | **`0`** (max single-call input = **90,897** on `0041-judge`; max decide = **73,277** on `0049-decide`) | **PASS** |
| Pruned superseded `resultEvidence.working` | Pruned | `working: []` on `0020`/`0041`/`0073`/`0089`; only 1 non-list entry (`step.check.us210.page3`, 1,173 chars) on `0106` — superseded `read_list` rereads (`0065`, `0094`) pruned | **PASS** |
| Removed judge one-shot `cache_control` | Removed from tail | Final one-shot `loop_verification` / `run-result-summary` block has `cache_control: null` on all 5 judges (`0020`, `0041`, `0073`, `0089`, `0106`). Shared prefix blocks keep `ephemeral` breakpoints (see Subtle Issue #6 for `0089-judge`) | **PASS (with note)** |
| `"Buy it now"` mandatory-requirement hallucinations | `0` | **`0`** in judge `summary` / `expected` (inclusive-clause guidance present in judge prompt; `0089`/`0106` explicitly acknowledge `auction-bin` listings count). **Caveat:** `0020-judge` & `0041-judge` still emitted a stray `kind: "other"` defect on plain auction `Kestrel 35 rangefinder — collection only, Sheffield` citing `requestWords: "Auctions that also offer Buy it now count"`, and `0089-judge` loosely wrote `"with Buy it now excluded"` in `expected` | **PARTIAL** |
| Stray `core.loop_decision` calls | `0` | **`0`** — `core_loop_decision` was only offered on the 5 decide steps immediately following a `loop` steer (`0046`, `0049`, `0054`, `0071`, `0104`) and called 4 times (`0049`, `0054`, `0071`, `0104`), all legitimate loop responses | **PASS** |
| Legacy `tN` node IDs | `0` | **`0`** across all 115 step folders (all DOM nodes used Core `n...` hash IDs) | **PASS** |
| Oracle match (10 Kestrel 35 auctions `< £150`, soonest-ending first) | `10/10` exact + order | **FAIL — `6/10` oracle rows kept, `4` qualifying rows dropped, `2` over-budget rows (`>= £150`) kept, wrong sort order (bids ascending instead of soonest-ending first)** | **FAIL** |

---

## 2. Attempt Verdicts, Determinism & Cost / Cache Metrics

### Attempt Summary

| Metric | Attempt 1 | Attempt 2 | Total / Combined |
| --- | --- | --- | --- |
| Verdict / Ended | `budget_out` | `budget_out` | `failed` |
| Path | `explore` | `run_flow_then_explore` (`NOT DETERMINISTIC`) | continuation held (`3a76fa99...`) |
| Total LLM calls | `36` (`1` chat, `3` judge, `32` decide) | `9` (`0` chat, `2` judge, **`7` decide**; target `0`) | `45` (`1` chat, `5` judge, `39` decide) |
| Live steps | `13` | `12` | `115` recorded step folders |
| Rows stored / shown | `8` / `8` | `8` / `8` | `8` (oracle expects `10`) |
| Settled cost (USD) | `$0.101762` | `$0.027638` | **`$0.129400`** (`0` pending/unpriced/unreadable; budget `$0.25`) |
| Cost breakdown | decisions `$0.078874`, judge `$0.022200`, chat `$0.000689` | decisions `$0.013577`, judge `$0.014061`, chat `$0.000000` | decisions `$0.092451`, judge `$0.036260`, chat `$0.000689` |
| Input tokens | `1,914,356` | `405,189` | `2,319,545` |
| Cache hit tokens / % | `1,208,966` (**63.15%**) | `185,070` (**45.67%**) | `1,394,036` (**60.10%**) |
| Cache write tokens | `266,447` | `56,136` | `322,583` (`210,861` decide, `107,683` judge, `4,039` chat) |
| Output tokens | `24,945` | `4,743` | `29,688` |
| Wall time | `176.5 s` (`180.6 s` report wall) | `53.9 s` (`52.4 s` report wall) | `230.4 s` (run total `7m43s` incl. prelude) |
| Saved Flow | `flow.ef14703e-56e4-4d3b-b878-30e7e129d91f` (7 nodes) | same Flow extended to 9 nodes | unproven (`flow_not_proven`) |

### Cache Hit % by Call Kind & Top Input Calls

- **Decide calls (39):** `1,937,553` input, `1,314,991` cache hit (**67.87%**), `210,861` cache write, `$0.092451`.
- **Judge calls (5):** `377,949` input, `79,045` cache hit (**20.91%**), `107,683` cache write, `$0.036260`.
  - `0020-judge`: `67,336` in (`10,903` hit / `27,116` write), `$0.007000`
  - `0041-judge`: **`90,897` in** (max call; `38,019` hit / `20,344` write), `$0.006740`
  - `0073-judge`: `80,082` in (`11,619` hit / `35,789` write), `$0.008459`
  - `0089-judge`: `58,640` in (`0` hit / `8,583` write), `$0.006761`
  - `0106-judge`: `80,994` in (`18,504` hit / `15,851` write), `$0.007300`
- **Chat call (1):** `4,043` in (`0` hit / `4,039` write), `$0.000689`.
- **Max single-call input tokens:** **`90,897`** (`0041-judge`). Highest decide call: **`73,277`** (`0049-decide`).

---

## 3. Oracle Comparison (Ground Truth vs. Returned 8 Rows)

From `apps/scenario-lab/src/scenarios/auction-marketplace/catalog/cameras.ts` and `money.ts` (`EUR -> GBP: 0.8679`, `USD -> GBP: 0.7463`), the exact 10 qualifying auctions in soonest-ending (`endsIn`) order are:

| # | ID | `endsIn` | Title | Price (GBP est.) | Bids | Postage | Run Result |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `m1` | `95m` | `Kestrel 35 Rangefinder Camera` | `£64.00` | `11 bids` | `+£4.95 postage` | Kept (row #7 — wrong position) |
| 2 | `m2` | `312m` | `KESTREL 35 45mm f/2.8 Voss-Anastigmat — film tested, new seals` | `EUR 109,00` (`£94.60`) | `6 bids` | `+EUR 14,50 postage` | Kept (row #3 — wrong position) |
| 3 | `m3` | `545m` | `Kestrel 35 Rangefinder Camera` | `£41.00` | `4 bids` | `Free postage` | Kept (row #2 — wrong position) |
| 4 | `m4` | `1034m` | `Kestrel 35 rangefinder camera body + original leather case` (`auction-bin`) | `£96.00` | `4 bids` | `+£6.50 postage` | **MISSING** (killed by `not contains "case"`) |
| 5 | `m6` | `2011m` | `Kestrel 35 — CLA'd 2025, shutter accurate, lovely example` | `US $189.00` (`£141.05`) | `13 bids` | `+US $32.00 postage` | Kept (row #8 — wrong position) |
| 6 | `m5` | `2045m` | `Vintage Kestrel 35 35mm film camera, working, light meter dead` | `£27.50` | `9 bids` | `+£3.99 postage` | Kept (row #5 — wrong position) |
| 7 | `m7` | `3162m` | `Kestrel 35 rangefinder, 45mm f/2.8 lens, film tested` | `£78.00` | `3 bids` | `+£5.20 postage` | **MISSING** (killed by `not contains "lens"`) |
| 8 | `m8` | `4331m` | `Kestrel 35 camera with flash & manual — refurbished by seller` | `£122.00` | `7 bids` | `Free postage` | **MISSING** (killed by `not contains "flash", "manual"`) |
| 9 | `m9` | `5770m` | `Kestrel 35 Kamera Messsucher 45mm 2.8 — sehr gut` | `EUR 169,00` (`£146.68`) | `12 bids` | `+EUR 19,90 postage` | **MISSING** (killed by `not contains "Kamera"` added at step `0032`) |
| 10 | `m10` | `7005m` | `Kestrel 35 rangefinder — collection only, Sheffield` | `£35.00` | `2 bids` | `Collection in person` | Kept (row #1 — wrong position) |

### Extra Non-Qualifying Rows Kept (`2` over-budget rows `>= £150`)
1. `x9` (row #4): `Kestrel 35, early serial 10xxx, beautiful` — `EUR 175,00` (**`approx. £151.88`** `>= £150`), `8 bids`, `+EUR 18,00 postage`.
2. `x10` (row #6): `Kestrel 35 rangefinder, tested, ships worldwide` — `US $210.00` (**`approx. £156.72`** `>= £150`), `10 bids`, `+US $32.00 postage`.
- *(Incidental quirk: `x8` — `Kestrel 35 rangefinder camera, excellent++` at `£152.00` — was only excluded by accident because `not contains "cell"` matched the substring inside `ex**cell**ent++`!)*

---

## 4. Root Causes of Failure

### Root Cause 1 — Model bypassed Hammerline's site filter/sort controls and attempted impossible/broken `core.set_result_processing`
At step `0004`, Hammerline's search view directly exposed:
- `[nux26] link "Auction"` (`LH_Auction=1` — keeps both `auction` and `auction-bin`)
- `[nggmw] field "Maximum Value in £"` (`_udhi` — filters by `poundsEstimate(currency, currentPrice)`, accurately converting EUR/USD at the site's exact pound estimate!)
- `[ngp6c] button "Sort: Best Match"` (`_sop=1` = `Time: ending soonest`, sorting by `endsIn` ascending!)
- Condition checkboxes (`Seller refurbished`, `Pre-owned`, excluding `For parts or not working`)

Instead of using any of these controls, the model at step `0005` immediately called `web-automation.read_list` across all 3 unfiltered Best Match pages (`60` rows with 2-row overlap across pages 1–3) and tried to implement every filter and sort in `core.set_result_processing`:
- **No price filter was ever added:** Foreign prices live in `2_3_1_price` (`"US $210.00"`) while their pound estimate lives in a separate column `2_3_2_price` (`"approx. £156.72"`, `null` for GBP rows). `core.set_result_processing` has no two-column coalesce (`2_3_2_price ?? 2_3_1_price < 150`) operator, and after one broken regex (`{"field":"2_6_2_price","matches":"^$|^$"}`) rejected for length on `where[1]` at step `0023`, the model never added any price condition again.
- **Wrong sort field:** It declared `sort: [{"field":"2_4_1","order":"asc","as":"text"}]` (sorting by `bids`: `2, 4, 6, 8, 9, 10, 11, 13`) and never sorted by `2_5_1` (`"1h 35m left"`, `"2d 4h left"`) or used the site's `Time: ending soonest` sort.
- **Over-broad substring exclusions:** `div_2_a_div_span not contains [..., "lens", "case", "box", ..., "manual", ..., "flash", ..., "Kamera", ...]` violated the explicit prompt instruction (*"a camera that comes with a case, flash or other extras still counts"*) and wiped out 4 of the 10 oracle rows (`m4`, `m7`, `m8`, `m9`).

### Root Cause 2 — Verbatim `core.set_result_processing` no-op spin (`7` `changed: false` calls) leading to `finish_with_best` -> `budget_out`
Starting at step `0037` (`revision: 6`), `claude-haiku-5-5` submitted the **exact same `process` JSON** on steps **`0039`, `0047`, `0059`, `0067`, `0069`, and `0100`** (plus `0029` earlier = **7 `changed: false` calls total**), even while its `summary` and `why` text claimed it was tightening the £150 pound-estimate filter and restoring camera-with-case rows.
- Because `core.set_result_processing` returned `ok: true, changed: false`, the model repeatedly burned decide turns until loop detection fired `near_repeat x2` (`0048`, `0070`) and `near_repeat x3` (`0052`).
- At `0071-decide` (Attempt 1) and `0104-decide` (Attempt 2), the model chose `core.loop_decision` -> `finish_with_best`. Both times the judge rightly returned `answersRequest: "no"` (`0073`, `0106`), Core replayed the unproven Flow (`0074`–`0080`, `0107`–`0115`), and the attempt terminated as `budget_out` (even though actual spend was only `$0.1018` / `$0.1294` vs. `$0.25`).

### Root Cause 3 — Attempt 2 non-determinism caused by Attempt 1's unproven Flow (`flow_not_proven`)
- Attempt 2 replayed Attempt 1's 7-node Flow with `0` LLM calls (`0081`–`0087`), then step `0088-note` triggered replay judging (`flow_not_proven`) -> `0089-judge` (`no`) -> 7 repair decide calls (`0091`–`0104`), during which the model mis-read `[ngp6c]` (`button "Sort: Best Match"`) thinking it was the `US $210` listing (`callId: "step.check.us210.page3"`), reread page 3 redundantly (`0094`), re-submitted the identical `set_result_processing` no-op (`0100`), hit `already_answered` on `core.show_more` (`0102`), and ended `finish_with_best` -> `budget_out`, baking the bogus `web-automation.read (Sort: Best Match)` and redundant page-3 `read_list` into the saved 9-node Flow!

---

## 5. Subtle Issues & Contradictions Observed

1. **Residual `"Buy it now"` defect on `0020-judge` and `0041-judge`:** Even though `t1178`'s inclusive-clause guidance (*"Treat inclusive eligibility clauses such as 'items that also offer X count; Y-only do not' as permitting option X rather than requiring..."*) was present in the judge prompt and eliminated mandatory-BIN hallucinations in `summary`/`expected`, both `0020-judge` and `0041-judge` still emitted defect #8 (`kind: "other"`, `row: "Kestrel 35 rangefinder — collection only, Sheffield"`, `requestWords: "Auctions that also offer Buy it now count"`). `0089-judge` also loosely phrased `expected` as `"with Buy it now excluded"` while correctly defending `m4` (`auction-bin`) in defect #4.
2. **Multiple judge factual hallucinations on kept vs. missing rows:**
   - **`0020-judge` & `0041-judge`:** Flagged `"Kestrel 35 rangefinder camera box only, no camera"` (an excluded accessory!) as `asked_missing` with `requestWords: "not a lens, case, box or any other accessory"` — `0041`'s summary (`"omits a listed box-only item"`) actively misled the model at step `0058` (`"drops a box-only item incorrectly"`).
   - **`0041-judge` & `0073-judge`:** Claimed `"Selbstauslöser / self-timer for Kestrel 35"` was still kept in the result even though step `0025` had already removed it (it only remained visible in step `0018`'s superseded tool output in the shared transcript prefix!).
   - **`0089-judge` & `0106-judge`:** Reported `Kestrel 35 Rangefinder Camera (£41.00, 4 bids)` and `Kestrel 35 Rangefinder Camera (£64.00, 11 bids)` as `asked_missing` even though both rows were present in `recordSets[0].sampleRows` (rows #2 and #7, with `rowHandle: "... #1"` / `"... #2"`). `0089-judge` also mislabeled `m2` (`KESTREL 35 45mm f/2.8 Voss-Anastigmat — film tested, new seals`) as a lens-only listing (`kept_not_asked`).
   - **`0020-judge` & `0041-judge`:** Flagged `Kestrel 35 Rangefinder Camera (4 bids)` with `wrong_value` on `bids` citing `requestWords: "anything whose current bid is £150 or more"` (confusing bid count with price).
   - **`0073-judge`:** Flagged `m5` (`Vintage Kestrel 35 35mm film camera, working, light meter dead`) with `kind: "act_wrong"` citing `requestWords: "not a lens, case, box or any other accessory"`.
3. **Cache bust when `core_loop_decision` enters `tools[]` (`0046-decide`):** Adding `core_loop_decision` dynamically to `tools[]` after loop steer `0044` altered the prompt prefix right after `system[0]`, dropping `cacheHitInputTokens` on `0046-decide` to `11,619` and forcing a **`47,645`-token cache write** (`$0.007475` — 3x a normal decide call!).
4. **`0045-answer-unusable` (`result_processing.invalid`) on `complete` with bound column name `title`:** At step `0043`, the model called `complete` passing `processing` referencing `"title"`, which Core refused with `"title" is neither a field id nor a field label the rows hold` even though `set_result_processing` at step `0018` had already bound `title <- div_2_a_div_span`.
5. **Unhelpful `0031` error & `0063` invalid target:** At step `0030` the model echoed back Core's framework-owned `declaration` block (`result_processing.invalid: record_output.process_declaration_framework_owned`). At step `0062` it passed a literal title string (`"Kestrel 35 rangefinder, tested, ships worldwide"`) as `target` -> `environment.node.unknown`. At step `0091` it passed `[ngp6c]` (`Sort: Best Match`) thinking it was the `US $210` card.
6. **Judge prefix cache writes (`107,683` tokens total across 5 calls):** While the one-shot tail block has `cache_control: null` on all 5 judges, intermediate shared-prefix blocks still carry `ephemeral` markers — including `0089-judge` (`messages[0].content[7]`, writing `8,583` tokens in Attempt 2's replay-only judge), keeping judge cache hit at `20.91%`.

---

## 6. Exact Artifact Paths

- **`steps/index.md`:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcf6mmk-2e1e4cf4\steps\index.md`
- **`review.md`:** Not generated by `pnpm lab attempt` for this scenario run (attempt summary files are `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\fix-am-r9\attempts\run-mxcf6mmk-2e1e4cf4\attempt-report.txt` and `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\fix-am-r9\attempts\run-mxcf6mmk-2e1e4cf4\attempt.json`)
- **`debugs/<runId>.md`:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxcf6mmk-2e1e4cf4.md`
- **`flow.png`:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\fix-am-r9\attempts\run-mxcf6mmk-2e1e4cf4\flow.png` (also `attempt-1\flow.png` and `attempt-2\flow.png`)
- **`flow.svg`:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\fix-am-r9\attempts\run-mxcf6mmk-2e1e4cf4\flow.svg` (also `attempt-1\flow.svg` and `attempt-2\flow.svg`)
- **Watch alerts / status:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\fix-am-r9-12016\watch-alerts.ndjson` (0 bytes), `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcf6mmk-2e1e4cf4\watch-status.json`
