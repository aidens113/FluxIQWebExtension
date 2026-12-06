# Debug Audit: `run-mxcehp0j-7ef22e12` (`bigbox-retail-pickup-towels`, Wave 9)

## Run Summary

- **Run ID:** `run-mxcehp0j-7ef22e12`
- **Instance:** `fix-bb-r9` (pid `13928`, watch dir `fix-bb-r9-23748`)
- **Task:** `bigbox-retail/bigbox-retail-pickup-towels` (`apps/scenario-lab/src/scenarios/bigbox-retail/live-tasks.ts`, oracle `PICKUP_TOWEL_RECORDS` in `apps/scenario-lab/src/scenarios/bigbox-retail/manifest/expected-values.ts`)
- **Model / Provider:** `anthropic` / `claude-haiku-5-5` (`--llm-max-cost-usd 0.25 --attempts 2`)
- **Features Under Verification:** `t1178` (`rowPreviews` / scalar reads) + `t1179` (`<select>` active option label)
- **Both `t1178` and `t1179` Verified Working in Run Artifacts:**
  - **`t1179` PASS:** Every results view (`0004`, `0006`, `0008`, `0010`, `0014`) showed `[noi6h] select "Sort by" value="Best match" options=["Best match","Price low to high","Price high to low","Best seller","Highest rated"]`, and `0018-judge` explicitly confirmed `"The sort was Best match."`
  - **`t1178` PASS:** `0018-judge/request.txt` `resultEvidence.pages[0..1].rowPreviews` cleanly displayed all `26` rows (`15` on `page=1`, `11` on `page=2`) with exact product `label` titles and exact `markers` (`sponsored`, `div_4_div_1`, `div_3_number`), distinguishing Page 2 `index: 9` (organic `Hearthside Select-A-Size`, no `sponsored` marker) from Page 2 `index: 11` (`sponsored: "Sponsored"`).
- **Total Settled Cost:** **`$0.141872`** across **`49` completed LLM calls** (`1` chat `$0.000646`, `40` decide `$0.097837`, `8` judge `$0.043389`).
  - **Attempt 1 (`0001–0043`):** `$0.058654` (`21` calls: `1` chat `$0.000646`, `17` decide `$0.040518`, `3` judge `$0.017490`; `130.2 s`).
  - **Attempt 2 (`0044–0106`):** `$0.083218` (`28` calls: `0` chat, `23` decide `$0.057319`, `5` judge `$0.025899`; `115.3 s`).
- **Prompt Cache Hit Rate:** **`54.42%`** overall (`1,299,412` hit / `2,387,545` total input tokens; `1,088,133` miss, `274,165` write, `26,421` output).
  - By kind: Decide **`60.69%`** (`1,117,873` / `1,842,051`), Judge **`33.53%`** (`181,539` / `541,462`), Chat `0.00%` (`0` / `4,032`).
  - By attempt: Attempt 1 **`53.84%`** (`514,099` / `954,822`; decide `61.08%`, judge `27.40%`), Attempt 2 **`54.81%`** (`785,313` / `1,432,723`; decide `60.41%`, judge `37.06%`).
  - **Max single-call input tokens:** `0040-judge` at **`74,940`** input tokens (max decide: `0038-decide` at `59,592`; **`0` calls `>100k`**).
