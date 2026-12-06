# Live Real-Site Lab Debug Report: `run-mxbjgnrz-3cde2f38`

- **Task**: `youtube-search-videos` (`https://www.youtube.com/`)
- **Instance**: `real-youtube` (`launch-mxbjg33w-f2471464`, pid `19968`)
- **Model / Cap**: `anthropic` / `claude-haiku-5-5`, `--llm-max-cost-usd 0.25`, `--attempts 2`
- **Verdict**: **FAIL — Stopped early during Attempt 1 (`explore`, step 29)** via `pnpm.cmd lab stop real-youtube` due to an unrecoverable identical `complete -> refused/judge` loop (5 consecutive failed `complete` attempts across steps 17–28 with zero DOM actions, launching a 3rd `$0.036` judge call at step 29).
- **CAPTCHA / Anti-bot**: None encountered. YouTube homepage and search results loaded cleanly (`https://www.youtube.com/results?search_query=TypeScript+tutorial`).
- **API / Balance Errors**: None encountered (`HTTP 200` on all 16 completed LLM calls).
- **Total Billed Cost (Settled Estimate)**: **`$0.135385`** across 16 completed LLM calls (`chat`: `$0.000604` [1 call], `decisions`: `$0.061713` [13 calls], `judge`: `$0.073068` [2 calls]), plus 1 in-flight judge call (`0029-judge`) aborted mid-flight before settlement (~`$0.036` avoided; >`$0.11` saved under `$0.25` cap).
- **Offline Simulation**: Not reached (halted during Attempt 1 exploration before Flow finalization).
- **Attempt 2 Replay Decision Calls**: Not reached (`0`; Attempt 1 did not complete).

## Artifacts & Exact Paths

- **Steps Index**: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-05\run-mxbjgnrz-3cde2f38\steps\index.md`
- **Run Directory (canonical)**: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-05\run-mxbjgnrz-3cde2f38`
- **Instance Attempt Directory**: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-youtube\attempts\run-mxbjgnrz-3cde2f38`
- **Watch Status**: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-05\run-mxbjgnrz-3cde2f38\watch-status.json` (`alerts: 0`, `loops: 0` — `watch-alerts.ndjson` was never created despite the 5-step completion loop)
- **`built-flow.json`**: Absent (run was stopped during Attempt 1 exploration before any Flow was built/saved).
- **`flow.png` / `flow.svg`**: Absent (`pnpm.cmd lab flow-chart` not applicable because no `built-flow.json` exists).

---

## Step-by-Step Timeline & Cost Breakdown

