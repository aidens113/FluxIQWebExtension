# Debug Audit: `run-mxcbdv0k-04c4e41e` (`youtube-search-videos`, Wave 8)

## Run Summary

- **Run ID:** `run-mxcbdv0k-04c4e41e`
- **Instance:** `real-yt-r8` (pid `3248`, entry pid `21840`)
- **Task:** `real-site/youtube-search-videos` (`packages/test-runner/real-site-tasks/youtube-search-videos.json`)
- **Model / Provider:** `anthropic` / `claude-haiku-5-5` (`--llm-max-cost-usd 0.25 --attempts 2`)
- **Total Settled Cost:** `$0.028943` (`$0.02894258`) across `8` completed LLM calls (`1` chat `$0.000560`, `5` decide `$0.013564`, `2` judge `$0.014818`).
- **Attempt 1 Verdict:** **PASS (Functional) / LATENCY WARNING** — `achieved` via `explore` (`89.9 s`, `$0.021620`, `7` LLM calls: `1` chat + `5` decide + `1` judge; `attempt.json` reports `modelCalls: 6` excluding chat). Saved 3-node Flow `flow.22207067-923f-47cb-a2db-c709cb28ed58`. Clean offline proof (`0013`–`0015` all succeeded, `Checked offline: passed (1 passed, 0 failed, 0 not covered)`, `0` `missing_artifact`). Extracted 19 organic videos (skipped JetBrains Sponsored ad) and rendered the first 5 with title, channel, views/age, and URL. **However, `0006` `web-automation.read_list` took `30,359 ms` (`>5s` target missed!) despite `styleMemo` being compiled in.**
- **Attempt 2 Verdict:** **PASS (Functional) / LATENCY WARNING** — `achieved` via `run_flow` (`57.5 s`, `$0.007323`, **`0` decision calls**, `0` chat calls, `1` judge call triggered by `flow_not_proven` by design on the first whole live replay). Continuation `held: true` (`refused: []`). Skipped Google Antigravity Sponsored ad and returned 5 live organic videos (Fireship & Traversy Media swapped positions between attempts, proving live extraction). **However, `0018` `flow-web-automation.read_list` still took `21,039 ms` (`dispatch: 20,809 ms`, `>5s` target missed!).**
- **Attempt 2 Decision Calls:** **`0`** (target: `0`).
- **Cache Hit %:** **`38.57%` overall** (`144,693` hit / `375,186` input tokens; Attempt 1: **`46.02%`** `141,200 / 306,837`; Attempt 2: **`5.11%`** `3,493 / 68,349`). Max single call: `68,892` tokens (`0012-judge`) — **`0` calls `>100k`**.
- **Artifacts:**
  - Steps index: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcbdv0k-04c4e41e\steps\index.md`
  - Review: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r8\attempts\run-mxcbdv0k-04c4e41e\review.md`
  - Flow chart Attempt 1 (PNG): `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r8\attempts\run-mxcbdv0k-04c4e41e\attempt-1\flow.png`
  - Flow chart Attempt 1 (SVG): `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r8\attempts\run-mxcbdv0k-04c4e41e\attempt-1\flow.svg`
  - Flow chart Attempt 2 (PNG): `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r8\attempts\run-mxcbdv0k-04c4e41e\attempt-2\flow.png`
  - Flow chart Attempt 2 (SVG): `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r8\attempts\run-mxcbdv0k-04c4e41e\attempt-2\flow.svg`
  - Answer screenshots: `attempt-1\answer-turn.jpg` & `attempt-2\answer-turn.jpg` (both visually verified)
  - Watch alerts: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\real-yt-r8-3248\watch-alerts.ndjson` (`0` alerts) and `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcbdv0k-04c4e41e\watch-status.json` (`finished: true, alerts: 0, loops: 0`)
  - Debug report: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxcbdv0k-04c4e41e.md`

---

## Mandatory Checklist Verification

