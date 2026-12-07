# Wave 10 Verification Debug — `run-mxcih7fm-8ebfc017` (`company-website-gas-engineers`)

- **Run ID:** `run-mxcih7fm-8ebfc017`
- **Instance:** `fix-cw-r10`
- **Task:** `company-website` / `company-website-gas-engineers` (`workflow=gas-engineers`)
- **Model / Provider:** `claude-haiku-5-5` / `anthropic` (max cost `$0.25`, `--attempts 2`)
- **Overall Verdict:** **FAILED / STOPPED EARLY (Attempt 1 non-progressing spin loop)** — stopped manually via `pnpm.cmd lab stop fix-cw-r10` at step `0134` (`$0.106663` settled across `64` calls; Attempt 2 never reached; no Flow saved)
- **Watch Alerts:** `0` (`test-runs/lab-watch/fix-cw-r10-20304/watch-alerts.ndjson` stayed `0` bytes through `131` watched steps despite `loops: 4`, `loopDecisions: 4`, `decisionsWithoutAct: 11`, `stepsSinceEvidence: 24`)
- **Leftover `fix-cw-r10` Processes After Exit:** `0` verified via `Get-CimInstance Win32_Process`

---

## 1. Wave 10 / `t1181` Verification Checklist

| Check | Target | Observed | Status |
| --- | --- | --- | --- |
| `GAS_ENGINEER_RECORDS` oracle match (no Eastmoor/Hollins Cross overwrite) | `8/8` exact + order | **FAIL — `4/8` max at any point.** Eastmoor and Hollins Cross STILL overwrote each other on every read (`0037-judge`: 4 Hollins Cross + 2 invalid; `0044-judge`: 4 Eastmoor only; `0082-judge`: 4 Hollins Cross only). | **FAIL** |
| `t1181` active filter tab `place` (`activeFilterPlaceValue`) | Distinct `place` per filter tab | **FAIL — every read landed on `place: "offset=0"`** (`Everyone`, `Eastmoor`, `Hollins Cross`). `activeFilterPlaceValue()` only checks `[aria-selected="true"], [aria-pressed="true"]`, missing Kestrel Lane's CSS-class `marked` chips (`<div class="... chipActive" data-filter="...">`). | **FAIL** |
| `t1181` overlay coverage guard (`hasOverlayCoveringItems`) | Marks overlay-covered reads incomplete | **FIRED** on `0012` (`read.team.everyone.6`: `coverage: {complete: false, reason: "covered_by_overlay"}`). **Caveats:** (1) `0022` clean re-read did not clear `0012`'s incomplete source for `0024`; (2) `Everyone` reads (`0022` 16/28, `0060` 8/28, `0068` 8/28) still falsely claimed `coverage: {complete: true, allPartsCaptured: true}` on un-scrolled infinite scroll. | **PARTIAL** |
| Offline proof | `PASS` | **NOT REACHED** (Attempt 1 stopped mid-spin before completion/save). | **FAIL** |
| Judge approval | Approved (`yes`) | **FAIL — `0/3` approvals** (`0037-judge`, `0044-judge`, `0082-judge` all returned `answersRequest: "no"`). | **FAIL** |
| Attempt 1 & Attempt 2 verdicts + Attempt 2 decisions | `PASS 2/2`, `0` Attempt 2 decisions | Attempt 1: **STOPPED (spin loop)** at step `0134`; Attempt 2: **NOT RUN** (`N/A` decisions). | **FAIL** |
| Max single-call input tokens (`> 100k` calls) | `0` calls `> 100k` | **`0` calls `> 100k`** — max single-call input = **`60,656`** (`0082-judge`); max decide = **`48,096`** (`0063-decide`). | **PASS** |
| Legacy `tN` node IDs | `0` | **`0`** across all `134` step folders (all DOM nodes used Core `n...` hash IDs). | **PASS** |

---

## 2. Attempt Verdicts, Cost & Prompt Cache Metrics