- **Attempt 1 Verdict:** **FAIL (`budget_out`, `8/9` rows delivered; `simulation: inconclusive`, `saved.state: partly_works`, `trust: unproven`)** — By step `0016` (only `7` browser actions, `$0.015` spent), Haiku produced a **9/9 exact oracle match** against `PICKUP_TOWEL_RECORDS`. However, `0018-judge` falsely rejected the 9/9 table, hallucinating that `Hearthside Select-A-Size Paper Towels, 8 Double Rolls` was taken from its sponsored copy on Page 2. When Haiku then excluded `Hearthside Select-A-Size` (`0023`), `0025-judge` and `0040-judge` STILL rejected the 8-row table claiming `Hearthside Select-A-Size` was kept! After a 5-step `set_result_processing` toggle cycle (`0028–0036`), Haiku chose `finish_with_best` (`0039`), `0040-judge` rejected again, offline simulation failed at step 3 (`0043` `web-automation.check` -> `web.action.failed`), and Attempt 1 ended `budget_out` with 8 rows (missing row #9).
- **Attempt 2 Verdict:** **FAIL (`budget_out`, `NOT DETERMINISTIC`, path `run_flow_then_explore`, `8/9` rows delivered; `simulation: inconclusive`)** — Attempt 2 ran Attempt 1's saved Flow (`flow.a52bf21a-e06e-4e06-a80e-d16dc3a258e0`, continuation held), which stopped at step 3 (`0046` `web-automation.check` `nl5mp: ValueRidge (23)` -> `web.action.failed` **even though it actually checked the box and navigated to `?q=paper+towels&facet=retailer_type%3AValueRidge`**, proven by `0048`'s live view!). Falling back to live exploration (`28` LLM calls), Haiku again produced a **9/9 exact oracle match** at `0075`, which `0074-judge` falsely rejected for the exact same `Hearthside Select-A-Size` hallucination, followed by `0079-judge` and `0103-judge` hallucinating `Hearthside Select-A-Size` was still inside an 8-row table that did not contain it!
- **Attempt 2 Decision Calls:** **`23`** (`28` total calls: `23` decide + `5` judge; target: **`0`**).
- **Leftover Processes Check:** Verified **`0`** leftover `fix-bb-r9` processes after exit (`Get-CimInstance Win32_Process` filtered for `*fix-bb-r9*`).
- **Artifacts:**
  - Steps index: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcehp0j-7ef22e12\steps\index.md` (`8,188` bytes)
  - Review: `not generated` (`review.md` does not exist in `lab-runs\2026-12-06\run-mxcehp0j-7ef22e12\`; attempt summary written to `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\fix-bb-r9\attempts\run-mxcehp0j-7ef22e12\attempt-report.txt` and `attempt.json`)
  - Flow chart (PNG, run dir — generated via `pnpm.cmd lab flow-chart`): `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcehp0j-7ef22e12\flow.png` (`168,273` bytes)
  - Flow chart (SVG, run dir — generated via `pnpm.cmd lab flow-chart`): `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcehp0j-7ef22e12\flow.svg` (`15,012` bytes)
  - Flow chart (PNG, attempts bundle — saved Flow, 11 nodes): `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\fix-bb-r9\attempts\run-mxcehp0j-7ef22e12\flow.png` (`154,377` bytes; also `attempt-1\flow.png` and `attempt-2\flow.png`)
  - Flow chart (SVG, attempts bundle — saved Flow, 11 nodes): `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\fix-bb-r9\attempts\run-mxcehp0j-7ef22e12\flow.svg` (`14,091` bytes; also `attempt-1\flow.svg` and `attempt-2\flow.svg`)
  - Watch status: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcehp0j-7ef22e12\watch-status.json` (`finished: true, steps: 106, costUsd: 0.141872, acts: 10, loops: 3, loopDecisions: 4, alerts: 0`; launch alerts `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\fix-bb-r9-23748\watch-alerts.ndjson` stayed `0` bytes; run-local `watch-alerts.ndjson` not created)
  - Debug report: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxcehp0j-7ef22e12.md`

---

## Mandatory Checklist Verification

| # | Check | Result | Observed Evidence |
| --- | --- | --- | --- |
| 1 | 9/9 exact `PICKUP_TOWEL_RECORDS` oracle match + Judge approval (`Sort by` = `"Best match"`, `rowPreviews` clean) | **PASS on `t1178`/`t1179` & 9/9 in-loop (`0019`, `0075`); FAIL on Judge approval & final delivery (`8/9`)** | `t1179`: `[noi6h] select "Sort by" value="Best match" options=[...]` in `0004`, `0006`, `0008`, `0010`, `0014`. `t1178`: `0018-judge/request.txt` `rowPreviews` cleanly showed all 26 row titles and `markers` (`sponsored`, `div_4_div_1`, `div_3_number`). Programmatic oracle diff against `PICKUP_TOWEL_RECORDS`: **`9/9` EXACT** at `0019` (Attempt 1) and `0075` (Attempt 2), but Judge returned `answersRequest: "no"` on **all `7` parsed judge calls** (`0018`, `0025`, `0040`, `0062`, `0074`, `0079`, `0103`; plus `0072` invalid JSON), pushing Haiku to exclude row #9 (`Hearthside Select-A-Size Paper Towels, 8 Double Rolls`), so final delivered answers were `8/9`. |
| 2 | Attempt 1 & Attempt 2 verdicts + Attempt 2 decision calls (`0` target) | **FAIL (`budget_out` / `budget_out`; `23` Attempt 2 decision calls)** | Attempt 1: `budget_out` (`21` calls: `1` chat, `17` decide, `3` judge; `flow: unproven`). Attempt 2: `budget_out`, `NOT DETERMINISTIC` (`path: run_flow_then_explore`, `28` calls: **`23` decide**, `5` judge) because saved Flow step 3 (`0046` `web-automation.check`) falsely failed `web.action.failed`. |
| 3 | Settled cost, prompt cache hit %, max single-call input tokens (`0` `>100k` target) | **PASS on cost (`$0.1419 < $0.25`) & `0` `>100k`; LOW judge cache hit (`33.53%`)** | Settled cost `$0.141872` (`$0.058654` A1 + `$0.083218` A2). Cache hit: **`54.42%`** overall (`1,299,412` / `2,387,545`; decide `60.69%`, judge `33.53%`). Max single call: `0040-judge` at **`74,940`** input tokens (max decide: `0038-decide` at `59,592`); **`0` calls `>100k`**. |
| 4 | `0` legacy `tN` IDs + subtle issues & root causes | **PASS on `0` `tN` IDs; 2 P0, 3 P1, 3 P2 defects identified** | Regex scan across all `106` step folders (`(?:\[t\d+\]|"(?:target|list|ref|nodeId|id|handle)"\s*:\s*"t\d+")`) found **`0`** legacy `tN` IDs (all refs used Core hash IDs: `nl5mp`, `nms3z`, `njuei`, `n6qmf`, `noi6h`, etc.). Full root-cause audit below. |
| 5 | Exact paths (`steps/index.md`, `review.md`, `debugs/<runId>.md`, `flow.png`, `flow.svg`) | **PASS (all verified; `review.md` not generated)** | All exact paths verified above; ran `pnpm.cmd lab flow-chart` on `lab-runs\2026-12-06\run-mxcehp0j-7ef22e12` so `flow.png` & `flow.svg` exist in both `lab-runs` and `attempts` directories. |

---

## Oracle Dataset Verification (`0019` & `0075` vs Final Answers)

At `0016` (Attempt 1) and `0071–0075` (Attempt 2), Haiku's `core.set_result_processing` declaration was:
- `where`: `sponsored is absent`, `div_4_div_1 equals "Pickup today"`, `div_3_number atLeast 4.5`, `div_1_img_alt not contains "Holder"`, `div_1_img_alt not contains "Dispenser"`
- `dedupe`: `by: ["div_1_img_alt"]`
- `columns`: `["div_1_img_alt", "div_2_span_1_price", "div_2_div", "div_3_number"]` (auto-mapped to `name`, `price`, `unitPrice`, `rating`)

| # | `name` | `price` | `unitPrice` | `rating` | `0019` / `0075` | Final A1 / A2 |
| ---: | --- | --- | --- | --- | --- | --- |
| 1 | `ValueRidge Essentials Select-A-Size Paper Towels, 6 Double Rolls` | `$8.97` | `1.2 ¢/sheet` | `4.6` | EXACT | EXACT |
| 2 | `Loftwell Ultra Strong Paper Towels, 6 Double Rolls` | `$10.47` | `1.4 ¢/sheet` | `4.8` | EXACT | EXACT |
| 3 | `Loftwell Select-A-Size Paper Towels, 12 Double Rolls` | `$19.94` | `1.3 ¢/sheet` | `4.7` | EXACT | EXACT |
| 4 | `Softerra Paper Towels, 6 Double Rolls` | `$9.47` | `1.3 ¢/sheet` | `4.5` | EXACT | EXACT |
| 5 | `Hearthside Paper Towels, 12 Double Rolls` | `$17.48` | `1.2 ¢/sheet` | `4.6` | EXACT | EXACT |
| 6 | `Softerra Pick-A-Sheet Paper Towels, 12 Triple Rolls` | `$27.97` | `1.2 ¢/sheet` | `4.7` | EXACT | EXACT |
| 7 | `Kindleaf Unbleached Paper Towels, 4 Rolls` | `$7.48` | `$1.87/roll` | `4.5` | EXACT | EXACT |
| 8 | `ValueRidge Essentials Paper Towels Value Pack, 15 Rolls` | `$15.88` | `$1.06/roll` | `4.7` | EXACT | EXACT |
| 9 | `Hearthside Select-A-Size Paper Towels, 8 Double Rolls` | `$14.47` | `1.1 ¢/sheet` | `4.9` | **EXACT (9/9)** | **MISSING (excluded after false judge refusal)** |

---

## Root-Cause Diagnosis

### 1. [P0] False-Negative Judge Hallucination on Organic+Sponsored Duplicate (`0018`, `0074`) & Unchecked Hallucination of Absent Rows (`0025`, `0040`, `0079`, `0103`)

This single failure blocked an otherwise **16-step, `$0.015`, 9/9 exact Attempt 1 PASS** and cascaded into 8 judge calls (`$0.0434`) and `budget_out` on both attempts.

1. **What `0018-judge` actually saw (`t1178` & `t1179` worked cleanly):**
   - `t1179` showed `[noi6h] select "Sort by" value="Best match"`.
   - `t1178` `rowPreviews` on Page 2 cleanly showed BOTH entries for `Hearthside Select-A-Size Paper Towels, 8 Double Rolls`:
     - `index: 9`: `{"index":9,"label":"Hearthside Select-A-Size Paper Towels, 8 Double Rolls","markers":{"div_4_div_1":"Pickup today","div_3_number":"4.9"}}` (**organic — no `sponsored` marker**)
     - `index: 11`: `{"index":11,"label":"Hearthside Select-A-Size Paper Towels, 8 Double Rolls","markers":{"sponsored":"Sponsored","div_4_div_1":"Pickup today","div_3_number":"4.9"}}` (**sponsored copy**)
   - `processing.declared.where` explicitly filtered `{"field":"sponsored","is":"absent"}`, so Core deterministically kept `index: 9` and dropped `index: 11`.
   - Even `0018-judge`'s own `observed` prose agreed: *"Nine rows kept. Each kept row's own value shows Pickup today, rating at least 4.5, and no holder or dispenser name. The Sponsored label is absent on the kept rows. The sort was Best match. Two pages were read and paging ended."*
2. **Why `0018-judge` (and `0074-judge`) still returned `answersRequest: "no"`:**
   - Despite `sponsored is absent`, `0018-judge` (`confidence: 0.6`) hallucinated: `defect: { kind: "wrong_value", row: "Hearthside Select-A-Size Paper Towels, 8 Double Rolls", value: "A sponsored listing of this product appears on page 2 and the kept row is taken from the sponsored item, so sponsored status is ambiguous for this product." }`
   - Notably, three OTHER products (`ValueRidge Essentials 6 Double Rolls`, `Loftwell Select-A-Size 12 Double Rolls`, `Hearthside 12 Double Rolls`) ALSO had both sponsored and organic copies across pages 1–2 and were accepted without complaint — Haiku fixated on `Hearthside Select-A-Size` because its organic row (`index: 9`) and sponsored row (`index: 11`) sit next to each other at the bottom of Page 2 AND `keptRows` does not attach per-row source provenance (`page=2, index=9, sponsored=absent`).
   - The judge prompt also has no explicit rule clarifying that *"leave out sponsored listings and list each product once"* means dropping rows marked `Sponsored` while keeping a product's unsponsored/organic listing when one exists.
3. **Why `0025`, `0040`, `0079`, and `0103` kept rejecting EVEN AFTER `Hearthside Select-A-Size` was removed (`8` rows):**
   - Verified directly against every judge `request.txt`: `keptRows` at **`0025`**, **`0040`**, **`0079`**, and **`0103`** held **8 rows** and did **NOT** contain `Hearthside Select-A-Size Paper Towels, 8 Double Rolls`!
   - Yet **all four** calls returned `answersRequest: "no"` claiming `Hearthside Select-A-Size` was STILL kept:
     - `0025-judge` / `0040-judge`: `defects: [{ kind: "wrong_value", row: "Hearthside Select-A-Size Paper Towels, 8 Double Rolls", value: "kept from a listing that also appears sponsored on page 2" }]`
     - `0079-judge`: *"The kept rows include Hearthside Select-A-Size Paper Towels, 8 Double Rolls..."* -> `defects: [{ kind: "kept_not_asked", row: "Hearthside Select-A-Size Paper Towels, 8 Double Rolls" }]`
     - `0103-judge`: *"the Hearthside Select-A-Size product still appears in the kept rows"* -> `defects: [{ kind: "kept_not_asked", row: "Hearthside Select-A-Size Paper Towels, 8 Double Rolls" }]`
   - **Compounding structural causes:**
     1. **Continuation history poisoning:** Because judge calls continue the decider's conversation (`continuation.used: true`), `Hearthside Select-A-Size` mentions ballooned (`15 -> 26` mentions), reinforcing the hallucination across subsequent judge calls even when the row was no longer in `keptRows`.
     2. **Missing deterministic defect cross-check in Core:** Core already holds `keptRows` and each kept row's captured source record. Core accepted `kind: "kept_not_asked"` / `wrong_value` defects naming a row that **does not even exist in `keptRows`** (`0025`, `0040`, `0079`, `0103`), and accepted claims that a kept row was `"Sponsored"` when its captured source record has `sponsored` absent (`0018`, `0074`).

---

### 2. [P0] `apps/extension/src/runtime/requested-state/read-requested-state.ts:74-109` Falsely Fails Navigating `web-automation.check` (and `web-automation.select`) as `web.action.failed` (`0043`, `0046`, `0106`)

This is the exact root cause of **Attempt 2's saved Flow aborting at step 3 (`run_flow_then_explore`, `23` decision calls instead of `0`)** and both attempts ending with `simulation: inconclusive` / `trust: unproven`.

1. **Exact trace in Attempt 2 (`0044–0048`):**
   - `0044-flow-web-automation.navigate` (`1,526 ms`): navigated to `/scenarios/bigbox-retail/` -> `succeeded`.
   - `0045-flow-web-automation.navigate` (`1,076 ms`): navigated to `/scenarios/bigbox-retail/search?q=paper+towels` -> `succeeded`.
   - `0046-flow-web-automation.check` (`888 ms`, `nodeId: main.s3`, target `nl5mp: ValueRidge (23)`): returned **`status: "failed", resultCode: "web.action.failed"`** (`dispatch: 801ms`, `host.after: 47ms`, `failed-attempt: 5ms`).
   - `0047-note`: `"The saved Flow's run stopped at step 3: web.action.failed; web-automation.check (action_failed/web.action.failed)"`.
   - **`0048-tool-core.show_more` (`200 ms`, immediate live view right after `0046`):**
     - `url`: `http://127.0.0.1:63252/scenarios/bigbox-retail/search?q=paper+towels&facet=retailer_type%3AValueRidge`
     - Checkbox state: `[nl5mp] checkbox "ValueRidge (23)" checked group="Retailer"`
   - **`0046` HAD ACTUALLY SUCCEEDED** (checked the box and navigated to the filtered URL!), yet the extension reported `web.action.failed`.