| # | Check | Result | Observed Evidence |
| --- | --- | --- | --- |
| 1 | `read_list` finishes fast (`<5s`, zero 30s timeouts) extracting organic videos (`0` ads, with views) | **PARTIAL (Extraction & Zero-Timeout PASS / Latency FAIL)** | Zero timeouts: both `0006` (`web-automation.read_list.done`) and `0018` (`flow-web-automation.read_list`) succeeded, capturing 19 organic videos (`0` ads — skipped JetBrains ad on Attempt 1 and Google Antigravity ad on Attempt 2) and displaying the first 5 with title, channel, views/age (`2.3M · 4y ago`, `79K · 13d ago`, `1.2M · 6y ago`, `1.8M · 4y ago`, `356K · 2y ago`), and URL. **Latency FAILED `<5s` target:** `0006` took **`30,359 ms`** and `0018` took **`21,039 ms`** (`dispatch: 20,809 ms`) even though `styleMemo` was verified compiled into `.lab-instances\real-yt-r8\build\content\index.js` (`32` matches). |
| 2 | Attempt 1 & Attempt 2 PASS with `0` Attempt 2 decision calls & clean offline proof (`0` `missing_artifact`) | **PASS** | Attempt 1 (`explore`, `achieved`, `89.9 s`, `$0.021620`) saved 3-node Flow `flow.22207067-923f-47cb-a2db-c709cb28ed58` and passed offline proof cleanly (`0013` navigate `102 ms`, `0014` type `188 ms`, `0015` read_list `360 ms`; UI shows `Checked offline: passed (1 passed, 0 failed, 0 not covered)`; **`0` `missing_artifact` hits** across all 20 step folders). Attempt 2 (`run_flow`, `achieved`, `57.5 s`, `$0.007323`) executed with **`0` decision calls** (`0` chat calls, `1` judge call via `flow_not_proven` by design on first live replay) and continuation `held: true`. |
| 3 | Prompt cache hit % & `0` `>100k` calls | **PASS on `0` `>100k`; PARTIAL on cache hit (`38.57%`)** | Overall: `144,693 / 375,186` input tokens (**`38.57%`**; `230,493` miss, `89,954` write, `4,395` output across `8` calls). Attempt 1: **`46.02%`** (`141,200 / 306,837`; decide steps rose from `40.73%` to `67.59%`). Attempt 2: **`5.11%`** (`3,493 / 68,349`, single uncontinued judge call). Max single call: `0012-judge` at `68,892` input tokens (**`0` calls `>100k`**). |
| 4 | `0` legacy `tN` IDs & subtle issues audit | **PASS on `0` `tN` IDs; 6 subtle issues found** | `0` legacy `tN` handle hits across all 20 step folders (all targets used Core hash IDs: `n6skn`, `nowlv`, etc.). Six concrete issues documented below (`read_list` 21–30s latency, raw DOM-path column headers, `0010` `result_processing.invalid` wasted turn, low judge cache hit, omitted duration column, minor UI/telemetry noise). |
| 5 | `flow.png` / `flow.svg` exist for saved Flow | **PASS** | All four files (`attempt-1/flow.png`, `attempt-1/flow.svg`, `attempt-2/flow.png`, `attempt-2/flow.svg`) were generated automatically and visually verified. |

---

## Step-by-Step Timeline & Token/Cost Audit

