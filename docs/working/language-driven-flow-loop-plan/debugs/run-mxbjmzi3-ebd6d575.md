# Live Real-Site Lab Diagnostic: `github-search-playwright` (`run-mxbjmzi3-ebd6d575`)

- **Run ID:** `run-mxbjmzi3-ebd6d575`
- **Task:** `packages/test-runner/real-site-tasks/github-search-playwright.json` (`https://github.com/`, read-only)
- **Model / Provider / Cap:** `claude-haiku-5-5` / `anthropic` / `$0.25` cap / `--attempts 2`
- **Instance:** `FLUXIQ_LAB_INSTANCE=real-github`
- **Lab Verdict:** `needs_review` (standard for real-site runs; automated harness never marks pass)
- **Reviewer Verdict:** **PASS** — both Attempt 1 (`explore`) and Attempt 2 (`run_flow`) achieved the task and satisfied all 3 expectations in `task.json` (5 live GitHub repository results for `'playwright'` with owner/repo name, description, and live star counts; read-only with 0 lasting acts; `microsoft/playwright` live star count incremented from `101917` in Attempt 1 to `101918` in Attempt 2).
- **Continuation Proof (Attempt 1 -> Attempt 2):** `held: true`, `refused: []`
- **Watch Alerts:** `0`

## Artifact Paths

- **Steps Index:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-05\run-mxbjmzi3-ebd6d575\steps\index.md`
- **Run Entry Metadata:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-05\run-mxbjmzi3-ebd6d575\entry.json`
- **Evidence Root:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-github\attempts\run-mxbjmzi3-ebd6d575`
- **Review Summary:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-github\attempts\run-mxbjmzi3-ebd6d575\review.md`
- **Attempt Metadata:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-github\attempts\run-mxbjmzi3-ebd6d575\attempt.json`
- **Built Flow (`built-flow.json`):** Not emitted by `real-attempt` (only `attempt.json` + per-attempt rendered flow charts are written; `.attempt-work/run-mxbjmzi3-ebd6d575` is cleaned up on teardown). Saved Flow ID: `flow.94ea1f3f-62b7-4f3d-880c-a445f43032df` (4 nodes: `NAVIGATE` -> `ACT: CLICK` -> `ACT: TYPE` [parameterized `"playwright"`] -> `READ * RESULT`).
- **Flow Charts (verified readable):**
  - Attempt 1 PNG: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-github\attempts\run-mxbjmzi3-ebd6d575\attempt-1\flow.png`
  - Attempt 1 SVG: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-github\attempts\run-mxbjmzi3-ebd6d575\attempt-1\flow.svg`
  - Attempt 2 PNG: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-github\attempts\run-mxbjmzi3-ebd6d575\attempt-2\flow.png`
  - Attempt 2 SVG: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-github\attempts\run-mxbjmzi3-ebd6d575\attempt-2\flow.svg`
- **Rendered Answer Evidence:**
  - Attempt 1: `...\attempt-1\answer-turn.jpg`, `...\attempt-1\answer-turn.json`
  - Attempt 2: `...\attempt-2\answer-turn.jpg`, `...\attempt-2\answer-turn.json`

## Cost, Call Counts, and Timing Summary

| Attempt | Path | Ended | Decision Calls | Chat Calls | Judge Calls | Total Billed Calls | Reported `modelCalls` | Billed USD | Cache Hit % | Wall Time |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | `explore` | `achieved` | 6 | 1 | 2 | 9 | 8 | `$0.024549` | 52% (`211,927 / 411,018`) | `137.7 s` (`137,715 ms`) |
| 2 | `run_flow` | `achieved` | **0** | 0 | 1 | 1 | 1 | `$0.004810` | 0% (`0 / 40,695`) | `126.8 s` (`126,801 ms`) |
| **Total** | - | - | **6** | **1** | **3** | **10** | **9** | **`$0.029359`** | - | **`264.5 s`** |

- Total billed USD is `$0.029358845` (`11.7%` of the `$0.25` cap; `buildsOverCeiling: 0`).
- **Attempt 2 Replay Decision-Call Count:** **0** decision calls (pure deterministic 4-node replay in Steps `0021`–`0024`; 1 standalone judge call in Step `0026` to prove the newly built Flow).

## Offline Simulation Results (Attempt 1)

- Steps `0017`–`0020` ran the 4-node drafted Flow through the offline engine against recorded responses:
  - `0017-flow-web.output.browser-navigate`: `succeeded` (`220 ms`)
  - `0018-flow-web.output.dom-click`: `succeeded` (`97 ms`)
  - `0019-flow-web.output.dom-type`: `succeeded` (`101 ms`)
  - `0020-flow-web.output.dom-extract_list`: `succeeded` (`231 ms`)
- **Result:** All 4/4 nodes passed offline simulation in `649 ms` total with 0 failures and 0 LLM calls.

## Live Output Verification (Both Attempts)

Both attempts returned the exact live top 5 repositories for `https://github.com/search?q=playwright&type=repositories` (`Found 5 of 5`, `acts: []`):