2. **Exact code root cause (verified read-only):**
   - `apps/extension/src/runtime/click-landing.ts:372-376` routes **both** legacy (`"web.dom.check"`, `"web.dom.select"`) and canonical (`"web-automation.check"`, `"web-automation.select"`) actions to `sendStateCheckingLanding` (`click-landing.ts:300`).
   - When a ValueRidge facet checkbox is checked, the page reloads immediately, closing the content-script message channel (`unloadedUnderDeliveredMessage(error) === true`).
   - `sendStateCheckingLanding` (`click-landing.ts:324`) calls `readRequestedState(action, tabId, access)`.
   - **Double bug in `apps/extension/src/runtime/requested-state/read-requested-state.ts`:**
     - **Lines 77 & 86 (`requestedStateQuery`):** Only handles `action.actionType === "web.dom.check"` and `"web.dom.select"` — **completely omits `"web-automation.check"` and `"web-automation.select"`!**
     - **Lines 102–109 (`factTarget`):** Only inspects legacy `action.selector`, `action.element`, `action.options?.element` — **does not resolve canonical `action.parameters?.target` / `action.parameters?.checked` / `action.parameters?.option`!**
   - Consequently, `readRequestedState` never queries the landed page (`asked.length === 0`), returns `{ kind: "unknown", actual: ... }`, and `click-landing.ts:714` maps `state.kind === "unknown"` to **`WEB_AUTOMATION_FAILURE_CODES.ACTION_FAILED` (`"web.action.failed"`)**.
   - Offline simulation (`0043`, `137 ms`; `0106`, `71 ms`) also failed at the exact same `main.s3` (`web-automation.check`) with `web.action.failed`, leaving both saved Flows with `simulation: { verdict: "inconclusive", flags: 1 }`, `saved.state: "partly_works"`, `trust: "unproven"`.