### Attempt Summary

| Metric | Attempt 1 | Attempt 2 | Total / Combined |
| --- | --- | --- | --- |
| Verdict / Ended | **STOPPED** (spin loop at step `0134`) | Not reached | `stopped` (failed) |
| Total settled LLM calls | `64` (`1` chat, `3` judge, `60` decide) + `0134-decide` aborted in flight | `0` (not reached; target `0` on replay) | `64` settled |
| Step folders recorded | `134` (`0001-chat` .. `0134-decide`) | `0` | `134` |
| Settled cost (USD) | **`$0.106663`** (`0` pending/unpriced/unreadable settled records; budget `$0.25`) | `$0.000000` | **`$0.106663`** |
| Cost breakdown | decisions `$0.091104`, judge `$0.014962`, chat `$0.000597` | `$0.000000` | decisions `$0.091104`, judge `$0.014962`, chat `$0.000597` |
| Input tokens | `2,496,402` | `0` | `2,496,402` |
| Cache hit tokens / % | `1,776,091` (**71.15%**) | `0` | `1,776,091` (**71.15%**) |
| Cache write tokens | `112,061` (`66,471` decide, `41,624` judge, `3,966` chat) | `0` | `112,061` |
| Output tokens | `28,139` (`25,114` decide, `2,823` judge, `202` chat) | `0` | `28,139` |
| Live step elapsed time | `264.6 s` (`0001-chat` `00:10:29.2Z` -> `0133` `00:14:53.8Z`; total command `16m17s` incl. `507 s` prelude/builds) | — | `264.6 s` live |
| Saved Flow | None | None | None |

### Cache Hit % by Call Kind & Highest-Input Calls

- **Decide calls (60 settled):** `2,317,688` input, `1,720,933` cache hit (**74.25%**), `66,471` cache write, `25,114` output, `$0.091104`.
  - Highest decide call: **`48,096`** input (`0063-decide`, `36,508` hit / `605` write, `$0.001787`).
  - Note: `core_loop_decision` stayed statically present in `tools[]` (`11` tools) on every decide step, avoiding the Wave 9 mid-run tool-list cache bust.
- **Judge calls (3 settled):** `174,744` input, `55,158` cache hit (**31.57%**), `41,624` cache write, `2,823` output, `$0.014962`.
  - `0037-judge`: `54,947` in (`11,659` hit / `20,181` write / `665` out), `$0.005282` (`cache_control: null` on tail blocks, `working: []`).
  - `0044-judge`: `59,141` in (`31,840` hit / `1,594` write / `963` out), `$0.003570` (`cache_control: null` on tail blocks, `working: []`).
  - `0082-judge`: **`60,656` in** (run max; `11,659` hit / `19,849` write / `1,195` out), `$0.006110` (`cache_control: null` on tail blocks, `working: []`).
- **Chat call (1 settled):** `3,970` in (`0` hit / `3,966` write / `202` out), `$0.000597`.

---

## 3. Oracle Comparison (`GAS_ENGINEER_RECORDS` vs. Run Results)

Exact 8 ground-truth oracle rows from `apps/scenario-lab/src/scenarios/company-website/data/team.ts` + `expectations.ts`:

| # | Name | Role | Branch | Gas Safe ID | `0037-judge` (`rerun.13`) | `0044-judge` (`eastmoor.20`) | `0082-judge` (`hollins.final`) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `Tomasz Wierzbicki` | `Technical Director` | `Eastmoor` | `3170942` | **MISSING** (overwritten) | Kept (exact) | **MISSING** (overwritten) |
| 2 | `Priya Anand` | `Senior Heating Engineer` | `Eastmoor` | `4518203` | **MISSING** (overwritten) | Kept (exact) | **MISSING** (overwritten) |
| 3 | `James Whitlock` | `Heating Engineer` | `Eastmoor` | `6092315` | **MISSING** (overwritten) | Kept (exact) | **MISSING** (overwritten) |
| 4 | `Grace Lindqvist` | `Heating Engineer` | `Eastmoor` | `5870034` | **MISSING** (overwritten) | Kept (exact) | **MISSING** (overwritten) |
| 5 | `Owen Castellane` | `Senior Heating Engineer` | `Hollins Cross` | `2750618` | Kept (exact) | **MISSING** (overwritten) | Kept (exact) |
| 6 | `Farah Qureshi` | `Heating Engineer` | `Hollins Cross` | `6634907` | Kept (exact) | **MISSING** (overwritten) | Kept (exact) |
| 7 | `Ruth Abernethy` | `Heating Engineer` | `Hollins Cross` | `4097755` | Kept (exact) | **MISSING** (overwritten) | Kept (exact) |
| 8 | `Stefan Novak` | `Heat Pump & Heating Engineer` | `Hollins Cross` | `7012384` | Kept (exact) | **MISSING** (overwritten) | Kept (exact) |