1. `microsoft/playwright` — `101917 stars` (Attempt 1) / `101918 stars` (Attempt 2)
2. `microsoft/playwright-mcp` — `40581 stars`
3. `oss-invisible/playwright` — `2609 stars` (site-truncated description with ellipsis preserved)
4. `microsoft/playwright-python` — `15157 stars`
5. `microsoft/playwright-cli` — `15667 stars`

---

## Defects, Root Causes, and Waste Identified

Even though the run passed functionally well within budget, step-level inspection exposed **7 concrete defects / sources of waste**:

### 1. Continuation Judge Schema Violation (`Steps 0014–0016` — Waste: `$0.004321`, `8,092 ms`)
- **Observed:** At Step `0014-judge`, Core asked the decider's conversation to call `core_check_answer` (`tool_choice: { type: auto, disable_parallel_tool_use: true }`). Haiku returned HTTP 200 with a `core_check_answer` tool call, but placed 7 `diagnosis` fields (`expected`, `observed`, `changed`, `stillAchievable`, `deterministicRecoveryPossible`, `explorationNeeded`, `patchNeeded`) at the **top level** of the tool input instead of nested inside `diagnosis`, and omitted top-level `summary`. Core rejected it as `llm.provider_output_invalid` (`0015-note`), forcing a retry at Step `0016-judge` (`$0.004183`, `4,815 ms`).
- **Root Cause:** In continuation mode (`0014-judge/request.txt`), the judge request relies on plain Anthropic tool calling **without** structured-output / strict schema enforcement (`strict: true` or `output_config.format.json_schema`), whereas standalone judge (`0026-judge/request.txt`) uses `output_config.format: { type: "json_schema", schema: ... }` and succeeded on the first try with valid nesting.
- **Impact:** `$0.004321` wasted (`14.7%` of total run cost) + `8.1 s` latency.

### 2. Undocumented `recordOutput` Parameter Shape + Pre-Validation Snapshots (`Steps 0007–0009` — Waste: `$0.004427` across failed + retry decide calls, `6,584 ms` tool time)
- **Observed:** At Step `0007-decide` (`$0.002127`), Haiku called `web.output.dom-extract_list` with `"recordOutput": "repositories"`. Step `0008-tool-core.run_node` rejected it with `web.action.rejected.invalid_input` (`detail.reason: "parameter_not_readable"`, `instead: ["record_output.invalid", "record_output.not_object"]`), forcing a retry at Step `0009-decide` (`$0.002300`).
- **Root Cause (two-part):**
  1. `flowBootstrap.nodeCatalog` describes `web.output.dom-extract_list(extractList, timeoutMs?, recordOutput?, expectedState?)` without documenting that `recordOutput` takes an object schema (not a string table name), making a string guess like `"repositories"` an easy trap.
  2. Step `0008` still spent **`6,584 ms`** and executed **3 full `send.capture_snapshot` calls** (`1,221 ms`, `910 ms`, `3,343 ms`) despite rejecting a static parameter type error (`record_output.not_object`). Static parameter validation should fail fast before capturing DOM snapshots.