---

### 3. [P1] `0072-judge` Schema Error (`response.diagnosis.kind`) & `0062-judge` Bogus Defects + Out-of-Order Attempt 2 Exploration

1. **`0072-judge` (`$0.004459` wasted) -> `0073-note` -> `0074-judge` (`$0.004172`):** Haiku emitted `"kind": "diagnosis"` inside the nested `diagnosis` object in addition to top-level `"kind": "diagnosis"`, failing strict schema validation (`llm.provider_output_invalid: response.diagnosis.kind is not a key this object takes`).
2. **`0062-judge` (`$0.006419`) hallucinated contradictory defects:** Even though the judge prompt explicitly states *"Differing verbatim unit or rate formats printed by the source across items ... are valid verbatim source values, not defects"* and `t1179` showed `select "Sort by" value="Best match"`, `0062-judge` emitted:
   - `{ kind: "other", row: "Kindleaf Unbleached Paper Towels, 4 Rolls", column: "unitPrice", value: "$1.87/roll", requestWords: "unitPrice is the price per unit exactly as printed" }` (exact verbatim value!)
   - `{ kind: "other", row: "Softerra Pick-A-Sheet Paper Towels, 12 Triple Rolls", column: "rating", value: "4.7", requestWords: "rated 4.5 stars or higher" }` (`4.7 >= 4.5`!)
   - And claimed *"the trail shows the Best match sort was never explicitly applied"* despite `select "Sort by" value="Best match"` appearing in the view.