| Step | Kind | Duration | Input Tokens (Hit / Miss / Write) | Out | Cost (USD) | Summary |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| 0001 | chat | 1.3s | 4,195 (0 / 4,195 / 4,191) | 159 | `$0.000604` | `ok` |
| 0002 | tool (`browser-navigate`) | 18.7s | - | - | - | `web.action.succeeded` (`https://www.youtube.com/`) |
| 0003 | decide | 2.4s | 23,450 (12,304 / 11,146 / 9,052) | 245 | `$0.001586` | `dom-type` `"TypeScript tutorial"` into `t61` (`submit: true`) |
| 0004 | tool (`dom-type`) | **67.8s** | - | - | - | `web.action.succeeded` (landed on `/results?search_query=TypeScript+tutorial`) |
| 0005 | decide | 3.1s | 80,028 (21,356 / 58,672 / 25,632) | 247 | `$0.006845` | `dom-extract_list` on `t536` with invalid `recordOutput: "videos"` |
| 0006 | tool (`dom-extract_list`) | **38.9s** | - | - | - | `web.action.rejected.invalid_input` (`record_output.not_object`) |
| 0007 | decide | 3.1s | 84,428 (46,988 / 37,440 / 4,193) | 273 | `$0.004455` | `dom-extract_list` on `t536` (no `fields`) |
| 0008 | tool (`dom-extract_list`) | **82.4s** | - | - | - | `web.inspect.succeeded` (4 rows: 3 empty `{}`, 1 3 MB mega-row) |
| 0009 | decide | 3.0s | 90,870 (51,181 / 39,689 / 1,180) | 283 | `$0.004652` | `dom-extract_list` on `t536` with `fields` (`link_text_3`, `text_7`, ...) |
| 0010 | tool (`dom-extract_list`) | **67.5s** | - | - | - | `web.inspect.succeeded` (same 4 broken rows) |
| 0011 | decide | 3.6s | 92,367 (52,361 / 40,006 / 1,229) | 358 | `$0.004734` | `dom-scroll` with invalid `{scroll: "bottom"}` |
| 0012 | tool (`dom-scroll`) | **27.8s** | - | - | - | `web.action.rejected.invalid_input` (`web.scroll.key.invalid.scroll`) |
| 0013 | decide | 4.4s | 95,186 (53,590 / 41,596 / 2,667) | 498 | `$0.005011` | `dom-extract_list` on `t536` (`read.list.5`, mixed video 1 & 2 cols) |
| 0014 | tool (`dom-extract_list`) | **51.4s** | - | - | - | `web.inspect.succeeded` (same 4 broken rows) |
| 0015 | decide | 5.8s | 96,700 (56,257 / 40,443 / 1,227) | 673 | `$0.004974` | `dom-extract_list` on `t536` (`read.list.6`, identical fields + `recordOutput`) |
| 0016 | tool (`dom-extract_list`) | **52.0s** | - | - | - | `web.inspect.succeeded` (same 4 broken rows, collapsed onto step 14) |
| 0017 | decide | 8.2s | 98,391 (57,484 / 40,907 / 1,221) | 840 | `$0.005116` | `complete` #1 (`processing: {limit: 5, columns: [...]}`) |
| 0018 | judge | 8.5s | **122,387** (58,705 / **63,682** / 0) | 894 | **`$0.037011`** | `answersRequest: unknown` (only 1 of 5 stored rows populated) |
| 0019 | answer | 0ms | - | - | - | `refused answer_first.judged_unsure` |
| 0020 | decide | 4.1s | 98,526 (58,705 / 39,821 / 0) | 383 | `$0.004761` | `core.loop_decision` -> refused `core.loop_decision.not_requested` |
| 0021 | decide | 5.3s | 98,635 (58,705 / 39,930 / 109) | 898 | `$0.005032` | `complete` #2 (`processing: {process: null}`, words-only from view) |
| 0022 | answer | 0ms | - | - | - | `refused result_processing.invalid` (cannot erase data declaration) |
| 0023 | decide | 4.9s | 98,149 (58,814 / 39,335 / 0) | 648 | `$0.004846` | `complete` #3 (`processing: {limit: 5, columns: [...]}` — `sameAs: 8`) |
| 0024 | judge | 6.7s | **122,296** (58,814 / **63,482** / 0) | 550 | **`$0.036057`** | `answersRequest: unknown` (duplicate judge on unchanged evidence!) |
| 0025 | answer | 0ms | - | - | - | `refused answer_first.judged_unsure` |
| 0026 | decide | 5.0s | 98,860 (58,814 / 40,046 / 0) | 634 | `$0.004910` | `complete` #4 (`processing: {process: null}` — `sameAs: 10`) |
| 0027 | answer | 0ms | - | - | - | `refused result_processing.invalid` (`timesSent: 2`) |
| 0028 | decide | 4.3s | 98,711 (58,814 / 39,897 / 0) | 427 | `$0.004791` | `complete` #5 (`processing: {limit: 5, columns: [...]}`) |
| 0029 | judge | aborted | (in-flight `319KB` request) | - | aborted | Stopped mid-flight before 3rd `$0.036` judge call could settle |

---

## Root Causes & Defects Found

### 1. Primary Root Cause: `LIST` / `dom-extract_list` Detects YouTube's Outer Section Wrapper (`t536`) Instead of Video Cards (Steps 4, 8, 10, 14, 16)
- On `https://www.youtube.com/results?search_query=TypeScript+tutorial`, the view published **only one** `LIST` marker (`0004/page.txt:75`):
  `LIST t536: 5 of 5 captured records shown (records 1-5).`
