# Debug Audit: `run-mxceoyeq-6060fbad` (`company-website-gas-engineers`, Wave 9)

## Run Summary

- **Run ID:** `run-mxceoyeq-6060fbad`
- **Instance:** `fix-cw-r9` (launch watch dir `fix-cw-r9-9800`, run pid `18780`, verified `0` leftover processes on exit)
- **Task:** `company-website/company-website-gas-engineers` (oracle `GAS_ENGINEER_RECORDS` in `apps/scenario-lab/src/scenarios/company-website/expectations.ts`)
- **Model / Provider:** `anthropic` / `claude-haiku-5-5` (`--llm-max-cost-usd 0.25 --attempts 2`)
- **Commits Under Test (`source.json`):** Core `047072a60eb83b34d9ff0a5a135c6cec51f995b592b4984a6b68a7eb6bdf9de4` (`t1178` + `t1179`), Extension `80e3f8d12cfb6875a82adebfbc2f8f581424988486903ac40ebccc6aa2a852ce`
- **Total Settled Cost:** **`$0.106910`** (`$0.10690994`) across **`56`** completed LLM calls (`1` chat `$0.000594`, `47` decide `$0.073300`, `8` judge `$0.033016`; `$0.25` cap, `buildsOverCeiling: 0`).
  - Attempt 1 (`0001–0083`): **`$0.075265`** across `40` calls (`1` chat `$0.000594`, `34` decide `$0.052301`, `5` judge `$0.022371`), `174.1 s`, `18` live steps.
  - Attempt 2 (`0084–0145`): **`$0.031644`** across `16` calls (`0` chat, `13` decide `$0.020999`, `3` judge `$0.010645`), `71.9 s`, `18` live steps.
- **Prompt Cache Hit Rate:** **`64.70%`** overall (`1,351,824` hit / `2,089,248` total input tokens; `737,424` miss, `175,912` write, `30,503` output).
  - By attempt: Attempt 1 **`66.85%`** (`1,031,728 / 1,543,398`, reported `67%`), Attempt 2 **`58.64%`** (`320,096 / 545,850`, reported `59%`).
  - By kind: Decide **`71.45%`** (`1,193,872 / 1,670,990`), Judge **`38.12%`** (`157,952 / 414,312`), Chat **`0.00%`** (`0 / 3,946`).
- **Max Single-Call Input Tokens / `>100k` Calls:** Max single call `0072-judge` at **`65,751`** input tokens (max decide: `0076-decide` at **`49,123`**); **`0` calls `>100k`**.
- **Legacy `tN` IDs:** **`0`** across all `145` completed step folders (all DOM handles use Core hash IDs such as `n4zmt`, `nxg45`, `n3tyy`, `nllym`, `n5mnl`, `nipcm`).
- **Attempt 1 Verdict:** **FAIL (`budget_out`)** — Stored/shown **`4/8`** oracle rows (Hollins Cross only; all 4 Eastmoor rows overwritten in Core's result store), saved Flow `flow.28c1128c-95bd-4431-a8a0-d2ee394bc5c7` (`partly_works / unproven`, 12 nodes), offline simulation **`failed` (`flags: 2`)** at `0078–0083`.
- **Attempt 2 Verdict:** **FAIL (`budget_out`, NOT DETERMINISTIC)** — `path: "run_flow_then_explore"`, replayed all 12 saved Flow nodes (`0084–0095`, `0` decision calls during replay), triggered `flow_not_proven` judge (`0096–0097`), then spent **`13` decision calls** (target: `0`) and `3` judge calls before ending `budget_out` with the exact same **`4/8`** oracle rows (Hollins Cross only). Updated Flow to 16 nodes (`partly_works / unproven`), offline simulation **`inconclusive` (`flags: 0`)** after walking all 16 nodes (`0129–0145`) cleanly.
- **Watch Alerts (`watch-alerts.ndjson`):** **`0` alerts** emitted throughout the run (`watch-status.json`: `steps: 145, loops: 3, loopDecisions: 4, alerts: 0`).
- **Exact Artifact Paths:**
  - Steps index: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxceoyeq-6060fbad\steps\index.md`
  - Review: `not generated` (attempt summary: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\fix-cw-r9\attempts\run-mxceoyeq-6060fbad\attempt-report.txt`)
  - Debug report: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxceoyeq-6060fbad.md`
  - Flow chart (PNG, run draft 16 nodes via `pnpm.cmd lab flow-chart`): `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxceoyeq-6060fbad\flow.png`
  - Flow chart (SVG, run draft 16 nodes via `pnpm.cmd lab flow-chart`): `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxceoyeq-6060fbad\flow.svg`
  - Flow chart (PNG, saved Flow 16 nodes in evidence dir): `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\fix-cw-r9\attempts\run-mxceoyeq-6060fbad\flow.png` (also `attempt-1\flow.png` 12 nodes, `attempt-2\flow.png` 16 nodes)
  - Flow chart (SVG, saved Flow 16 nodes in evidence dir): `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\fix-cw-r9\attempts\run-mxceoyeq-6060fbad\flow.svg` (also `attempt-1\flow.svg` 12 nodes, `attempt-2\flow.svg` 16 nodes)
  - Watch status / alerts: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxceoyeq-6060fbad\watch-status.json` and `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\fix-cw-r9-9800\watch-alerts.ndjson` (`0` bytes)