3. **Out-of-order Attempt 2 fallback (`0050–0058`):** After `0046` aborted before `Pickup (20)`, Haiku read Page 1 (`0052`, `15` rows) and Page 2 (`0056`, `14` rows -> `29` raw rows instead of `26`) BEFORE checking `Pickup (20)` (`0058`), and never re-read the list after `0058`. While `div_4_div_1 === "Pickup today"` still recovered the exact 9/9 oracle rows at `0075`, the resulting Attempt 2 saved Flow (`attempt-2/flow.svg`, 11 nodes) duplicated steps `1..7` with appended steps `10..13`.

---

### 4. [P1] Attempt 1 `set_result_processing` Toggle Cycle (`0028–0036`) & Attempt 2 `show_more` Refusal Spiral (`0085–0098`)

- **Attempt 1 (`0028–0036`, 5 decisions / `$0.0114`):** After contradictory refusals from `0018-judge` (9 rows) and `0025-judge` (8 rows), Haiku oscillated between dropping and re-adding the `Hearthside Select-A-Size` exclusion (`0028` keep -> `0030` exclude -> `0032` no-op `changed: false` -> `0034` keep -> `0036` exclude) until `0037-loop (steer cycle x2)` triggered `0039-loop_decision (finish_with_best)`.
- **Attempt 2 (`0085–0098`, 6 decisions / `$0.0149`):** After `0086` refused `show_more` (`llm_evidence_loop.already_answered`) and `0087-loop` ran `0088-tool-core.show_more (callId: "initial.core.show_more")`, Haiku passed `run: "initial.core.show_more"` at `0090` (confusing the tool `callId` with a captured run handle like `rows-3`), hitting `core.show_more.unknown_run`, followed by two more `already_answered` refusals (`0094`, `0098`).