### 3. Replay Latency Explosion: Redundant Back-to-Back Snapshots & ~15 s Snapshot IPC Overhead (`Steps 0021–0024` — `111.8 s` step time, `126.8 s` total Attempt 2)
- **Observed:** Attempt 2 ran a 4-node deterministic Flow with 0 decision calls, yet took **`126.8 s`** (nearly as long as Attempt 1's `137.7 s` exploration!). Breakdown of Steps `0021`–`0024`:
  - `0021` (`browser-navigate`): `16,171 ms` (`host.before: 2,089 ms`, `dispatch: 7,383 ms`, `host.after: 6,376 ms`)
  - `0022` (`dom-click`): **`47,508 ms`** (`dispatch: 11,107 ms`, `host.after: 18,843 ms` [`send.capture_snapshot: 17,627 ms` vs `page.capture_snapshot: 1,679 ms`], **`recorded-effect: 17,544 ms`** [`send.capture_snapshot: 17,072 ms` vs `page.capture_snapshot: 1,757 ms`])
  - `0023` (`dom-type`): **`41,889 ms`** (**`host.before: 17,670 ms`** [`send.capture_snapshot: 16,948 ms` vs `page.capture_snapshot: 1,688 ms`], `dispatch: 12,049 ms`, `host.after: 9,179 ms`, `recorded-effect: 2,968 ms`)
  - `0024` (`dom-extract_list`): `6,194 ms`
- **Root Cause (two-part):**
  1. **Triple back-to-back DOM captures between Click and Type:** `0022`'s `host.after` (`18.8 s`), `0022`'s `recorded-effect` (`17.5 s`), and `0023`'s `host.before` (`17.7 s`) captured 3 consecutive full snapshots of the same GitHub search modal (`~54 s` burned with no user action in between). Similarly, `0023` captured both `host.after` (`9.2 s`) and `recorded-effect` (`3.0 s`) back-to-back.
  2. **~15 s host/IPC serialization overhead per snapshot:** On GitHub's homepage/search modal DOM, in-page `page.capture_snapshot` took only `1.6–1.8 s`, while `send.capture_snapshot` took `16.9–17.6 s` (~15 s spent outside `page.capture_snapshot` in transport/serialization/background handling).

### 4. Inline `<em>` Highlight Corruption (` · `) & Raw Technical Column Headers (`Steps 0001, 0010, 0011–0012`)
- **Observed:**
  - Every rendered description in `lines_2` contains stray middle-dot separators around GitHub's `<em>` search-highlight spans, e.g. `"Playwright · is a framework for Web Testing and Automation..."` and `"invisible · playwright · : · Playwright · that anti-bots cannot see..."`.
  - `0010-tool-core.run_node` extracted **43 columns** per repository row (many noisy topic links and literal `"·"` spans).
  - The user-facing answer table header rendered raw extractor column IDs `link | lines_2 | link_aria-label` instead of human-friendly headers.
- **Root Cause:**
  1. The list extractor's `lines_*` text joiner treats inline child elements (`<em>` inside `<span>`) as separate fragments joined with ` · ` instead of inline text flow.
  2. `0001-chat` inferred user-facing headers `["full name", "description", "star count"]`, but `core.set_result_processing` does not support display-label aliases (`columns` only accepts raw source column names), forcing Step `0011` to overwrite them with `["link", "lines_2", "link_aria-label"]`.

### 5. Redundant `core.set_result_processing` Turn Before `complete` (`Steps 0011–0013` — Waste: `$0.002874`, `3,632 ms`)
- **Observed:** Step `0011-decide` (`$0.002874`) called `core.set_result_processing` with `limit: 5, columns: ["link", "lines_2", "link_aria-label"]` (also reusing `callId: "read.repos.2"`, which Step `0012` disambiguated to `"read.repos.2.2"`). Step `0013-decide` (`$0.002766`) then called `complete` repeating the exact same `processing` object.
- **Root Cause:** Even though the system prompt notes that `complete` carries `processing` directly ("declare it there rather than in a separate call"), Haiku still spent a dedicated round on `core.set_result_processing` to preview the processed rows before completing.

### 6. Attempt 2 Standalone Judge: Uncached Prompt (`$0.004810`) & `answerRecords.asked: false` (`Steps 0025–0026`)
- **Observed:** Attempt 2 triggered a standalone judge (`0025-note`: `flow_not_proven`) because the saved Flow had only passed offline simulation (Steps `0017`–`0020`) and had not yet been proven in a live standalone replay (expected first-replay behavior). Because Attempt 2 had no decision calls (`continuation: { used: false, reason: "no_decision_in_this_attempt" }`), `0026-judge` ran with `0%` cache hit (`40,695` input tokens, `9,651` written, `$0.004810`).
- **Subtle Judge Defect:** In `0026-judge/decision.json`, Haiku passed with `answersRequest: "yes"` and verified all 15 cells, but emitted `"answerRecords": { "asked": false }` — contradicting both the instruction ("return the first 5 repository results") and Attempt 1's `0016-judge` (`"answerRecords": { "asked": true, "siteShows": 5 }`).

### 7. UI Copy, Telemetry, and Shared Build-Cache Polish
- **Chat UI copy on replay (`attempt-2/answer-turn.jpg`):** Displays `"The offline check did not run: The offline engine had nothing to check in this run."` on a `run_flow` replay where no new Flow was built, and rounds `$0.0048` to `"$0.00"`.
- **Attempt 1 call-count discrepancy:** `attempt.json` and `review.md` report Attempt 1 `modelCalls: 8` (`chat reading 1, judge 2`), whereas `steps/index.md` and `[cost]` logs confirm **9 billed calls** (`1 chat` [Step 1] + `6 decide` [Steps 3, 5, 7, 9, 11, 13] + `2 judge` [Steps 14, 16]). One call (likely the errored Step `0014-judge` or Step `0001-chat`) is excluded from `modelCalls` while still included in `usd` and the parenthetical breakdown.
- **`entry.json` fields:** Records `"costUsd": null` and `"bundlePath"` omits `\attempts\` (`...\test-runs\instances\real-github\run-mxbjmzi3-ebd6d575` instead of `...\attempts\run-mxbjmzi3-ebd6d575`).
- **Prelude shared build cache contention:** `extension:build` (`219.4 s`) could not store its build cache entry due to `EPERM: operation not permitted, unlink 'C:\Users\osrs_\AppData\Local\fluxiq-build-cache\v1\...\files\961'` (likely concurrent Lab lane writing the shared cache).