Extra invalid rows kept in `0037-judge` (before `^\d+$` filter was added at `0076`):
- `Could this be you?` | `Gas Safe Heating Engineer` | `Hollins Cross` | `Required` (hiring card)
- `Megan Ashdown` | `Apprentice Heating Engineer` | `Hollins Cross` | `Registration pending` (apprentice)
- *(Also `Ollie Pratchett` / `Registration pending` remained in `0044-judge`'s Eastmoor read before the `^\d+$` filter was added at `0076`.)*

---

## 4. Root Causes of Failure

### Root Cause 1 (Primary — `t1181` gap): `activeFilterPlaceValue()` ignores CSS-`marked` filter chips, leaving every branch read on `place: "offset=0"`
- `apps/extension/src/content/extraction/list-place/active-filter-place.ts` (lines 10, 50–56) only matches `[aria-selected="true"]` (on `role="tab"`) and `[aria-pressed="true"]`.
- Kestrel Lane's team page (`apps/scenario-lab/src/scenarios/company-website/pages/team.ts:21`, `client/team-script.ts:74`) renders its filter pills as plain `<div class="... chipActive" data-filter="eastmoor">Eastmoor<span>(6)</span></div>` with **no** `role="tab"`, `aria-selected`, or `aria-pressed` attributes.
- Notably, the extension's **own** snapshot pipeline ALREADY detects these exact active chips as `marked` via `apps/extension/src/content/evidence/like-options.ts` (`[ncg6z] clickable "Everyone" marked`, `[nq3x7] clickable "Eastmoor" marked`, `[nmfcn] clickable "Hollins Cross" marked`)!
- Because `activeFilterPlaceValue(currentRun)` returned `undefined` on every read, **all 9 `read_list` calls on `[ndbjk]`** (`0012`, `0022`, `0028`, `0033`, `0042`, `0049`, `0060`, `0068`, `0074`, `0085`, `0123`) emitted the identical `listKey: "list:934c355b5ba3dd80"` + `place: "offset=0"`.
- Core's `sourceReplacements` therefore replaced the prior branch slice on every single switch:
  - `rerun.13` (Hollins Cross, 8 rows) -> replaced by `read.team.eastmoor.20` (Eastmoor, 7 rows) -> `0044-judge` failed (`asked_missing`: 4 Hollins Cross).
  - `read.team.eastmoor.20` -> replaced by `read.team.hollins.23` -> replaced by `read.team.everyone.final.3` -> replaced by `read.team.everyone.recheck` -> replaced by `read.team.hollins.final` (Hollins Cross, 8 rows) -> `0082-judge` failed (`asked_missing`: 4 Eastmoor).
- **Structural fix needed:** `activeFilterPlaceValue()` must reuse the extension's existing visual active-option signal (`likeOptions()` / `marked` active pill in sibling option runs outside `listItems`, excluding nav links/current-page nav items) in addition to `[role="tab"][aria-selected="true"]` and `[aria-pressed="true"]`.

### Root Cause 2: `"Everyone"` infinite-scroll reads (`0022` 16/28, `0060` 8/28, `0068` 8/28) falsely claim `coverage: {complete: true, allPartsCaptured: true}`
- On `"Everyone"` (`28` cards total), batch 1 loads `8` cards, batches 2–3 load only when `<div id="sentinel">` scrolls into view (`IntersectionObserver`), and batch 4 loads behind `<button id="more" hidden>Show more people</button>` (which stays `hidden` until 3 auto-scrolls complete).
- Because captured `web-automation.read_list` never scrolls to materialize content (`list-reader.ts:5`), `stillGrowing` is always `false`, `<button id="more">` is still `hidden`, and `<div id="sentinel">` carries no ARIA feed attribute. `listContinuesPast(currentRun, false)` therefore returned `undefined`.
- Consequently, `0022` (16/28 cards), `0060` (8/28 cards), and `0068` (8/28 cards) all returned `coverage: {complete: true, allPartsCaptured: true}` and told the model `"the list ended after offset=0 (all rows across all parts captured; no paging needed)"`.
- This trapped the model between two broken paths: `"Everyone"` silently truncated at 8 or 16 cards while claiming completeness, while switching between `"Eastmoor"` (7 cards, fits in 1 batch) and `"Hollins Cross"` (8 cards, fits in 1 batch) silently overwrote the other branch because of Root Cause 1!

### Root Cause 3: Incomplete overlay-covered source (`0012`) stayed wedged across clean re-read (`0022`), triggering `0024` failure and derailing the early flow
- At `0012` (`read.team.everyone.6`), `t1181`'s `hasOverlayCoveringItems()` correctly flagged `coverage: {complete: false, reason: "covered_by_overlay"}` (8 cards captured as the newsletter modal appeared).
- After dismissing the newsletter modal (`0018`), the model cleanly re-read `[ndbjk]` at `0022` (`read.team.everyone.11`, `writeMode: "replace"`, 16 cards, `coverage: {complete: true}`).
- Yet at `0024`, `core.set_result_processing` STILL failed with `answer_first.processing_source_missing`: `"Contributing source validation is incomplete: read.team.everyone.6 (step read.team.everyone.6, version 1: source coverage incomplete). Retain the safe originals and repair/re-read the exact affected source; an unrelated read cannot replace it."`
- That error forced the model to abandon `0022`, click Hollins Cross (`0026`), read Hollins Cross (`0028`), fail completion (`0030`), and run `amend_draft` `rerun` on step `d13` (`0032`->`0033`) while on Hollins Cross — which finally cleared `0012` only by replacing everything with Hollins Cross alone.

### Root Cause 4: Unrecoverable spin loop (`0055`–`0134`) from `change_approach` + repeated reads/show_more/processing no-ops
- Because neither `"Everyone"` nor `Eastmoor` + `Hollins Cross` could ever hold all 8 rows simultaneously, steps `0055`–`0134` entered a 4-loop spin (`0056-loop`, `0065-loop`, `0100-loop`, `0120-loop`) with 4 `change_approach` decisions (`0058`, `0093`, `0111`, `0129`), `3` refused `llm_evidence_loop.repeat_refused` calls (`0064`, `0091`, `0099`, `0125` = 4 total), `3` refused `llm_evidence_loop.already_answered` `show_more` calls (`0055`, `0117`, `0119`), `1` out-of-range `show_more` (`0103`), `3` verbatim `set_result_processing` `changed: false` no-ops (`0095`, `0097`, `0131`), and `2` refused `core.loop_decision` calls (`0113`, `0127`).
- Stopped manually at step `0134` (`$0.106663` vs `$0.25` cap) to prevent wasting the remaining budget.

---

## 5. Subtle Issues & Contradictions Observed

1. **Three factual judge hallucinations across `0037`, `0044`, and `0082`:**
   - **`0037-judge` defect #3:** Flagged valid `Stefan Novak` (`gasSafeId: "7012384"`) as `kind: "wrong_value"` even though `7012384` is his exact Gas Safe ID on the site (`team.ts:57`).
   - **`0044-judge` `observed`:** Falsely claimed `"Tomasz Wierzbicki is listed from the Leadership section, which the team page everyone list does not show"` (Tomasz Wierzbicki IS in both `"Everyone"` and `"Eastmoor"`).
   - **`0082-judge` defect #1:** Flagged valid `Owen Castellane` (`column: "branch"`) as `kind: "wrong_value"` even though his branch is `"Hollins Cross"`. This directly misled `0112-decide` (`"The current approach keeps returning the Hollins Cross read with a wrong branch value"`), fueling the post-`0082` spin loop!
2. **Stray / invalid `core.loop_decision` calls (`0113`, `0127`):**
   - Keeping `core_loop_decision` permanently in `tools[]` fixed the Wave 9 cache bust (decide cache hit jumped to `74.25%`), **but** allowed the model to invoke it outside a pending loop prompt (`0113`: `core.loop_decision.not_requested`) and to emit an invalid `ask_person` decision (`0127`: `core.loop_decision.invalid`, `resultReason: "ask_person"`).
3. **`core.set_result_processing` errors and no-op repeats:**
   - `0030-answer-unusable` (`result_processing.invalid`): model passed action-only N/A on completion while an invalid declaration existed.
   - `0080-answer-unusable` (`result_processing.invalid`): model echoed `"bindings"` inside `process` (`record_output.process_unknown_key: process: takes no key "bindings"`).
   - `0095`, `0097`, `0131`: verbatim identical `set_result_processing` calls returning `ok: true, changed: false`.
4. **Watchdog `watch-alerts.ndjson` emitted `0` alerts during a blatant spin loop:**
   - Even at `watch-status.json` step `131` (`loops: 4`, `loopDecisions: 4`, `decisionsWithoutAct: 11`, `stepsSinceEvidence: 24`), `watch-alerts.ndjson` stayed `0` bytes because `WATCH_THRESHOLDS` (`noActDecisions: 40`, `stepsWithoutEvidence: 60`) were far higher and `click Eastmoor` (`0107`) / `click Hollins` (`0105`, `0133`) repeatedly reset the act counter despite zero net evidence progress.
5. **Home page consent/chat overlay collision (`0004`) + stale handle click (`0014`, `0016`):**
   - At `0004`, clicking cookie consent `[nj5g7]` failed because floating chat layer `[nktsv]` covered it; model dismissed chat (`0006`) then consent (`0008`).
   - After navigating to `/team` (`0010`), the model needlessly tried clicking stale consent `[nj5g7]` (`0014`: `environment.node.gone`) and re-clicked `"Our team"` `[nlvgv]` (`0016`: blocked by newsletter modal `[nhc2e]`).
6. **`pnpm.cmd lab stop fix-cw-r10` exit code `1` on already-exited child PID:**
   - `taskkill` cleanly terminated all 15 live processes in the launch tree (`PID 20304` and children), then returned exit code `1` solely because one child (`PID 13280`) had already exited milliseconds earlier. Post-stop `Get-CimInstance Win32_Process` verified **`0` leftover `fix-cw-r10` processes**.

---

## 6. Exact Artifact Paths

- **Steps index:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcih7fm-8ebfc017\steps\index.md` (exists, `9,190` bytes)
- **Review report:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcih7fm-8ebfc017\review.md` *(not generated — run stopped mid-Attempt 1)*
- **Debug report:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxcih7fm-8ebfc017.md`
- **Flow PNG:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcih7fm-8ebfc017\flow.png` *(not generated — no Flow saved before stop)*
- **Flow SVG:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcih7fm-8ebfc017\flow.svg` *(not generated — no Flow saved before stop)*
- **Watch status:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcih7fm-8ebfc017\watch-status.json`
- **Watch alerts:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\fix-cw-r10-20304\watch-alerts.ndjson` (`0` bytes)
