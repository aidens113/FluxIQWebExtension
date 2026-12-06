# Debug Audit: `run-mxcb6acw-20a9e027` (`company-website-gas-engineers`, Wave 8)

## Run Summary

- **Run ID:** `run-mxcb6acw-20a9e027`
- **Instance:** `fix-cw-r8` (`launch-mxcb5dur-6db9de98`, pid `25412`)
- **Task:** `company-website/company-website-gas-engineers` (`apps/scenario-lab/src/scenarios/company-website/live-tasks.ts`, oracle `GAS_ENGINEER_RECORDS` in `expectations.ts`)
- **Model / Provider:** `anthropic` / `claude-haiku-5-5` (`--llm-max-cost-usd 0.25 --attempts 2`)
- **Runtime / Core:** `fluxiq@0.89.7` + `t1177` (rebuilt isolated Core web + `scenario-lab` + `extension` bundles)
- **Total Settled Cost:** **`$0.094627`** across **`59` completed LLM calls** (`1` chat `$0.000661`, `54` decide `$0.073953`, `4` judge `$0.020012`; `1` in-flight `0147-decide` stopped cleanly). Pre-offline-loop (`0001–0091`): `44` calls / `$0.067563`; post-offline-loop spin (`0092–0146`): `15` calls / `$0.027063`.
- **Prompt Cache Hit Rate:** **`70.06%`** overall (`1,436,709` hit / `2,050,702` total input tokens; `613,993` miss, `215,280` write, `26,957` output). Decide calls: **`74.12%`**; Judge calls: **`38.85%`**. Max single call: `0136-judge` at **`58,596`** input tokens (max decide: `0064-decide` at `43,852`; **`0` calls `>100k`**).
- **Attempt 1 Verdict:** **STOPPED (FAIL — 3x identical non-progressing offline verification failure spin loop after achieving a 100% exact oracle match and `0091` judge PASS)** — By step `0080`–`0091`, Haiku + automatic result processing produced the exact 8-row oracle dataset in exact page order, and `0091-judge` passed (`answersRequest: "yes", defects: []`). Immediately after `0091`, Core's offline verification check failed identically **3 consecutive times** (`0092–0098`, `0115–0121`, `0137–0143`) on the unedited draft: `main.s1` (`web-automation.click` Step 6 `napqs: Reject non-essential`) failed `argument_mismatch` -> `main.s3` (`web-automation.navigate /team`) failed `after_unrecorded_act` -> `main.s4` (`web-automation.read_list n47fo`) failed 4x `environment.target_not_found` (`missing_transition at parameters.list`). Haiku never edited the draft and was trapped in `answer_first.offline_failed_unchanged` -> `finish_with_best` -> identical offline failure x3. Stopped immediately via `pnpm.cmd lab stop fix-cw-r8`.
- **Attempt 2 Verdict:** **NOT RUN** (stopped during Attempt 1 spin loop).
- **Attempt 2 Decision Calls:** **`N/A` (Attempt 2 did not run)** (target: `0`).
- **Artifacts:**
  - Steps index: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcb6acw-20a9e027\steps\index.md`
  - Review: `not generated (stopped during Attempt 1 before completion/review synthesis)`
  - Flow chart (PNG): `not generated (no Flow was saved; flows.status = "draft", graph_nodes = 0 in isolated project.sqlite)`
  - Flow chart (SVG): `not generated (no Flow was saved; flows.status = "draft", graph_nodes = 0 in isolated project.sqlite)`
  - Watch status: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcb6acw-20a9e027\watch-status.json` (`steps: 135, loops: 7, loopDecisions: 5, alerts: 0`; launch alerts `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\fix-cw-r8-25412\watch-alerts.ndjson` stayed `0` bytes; run-local `watch-alerts.ndjson` not created)
  - Debug report: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxcb6acw-20a9e027.md`

---

## Mandatory Checklist Verification

| # | Check | Result | Observed Evidence |
| --- | --- | --- | --- |
| 1 | Oracle dataset accuracy (Eastmoor / Hollins Cross branches + numeric Gas Safe ID in exact page order) | **PASS in-loop at `0080–0091` (100% exact match), FAIL end-to-end (never saved/delivered)** | Programmatic comparison of `0085-answer-unusable/result.json` `resultHolds.rowsInOrder` against `GAS_ENGINEER_RECORDS` (`expectations.ts:39-44`): exact match (`8/8` rows, exact `name`, `role`, `branch`, `gasSafeId`, exact page order). Correctly deduplicated Tomasz Wierzbicki, excluded `"Could this be you?"` (`Required`), excluded Ollie Pratchett & Megan Ashdown (`Registration pending`), excluded WaterSafe-only/no-ID staff, and extracted Stefan Novak's 2nd credential (`7012384`) over F-Gas cert (`31866`). However, the offline check loop prevented Flow save and final answer delivery. |
| 2 | Attempt 1 & Attempt 2 PASS with `0` Attempt 2 decision calls | **FAIL** | Attempt 1 stopped at step `0147` after 3 identical offline-playback failure cycles (`0092–0098`, `0115–0121`, `0137–0143`); Attempt 2 never ran. |
| 3 | Prompt cache hit % & `0` `>100k` calls | **PASS (`70.06%` cache hit, `0` `>100k`)** | Overall `1,436,709` hit / `2,050,702` input tokens (**`70.06%`**; decide **`74.12%`**, judge **`38.85%`**). Max single call: `0136-judge` at `58,596` input tokens (max decide: `0064-decide` at `43,852`). **`0` calls `>100k`**. |
| 4 | `0` legacy `tN` IDs & subtle issues audit | **PASS on `0` `tN` IDs; 8 defects identified** | Regex scan across all `147` step folders found **`0`** legacy `tN` handles (all refs used Core hash IDs: `napqs`, `nr4n6`, `niy3z`, `nhs2j`, `n47fo`, `nfkqn`, `nox2v`). Found 1 P0 compound blocker, 3 P1 defects, and 4 P2 defects (detailed below). |
| 5 | `flow.png` / `flow.svg` exist if a Flow was saved | **N/A (no Flow saved)** | Verified in isolated `project.sqlite`: `flows` holds 1 row with `status = "draft"`, `graph_nodes = 0`, `graph_edges = 0`. No saved Flow exists to chart. |

---

## Oracle Dataset Verification (At `0080–0091`)

`core.set_result_processing` (`0080`, revision `5`) set:
- `where`: `branch equals ["Eastmoor", "Hollins Cross"]` AND `gas_safe_id matches "^[0-9]+$"`
- `columns`: `["h3", "p_1", "branch", "gas_safe_id"]` (auto-mapped to `name`, `role`, `branch`, `gasSafeId`)

Resulting `rowsInOrder` (`0085` / `0091`) vs `GAS_ENGINEER_RECORDS` (`expectations.ts`):

| # | `name` | `role` | `branch` | `gasSafeId` | Oracle Match |
| ---: | --- | --- | --- | --- | --- |
| 1 | `Tomasz Wierzbicki` | `Technical Director` | `Eastmoor` | `3170942` | EXACT |
| 2 | `Priya Anand` | `Senior Heating Engineer` | `Eastmoor` | `4518203` | EXACT |
| 3 | `James Whitlock` | `Heating Engineer` | `Eastmoor` | `6092315` | EXACT |
| 4 | `Grace Lindqvist` | `Heating Engineer` | `Eastmoor` | `5870034` | EXACT |
| 5 | `Owen Castellane` | `Senior Heating Engineer` | `Hollins Cross` | `2750618` | EXACT |
| 6 | `Farah Qureshi` | `Heating Engineer` | `Hollins Cross` | `6634907` | EXACT |
| 7 | `Ruth Abernethy` | `Heating Engineer` | `Hollins Cross` | `4097755` | EXACT |
| 8 | `Stefan Novak` | `Heat Pump & Heating Engineer` | `Hollins Cross` | `7012384` | EXACT |

---

## Root-Cause Diagnosis

### 1. [P0] Offline Verification Spin Loop (`0092–0098`, `0115–0121`, `0137–0143`) — Draft Pruning Mismatch + `walker.ts` `offRecording` Cascade + `unchanged-refusal.ts` Infinite Re-run

#### A. Why the drafted Flow failed offline replay immediately after `0091-judge` passed
Tracing `core.flow_draft` (`0100-decide/request.json` block 12), `client_gateway_trace_events` in `project.sqlite`, `compose.ts:88-91`, `orphaned-dismiss.ts:18-57`, `dead-end.ts:16-48`, and `walker.ts:194, 247-279`:
1. **Live exploration trace (`client_gateway_trace_events`):**
   - `#2` (Step 1, `initial.core.run_node`): `web-automation.navigate("http://127.0.0.1:60325/scenarios/company-website/")` -> `#18` home page with consent modal (`0:93` `napqs` uncovered).
   - `#20` (Step 2, `0004`): `click("0:93")` -> `#22` **FAILED** (`did_not_work`) because the timed chat widget popped up mid-click (`covering: 3 layers`, `0:93` now `covered: true, coveredBy: "0:97"`).
   - `#24` (Step 3, `0006`): `click("0:99")` ("×" on chat) -> `#26` **SUCCEEDED** (restored consent-only home view).
   - `#32` (Step 4, `0008`): `click("0:8")` ("Our team") -> `#33` **FAILED** (consent covering).
   - `#35` (Step 6, `0022`): `click("0:93")` ("Reject non-essential") -> `#37` **SUCCEEDED** (dismissed consent).
   - `#43` (Step 7, `0024`): `click("0:8")` ("Our team") -> `#45` **FAILED** (timed Newsletter modal popped up).
   - `#47` (Step 8, `0026`): `click("0:107")` ("No thanks") -> `#48` **SUCCEEDED** (dismissed newsletter).
   - `#50` (Step 9, `0030`): `navigate("/scenarios/company-website/team")` -> **SUCCEEDED**.
   - `#74` (Step 10, `0032`): `read_list("0:150")` (`n47fo`) -> **SUCCEEDED**.