- `t536` is YouTube's outer `<ytd-section-list-renderer> > #contents` container (whose direct children are `<ytd-item-section-renderer>` sections + empty/continuation wrappers), **not** the inner `#contents` container holding individual `<ytd-video-renderer>` cards.
- Consequently, every `web.output.dom-extract_list` call on `t536` (`steps 8, 10, 14, 16`) returned `recordCount: 4` with:
  - `row[0]`: all 64 columns `null` (`{}`)
  - `row[1]`: all 64 columns `null` (`{}`)
  - `row[2]`: **a single 2,989,865-byte (~3.0 MB, 49 chunks) mega-row** containing multiple organic videos flattened side-by-side across 64 numbered columns (`url`..`url_8`, `text`..`text_26`, `link_text`..`link_text_15`, `link_aria-label`..`link_aria-label_3`) — Video 1 (*TypeScript Tutorial for Beginners*, Programming with Mosh, 2.3M, 4y ago, 1:04:28), Video 2 (*TypeScript Crash Course 2027*, Traversy Media, 78K, 12d ago, 21:56), Video 3 (*TypeScript in 100 Seconds*, Fireship, 2:25), etc.
  - `row[3]`: all 64 columns `null` (`{}`)
- Because all videos were flattened into `row[2]`, Haiku's column mapping in steps 13–16 cross-contaminated Video 1 and Video 2 into one corrupt row (`title: "TypeScript Tutorial for Beginners"`, `channel: "Traversy Media"`, `views: "78K"`, `duration: "TypeScript Tutorial for Beginners 1 hour, 4 minutes"`), while rows 0, 1, and 3 remained completely empty.
- Meanwhile, the visible page view itself (`0004/page.txt`, `0028/request.txt`) rendered all 5 organic videos cleanly, and Haiku extracted all 5 real videos accurately in its prose answer text at steps 17, 21, 23, and 26 — but no valid `LIST` handle existed at the video-card level for `dom-extract_list` to extract them as 5 separate rows.

### 2. Core Defect: Repeat-Completion Guard Bypassed by Alternating `processing`, Triggering Infinite `$0.036` Re-Judges (Steps 17–29)
- System prompt contract (`0023-decide/request.txt:27`): *"Your completion is checked once against what the person asked. If it is refused, the reason says what is missing: go and get it, because completing again on the same evidence is refused without being checked."*
- In practice, Haiku oscillated between:
  - `processing: {limit: 5, columns: [title, channel, views, duration]}` (steps 17, 23, 28), and
  - `processing: {process: null}` (steps 21, 26 — refused synchronously with `result_processing.invalid` because action-only N/A cannot erase an existing data declaration).
- Even though `core.evidence_history` explicitly recorded iteration 11 (step 23) as `sameAs: 8` (identical draft and unchanged evidence to step 17), Core **still executed a full second judge call at step 24 (`$0.036057`)** and **launched a third judge call at step 29** after step 28!
- Compounding this:
  - `core.no_progress.12` (`0028-decide/request.txt:95`) ended with *"Do something you have not done, or complete."*, which nudged Haiku right back into calling `complete` at step 28.
  - At step 20, Haiku tried to recover by calling `core.loop_decision`, which Core rejected as `core.loop_decision.not_requested`.
  - At step 26, Haiku falsely claimed `"I'm at the last decision"` even though `core.budget` still reported `decisionsLeft: 9`.

### 3. Cost Defect: 5x Pricing Cliff on Judge Calls (`>100K` Input Tokens) + Uncached 40K-Token Payload Bloat (Steps 5–29)
- Every decide call from step 5 onward carried `80,028–98,860` input tokens with `37K–41K` **uncached** tokens per step because:
  1. `block[4]` (`core.route_state.2`, `59,377` chars) dumped every YouTube video card's full expanded chapter-list button text into `state.page.controls`.
  2. `block[11]` (`core.current_view`, `89,872` chars) sat **after** the final `cache_control: ephemeral` breakpoint (`block[10]`), so it missed cache on every single turn (`~$0.0045–$0.0051` per decide call).
