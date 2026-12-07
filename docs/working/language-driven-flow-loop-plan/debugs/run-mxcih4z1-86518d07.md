# Wave 10 Verification Debug — `run-mxcih4z1-86518d07` (`github-playwright-top3-drilldown`)

- **Run ID:** `run-mxcih4z1-86518d07`
- **Instance:** `real-gh-drill-r10`
- **Task:** `real-site` / `github-playwright-top3-drilldown` (`https://github.com/`, `readOnly: true`)
- **Model / Provider:** `claude-haiku-5-5` / `anthropic` (max cost `$0.25`, `--attempts 2`)
- **Overall Verdict:** **FAILED** (Attempt 1: `budget_out` with 1 row; Attempt 2: `waiting_for_person` for `person_only_check` — false-positive robot-check trigger on GitHub repo #3 `oss-invisible/playwright`; `NOT DETERMINISTIC`)
- **Watch Alerts:** `0` (`test-runs/lab-watch/real-gh-drill-r10-15948/watch-alerts.ndjson` empty)
- **Leftover `real-gh-drill-r10` Processes After Exit:** `0` verified via `Get-CimInstance Win32_Process`

---

## 1. Wave 10 Verification Checklist

| Check | Target | Observed | Status |
| --- | --- | --- | --- |
| `t1181` determinate `role="progressbar"` settle on GitHub repo pages | `0` `view_not_settled` on Languages progressbar | **`0` `view_not_settled`** across all 126 steps. All 22 repo-page views containing determinate `progressbar` nodes (`TypeScript: 91.9%`, `TypeScript: 49.8%`, etc., `value="92"`/`"50"`/etc.) returned `settled: true` cleanly | **PASS** |
| Multi-field `web-automation.read({ fields })` | Structured 1-row reads | Used 4 times (`0028`, `0030`, `0094`, `0120`), all succeeded (`web-automation.read.done`, `coverage.complete: true`) with clean 4-column rows (model handle selection errors noted in Section 4) | **PASS** |
| `web-automation.back` & revisit `navigate` | Clean back navigation + visited-URL `navigate` | **`web-automation.back`: FAIL (2/2 failed)** — `0012` failed (`"Browser and extension pages cannot be automated."`) and stranded the tab on `about:blank` (`0014`/`0022`/`0024` failed); `0032` failed (`"Cannot find a next page in history."`, `attempts: 4`). **Revisit `navigate`: PASS** (revisited search & repo URLs worked; unshown URL `oss-invisible/playwright` properly refused at `0104`) | **PARTIAL (`back` BROKEN)** |
| `t1180` Core `record:` cross-page fan-out accumulation | Rows accumulate across pages under one `listKey` | **`listKey: "list:299a6cadf79d80a3"` matched across `0094` (`microsoft/playwright`) and `0120` (`microsoft/playwright-mcp`)** with distinct `place` keys (`url=github.com_microsoft_playwright~...` and `url=github.com_microsoft_playwright-mcp~...`); Core automatically merged step 39 into step 29 (`2 rows kept before result processing` over `2 parts`) | **PASS (with display quirk)** |
| Agent visits ALL 3 repos | Visits repos 1, 2, 3 | **Attempt 1:** 2/3 (`microsoft/playwright`, `microsoft/playwright-mcp`). **Attempt 2:** 3/3 navigated (`microsoft/playwright`, `microsoft/playwright-mcp`, and `0126` landed on `oss-invisible/playwright`), but `0126` aborted immediately on a **false-positive `person_only_check`** before Repo 3 could be read | **FAIL (blocked at Repo 3 by false positive)** |
| Accurate extraction (`repo`, `license`, `latestRelease`, `primaryLanguage`) | 3 exact rows in search order | **FAIL** — Attempt 1 showed 1 row (ownerless `repo`, description text as `license`); Attempt 2 captured 2 rows (ownerless `repo`, `"About"` heading as `license`, `"91.9%"` / `"None"` as `primaryLanguage`) and showed 0 rows after `waiting_for_person` | **FAIL** |
| Attempt 2 decision calls | `0` (deterministic replay) | **`23`** (`run_flow_then_repair`; saved Flow failed at step 5 with `environment.target_ambiguous` in both offline proof `0066`–`0069` and live Attempt 2 `0073`–`0076`) | **FAIL** |
| Max single-call input tokens (`>100k` target `0`) | `0` calls `> 100k` | **`0`** — max single-call input = **`74,494`** (`0123-decide`) | **PASS** |
| Legacy `tN` node IDs | `0` | **`0`** across all 126 step folders (scanned both `result.json` and `request.json`; all nodes used Core `n...` hash IDs) | **PASS** |

---

## 2. Attempt Verdicts, Offline Proof, Cost & Cache Metrics

### Attempt Summary

| Metric | Attempt 1 | Attempt 2 | Total / Combined |
| --- | --- | --- | --- |
| Verdict / Ended | `budget_out` | `waiting_for_person` (`person_only_check`) | `failed` |
| Path | `explore` | `run_flow_then_repair` (`NOT DETERMINISTIC`) | continuation held (`refused: []`) |
| LLM calls (`steps/` folders) | `31` (`1` chat, `2` judge, `28` decide; `attempt.json` reports `modelCalls: 30` excluding errored `0060-judge`) | `23` (`0` chat, `0` judge, **`23` decide**; target `0`) | `54` LLM steps (`1` chat, `2` judge, `51` decide) |
| Step folders | `69` (`0001`–`0069`) | `57` (`0070`–`0126`) | `126` recorded step folders |
| Rows captured / shown | `1` / `1` | `2` captured before abort / `0` shown (`waiting`) | `0` complete 3-row answers |
| Settled cost (USD) | `$0.094065` | `$0.078223` | **`$0.172288`** (`0` pending/unpriced/unreadable; budget `$0.25`) |
| Input tokens | `1,632,585` | `1,350,168` | `2,982,753` |
| Cache hit tokens / % | `838,107` (**51.34%**) | `679,200` (**50.30%**) | `1,517,307` (**50.87%**) |
| Cache write tokens | `50,487` | `24,356` | `74,843` (`47,558` decide, `23,315` judge, `3,970` chat) |
| Output tokens | `9,948` | `7,451` | `17,399` |
| Wall time | `191.8 s` | `196.1 s` | `387.8 s` (command wall `18m37s` incl. `506.6 s` prelude/rebuilds) |
| Saved Flow | `flow.7b005adb-4832-4964-a540-ea7dcba459f1` (saved unproven draft) | same Flow extended to 25-node draft | **Offline proof FAILED** (`0066`–`0069`: `environment.target_ambiguous`) |

### Cache Hit % by Call Kind & Top Input Calls

- **Decide calls (51):** `2,854,188` input, `1,470,674` cache hit (**51.53%**), `47,558` cache write, `16,004` output, `$0.162249`.
- **Judge calls (2):** `124,591` input, `46,633` cache hit (**37.43%**), `23,315` cache write, `1,126` output, `$0.009408`.
  - `0060-judge`: `61,916` in (`11,659` hit / `23,315` write), `$0.005979` -> `error llm.provider_output_invalid`
  - `0062-judge`: `62,675` in (`34,974` hit / `0` write), `$0.003429` -> `diagnosis` (`answersRequest: "no"`)
- **Chat call (1):** `3,974` in (`0` hit / `3,970` write), `269` output, `$0.000631`.
- **Max single-call input tokens:** **`74,494`** (`0123-decide`: `35,841` hit / `108` write / `343` out, `$0.004398`). Next highest: `0121-decide` (`74,386`), `0115-decide` (`74,040`), `0119-decide` (`73,605`), `0110-decide` (`73,449`).

### Offline Proof Result (`0063`–`0069`)

- After Attempt 1 ended via `finish_with_best` (`0059`) and `0062-judge` returned `answersRequest: "no"`, Core ran offline proof replay (`0063`–`0069`):
  - `0063` `web-automation.navigate` (`https://github.com/`): succeeded (`95 ms`)
  - `0064` `web-automation.click` (search trigger): succeeded (`107 ms`)
  - `0065` `web-automation.type` (`"playwright"`): succeeded (`120 ms`)
  - `0066`–`0069` `web-automation.click` (`node.bootstrap.b16044e9d54fee37.main.s4`, `link /microsoft/playwright`): **failed 4/4 times with `environment.target_ambiguous`** (`42`–`60 ms` each).
- Attempt 2's live replay (`0070`–`0076`) hit the exact same failure at step 5 (`0073`–`0076`: `environment.target_ambiguous`, `103`–`2,156 ms` each), triggering fallback to live exploration at `0077`–`0079`.

---

## 3. Ground Truth vs. Extracted Values

From GitHub's live search results (`0008` / `0098`) and each repository page captured during the run (`0010`, `0040`, `0126`):

| # | Search Result (`repo`) | Ground Truth (`license` / `latestRelease` / `primaryLanguage`) | Attempt 1 Output (`0030` / `0034`) | Attempt 2 Captured (`0094` / `0120`) |
| --- | --- | --- | --- | --- |
| 1 | `microsoft/playwright` | `Apache-2.0 license` (`[nqbns]`) / `v1.65.2` (`[nqdin]`) / `TypeScript` (`[nxbjid]`, `91.9%`) | `playwright` / `"Playwright is a framework for Web Testing and Automation..."` (`[nafpe]`) / `v1.65.2` / `TypeScript` | `playwright` / `"About"` (`[nhkug]`) / `v1.65.2` / `"91.9%"` (`[n25wk]`) |
| 2 | `microsoft/playwright-mcp` | `Apache-2.0 license` (`[nqbns]`) / `v0.0.86` (`[nxyfm]`) / `TypeScript` (`[nxbjidb]`, `49.8%`) | *Missing* (page opened at `0040`/`0046`, never read) | `playwright-mcp` / `"About"` (`[nhkug]`) / `v0.0.86` / `"None"` (read `[n4b4i]` progressbar) |
| 3 | `oss-invisible/playwright` | `MIT license` (`[nkqgm]`) / `None` (no release tag shown in partial `0126` view; Releases unexpanded) / `Python` (search card & `python` topic; Languages sidebar still loading on `0126`) | *Missing* (never visited) | *Not read* — click at `0126` landed on `/oss-invisible/playwright` and immediately aborted with false-positive `person_only_check` |

---

## 4. Root Causes of Failure

### Root Cause 1 — False-positive `person_only_check` ("robot check") on `oss-invisible/playwright` (`0126`)
At step `0126` (`callId: "repo3.open.1"`), the agent clicked the 3rd search result (`[nqpsu] link /oss-invisible/playwright`). Chrome navigated to the genuine GitHub repository page `https://github.com/oss-invisible/playwright`, whose title, About text, README, and topic tags discuss anti-bot / CAPTCHA testing:
- `title: "GitHub - oss-invisible/playwright: invisible playwright: Playwright that anti-bots cannot see, so no captchas: same API, anti-detect stealth headless Firefox, undetected fingerprint, bypass bot detection, Python web scraping and browser automation. · GitHub"`
- README line `[n6glk]`: `"Anti-bots ask two questions, and reCAPTCHA, hCaptcha and Cloudflare Turnstile score the answers..."`
- Topic links: `/topics/bot-detection`, `/topics/cloudflare`, `/topics/recaptcha`, `/topics/datadome`, `/topics/perimeterx`.

The extension's robot-check / CAPTCHA detector matched those keywords inside the repository's own content and returned:
- `ok: false`, `code: "web.action.failed"`, `message: "The click was made and landed on a robot check at /oss-invisible/playwright, which only a person can answer."`
This immediately ended Attempt 2 as `waiting_for_person` (`person_only_check`), right as the agent was about to read the 3rd and final repo.

### Root Cause 2 — `web-automation.back` completely broken (`0012`, `0032`), stranding the tab on `about:blank` while returning a stale view (`0014`, `0022`, `0024`)
- At `0010`, the agent clicked from `https://github.com/search?q=playwright&type=repositories` to `https://github.com/microsoft/playwright`.
- At `0012`, `web-automation.back` failed with `web.action.failed`: `"Browser and extension pages cannot be automated."`
- That `back` call actually left the active tab at **`about:blank`**, causing the next three tool calls (`0014` `read_list`, `0022` `read`, `0024` `read_list`) to fail with `"Cannot access contents of url \"about:blank\". Extension manifest must request permission to access this host."`
- Worse, on all four failed responses (`0012`, `0014`, `0022`, `0024`), `result.json.view` continued returning the **stale cached view** of `https://github.com/microsoft/playwright` with `settled: true`, hiding the fact that the tab was sitting on `about:blank` until the model explicitly called `web-automation.navigate("https://github.com/microsoft/playwright")` at `0026`.
- At `0032`, a second `web-automation.back` failed after 4 retries (`4,938 ms`) with `"Cannot find a next page in history."`

### Root Cause 3 — Regression: `core_loop_decision` offered on all `51/51` decide steps -> 7 stray calls & Attempt 1 `no_progress x3` abort
- Unlike Wave 9 (`t1178`, where `core_loop_decision` was gated to steps immediately following a `loop` steer), in this Wave 10 run `core_loop_decision` was present in `request.json.tools[]` on **all `51/51` decide steps** (`0003`–`0125`).
- Whenever `core.budget` appeared in the turn payload, `claude-haiku-5-5` repeatedly invoked `core_loop_decision` outside any loop check — even naming calls `core.budget.23`, `core.budget.25`, `core.budget.27`, `core.budget.14`, `core.budget.21` — causing **7 refused calls**:
  - `0041` -> `0042` (`core.loop_decision.not_requested`)
  - `0047` -> `0048` (`core.loop_decision.not_requested`)
  - `0051` -> `0052` (`core.loop_decision.invalid`: `ask_person` missing `why`)
  - `0053` -> `0054` (`core.loop_decision.invalid`: `ask_person` missing `why`)
  - `0055` -> `0056` (`core.loop_decision.invalid`: `ask_person` missing `why`)
  - `0105` -> `0106` (`core.loop_decision.invalid`: `ask_person` missing `why`)
  - `0121` -> `0122` (`core.loop_decision.not_requested`)
- The 3 consecutive refusals at `0052`/`0054`/`0056` triggered `0057-loop` (`core.refusal_run`: `steer no_progress x3`), leading the model to pick `finish_with_best` (`0059`) and terminating Attempt 1 with only 1 row while `$0.156` of budget still remained.

### Root Cause 4 — Saved Flow replay `environment.target_ambiguous` on GitHub search result click (`0066`–`0069`, `0073`–`0076`)
- Flow step 5 (`web-automation.click` on `[nzrfr] link /microsoft/playwright`) failed `environment.target_ambiguous` across 4 retries in offline proof (`0066`–`0069`) and 4 retries in live Attempt 2 (`0073`–`0076`).
- On GitHub's repository search results (`0008`), each repository title link wraps `<em>playwright</em>` inside child spans, so the parent `<a>` view line renders as bare `[nzrfr] link /microsoft/playwright · click`, `[npz5c] link /microsoft/playwright-mcp · click`, `[nepwj] link /microsoft/playwright-python · click`, `[nrr6k] link /microsoft/playwright-cli · click`, `[n6x4e] link /microsoft/playwright-dotnet · click` without a distinct accessible name. During Flow replay, Core's target-matching scorer could not disambiguate `link /microsoft/playwright` from sibling result links on the page, breaking Attempt 2 determinism (`23` live decide calls vs. target `0`).

### Root Cause 5 — Model handle-selection errors on GitHub repo pages (wrong `license`, `primaryLanguage`, and ownerless `repo`)
- **`repo` missing owner:** On GitHub repo pages, `[nfmgvx] link "playwright" /microsoft/playwright` and `[ntgte] link "playwright-mcp" /microsoft/playwright-mcp` only hold the repository short name (the owner `"microsoft"` is a separate breadcrumb link), so `web-automation.read` extracted `"playwright"` and `"playwright-mcp"` instead of `"microsoft/playwright"` and `"microsoft/playwright-mcp"`.
- **`license` mis-targeted:** In Attempt 1 (`0030`), the model read `[nafpe]` (repo description) as `about` and omitted `license`, causing Core's positional column binding at `0034` to bind `license <- about`. In Attempt 2 (`0094`, `0120`), it passed `[nhkug]` (the `"About"` heading) instead of `[nqbns] link "Apache-2.0 license"`.
- **`primaryLanguage` mis-targeted in Attempt 2:** At `0094`, the model passed `[n25wk]` (`"91.9%"`) instead of `[nxbjid]` (`"TypeScript"`). At `0120`, it passed `[n4b4i]` (`progressbar "Dockerfile: 9.6%"`, which has empty visible text -> fell back to `"None"`) instead of `[nxbjidb]` (`"TypeScript"`).

### Root Cause 6 — Redundant `navigate` churn & `near_repeat x4` loop (`0036`–`0050`, `0082`–`0116`)
- GitHub's search results page returned `settled: false` (`loading: "spinner · spinner · spinner · spinner"`) on three revisits (`0038`, `0088`, `0090`), prompting the model to re-navigate.
- In addition, successful search-result clicks (`0010`, `0040`, `0086`) returned a confusing client note: `"The client says web-automation.click was done, and the page cannot show whether it did anything. It was not made again. Check for what it left before making it again."` even though `url` and `title` had already transitioned to the repository page! Combined with `core_loop_decision` noise, the model ping-ponged between `search` and `microsoft/playwright-mcp` (`0096`, `0100`, `0102`, `0108`, `0111`, `0113`), triggering `near_repeat x3` (`0109`) and `near_repeat x4` (`0114`) before finally reading Repo 2 at `0120`.

---

## 5. Subtle Issues & Contradictions Observed

1. **`core.result` & `resultNote` report `"0 rows"` even when 1–2 rows are captured before result processing:** At `0094` (`resultNote: "result 0 → 0 rows"`), `0120` (`resultNote: "result 0 → 0 rows"`), and `0121`/`0125` (`"Result: step 29 (also step 39...) (v1: no conditions), 0 rows over 2 parts ... 2 rows kept before result processing"`), Core accurately accumulated both cross-page rows under `list:299a6cadf79d80a3`, yet the leading summary says `0 rows` / `result 0 → 0 rows` until `set_result_processing` runs.
2. **Judge schema failure on `0060-judge` (`llm.provider_output_invalid`):** `0060-judge` emitted JSON missing `response.summary` and `response.diagnosis.defects` and containing an unexpected `response.answerRecords` key (`$0.005979`, `23,315` cache write tokens). Core recovered cleanly via in-conversation retry at `0062-judge` (`$0.003429`, `34,974` cache hit, `0` write).
3. **`attempt.json` `modelCalls` count discrepancy (`30` vs. `31`):** `attempt.json` and `review.md` report Attempt 1 `modelCalls: 30 (chat reading 1, judge 2)`, whereas `steps/` contains `31` LLM step folders for Attempt 1 (`1` chat + `28` decide + `2` judge, all billed in `$0.094065`), because failed `0060-judge` is excluded from `modelCalls` while included in `judgeCalls` and settled cost.
4. **Prompt cache hit rate capped around ~51% on later decide turns:** On `0123-decide` (`74,494` input tokens), only `35,841` tokens hit cache (`48.1%`) with `108` write tokens — leaving `38,545` uncached input tokens re-billed on every turn in Attempt 2 (`0101`–`0125`), driving up decide cost to `~$0.0044`/turn despite tiny deltas between turns.
5. **Minor model mistakes:** At `0004`, the model tried `web-automation.type` directly on GitHub's search trigger button `[nuflt]` (`environment.action_not_offered`) before clicking it at `0006`. At `0020` and `0118`, it hallucinated/typoed node handles (`nbxjid` for `nxbjid`; `n2hi5o` on `playwright-mcp`). At `0052`/`0054`/`0056`/`0106`, `ask_person` was refused specifically for omitting `why` even though no loop check was pending (returning `core.loop_decision.invalid` rather than `core.loop_decision.not_requested`).

---

## 6. Artifact Paths

- **Steps Index:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcih4z1-86518d07\steps\index.md`
- **Review Report:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-gh-drill-r10\attempts\run-mxcih4z1-86518d07\review.md`
- **Debug Report:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxcih4z1-86518d07.md`
- **Flow Charts (`flow.png`):**
  - Attempt 1 (saved Flow): `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-gh-drill-r10\attempts\run-mxcih4z1-86518d07\attempt-1\flow.png`
  - Attempt 2 (25-node draft): `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-gh-drill-r10\attempts\run-mxcih4z1-86518d07\attempt-2\flow.png`
- **Flow Charts (`flow.svg`):**
  - Attempt 1 (saved Flow): `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-gh-drill-r10\attempts\run-mxcih4z1-86518d07\attempt-1\flow.svg`
  - Attempt 2 (25-node draft): `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-gh-drill-r10\attempts\run-mxcih4z1-86518d07\attempt-2\flow.svg`
- **Watch Alerts:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\real-gh-drill-r10-15948\watch-alerts.ndjson` (0 bytes, `0` alerts)
- **Watch Status:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcih4z1-86518d07\watch-status.json`