| Step | Kind | Phase | Duration | Input | Cache Hit | Hit % | Cache Write | Output | Cost | Outcome / Notes |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `0001` | `chat` | `chat` | `1,785 ms` | `3,852` | `0` | `0.00%` | `3,848` | `158` | `$0.000560` | Parsed `flow.createHere` with `process: {limit: 5, columns: ["title","channel","views","duration"]}` |
| `0002` | `tool` | `explore` | `13,707 ms` | - | - | - | - | - | - | `web-automation.navigate` -> `https://www.youtube.com/` (`settled: true`, `859` view chars) |
| `0003` | `decide` | `explore` | `2,213 ms` | `19,891` | `11,619` | `58.41%` | `7,457` | `236` | `$0.001248` | Chose `web-automation.type` (`target: n6skn`, `"TypeScript tutorial"`, `submit: true`) |
| `0004` | `tool` | `explore` | `19,103 ms` | - | - | - | - | - | - | `web-automation.type.done` -> search results (`settled: true`, `32,260` view chars) |
| `0005` | `decide` | `explore` | `1,539 ms` | `41,764` | `19,076` | `45.68%` | `4,140` | `227` | `$0.002677` | Chose `web-automation.read_list` (`list: nowlv`) |
| `0006` | `tool` | `explore` | **`30,359 ms`** | - | - | - | - | - | - | `web-automation.read_list.done` (`19` captured, `44` columns, `0` ads, `settled: true`) — **>5s!** |
| `0007` | `decide` | `explore` | `2,193 ms` | `56,995` | `23,216` | `40.73%` | `13,380` | `421` | `$0.004155` | Chose `core.set_result_processing` (`limit: 5`, 4 raw DOM-path columns) |
| `0008` | `tool` | `explore` | `44 ms` | - | - | - | - | - | - | `result_processing.set` |
| `0009` | `decide` | `explore` | `2,897 ms` | `57,635` | `36,596` | `63.50%` | `2,478` | `601` | `$0.002832` | Called `complete` with `processing.process: null` (assuming `0008` stayed active) |
| `0010` | `answer` | `explore` | `0 ms` | - | - | - | - | - | - | **`refused result_processing.invalid`** (Action-only N/A cannot erase existing data declaration) |
| `0011` | `decide` | `explore` | `3,665 ms` | `57,808` | `39,074` | `67.59%` | `0` | `777` | `$0.002653` | Re-sent `complete` repeating the exact `{limit: 5, columns: [...]}` declaration |
| `0012` | `judge` | `judge` | `4,091 ms` | `68,892` | `11,619` | `16.87%` | `54,871` | `559` | `$0.007495` | `answersRequest: "yes"`, `defects: []` (`continuation.used: true`) |
| `0013` | `flow` | `flow` | `102 ms` | - | - | - | - | - | - | Offline proof node 1: `web-automation.navigate` succeeded (`dispatch: 63 ms`) |
| `0014` | `flow` | `flow` | `188 ms` | - | - | - | - | - | - | Offline proof node 2: `web-automation.type` succeeded (`dispatch: 168 ms`) |
| `0015` | `flow` | `flow` | `360 ms` | - | - | - | - | - | - | Offline proof node 3: `web-automation.read_list` succeeded (`dispatch: 337 ms`) |
| `0016` | `flow` | `flow` | `9,219 ms` | - | - | - | - | - | - | Attempt 2 live Flow node 1: `web-automation.navigate` succeeded (`dispatch: 9,004 ms`) |
| `0017` | `flow` | `flow` | `15,725 ms` | - | - | - | - | - | - | Attempt 2 live Flow node 2: `web-automation.type` succeeded (`dispatch: 15,634 ms`) |
| `0018` | `flow` | `flow` | **`21,039 ms`** | - | - | - | - | - | - | Attempt 2 live Flow node 3: `web-automation.read_list` succeeded (`dispatch: 20,809 ms`) — **>5s!** |
| `0019` | `note` | `note` | `0 ms` | - | - | - | - | - | - | `The saved Flow's replay was judged, because it deviated from the accepted run: flow_not_proven.` |
| `0020` | `judge` | `judge` | `6,928 ms` | `68,349` | `3,493` | `5.11%` | `3,780` | `1,416` | `$0.007323` | `answersRequest: "yes"`, `defects: []` (`continuation.used: false`, `no_decision_in_this_attempt`) |
| **TOTAL** | **8 LLM** | - | - | **`375,186`** | **`144,693`** | **`38.57%`** | **`89,954`** | **`4,395`** | **`$0.028943`** | **Both attempts `achieved`; `0` timeouts; `0` `missing_artifact`; `0` Attempt 2 decisions** |