2. **Draft composition (`compose.ts:88-91`):**
   - `orphaned-dismiss.ts:18-57` pruned Step 3 (`click ×` chat) and Step 8 (`click No thanks` newsletter) as `out: "dead_end"` because each followed a `did_not_work` click that transitioned the state.
   - **Step 1 (`initial.core.run_node`: `navigate("/scenarios/company-website/")`) was ALSO marked `inResult: false, out: "dead_end"`!**
   - Consequently, the compiled Flow draft started directly at **`main.s1` = Step 6 (`web-automation.click(target: napqs)` "Reject non-essential")**, wrapped as a one-time layer branch merging at `main.s2` (`builtin.control.merge`), followed by `main.s3` = Step 9 (`navigate /team`) and `main.s4` = Step 10 (`read_list n47fo`).
3. **Offline replay cascade (`0092–0098`):**
   - **`0092` (`main.s1`, `click napqs`):** In the recording, `#2` (`navigate`) was dropped from the Flow while `#20` (`click 0:93` failed) and `#35` (`click 0:93` succeeded after `#24` `click 0:99`) were recorded on post-navigate views. Running `main.s1` first against the recording's initial pre-navigation/mismatched state failed `this.fits(command, entry)` (`answer-fits.ts:26-34`), hitting `walker.ts:265` -> `this.leave("argument_mismatch", ...)` which set **`this.offRecording = true`**.
   - **`0093` (`main.s2`, `builtin.control.merge`):** Because `main.s1` was a layer-dismissal branch, execution merged and continued into `main.s3` despite `this.offRecording = true`.
   - **`0094` (`main.s3`, `navigate /team`):** `walker.ts:194` saw `this.offRecording === true` and returned `gap("after_unrecorded_act")` without advancing `this.node` or updating the offline view to `/team` (note: `0094-flow/meta.json` misleadingly logged `status: "succeeded"` while `offlineCheck` recorded `status: "failed", why: "after_unrecorded_act"`).
   - **`0095–0098` (`main.s4`, `read_list n47fo`):** Because the offline view never moved to `/team`, `n47fo` did not exist in the current offline view, causing 4x retry failures (`environment.target_not_found`, `missing_transition at parameters.list`).