---

### 5. [P2] Additional Subtle Issues & Healthy Signals Observed

1. **Misleading `budget_out` ending on `finish_with_best` (`$0.0587` and `$0.0832` vs `$0.25` cap):** Neither attempt came close to the `$0.25` cost ceiling (total `$0.1419`). Both ended `budget_out` (`"I reached this task's budget."`) solely because Haiku selected `finish_with_best` while the final judge (`0040`, `0103`) still answered `no`.
2. **Low judge prompt cache hit rate (`33.53%` overall; `27.40%` A1, `37.06%` A2):** `0018-judge` (`10,903 / 58,657` = `18.6%`), `0040-judge` (`11,619 / 74,940` = `15.5%`), and `0103-judge` (`11,619 / 67,079` = `17.3%`) hit only the short shared system/tool prefix rather than the full decider continuation prefix, pulling overall cache hit down to `54.42%` (`decide` alone was `60.69%`).
3. **Watch alerts stayed `0` (`watch-alerts.ndjson` `0` bytes):** Despite `3` loop escalations (`0037`, `0067`, `0087`), `4` `loop_decision` calls, and `8` judge failures, zero watch alerts were emitted.
4. **Healthy behavior verified — self-clearing robot check (`0008`):** On the 3rd search load (`0008`, `check Pickup (20)`, `11,947 ms`), `attempt-1/site.json` recorded `"clear-robot-check"` and `landed-check-wait` waited it out cleanly without user intervention or failure.