---

## Findings & Root-Cause Analysis (Even on Functional PASS)

### 1. [P1] `web-automation.read_list` Still Takes `30.36 s` (Attempt 1) and `21.04 s` (Attempt 2) Despite `t1176` `styleMemo`
- **Observed:** `styleMemo` was confirmed compiled into `apps/extension/.lab-instances/real-yt-r8/build/content/index.js` (`32` matches), and the `t1176` fix eliminated the hard 30s timeout failure. However, live latency missed the `<5s` target by **4x–6x**:
  - Attempt 1 (`0006`): **`30,359 ms`** — only survived because Core's reconcile margin sits above `30,000 ms`.
  - Attempt 2 (`0018`): **`21,039 ms`**, of which **`20,809 ms` (98.9%)** was inside the extension's `dispatch` span (`host.before: 54 ms`, `host.after: 96 ms`).
- **Why the 193ms unit test (`read-list-perf-and-dl.test.ts`) did not predict real YouTube latency:**
  1. **44-column DOM fan-out on real YouTube cards (`19` items × `44` columns = `836` field reads):** Real `<ytd-video-renderer>` cards include nested chapter carousels, verified icons, tooltips, and multi-span `<yt-formatted-string>` descriptions, producing 44 inferred columns (vs. ~5 in the synthetic test).
  2. **Full `inferredListPlan` re-runs on every `read_list`, including saved Flow replay (`0018`):** Because `web-automation.read_list` passes only `{ list: <ref> }` (`apps/extension/src/content/actions/extract/list.ts:510-523`), Attempt 2 re-runs `directListProposal` + `inwardListProposal` + `childSeedCandidates` × `inferListFromElement` + whole-document `doc.querySelectorAll(itemSelector)` (`inferred-list.ts:130-190`) from scratch.
  3. **Full DOM hierarchy capture + chunked upload + action boundaries + page trace inside `dispatch`:** `list-reader.ts:447-460` runs `captureWebElementHierarchy` over all 19 live YouTube DOM subtrees and streams chunks to Core, `list.ts:125` streams all 19×44 logical rows, and `server-command-channel.ts:395,537,541` runs `captureActionBoundary("before")`, `captureActionBoundary("after")`, and `traceFor(...)` — none of which are exercised by the unit benchmark.
  4. **Concurrent Wave 8 CPU contention** likely accounts for the ~9s delta between Attempt 1 (`30.36 s`) and Attempt 2 (`21.04 s`), mirroring `navigate` (`13.7 s` -> `9.2 s`) and `type` (`19.1 s` -> `15.7 s`), but even at `21.04 s` without contention, `read_list` remains uncomfortably close to the 30s command timeout ceiling.

### 2. [P2] Raw Positional DOM-Path Column Headers Rendered in Chat Table & Flow Chart
- **Observed:** Both `attempt-1/answer-turn.json`, `attempt-2/answer-turn.json`, `review.md`, and `flow.png` render ugly structural DOM paths as user-visible column headers:
  - `1_text-wrapper_1_h3_title-and-badge_a_yt-simple-endpoint_yt-formatted-string`
  - `1_text-wrapper_2_ytd-channel-name_long-byline_yt-formatted-string_a_yt-simple-endpoint`
  - `1_text-wrapper_1_ytd-video-meta-block_1_2_all_lines`
  - `1_text-wrapper_1_h3_title-and-badge_a_yt-simple-endpoint_url`
- **Cause:** `0001-chat` cleanly understood the requested semantic columns (`["title", "channel", "views", "duration"]`), but `inferredListPlan` produces positional CSS-path keys and `result_processing.columns` only selects raw keys without mapping display labels (`as` / rename) for chat rendering.