#### B. Why the run got trapped in 3 identical non-progressing cycles (`0092–0147`)
1. When `0092–0098` failed, Haiku received `offlineCheck` telling it to `amend_draft` to drop/fix Step 6, but Haiku never called `amend_draft`; instead it re-read `n47fo` (`0107`, `0124`, `0146`) and called `complete`.
2. `unchanged-refusal.ts:25-61` refused `complete` (`0109`, `0112`, `0128`, `0133`: `answer_first.offline_failed_unchanged`, `draftRevision: 1 -> 1`).
3. **Escalation loop bug:**
   - In Cycle 1 (`0113–0114`), hitting `change_approach near_repeat x3` on `offline_failed_unchanged` **still re-ran the exact same unchanged draft in the offline engine (`0115–0121`)**!
   - In Cycle 2 (`0134–0136`), calling `core.loop_decision(finish_with_best)` hit `unchanged-refusal.ts:25` (`if (finishWithBest === true) return undefined;`), which bypassed the unchanged-draft guard, burned a 4th `$0.005594` judge (`0136`), and **still re-ran the exact same unchanged draft in the offline engine (`0137–0143`) for a 3rd identical failure cycle**!

---

### 2. [P1] False-Negative Judge at `0084` (`answersRequest: "no"` with `defects: []`) & Contradictory Judge at `0136`