---

## Recommended Fixes (Next Wave)

1. **[P0 — Extension, mechanical fix] Support canonical `web-automation.check` and `web-automation.select` in `apps/extension/src/runtime/requested-state/read-requested-state.ts`:** Handle `"web-automation.check"` / `"web-automation.select"` in `requestedStateQuery` (lines 77, 86) and resolve canonical target/checked/option parameters in `factTarget` (line 102) so navigating facet checks/selects verify their landed state instead of falsely failing `web.action.failed`.
2. **[P0 — Core Judge, mechanical verification + provenance] Ground judge verdicts against `keptRows` and source provenance:**
   - Attach per-row `(place, index, markers)` source provenance (or `sponsored: absent`) to `keptRows` so the judge can see directly which source row each kept row came from (`page=2, index=9`).
   - Add an explicit judge rule: when a product appears in both an organic listing and a `Sponsored` duplicate, keeping the organic row via `sponsored is absent` satisfies *"leave out sponsored listings and list each product once"*.
   - Mechanically reject/re-prompt any judge defect with `kind: "kept_not_asked"` (or claiming a row is kept) when the named row is **absent from `keptRows`**, or claiming a kept row is sponsored when its captured source record has `sponsored` absent.
3. **[P1 — Core Judge schema/cache]:** Allow or strip redundant `diagnosis.kind` (or tighten tool schema guidance) to avoid `$0.0045` retries like `0072`, and investigate why `0040`/`0103` judge continuations drop to `~11.6k` cache hits.