### 3. [P2] `0010-answer-unusable` (`refused result_processing.invalid`) Wasted 1 Decide Turn (`$0.002653`, `3.7 s`)
- **Observed:** In `0007`/`0008`, the model explicitly called `core.set_result_processing` with `{ limit: 5, columns: [...] }` and received `result_processing.set`. On the very next turn (`0009`), it called `complete` with `processing: { process: null, why: "...already limited to those 5 by the declared processing." }`, which Core refused in `0010` (`result_processing.invalid`: *"Action-only N/A cannot erase an existing data declaration"*), forcing `0011` to repeat the identical `processing` object.
- **Cause:** Tool contract ambiguity between `core.set_result_processing` (already declared) and `complete.processing.process: null` (interpreted as "erase declaration / action-only N/A" rather than "keep already-declared processing").

### 4. [P2] `0019-note` (`flow_not_proven`) Is Expected By Design, But `0020-judge` Has Only `5.11%` Cache Reuse
- **Verified in Core (`packages/fluxiq/src/framework/automation-service/service/answer-first/completion/replay-stands.ts:12,67`):** `flow_not_proven` fires whenever `!record.saved.provenWhole`. Attempt 1 explored and proved offline (`0013`–`0015`), so Attempt 2 is the first whole live replay of `flow.22207067-923f-47cb-a2db-c709cb28ed58` and intentionally invokes the judge once (`0020-judge`, `$0.007323`) to mark `provenWhole = true` for Attempt 3+.
- **Cache inefficiency:** Because `0020-judge` had `continuation.used: false` (`reason: "no_decision_in_this_attempt"`), it hit only `3,493 / 68,349` tokens (`5.11%`) and `0012-judge` hit only `11,619 / 68,892` (`16.87%`) while writing `54,871` tokens that were never read again.

### 5. [P3] Video Duration Present in DOM / Model Prose, Omitted From Rendered Table
- Both attempts satisfied the task requirement ("views **or** duration if shown") via the `views · age` column (`2.3M · 4y ago`, etc.) and were rightly accepted by the judge. Note that duration *was* captured in the `aria-label` column (`"TypeScript Tutorial for Beginners 1 hour, 4 minutes"`) and cited in `0009` prose, but not included as a clean standalone column in the rendered table.

### 6. [P3] Minor Telemetry / UI / Build-Cache Observations
- **Network guard:** Blocked 1 destination (`a service worker the guard could not see to https://www.youtube.com`); caused no visible page breakage.
- **`entry.json` cost field:** Records `"costUsd": null` despite settled cost `$0.028943` recorded in `watch-status.json` and `live-guard`.
- **Attempt 2 offline-check copy:** `attempt-2/answer-turn.jpg` displays *"The offline check did not run: The offline engine had nothing to check in this run."* on a saved Flow replay whose offline check already passed during Attempt 1.
- **Shared build cache race:** `extension:build` failed to store its stamp (`EPERM: operation not permitted, rmdir ... AppData\Local\fluxiq-build-cache\v1\...`) due to concurrent Wave 8 workers.

---

## Live Verification Summary

- **Command:** `$env:FLUXIQ_LAB_INSTANCE='real-yt-r8'; pnpm.cmd lab real-attempt --task-file packages/test-runner/real-site-tasks/youtube-search-videos.json --live-llm --llm-provider anthropic --llm-model claude-haiku-5-5 --llm-max-cost-usd 0.25 --attempts 2` -> exited `0` (Duration: `15m35s` including `533.8 s` prelude/build-lock wait; Attempt 1 `89.9 s`, Attempt 2 `57.5 s`).
- **Not verified:** Did not run an Attempt 3 replay to confirm `0` judge calls once `provenWhole` is set, and did not profile sub-spans inside extension `dispatch` (`inferredListPlan` vs. `captureWebElementHierarchy` vs. `captureActionBoundary` vs. `traceFor`) because source files are read-only in this audit.