- **`0084-judge` (`$0.004470`, `58,296` input tokens):** On the exact 8-row oracle dataset (`0085` `resultHolds.rowsInOrder`), Haiku judge emitted `defects: []`, `explorationNeeded: false`, `patchNeeded: false`, `answerRecords: { asked: true, siteShows: 8 }`, and summary *"The eight kept rows match the request's Eastmoor and Hollins Cross filter with a numeric Gas Safe ID; the result appears to answer the request as asked"* — yet set **`answersRequest: "no"`**. Core refused (`0085 answer_first.judged_no`), forcing 6 extra steps (`0086–0091`) and another `$0.004130` judge (`0091`) that returned `answersRequest: "yes"` on the identical 8 rows.
- **`0136-judge` (`$0.005594`, `58,596` input tokens):** After Cycle 2's `finish_with_best`, the judge contradicted itself in `observed` (*"Tomasz Wierzbicki ... was not reported in the Eastmoor kept rows, which in fact contain him"*) and hallucinated a defect `{ row: "Could this be you?" }` even though `Could this be you?` was already filtered out by `gas_safe_id matches "^[0-9]+$"` and `observed` listed the 8 valid rows.

---

### 3. [P1] False `llm_evidence_loop.repeat_refused` After Mid-Action Overlay Dismissal (`0009–0019` & `0027–0028`)

- **Incident 1 (`0004 -> 0006 -> 0009–0019`):** Step 2 (`0004`, `click napqs`) failed because a timed chat widget popped up mid-click (`covering: 3 layers`). Step 3 (`0006`, `click nr4n6`) closed the chat widget, restoring the consent-only view (`covering: 1 layer`) — whose digest matched the pre-`0004` view (`0002`). When Haiku retried `click napqs` at `0009`, Core refused it **4 consecutive times (`0010`, `0014`, `0016`, `0018`)** as `repeat_refused (sameAsCall: "step2.dismiss.consent", then.outcome: "failed")`. Only after `0019 change_approach near_repeat x4` reset the round (`0020`) did the exact same `click napqs` (`0022`) run and **succeed immediately**.
- **Incident 2 (`0024 -> 0026 -> 0027–0028`):** Step 7 (`0024`, `click niy3z` "Our team") failed because the timed Newsletter modal popped up mid-click. Step 8 (`0026`, `click nhs2j` "No thanks") dismissed the newsletter, restoring the clean home view digest. Haiku retried `click niy3z` (`0027`), and Core immediately refused it (`0028 repeat_refused`, `sameAsCall: "step6.open.team"`), forcing Haiku to use `web-automation.navigate("/team")` (`0030`) instead.
- **Root cause:** `repeat_check` keys failed calls on `(toolId, input, beforeViewDigest)` without checking whether the prior failure left a *different* `afterViewDigest` (an unexpected mid-action overlay) that was subsequently cleared. Wasted **11 steps and 6 LLM calls** (`$0.0049`).

---

### 4. [P1] `core.set_result_processing` 8-Step No-Op Spiral (`0047–0066`)