---

## Mandatory Checklist Verification

| # | Check | Result | Observed Evidence |
| --- | --- | --- | --- |
| 1 | 8/8 exact `GAS_ENGINEER_RECORDS` oracle match + offline proof PASS (`t1178` verification) | **FAIL (`4/8` oracle rows in both attempts; `t1178` partially verified)** | Both Attempt 1 and Attempt 2 stored/shown only the 4 Hollins Cross rows (`Owen Castellane`, `Farah Qureshi`, `Ruth Abernethy`, `Stefan Novak`) and lost all 4 Eastmoor rows (`Tomasz Wierzbicki`, `Priya Anand`, `James Whitlock`, `Grace Lindqvist`) because same-URL client-side tab reads (`listKey: "list:b4927ddcc9a82964"`, `place: "offset=0"`) overwrote each other in Core's result store. On `t1178`: Wave 8's `Step 1 dead_end` pruning bug and `unchanged-refusal` 3x infinite spin loop are **FIXED**, and Attempt 2's offline proof (`0129–0145`) walked all 16 nodes past optional layer-dismiss failure `0134` -> `0135 merge` without an `offRecording` cascade (`flags: 0`, `inconclusive` only because the attempt was `budget_out`). However, Attempt 1's offline proof (`0078–0083`) still **FAILED** (`verdict: "failed", flags: 2`) at `main.s3` (`read_list`, 4x `target_not_found`) across pruned overlay Steps 2–3. |
| 2 | Attempt 1 & Attempt 2 verdicts + Attempt 2 decision calls (target `0`) | **FAIL** | Attempt 1: `budget_out` (`40` calls: `1` chat, `34` decide, `5` judge). Attempt 2: `budget_out` (`path: "run_flow_then_explore"`, **`13` decision calls**, `3` judge calls; `0` decision calls during initial 12-node replay `0084–0095`, then `flow_not_proven` triggered exploration). |
| 3 | Settled cost, prompt cache hit %, max single-call input tokens (`0` `>100k`) | **PASS on cost/cache/token cap** | Settled cost **`$0.106910`** (`$0.075265` A1 + `$0.031644` A2, `< $0.25`). Cache hit **`64.70%`** overall (`66.85%` A1, `58.64%` A2; `71.45%` decide, `38.12%` judge). Max single call `0072-judge` at **`65,751`** input tokens (max decide `0076-decide` at **`49,123`**); **`0` calls `>100k`**. |
| 4 | `0` legacy `tN` IDs + subtle issues / root causes | **PASS on `0` `tN` IDs; 9 defects documented** | Regex scan across all `145` step folders found **`0`** legacy `tN` handles. `t1179` (`next_page` fast-fail) was not exercised (`0` `next_page` calls). Found 2 P0 root causes, 3 P1 defects, and 4 P2 defects (detailed below). |
| 5 | Exact paths: `steps/index.md`, `review.md`, `debugs/<runId>.md`, `flow.png`, `flow.svg` | **PASS** | All paths verified above; `flow.png` and `flow.svg` generated in both run directory (via `pnpm.cmd lab flow-chart`) and attempts directory. |

---

## Oracle Comparison (`GAS_ENGINEER_RECORDS` vs Attempt 1 & Attempt 2)

Both `attempt-1/answer-turn.json` and `attempt-2/answer-turn.json` produced the identical 4-row table (`columns: ["name", "role", "branch", "gasSafeId"]`):