- On `0018-judge` and `0024-judge` (`continuation: continues_the_decider`), Core appended a `57,278`-char `loop_verification` block (`context.resultSummary` = `47,929` chars, of which `resultSummary.trail` alone = `29,925` chars), pushing total input tokens from `98,391` to **`122,387`** (`63,682` cache miss).
- That pushed the `claude-haiku-5-5` calls over the 100K long-context/tier pricing threshold, jumping the billed rate **5x** — from `$0.10/M` input (`$0.01/M` cache-hit, `$0.50/M` output) on decide calls (`$0.005116` at step 17) to **`$0.50/M` input (`$0.05/M` cache-hit, `$2.50/M` output)** on judge calls (`$0.037011` at step 18, `$0.036057` at step 24).
- Just **2 judge calls (`$0.073068`) accounted for 54.0%** of the entire run's settled cost (`$0.135385`).

### 4. Core Result-Accounting Defect: Duplicate Unplaced Reads Concatenated Into a Fake 5-Row Result (Steps 8, 14, 16, 18)
- In `0018-judge` (`context.resultSummary.resultEvidence.processing`), `read.list.5` (4 broken rows) and `read.list.6` (4 identical broken rows) were combined into `collected: 8`, deduplicated by only `repeats: 1` (collapsing the single non-empty mega-row while keeping all 6 empty `{}` rows!), and cut by `limit: 5` (`cut: 2`) -> `kept: 5`.
- The resulting `result` dataset's `sampleRows` (`0018-judge/request.json`) was:
  `[{}, {}, {"title": "TypeScript Tutorial for Beginners", "channel": "Traversy Media", "views": "78K", "duration": "TypeScript Tutorial for Beginners 1 hour, 4 minutes"}, {}, {}]`.
- Reporting `totalRecordCount: 5` to Haiku in `core.result` misled it into believing it had captured 5 records.

### 5. Severe Latency & Redundant Snapshots on YouTube, Including on `invalid_input` Rejections (Steps 4, 6, 8, 10, 12, 14, 16)
- Eight tool calls consumed **406.6 seconds (6m 47s)** of wall time:
  - **Step 4 (`dom-type`)**: `67.8s` (`look.after` `37.2s`, `press.settle` `21.4s`). YouTube search pages expose perpetual `LOADING busy spinner "loading" spinner ...` nodes (`0004/page.txt:5`), likely stalling settle waits.
  - **Step 6 (`dom-extract_list`, rejected `invalid_input`)**: **`38.9s`** with **3 full `send.capture_snapshot` calls** (`11.4s`, `4.8s`, `19.3s`) solely to reject `recordOutput: "videos"` (`record_output.not_object`) — a pure schema error that should fail in `<1ms` before touching the browser!
  - **Step 8 (`dom-extract_list`)**: **`82.4s`** (4 `send.capture_snapshot` calls totaling `40.0s` + `send.extract_list` `35.3s` / `page.extract_list` `27.9s` serializing the 3 MB mega-row).
  - **Step 12 (`dom-scroll`, rejected `invalid_input`)**: **`27.8s`** (`look.before` snapshot `5.6s`, `send.scroll` `8.9s` even though `page.scroll` rejected in `3ms`, plus post-failure snapshot `10.3s`).
  - **Steps 10, 14, 16 (`dom-extract_list`)**: `67.5s`, `51.4s`, `52.0s`.

### 6. Lab Watcher Blind Spot (`watch-status.json` / `watch-alerts.ndjson`)
- Through step 28 (`5` consecutive refused `complete` attempts, `7` `decisionsWithoutAct`, `2` identical judge calls costing `$0.073`, and a 3rd judge call launched at step 29), `watch-status.json` remained at `loops: 0, loopDecisions: 0, alerts: 0` and never emitted any alert to `watch-alerts.ndjson`. The live watcher does not flag zero-act completion-refusal oscillation loops.

### 7. Minor Model/Schema Friction (Steps 5–6, 11–12)
- Step 5->6: Haiku passed `"recordOutput": "videos"` (string) instead of an object.
- Step 11->12: Haiku passed `{"scroll": "bottom"}` to `web.output.dom-scroll` without calling `core.describe_nodes`; `nodeCatalog` only summarizes `web.output.dom-scroll(target?, timeoutMs?, x?, y?, smooth?, scroll?, expectedState?)` without indicating `scroll` is an object `{mode, x, y, maxScrolls}`.