- At `0045`, Haiku already had all 8 exact rows in prose, but submitted `process: {}` (`0046` refused `answer_first.processing_binding_missing`).
- At `0047–0048`, Haiku set `where: [branch, gas_safe_id present]` + `columns: ["h3","p_1","branch","gas_safe_id"]` and got `ok: true, changed: true` with `columns: "name is h3, role is p_1, branch is branch, gasSafeId is gas_safe_id"`.
- However, `0046`/`0052` asked to *"Bind the written references to actual retained fields"* while `0048`/`0054` echoed `set.declaration.bindings: { "branch": "branch", "gas_safe_id": "gas_safe_id", "h3": "h3", "p_1": "p_1" }`. Misreading this as unbound aliases, Haiku tried an invalid `"bindings"` key (`0051–0052`), then re-sent the exact same already-active `process` **5 more times** (`0053`, `0055`, `0060`, `0062`, `0064` -> `changed: false` x4 -> `0065 repeat_refused` -> `0066 change_approach`), wasting **9 LLM calls** (`~$0.013`).

---

### 5. [P2] Additional Subtle Defects Observed

1. **`0081-decide` (`$0.001740`): `llm.provider_output_invalid` (`tool_call_check_only`):** Haiku invoked the judge-only tool `core_check_answer` during a `decide` turn (`provider.ts:280`) because `core_check_answer` stays in the cached tool schema for continuation sharing. Core refused cleanly (`0082`) and Haiku recovered at `0083`.
2. **`0100–0105` (`$0.004010`): Stale `rowsKept.handles` in `core.attempt_note.1`:** After the `0099` round reset, `core.attempt_note.1` still advertised `rowsKept: { handles: ["rows-1","rows-2","rows-3","rows-4"] }`, causing 3 consecutive `core.show_more.unknown_rows` errors (`"Valid row handles: none"`) when Haiku queried `rows-4`, `rows-1`, and `rows-2`.
3. **`0038` & `0071`: `web-automation.next_page.no_effect` stalled `~20 s` each (`20,658 ms` and `19,759 ms`):** Even with `[nydgx] "That is everyone."` visible and no pagination/show-more control on the filtered branch views, `next_page` ran 4 retries across `~20 s` each (`40.4 s` wasted).
4. **Watchdog `alerts: 0` on 147-step spin loop:** `watch-status.json` recorded `steps: 135, loops: 7, loopDecisions: 5, alerts: 0` and `watch-alerts.ndjson` stayed `0` bytes across 3 identical offline-playback failure cycles (`0092–0098`, `0115–0121`, `0137–0143`).

---

## Phase-by-Phase Step Accounting & Cost Breakdown

| Phase | Steps | LLM Calls | Cost (USD) | Key Events |
| --- | --- | ---: | ---: | --- |
| Chat intake & initial nav | `0001–0002` | `1` chat | `$0.000661` | `flow.createHere`, `navigate` to Kestrel Lane home (`2,045 ms`, consent modal shown) |
| Overlay battle + false `repeat_refused` | `0003–0030` | `12` decide | `$0.013431` | `0004` chat popped mid-click -> `0006` closed chat -> `0009–0019` 4x false `repeat_refused` on `napqs` -> `0022` `napqs` succeeded -> `0024` newsletter popped -> `0026` closed -> `0028` false `repeat_refused` on `niy3z` -> `0030` `navigate /team` |
| Branch filtering & list reads | `0031–0046` | `8` decide | `$0.009966` | Read Everyone (`0032`), clicked Eastmoor (`0034`), read Eastmoor (`0036`), 20.7s `next_page.no_effect` (`0038`), clicked Hollins Cross (`0040`), read Hollins Cross (`0042`), `show_more` (`0044`), `0045 complete` (`process: {}`) -> `0046` refused `processing_binding_missing` |
| `set_result_processing` 8-step spiral + re-read | `0047–0072` | `13` decide | `$0.017918` | `0048` set processing (`11` rows incl. placeholders), `0051–0066` 7x redundant/invalid processing calls, `0069` re-read `n47fo`, `0071` 19.8s `next_page.no_effect`, `0072 complete` |
| Judge #1 -> fix numeric regex -> Judge #2/#3 | `0073–0091` | `7` decide + `3` judge | `$0.025587` | `0073` judge caught `"Could this be you?"` & `"Registration pending"` -> `0080` set `gas_safe_id matches "^[0-9]+$"` (**exact 8/8 oracle match!**) -> `0081` `tool_call_check_only` -> `0084` false-negative judge (`no` with `defects: []`) -> `0091` judge **PASS (`yes`)** |
| Offline Cycle 1 + stale `rows-*` + `offline_failed_unchanged` | `0092–0114` | `7` decide | `$0.010026` | `0092` `click napqs` `argument_mismatch` -> `0094` `navigate` `after_unrecorded_act` -> `0095–0098` 4x `read_list` `target_not_found`; `0100–0105` 3x `unknown_rows`; `0108–0114` 3x `complete` refused `offline_failed_unchanged` |
| Offline Cycle 2 + `finish_with_best` + Judge #4 | `0115–0136` | `6` decide + `1` judge | `$0.014864` | `0115–0121` identical offline fail; `0124` re-read `n47fo`; `0128`/`0133` `offline_failed_unchanged`; `0135` `finish_with_best` -> `0136` hallucinated judge (`no`) |
| Offline Cycle 3 -> STOPPED | `0137–0147` | `1` decide (+1 in-flight) | `$0.002174` | `0137–0143` 3rd identical offline fail; `0146` re-read `n47fo`; stopped cleanly at `0147-decide` via `pnpm.cmd lab stop fix-cw-r8` |
| **Total** | **147 folders (146 complete)** | **59 complete (`1` chat, `54` decide, `4` judge)** | **`$0.094627`** | **STOPPED in Attempt 1 (`70.06%` cache hit, `0` `>100k`, `0` legacy `tN`)** |