| # | `name` | `role` | `branch` | `gasSafeId` | Attempt 1 | Attempt 2 |
| ---: | --- | --- | --- | --- | --- | --- |
| 1 | `Tomasz Wierzbicki` | `Technical Director` | `Eastmoor` | `3170942` | **MISSING** (overwritten by `rows-3`/`rows-5`) | **MISSING** (overwritten by `rows-2`) |
| 2 | `Priya Anand` | `Senior Heating Engineer` | `Eastmoor` | `4518203` | **MISSING** | **MISSING** |
| 3 | `James Whitlock` | `Heating Engineer` | `Eastmoor` | `6092315` | **MISSING** | **MISSING** |
| 4 | `Grace Lindqvist` | `Heating Engineer` | `Eastmoor` | `5870034` | **MISSING** | **MISSING** |
| 5 | `Owen Castellane` | `Senior Heating Engineer` | `Hollins Cross` | `2750618` | EXACT | EXACT |
| 6 | `Farah Qureshi` | `Heating Engineer` | `Hollins Cross` | `6634907` | EXACT | EXACT |
| 7 | `Ruth Abernethy` | `Heating Engineer` | `Hollins Cross` | `4097755` | EXACT | EXACT |
| 8 | `Stefan Novak` | `Heat Pump & Heating Engineer` | `Hollins Cross` | `7012384` | EXACT | EXACT |

- **Oracle recall:** `4/8` (`50%`) in both attempts (`0` false positives — `Could this be you?`, `Megan Ashdown`, `Ollie Pratchett`, WaterSafe-only, and no-ID staff were all accurately excluded by `gas_safe_id matches "^[0-9]+$"`).
- Notably, Haiku's own free-text reasoning at `0076-decide` and `0126-decide` listed all **8/8 exact oracle records** in exact page order, confirming the failure is entirely in Core's result-store overwriting, not model extraction.

---

## Root-Cause Diagnosis

### 1. [P0] Same-URL Client-Side Filter Overwrite (`listKey` + `place: "offset=0"` Collision) — Primary Failure Cause

Every `web-automation.read_list` call on `/scenarios/company-website/team` — across `Everyone (26)`, `Eastmoor`, and `Hollins Cross` — emitted the **exact same `listKey: "list:b4927ddcc9a82964"` and `place: "offset=0"`**. Core's list-part deduplication treated each subsequent branch read as a replacement of `offset=0` for the same list:

- **`0010` (`rows-1`, `Everyone (26)`):** `listKey: "list:b4927ddcc9a82964"`, `place: "offset=0"`, `captured: 8` -> *"step 5 is a new read step and read offset=0 (8, all rows across all parts captured); the result is now step 5's."*
- **`0018` (`rows-2`, after `0016` click `Eastmoor`):** `listKey: "list:b4927ddcc9a82964"`, `place: "offset=0"`, `captured: 7` -> *"step 5 (also step 9, the same list read the same way) **read offset=0 again (8 -> 7)**; step 9 reads the same list as step 5 with the same conditions and fields, so its parts are step 5's."* (Overwrote `Everyone`.)
- **`0030` (`rows-3`, after `0026` click `Hollins Cross`):** `listKey: "list:b4927ddcc9a82964"`, `place: "offset=0"`, `captured: 8` -> *"**read offset=0 again (7 -> 8)**"* (**Overwrote Eastmoor with Hollins Cross**).
- **`0050` (`rows-4`, after `0048` click `Eastmoor`):** *"**read offset=0 again (8 -> 7)**"* (**Overwrote Hollins Cross with Eastmoor** -> `0052` `read: 7, kept: 4` -> `0056-judge` refused: *"Hollins Cross missing!"*).
- **`0061` (`rows-5`, after `0059` click `Hollins Cross`):** *"**read offset=0 again (7 -> 8)**"* (**Overwrote Eastmoor with Hollins Cross** -> `0063` `read: 8, kept: 4` -> `0072-judge` refused -> `0077 finish_with_best` -> Attempt 1 `budget_out`).
- **Attempt 2 (`0104` `Eastmoor` -> `0120` `Hollins Cross`):** Exact same overwrite (`8 -> 7 -> 8`, `kept: 4` -> `0113-judge` refused *"Hollins Cross missing!"* -> `0128-judge` refused *"Eastmoor missing!"* -> `0127 finish_with_best` -> Attempt 2 `budget_out`).

**Why this happened:** Client-side branch filter buttons mutate the DOM rows inside `[n3tyy]` without changing the URL, container selector (`listKey`), or scroll/page cursor (`place: "offset=0"`). When a prior click changes an active filter/tab control (e.g., `marked` attribute switches from `Everyone` to `Eastmoor` to `Hollins Cross`) and yields disjoint rows, `place` (or `listKey`) does not incorporate the active filter state or disjoint row-set identity, making multi-tab/multi-filter collection into Core's result store mathematically impossible.

