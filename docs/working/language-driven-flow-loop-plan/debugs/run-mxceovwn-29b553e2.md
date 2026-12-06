# Live Run Diagnosis: `run-mxceovwn-29b553e2` (`github-playwright-top3-drilldown`)

- **Run ID:** `run-mxceovwn-29b553e2`
- **Instance:** `real-gh-drill-r9`
- **Task:** `packages/test-runner/real-site-tasks/github-playwright-top3-drilldown.json`
- **Model / Budget:** `anthropic` / `claude-haiku-5-5`, `--llm-max-cost-usd 0.25`, `--attempts 2`
- **Source Commits:** Core `047072a60eb83b34d9ff0a5a135c6cec51f995b592b4984a6b68a7eb6bdf9de4`, Extension `80e3f8d12cfb6875a82adebfbc2f8f581424988486903ac40ebccc6aa2a852ce`
- **Overall Verdict:** **FAIL / STOPPED EARLY** (stopped via `pnpm.cmd lab stop real-gh-drill-r9` during Attempt 1 explore at step 28 due to a permanent non-progressing `environment.view_not_settled` spin loop on GitHub's repository page)
- **CAPTCHA / Anti-Bot Gate:** None encountered. GitHub served normal public HTML pages.
- **Leftover Processes After Stop:** `0` (`Get-CimInstance Win32_Process` confirmed zero remaining `real-gh-drill-r9` / `run-mxceovwn-29b553e2` processes).

---

## 1. Drill-Down Completeness & Accuracy vs. Live Pages

**Did the agent open all 3 repo detail pages and accurately extract `repo`, `license`, `latestRelease`, and `primaryLanguage`?**
**No — only Repo 1 was opened, and extraction was permanently blocked by `environment.view_not_settled`.**

### Distance Travelled
1. **Step 2 (`web-automation.navigate`):** Loaded `https://github.com/` (`done`).
2. **Steps 4 & 6 (`click` `n4hnl` -> `type` `nhygn` `"playwright"`, `submit: true`):** Searched GitHub repositories and landed on `https://github.com/search?q=playwright&type=repositories` (`done`).
3. **Step 8 (`web-automation.read_list` `nr6xk`):** Captured 10 search results (`complete: true`, `listGoesOn: true`). The first 3 repository results in search order were:
   1. `microsoft/playwright` (`https://github.com/microsoft/playwright`)
   2. `microsoft/playwright-mcp` (`https://github.com/microsoft/playwright-mcp`)
   3. `oss-invisible/playwright` (`https://github.com/oss-invisible/playwright`)
4. **Step 10 (`web-automation.click` `nxgdgc`):** Opened Repo 1's detail page (`https://github.com/microsoft/playwright`).
5. **Steps 12–28 (Stuck on Repo 1):** Every read on `https://github.com/microsoft/playwright` (steps 12, 16, 18, 20, 22, 24, 26, and in-flight step 28) returned `environment.view_not_settled`, and Step 14 (`web-automation.wait_for_text` `"microsoft/playwright"`) timed out after 52.6s (`web.action.timeout`).
6. **Repo 2 (`microsoft/playwright-mcp`) and Repo 3 (`oss-invisible/playwright`):** Never opened. No answer table was produced.

### Live Page Values Visible on Repo 1 (`microsoft/playwright`, Step 10 View)
Even though `web-automation.read` / `read_list` refused to execute, the live rendered DOM of `https://github.com/microsoft/playwright` was already complete in Step 10's snapshot:

| Field | Live Page Value (Step 10 Snapshot) | Extracted by Agent? |
| --- | --- | --- |
| `repo` | `microsoft/playwright` (`[nhrpt] "microsoft"` / `[nvpybx] "playwright"`) | No |
| `license` | `Apache-2.0 license` (`[njskw] link "Apache-2.0 license"`) | No |
| `latestRelease` | `v1.65.2` (`[nifx2th]` -> `[nwtcz] "v1.65.2"`, `[njh7t] "Latest"`) | No |
| `primaryLanguage` | `TypeScript` (`[nmz5472]` -> `"TypeScript" "91.9%"`) | No |

---

## 2. Attempt Verdicts, Decision Calls & Offline Proof

| Metric | Observed | Target |
| --- | --- | --- |
| **Attempt 1 verdict** | `STOPPED_EARLY` (non-progressing `environment.view_not_settled` loop at step 28; no Flow saved) | Pass |
| **Attempt 1 LLM calls** | `14` completed (`1` chat + `13` decide; step 28 tool call interrupted on stop) | - |
| **Attempt 2 verdict** | `NOT_RUN` (stopped during Attempt 1) | Pass |
| **Attempt 2 decision calls** | `N/A` (Attempt 2 did not start) | `0` |
| **Offline proof result** | `NOT_RUN` (Attempt 1 never completed exploration or built a Flow) | Pass |

---

## 3. Cost, Prompt Cache Hit %, and Input Token Profile

| Metric | Observed | Target |
| --- | --- | --- |
| **Settled cost (USD)** | `$0.043099` (`chat`: `$0.000628`, `decide`: `$0.042471`, `0` pending/unpriced/unreadable at step 27) | `<= $0.25` |
| **Total input tokens** | `724,160` (`720,210` across 13 decide calls + `3,950` chat) | - |
| **Total cache-hit input tokens** | `352,173` | - |
| **Prompt cache hit %** | **`48.63%`** overall (`49.26%` across decide calls; peaked at `65.1%` on step 7, then dropped to `43.7%–48.2%` on steps 11–27) | High |
| **Total cache-write input tokens** | `25,696` | - |
| **Total output tokens** | `3,473` | - |
| **Max single-call input tokens** | `67,594` (`0027-decide`) | `<= 100,000` |
| **Calls `>100k` input tokens** | **`0`** | `0` |

### Per-Step Trace (Steps 0001–0028)
| Step | Kind | Action / Node | Result / Summary | ms | Input | Cache Hit (%) | Cache Write | Cost |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 0001 | chat | - | `ok` | 1,469 | 3,950 | 0 (0.0%) | 3,946 | $0.000628 |
| 0002 | tool | `web-automation.navigate` `https://github.com/` | `done` | 9,889 | - | - | - | - |
| 0003 | decide | `click` `{"handle":"n4hnl"}` | open search box | 6,628 | 26,820 | 10,903 (40.7%) | 7,904 | $0.002003 |
| 0004 | tool | `web-automation.click` `n4hnl` | `done` | 3,909 | - | - | - | - |
| 0005 | decide | `type` `nhygn` `"playwright"` `submit:true` | search repos | 2,403 | 29,338 | 18,807 (64.1%) | 1,089 | $0.001381 |
| 0006 | tool | `web-automation.type` `nhygn` | `done` | 8,022 | - | - | - | - |
| 0007 | decide | `read_list` `nr6xk` | read search results | 1,477 | 30,582 | 19,896 (65.1%) | 1,042 | $0.001402 |
| 0008 | tool | `web-automation.read_list` `nr6xk` | `done` (10 rows) | 1,968 | - | - | - | - |
| 0009 | decide | `click` `nxgdgc` | open repo 1 | 1,574 | 39,481 | 20,938 (53.0%) | 6,554 | $0.002347 |
| 0010 | tool | `web-automation.click` `nxgdgc` | `done` (`settled: false`) | 8,121 | - | - | - | - |
| 0011 | decide | `read` `n4io3` | read repo 1 license | 2,461 | 62,910 | 27,492 (43.7%) | 2,192 | $0.004035 |
| 0012 | tool | `web-automation.read` `n4io3` | `environment.view_not_settled` | 6,040 | - | - | - | - |
| 0013 | decide | `wait_for_text` `"microsoft/playwright"` | wait to settle | 1,534 | 64,887 | 29,684 (45.7%) | 1,803 | $0.003973 |
| 0014 | tool | `web-automation.wait_for_text` | `wait_for_text.failed` (`web.action.timeout`) | 52,565 | - | - | - | - |
| 0015 | decide | `read` `nxdgcw` | read heading | 2,858 | 65,426 | 31,487 (48.1%) | 328 | $0.003824 |
| 0016 | tool | `web-automation.read` `nxdgcw` | `environment.view_not_settled` | 5,057 | - | - | - | - |
| 0017 | decide | `read` `{"handle":"neyaq"}` | check page settled | 1,782 | 65,991 | 31,815 (48.2%) | 134 | $0.003859 |
| 0018 | tool | `web-automation.read` `neyaq` | `environment.view_not_settled` | 5,218 | - | - | - | - |
| 0019 | decide | `read` `nvpybx` | read breadcrumb | 2,947 | 66,315 | 31,949 (48.2%) | 140 | $0.003875 |
| 0020 | tool | `web-automation.read` `nvpybx` | `environment.view_not_settled` | 5,594 | - | - | - | - |
| 0021 | decide | `read` `ndaok` | read About sidebar | 3,065 | 66,637 | 32,089 (48.2%) | 142 | $0.003940 |
| 0022 | tool | `web-automation.read` `ndaok` | `environment.view_not_settled` | 4,736 | - | - | - | - |
| 0023 | decide | `read` `njlzzh` | read About sidebar | 2,002 | 66,956 | 32,231 (48.1%) | 140 | $0.003951 |
| 0024 | tool | `web-automation.read` `njlzzh` | `environment.view_not_settled` | 4,949 | - | - | - | - |
| 0025 | decide | `read_list` `njlzzh` | read About list | 1,973 | 67,273 | 32,371 (48.1%) | 140 | $0.003937 |
| 0026 | tool | `web-automation.read_list` `njlzzh` | `environment.view_not_settled` | 5,394 | - | - | - | - |
| 0027 | decide | `read` `nvpybx` | read repo name | 2,889 | 67,594 | 32,511 (48.1%) | 142 | $0.003944 |
| 0028 | tool | `web-automation.read` `nvpybx` | *(stopped in-flight)* | - | - | - | - | - |

---

## 4. Legacy `tN` Audit & Root Causes / Subtle Issues

### Legacy `tN` IDs
- **`0` legacy `tN` IDs found** across all `steps/*/*.json` files (checked `\[t\d+\]`, `"handle":"t\d+"`, `"target":"t\d+"`, `"list":"t\d+"`). All handles are modern `n...` IDs.

### Root Cause #1 (Primary Failure): Static `role="progressbar"` Language Bars Permanently Force `settled: false` (`environment.view_not_settled`)
- **Evidence in view header (Steps 10, 12, 14, 16, 18, 20, 22, 24, 26):**
  ```text
  The environment is still changing; this view may be out of date.
  url: https://github.com/microsoft/playwright
  loading: "progressbar \"TypeScript: 91.9%\" · progressbar \"HTML: 3.6%\" · progressbar \"CSS: 2.2%\" · progressbar \"C++: 0.7%\" · progressbar \"JavaScript: 0.5%\" · progressbar \"Objective-C: 0.5%\" · progressbar \"Other: 0.6%\""
  ```
  And in the About sidebar (lines 1005–1012 of Step 10's view):
  ```text
  [n23v7] "Languages"
  [nmxhb] progressbar "TypeScript: 91.9%" value="92"
  [nhqhr] progressbar "HTML: 3.6%" value="4"
  ...
  ```
- **Exact code cause:** `apps/extension/src/content/evidence/loading.ts:42,68,120`:
  - `const PROGRESS_SELECTOR = "progress,[role='progressbar']";`
  - `if (element.matches(PROGRESS_SELECTOR) && isPainted(element)) return "progressbar";`
  - `busy: pendingNavigation || busyRegions.length > 0 || indicators.length > 0`
- **Mechanism:** GitHub's repository Languages bar chart uses static, determinate `role="progressbar"` spans (with fixed `aria-valuenow` values like `92`, `4`, `2`, `1`) as a horizontal stacked bar chart — **not** an in-flight loader. Because `loading.ts` treats *every* painted `progress` / `[role='progressbar']` element on the entire document (even off-screen or determinate/static with zero DOM mutation) as an active loading indicator, `loading.busy` is permanently `true`, `settled` is permanently `false`, and every `web-automation.read` / `web-automation.read_list` call on **any GitHub repository page with a Languages bar** is permanently refused with `environment.view_not_settled` (`"The page has not settled yet. Nothing was done."`).
- **Structural fix needed:** Do not treat static determinate progressbars (e.g., `[role='progressbar']` / `<progress>` carrying a finite `aria-valuenow` / `value` that has not changed while DOM mutations have been quiet for `QUIET_MUTATION_MS`, or lacking active loading semantics/animation) as ongoing page-load indicators — matching how `isQuietPaintedDocument` in the same module already avoids permanent busy states for quiet painted documents.

### Root Cause #2 (Lab Watcher Blind Spot): `watch-alerts.ndjson` Stayed Empty (`alerts: 0`) Across 8 Consecutive Failed Calls
- **`scripts/lab/run-watch/is-act-node.mjs:6`:** `READ_ONLY` lists `extract_list|extract|...|read|inspect|merge` and **omits `read_list`**, misclassifying `web-automation.read_list` as a mutating act.
- **`scripts/lab/run-watch/read-step.mjs:75`:** `event.act = !event.initial && isActNode(event.node)` ignores `meta.effectApplied === false` and `result.ok === false`.
- **Observed consequence:** At step 26 (`web-automation.read_list` -> `environment.view_not_settled`, `effectApplied: false`), `watch-status.json` incremented `acts` from `4` to `5` and **reset both `decisionsWithoutAct` (from 7 to 0) and `stepsSinceEvidence` (from 15 to 0)**.
- Furthermore, `scripts/lab/run-watch/create-watch-state.mjs` has no alert pattern for consecutive `environment.view_not_settled` / `call_refused` / `core.no_progress` loops, and because the model varied its target handle across retries, `repeated_call` (exact `call.input` hash, threshold 4) never tripped.

### Subtle Issue #3: Prompt Cache Hit Stuck at ~48% Because 58.7 KB `core.current_view` Sits After the Last Cache Breakpoint
- In `0027-decide/request.json`, `cache_control: {"type":"ephemeral"}` is placed on `sys[0]` (12,696 chars), `msg[0].content[0]` (19,872 chars), and `msg[0].content[18]` (the last tool result), producing `32,511` cached tokens.
- `msg[0].content[20]` (`core.current_view`, **58,682 chars**, ~30k+ tokens) sits **after** the last cache breakpoint, causing **`35,083` uncached input tokens on every single decision** (~$0.0039/call) even though the view was identical across steps 11–27.
- The GitHub repo page view itself (55,145 chars / 1,055 lines) is heavily bloated by:
  1. Full multi-sentence commit PR descriptions + bot HTML inside `title="..."` attributes, duplicated verbatim on sibling `<a>` links (e.g. Step 10 view lines 122 and 124 repeat the same ~600-char PR description twice).
  2. The entire rendered README (~650 lines, lines 266–918).

### Subtle Issue #4: 52.6s `wait_for_text` Timeout on Split Owner/Repo Text
- Step 14 (`web-automation.wait_for_text {"text":"microsoft/playwright"}`) stalled for `52,565 ms` and failed with `web.action.timeout` because GitHub renders the owner (`microsoft`) and repo (`playwright`) as separate links in both the breadcrumb and repo header rather than contiguous `"microsoft/playwright"` body text (even though `<title>` contains `"GitHub - microsoft/playwright: ..."`).

### Subtle Issue #5: Model Handle Misreads & Mixed `target` Parameter Shape Under Repeated Refusals
- When blocked by `environment.view_not_settled`, the model tried several wrong or nonexistent targets before locating the right-sidebar list (`njlzzh`) at steps 23 and 25:
  - `n4io3` (Step 11): top header button, not About sidebar.
  - `nxdgcw` (Step 15): nonexistent handle (typo for `nxgdgcw`, the Issues link).
  - `{"handle":"neyaq"}` (Step 17): README `"Outline"` button (also alternated between object `{"handle":"..."}` and bare string `"..."` for `target`).
  - `ndaok` (Step 21): top repo header container, not About sidebar.

### Subtle Issue #6: `core.no_progress` Redirects Could Not Break the `view_not_settled` Deadlock
- `core.no_progress` fired 6 consecutive times (iterations 7–12, `stepsWithoutProgress: 8`), telling the model to try something else or complete, while `core.current_view` and `environment.view_not_settled` simultaneously told the model *"The environment is still changing"* and *"The page has not settled yet. Nothing was done."* With all reads blocked, the model had no valid path to extract Repo 1's sidebar fields.

---

## 5. Exact Artifact Paths

- **`steps/index.md`:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxceovwn-29b553e2\steps\index.md`
- **`review.md`:** Not generated (run stopped early during Attempt 1 explore before completion/review)
- **`debugs/<runId>.md`:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxceovwn-29b553e2.md`
- **`flow.png`:** Not generated (no Flow was saved because Attempt 1 was stopped during explore)
- **`flow.svg`:** Not generated (no Flow was saved because Attempt 1 was stopped during explore)
- **Watch files:**
  - `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxceovwn-29b553e2\watch-status.json`
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\real-gh-drill-r9-19088\watch-alerts.ndjson` (0 bytes / 0 alerts)