### Commands Run
- `$env:FLUXIQ_LAB_INSTANCE='fix-cw-r8'; pnpm.cmd lab attempt company-website --task company-website-gas-engineers --live-llm --llm-provider anthropic --llm-model claude-haiku-5-5 --llm-max-cost-usd 0.25 --attempts 2` -> launched `run-mxcb6acw-20a9e027` (`launch-mxcb5dur-6db9de98`, pid `25412`), solved oracle dataset at `0080–0091`, then spun in 3 identical offline-playback failure cycles (`0092–0143`).
- `pnpm.cmd lab stop fix-cw-r8` -> cleanly stopped `launch-mxcb5dur-6db9de98` (pid `25412`) and its process tree (`exit 0`).

---

## Recommended Root-Cause Fixes

1. **Core Draft Composition & Offline Replay (`compose.ts` / `dead-end.ts` / `walker.ts`):**
   - Never prune the initial `web-automation.navigate` (Step 1) as `dead_end` when a kept step depends on the page it opened, and ensure `orphaned-dismiss.ts` + `walker.ts` stay aligned: when an optional/interruption click (`main.s1`, `napqs`) fails `argument_mismatch` on a recording whose branch was pruned, either (a) preserve the recording's entry state alignment (keep Step 1 `navigate`), or (b) do not taint `walker.ts` `this.offRecording = true` when an optional interruption branch (`builtin.control.merge`) fails, so an absolute `web-automation.navigate` (`main.s3`) still transitions cleanly to `/team`.
2. **Core Offline-Failure Loop Breaker (`unchanged-refusal.ts` & round escalation):**
   - Never re-run the offline engine on an identical unchanged `draftSignature` after `change_approach` or `finish_with_best` — if `draftSignature === offlineFailedDraft.signature`, require a real `amend_draft` / recording replacement or terminate/escalate instead of re-executing the identical failing offline replay indefinitely.
   - When resetting a round (`0099`), clear stale `rowsKept.handles` from `core.attempt_note` so the model does not issue doomed `core.show_more` calls on purged `rows-1..rows-4` handles.
3. **Core Judge Consistency (`0084`):**
   - Enforce structural consistency on judge output (or reject/normalize `answersRequest: "no"` when `defects.length === 0 && explorationNeeded === false && patchNeeded === false` and `answerRecords.siteShows === keptRows`).
4. **Core Repeat Check (`repeat_check`):**
   - Do not refuse a retry of a previously failed click on the same `beforeViewDigest` when the prior failure produced a *different* `afterViewDigest` (e.g., a timed chat/newsletter overlay appeared mid-click) and an intervening step dismissed that overlay.
5. **Core Result Processing Feedback (`set_result_processing`):**
   - Display requested output column mappings explicitly in `set.declaration.bindings` (e.g., `name <- h3, role <- p_1, gasSafeId <- gas_safe_id`) so models do not think column aliases failed to bind and loop 8x on no-op declarations.
6. **Lab Watchdog:**
   - Emit an immediate watch alert on `>= 2` identical offline-playback failure cycles (`resultCode: "argument_mismatch"` / `"environment.target_not_found"` on the same `nodeId`s with unchanged draft revision).