---

### 2. [P0 / `t1178` Verification] Draft Pruning, Offline Walker & Unchanged-Refusal Audit

Comparing Wave 9 (`run-mxceoyeq-6060fbad`) directly against Wave 8 (`run-mxcb6acw-20a9e027`):

- **VERIFIED FIXED (1) — Initial `navigate` no longer falsely pruned as `dead_end`:** In `core.flow_draft` (`0076-decide`, `0126-decide`), Step 1 (`initial.core.run_node`, `navigate /`) is `inResult: true, disposition: "kept"`. Both saved Flows start cleanly at `main.s1 = navigate /` -> `main.s2 = navigate /team`.
- **VERIFIED FIXED (2) — Wave 8 `unchanged-refusal` 3x infinite offline spin loop eliminated:** After `0077 finish_with_best` (Attempt 1) and `0127 finish_with_best` (Attempt 2), each attempt ran offline verification **once** and exited cleanly (`0` repeat offline cycles, `0` watch alerts).
- **VERIFIED FIXED (3) — `walker.ts` optional layer-dismiss resilience (`0134–0145`):** In Attempt 2's offline proof (`0129–0145`), `0134` (`main.s6`, optional layer-dismiss `click "No thanks, I will pay full price"`) failed `environment.target_not_found`, `0135` (`main.s7`, `builtin.control.merge`) merged cleanly **without tripping `offRecording`**, and all 10 subsequent offline steps (`0136–0145`, `main.s8–main.s17`) **succeeded** (`simulation: { verdict: "inconclusive", flags: 0 }`, inconclusive only because the attempt itself ended `budget_out` rather than judge PASS).
- **REMAINING DEFECT A — Attempt 1 offline proof still FAILED (`0078–0083`, `simulation: { verdict: "failed", flags: 2 }`):**
  - In Attempt 1's live trace, Step 1 (`0002 navigate /`) was followed by Step 2 (`0004 click Reject non-essential`, failed because chat overlay popped up) and Step 3 (`0006 click ×` chat, pruned as `out: "dead_end"`), and Step 4 (`0008 navigate /team`) ran from the post-Step-3 view.
  - When Attempt 1's compiled Flow skipped pruned Steps 2–3 and ran `0078 navigate /` (`43 ms`) -> `0079 navigate /team` (`7 ms`) -> `0080–0083 read_list` (`main.s3`), `0080–0083` failed **4x `environment.target_not_found`** (`flags: 2`).
  - Once Attempt 2's live replay (`0084–0086`) actually executed `navigate / -> navigate /team -> read_list` directly (recording that direct edge in the trace graph), Attempt 2's offline proof (`0129–0131`) passed `main.s1 -> main.s2 -> main.s3` cleanly.
  - **Root cause:** `walker.ts` still cannot bridge a `navigate` across pruned `dead_end` steps on the pre-navigation page in a single-attempt trace, leaving the offline view stuck before `/team` (`main.s2` logged `succeeded` while `main.s3` failed `target_not_found` x4).
- **REMAINING DEFECT B — Required consent-dismiss step on `/team` (`Step 7`, `0014 dismiss.consent.7`) pruned as `out: "dead_end"`:**
  - At `0012` (`Step 6`), `click Eastmoor` failed because the consent modal (`We value your privacy`) covered the team page. At `0014` (`Step 7`), `click "Reject non-essential"` dismissed the consent modal, unblocking `0016` (`Step 8`, `click Eastmoor`).
  - `core.flow_draft` marked `Step 7` as `inResult: false, out: "dead_end"` and omitted it from both the 12-node and 16-node Flows. Attempt 2's live replay (`0087`) only succeeded without `Step 7` because Attempt 2 did not reseed/clear Chrome cookies; on a fresh browser session, `main.s4` (`click Eastmoor`) would be blocked by the consent modal.

---

### 3. [P1] Premature `coverage.complete: true` on `Everyone (26)` (`0010`) — And `t1179` Not Exercised

- At `0010` (`read_list` on `[n3tyy]` while `[nszgt] clickable "Everyone" marked` showed `"(26)"` and `layer consent covers=19` was still open), `read_list` captured only the first 8 cards (`Gareth Pell` through `Marcus Oyelaran` — Wrenfield & Corve Bridge only) and reported:
  - `coverage: { complete: true, allPartsCaptured: true }`
  - `note: "All 8 rows across all parts were captured (coverage.complete: true); no paging call is needed."`
- Because `0010` explicitly told Haiku that no paging call was needed (even though 18 of 26 cards had not loaded), Haiku never called `web-automation.next_page` (`0` calls total, so `t1179` fast-fail was not exercised) and instead switched to the branch filter tabs (`Eastmoor`, `Hollins Cross`), walking straight into P0 #1.

---

### 4. [P1] Two Judge Schema Validation Failures (`0038`, `0070`) — `$0.011736` (11.0% of Total Spend) Wasted

- **`0038-judge` (`$0.005190`, `51,481` input tokens, `10,903` cache hit):** Returned a full `core_check_answer` `tool_use` with 6 defects, 4 checked rows, and `answerRecords`, but omitted top-level `response.summary` (`llm.provider_output_invalid` -> `0039-note` -> retried in `0040-judge` `$0.003157`).
- **`0070-judge` (`$0.006546`, `64,498` input tokens, `11,619` cache hit):** Returned `core_check_answer` with `summary` and `confidence`, but omitted `diagnosis.checked` and `diagnosis.answerRecords` (`llm.provider_output_invalid` -> `0071-note` -> retried in `0072-judge` `$0.003763`).
- Together, these two schema misses burned `$0.011736` and dragged judge cache hit rate down to **`38.12%`** (vs `71.45%` for decide calls).

---

### 5. [P1] Contradictory / Inverted Judge Observations (`0056`, `0070`, `0072`)

- **`0056-judge`:** On `0052`'s clean 4-row Eastmoor result (`gas_safe_id matches "^[0-9]+$"` already active, `kept: 4`), the judge falsely stated *"The 'Could this be you?' hiring card is wrongly kept with gasSafeId 'Required', and Megan Ashdown with 'Registration pending' is kept as if she held an ID"* — echoing stale complaints from `0040`.
- **`0072-judge`:** On `0061`/`0063`'s 4-row **Hollins Cross** result (`Owen`, `Farah`, `Ruth`, `Stefan` stored; Eastmoor missing), the judge inverted which branch was missing and reported *"Hollins Cross people (Owen Castellane, Farah Qureshi, Ruth Abernethy, Stefan Novak)... are missing from it"*. That inverted diagnosis confused Haiku at `0076-decide` (*"the 4 Hollins Cross rows are present in the result... The check's defect is that those names appear in the value column rather than name"*) and caused Haiku to invoke `finish_with_best`.

---

### 6. [P2] Additional Subtle Issues Observed

1. **Recurring `core.set_result_processing` schema & no-op churn (`0028`, `0034`, `0036`, `0054`, `0063`, `0065`, `0068`, `0075`, `0106`, `0108`, `0110`, `0122`, `0124`):** Haiku twice submitted raw requested column names (`"name"`, `"role"`, `"gasSafeId"`) before binding (`0028`, `0106`), once sent invalid key `"bindings"` (`0034`), and re-sent identical active processing declarations `7` times (`changed: false`), triggering `steer near_repeat x2` (`0066`, `0111`, `0125`) and `repeat_refused` (`0068`, `0075`).
2. **`core.show_more` called with action `callId` (`0101–0102`, `$0.001054`):** In Attempt 2, Haiku passed `run: "eastmoor.select.final.1"` to `core.show_more` instead of a `rows-N` handle, failing `core.show_more.unknown_run`.
3. **Redundant branch ping-pong retained in saved Flows (`12` nodes A1 -> `16` nodes A2):** Neither `compose.ts` nor Haiku pruned duplicate `click Eastmoor -> read_list -> click Hollins Cross -> read_list` cycles from the saved Flow, so Attempt 2's live replay (`0084–0095`) executed 5 consecutive `read_list` calls before entering repair.
4. **Step `meta.json` `attempt` field always `1`:** Steps `0084–0145` (Attempt 2) all wrote `"attempt": 1` in `steps/<step>/meta.json`, even though `attempt.json` and `attempt-report.txt` properly attribute `0001–0083` to Attempt 1 and `0084–0145` to Attempt 2.
5. **Minor replay timing note (`0089`):** During Attempt 2 live replay, `main.s6` (`click "No thanks, I will pay full price"`) returned `environment.target_not_found` (`207 ms`) because the timed newsletter modal had not appeared; the Flow handled the optional layer-dismiss cleanly and continued at `0090`.
