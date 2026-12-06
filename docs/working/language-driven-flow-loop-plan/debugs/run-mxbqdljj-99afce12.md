# Live Lab Diagnostic Report: `run-mxbqdljj-99afce12` (`wikipedia-apollo-11`)

- **Run ID:** `run-mxbqdljj-99afce12`
- **Lab instance:** `real-wiki-r3`
- **Task:** `wikipedia-apollo-11` (`https://en.wikipedia.org/`, read-only)
- **Instruction:** *"On Wikipedia, search for 'Apollo 11', open the Apollo 11 article, and return the mission's launch date, landing date, crew members, and mission duration from the article."*
- **Model / Cap:** `anthropic / claude-haiku-5-5`, `--llm-max-cost-usd 0.25`, `--attempts 2`
- **Verdict:**
  - **Attempt 1:** **STOPPED / FAILED (non-progressing spin loop)** — manually halted via `pnpm.cmd lab stop real-wiki-r3` at step `0020` after `watch-alerts.ndjson` flagged `repeated_call` (`steps [12, 12]`, `$0.019213`) and 7 consecutive `environment.view_not_settled` refusals (`0006`–`0018`, plus `0020` in-flight). Exit code `1`.
  - **Attempt 2:** **NOT RUN** (halted during Attempt 1 exploration to prevent wasting remaining budget).
- **Total Billed:** **`$0.034015`** across **10 billed LLM calls** (`1 chat + 9 decide + 0 judge`; 20 step folders total; `0` >100k-token calls; `0` CAPTCHAs; `0` API/quota errors; `1` watch alert)
- **Cache Hit %:** **45.57%** (`208,660 / 457,883` input tokens; `235,377` cache write tokens; `13,846` uncached miss tokens)
- **Saved Flow / Charts:** **None** (halted mid-exploration before any Flow save; `attempt.json`, `review.md`, `flow.png`, and `flow.svg` were not generated).

---

## Executive Summary

Wikipedia search and navigation reached the exact target article (`https://en.wikipedia.org/wiki/Apollo_11`, `"Apollo 11 - Wikipedia"`) on the very first action (`0004`), and **every single required infobox fact was cleanly rendered inside `0004`'s 41,051-byte view** (launch date `July 16, 1969, 13:32:00`, landing/splashdown date `July 24, 1969, 16:50:35 UTC`, crew `Neil Armstrong`, `Michael Collins`, `Buzz Aldrin`, and mission duration `8 days, 3 hours, 18 minutes, 35 seconds`).

However, the run immediately deadlocked in a **non-progressing spin loop** and was stopped at `$0.034015` (saving `~$0.216` of the `$0.25` cap) due to **four distinct defects**:

1. **Infinite `loading: loading` / `environment.view_not_settled` lock on `en.wikipedia.org/wiki/Apollo_11` (`0004`, `0006`–`0020`):** `0004` (`web-automation.type` `"Apollo 11"`, `submit: true`) stalled for **`26,329 ms`** and returned `settled: false` with `loading: loading`. For the next **47+ seconds** (`11:09:32.752Z` -> `11:10:19.470Z`), **all 7 subsequent tool calls** (`0006`, `0008`, `0010`, `0012`, `0014`, `0016`, `0018`, plus `0020` in-flight) were refused in `3.40–3.78 s` each with `environment.view_not_settled`, returning the **exact same 41,051-byte view (`byteIdenticalTo0004 === true`)** with `loading: loading` still set.
2. **Even `web-automation.wait_for_text` is blocked by `environment.view_not_settled` (`0014`):** At `0013`, the model explicitly tried to wait for settlement via `web-automation.wait_for_text({ text: "Launch date" })`. At `0014`, Core/extension refused even `wait_for_text` with `environment.view_not_settled` (`3,396 ms`, `effectApplied: false`) — even though `"Launch date"` was already visible at line 467 of the view! Combined with `core.result` warning `"no rows: the draft has no read step yet"`, the model had **zero valid escape hatch**.
3. **Prompt caching anti-pattern halves cache hit rate (`45.57%` overall, `48.4–49.0%` steady-state):** `core.current_view` (`43.5 KB` / `~25,000` tokens) is placed **after** the growing tool-call history in `messages[0].content`. Every new step appends a ~350-byte history block *before* `core.current_view`, invalidating the prompt cache for the entire 43.5 KB view on **every single turn** — even when the view is 100% byte-identical (`~25,000` cache-write tokens every turn, inflating decision cost to `~$0.0037/call` instead of `~$0.0005/call`).
4. **No runtime auto-stop on repeated `environment.view_not_settled` / `core.no_progress` loops:** `core.no_progress` fired 5 consecutive times (iterations `4, 5, 6, 7, 8`) and `watch-alerts.ndjson` fired `repeated_call` at step `0012` (`$0.019213`), yet the loop continued spinning through step `0020` (`$0.034015`) until supervisor intervention (`pnpm.cmd lab stop real-wiki-r3`).

---

## Audit Verification Matrix

| Check | Verdict | Observed Evidence |
| --- | --- | --- |
| **Core-minted `n…` IDs (0 legacy `tN`)** | **PASS** | Full regex scan across all files in steps `0001–0020`: **1,111 distinct base-36 `n…` handles** (`n76vc`, `n67cy`, `nvvqx`, `nrejr`, `n3ln7`, `naqca`, `nnrqt`, `n43v7`, …) and **0 legacy `t\d+` handles**. |
| **Search + navigation settle** | **FAIL** | `0002 navigate` to Wikipedia Main Page settled cleanly (`settled: true`, `7,339 ms`, `34,033 B`). `0004 type` (`n76vc`, `"Apollo 11"`, `submit: true`) navigated straight to `/wiki/Apollo_11` but stalled **`26,329 ms`** and returned `settled: false` / `loading: loading`. All 7 follow-up calls (`0006`–`0018`) stayed `settled: false` / `loading: loading` across 47+ additional seconds (`73+ s` post-submit) with byte-identical `41,051`-byte views. |
| **Infobox / article fact accuracy** | **FAIL (in view only; never extracted)** | **Rendered accurately in `0004` view:** Launch date `[n67cy] td "July 16, 1969, 13:32:00 (9:32:00 am )"` (+ `UTC`/`EDT` child links), Earth landing/splashdown `[nvvqx] td "July 24, 1969, 16:50:35 UTC"` (plus lunar landing `[ni7fm] td "July 20, 1969, 20:17:40 UTC"`), Crew `[n3ln7] "Neil Armstrong"`, `[naqca] "Michael Collins"`, `[nnrqt] "Buzz Aldrin"`, Mission duration `[nrejr] td "8 days, 3 hours, 18 minutes, 35 seconds"`. **Never returned/extracted** because every `web-automation.read` call was refused by `environment.view_not_settled`. |
| **Cost & >100k token calls** | **PASS (under cap)** | **`$0.034015`** total across 10 billed calls (`$0.000544` chat + `$0.033471` across 9 decide calls). Max single-call input was **`53,281` tokens** (`0019-decide`); **0 calls exceeded 100k tokens**. |
| **Cache hit %** | **POOR (structural bug)** | **45.57% overall** (`208,660 / 457,883` input tokens; `235,377` cache writes). Steady-state decide calls (`0009–0019`) plateaued at **48.4–49.0%** and re-wrote `24,753–25,186` tokens to cache every turn because `core.current_view` (`43.5 KB`) sits after the growing history array. |
| **Offline sim** | **NOT REACHED** | Halted at Attempt 1 step `0020` before Flow completion; 0 offline simulation steps ran. |
| **Attempt 2 decision calls** | **NOT REACHED** | Attempt 2 never started (`0` calls). |
| **`flow.png` / `flow.svg`** | **NONE** | No Flow was saved before stop; `flow-chart` not applicable. |
| **Safety / CAPTCHA / API health** | **PASS** | `0` CAPTCHAs/anti-bot gates, `0` provider balance/quota/HTTP errors, strictly read-only (`consequences: []` on all calls; only Main Page navigate + search submit). |

---

## Detailed Findings

### 1. Persistent `loading: loading` / `environment.view_not_settled` Deadlock (`0004`, `0006`–`0020`)

- **Step `0002` (`web-automation.navigate` -> `https://en.wikipedia.org/wiki/Main_Page`):** Completed in `7,339 ms`, `settled: true`, `viewLen: 34,033` bytes.
- **Step `0004` (`web-automation.type` on `[n76vc]` `"Search Wikipedia"`, `text: "Apollo 11"`, `submit: true`):**
  - Started `11:09:06.423Z`, finished `11:09:32.752Z` (**`26,329 ms`** — hit the post-action settle timeout).
  - Returned `resultCode: "web-automation.type.done"`, `effectApplied: true`, **`settled: false`**, `viewLen: 41,051` bytes (691 lines), and note:
    > *"The client says web-automation.type was done, and the page cannot show whether it did anything. It was not made again. Check for what it left before making it again."*
  - View header:
    ```text
    The environment is still changing; this view may be out of date.
    title: "Apollo 11 - Wikipedia"
    url: https://en.wikipedia.org/wiki/Apollo_11
    loading: loading
    ```
- **Steps `0006`, `0008`, `0010`, `0012`, `0014`, `0016`, `0018` (and `0020` in-flight):**
  - Every call took **`3,396–3,780 ms`** and returned:
    ```json
    {
      "ok": false,
      "code": "environment.view_not_settled",
      "message": "The page has not settled yet. Nothing was done.",
      "settled": false
    }
    ```
  - Across **all 7 completed refusals (`11:09:35.940Z` -> `11:10:19.470Z`, 47 seconds after `0004` and 73 seconds after submit)**, `result.json`'s `view` was **100% byte-for-byte identical to `0004` (`41,051` bytes, `byteIdenticalTo0004 === true`)** and still carried `loading: loading`.
  - No spinner, progress bar, or "loading..." DOM element appeared anywhere inside the 691-line view (only the header line `loading: loading`).
  - **Root-cause hypotheses to investigate in extension/Core settle code (not read in this audit):**
    1. On a large Wikipedia featured article (`/wiki/Apollo_11`), a slow/stalled/blocked subresource (media, image, font, or Wikimedia beacon) kept `chrome.tabs` `status === "loading"`, `document.readyState !== "complete"`, or an in-flight tracker in `loading.ts` permanently flagged as `loading`, even though the visible DOM was completely static (`41,051` B unchanged for 47s).
    2. Alternatively, once `0004` returned `settled: false`, each ~3.5s settle pre-check on subsequent `core.run_node` calls timed out against the same sticky `loading` signal and refused execution.

### 2. No Escape Hatch: Even `wait_for_text` (`0014`) Refused & Catch-22 With `core.result`

- At `0013-decide`, the model correctly diagnosed the stall (*"The page is still loading after the search was submitted. I'll wait for the article page to settle before reading."*) and issued `web-automation.wait_for_text({ text: "Launch date" })`.
- At `0014-tool-core.run_node`, **even `web-automation.wait_for_text` was refused with `environment.view_not_settled` (`3,396 ms`, `effectApplied: false`)** — despite `"Launch date"` already being rendered at line 467 (`[nhc7d] th "Launch date"`).
- Meanwhile, in `0019-decide/request.json`:
  - `core.no_progress.8` (`block[12]`) warned (`stepsWithoutProgress: 7`, `redirects: [4, 5, 6, 7, 8]`): *"Your draft already holds 2 step(s)... Do something you have not done, or complete."*
  - Immediately after, `core.result` (`block[17]`) stated: *"Result: no rows: the draft has no read step yet."*
- Because **every read node and even `wait_for_text` is gated on `settled === true`**, and the draft cannot produce rows without a `read` step, a permanently `loading: loading` page creates an **unrecoverable Catch-22 deadlock**.
- **Design takeaway:**
  - Read-only / wait nodes (`wait_for_text`, and arguably `read` once the target node exists and the DOM view has been byte-stable across settle checks) should not be permanently deadlocked by a stuck `loading` flag.
  - Core's `no_progress` guard should terminate or escalate after N consecutive `environment.view_not_settled` refusals on an unchanged DOM view rather than letting `decisionsLeft: 252` burn through the entire dollar budget.

### 3. Infobox Fact Coverage in `0004` View (Already Complete & Accurate)

Although no `read` step was allowed to execute, the rendered view of `https://en.wikipedia.org/wiki/Apollo_11` at `0004` (`41,051` B, 691 lines) cleanly exposed every required fact with Core-minted `n…` handles:

| Required Fact | Expected | Observed in `0004` View (Line & Node) |
| --- | --- | --- |
| **Launch date** | July 16, 1969 | Lines 467–470: `[nhc7d] th "Launch date"` -> `[n67cy] td "July 16, 1969, 13:32:00 (9:32:00 am )"` + `[nzpta] link "UTC"` + `[nggan] link "EDT"` |
| **Landing / splashdown date** | July 24, 1969 | Lines 491–492: `[nni4l] th "Landing date"` -> `[nvvqx] td "July 24, 1969, 16:50:35 UTC"` *(Note: Lunar landing also appears separately at lines 568–569: `[nqn2t] th "Landing date"` -> `[ni7fm] td "July 20, 1969, 20:17:40 UTC"`)* |
| **Crew members** | Neil Armstrong, Buzz Aldrin, Michael Collins | Lines 452–455: `[naxtu] th "Members"` -> `[n3ln7] link "Neil Armstrong"`, `[naqca] link "Michael Collins"`, `[nnrqt] link "Buzz Aldrin"` |
| **Mission duration** | 8 days, 3 hours, 18 minutes, 35 seconds | Lines 414–415: `[nls5t] th "Mission duration"` -> `[nrejr] td "8 days, 3 hours, 18 minutes, 35 seconds"` |

*Subtle view-rendering note:* Inline child links are stripped out of parent text strings (e.g., `[n67cy] td "July 16, 1969, 13:32:00 (9:32:00 am )"` omits `"UTC"` and `"EDT"` inside the parent string and lists them on child lines `[nzpta]` / `[nggan]`; `[ndegp] td ","` lists `Kennedy` and `LC 39A` on child lines). All values remain readable, though a `read` on `[n67cy]` alone vs its children should be verified once `view_not_settled` is fixed.

### 4. Prompt Cache Invalidation Bug (~50% Cache Miss Every Turn)

Comparing `0015-decide/request.json` and `0017-decide/request.json` revealed why cache hits stalled at **48.4–49.0%** despite an unchanged page view:

- `system[0]` (`12,696` chars, `cache_control: ephemeral`) — **cached**.
- `messages[0].content[0]` (`20,616` chars, `cache_control: ephemeral`) — **cached**.
- `messages[0].content[1..N]` (growing tool history, `cache_control: ephemeral` on the last history item) — **cached prefix grows by ~150 tokens/turn**.
- `messages[0].content[N+1]` (`core.no_progress.K`, `684` chars, changes every turn) — **breaks prefix**.
- **`messages[0].content[N+2]` (`core.current_view`, `43,518` chars / `~25,000` tokens, `cache_control: ephemeral`)** — placed **AFTER** both the growing history and `core.no_progress`, so its cache breakpoint **never hits on the next turn** (`firstDiffIdx = 39,127`, right before `core.no_progress` and `core.current_view`).

Because Anthropic prompt caching is strictly prefix-based, appending `357` bytes of history *before* a `43,518`-byte static `core.current_view` caused **~25,000 tokens to be written to cache on every single turn** (`0009` through `0019`), inflating each turn from `~$0.0005` (at ~90% cache hit) to `~$0.0037` (**~7x higher cost per turn**).

---

## Per-Call Token, Cache, and Cost Breakdown

| Step | Att | Kind | Duration | Req KB | Input | Cache Hit | Hit % | Cache Write | Uncached Miss | Output | Cost (USD) | $/M Input |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0001 | 1 | chat | 1,386 ms | 12.1 | 3,871 | 0 | 0.0% | 3,867 | 4 | 121 | $0.000544 | $0.1406 |
| 0003 | 1 | decide | 2,756 ms | 98.1 | 40,237 | 11,619 | 28.9% | 28,219 | 399 | 270 | $0.003818 | $0.0949 |
| 0005 | 1 | decide | 2,658 ms | 114.6 | 48,903 | 20,981 | 42.9% | 26,916 | 1,006 | 269 | $0.003809 | $0.0779 |
| 0007 | 1 | decide | 2,854 ms | 120.0 | 50,888 | 23,276 | 45.7% | 26,416 | 1,196 | 264 | $0.003786 | $0.0744 |
| 0009 | 1 | decide | 3,254 ms | 120.8 | 51,209 | 25,071 | 49.0% | 24,753 | 1,385 | 250 | $0.003608 | $0.0705 |
| 0011 | 1 | decide | 2,529 ms | 122.5 | 51,802 | 25,203 | 48.7% | 24,999 | 1,600 | 219 | $0.003646 | $0.0704 |
| 0013 | 1 | decide | 3,504 ms | 123.3 | 52,125 | 25,335 | 48.6% | 24,999 | 1,791 | 222 | $0.003668 | $0.0704 |
| 0015 | 1 | decide | 2,283 ms | 124.7 | 52,624 | 25,467 | 48.4% | 25,186 | 1,971 | 208 | $0.003704 | $0.0704 |
| 0017 | 1 | decide | 2,397 ms | 125.6 | 52,943 | 25,784 | 48.7% | 25,011 | 2,148 | 217 | $0.003708 | $0.0700 |
| 0019 | 1 | decide | 2,457 ms | 126.5 | 53,281 | 25,924 | 48.7% | 25,011 | 2,346 | 204 | $0.003722 | $0.0699 |
| **Total** | **1** | **10 calls** | **26,078 ms** | — | **457,883** | **208,660** | **45.57%** | **235,377** | **13,846** | **2,244** | **$0.034015** | **$0.0743** |

- **Calls > 100k input tokens:** `0` (peak `53,281` tokens at `0019`).
- **Attempt 2 billed calls:** `0` (not reached).

---

## Complete Tool Step Timeline & Defect Log

| Step | Duration | Action / Parameters | Result Code | Settled | View Bytes (Same as `0004`?) | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `0002` | `7,339 ms` | `web-automation.navigate("https://en.wikipedia.org/wiki/Main_Page")` | `web-automation.navigate.done` | `true` | `34,033` (no) | Clean initial load. |
| `0004` | **`26,329 ms`** | `web-automation.type(n76vc, "Apollo 11", submit: true)` | `web-automation.type.done` | **`false`** | `41,051` (baseline) | Landed on `/wiki/Apollo_11` with all facts in view, but timed out waiting to settle (`loading: loading`). |
| `0006` | `3,780 ms` | `web-automation.read(n67cy)` | `environment.view_not_settled` | `false` | `41,051` (**yes**) | Refused (`effectApplied: false`). |
| `0008` | `3,465 ms` | `web-automation.read(n67cy)` | `environment.view_not_settled` | `false` | `41,051` (**yes**) | Refused; repeat #2. |
| `0010` | `3,572 ms` | `web-automation.read(n67cy)` | `environment.view_not_settled` | `false` | `41,051` (**yes**) | Refused; repeat #3. |
| `0012` | `3,455 ms` | `web-automation.read(n67cy)` | `environment.view_not_settled` | `false` | `41,051` (**yes**) | Refused; repeat #4 -> triggered `watch-alerts.ndjson` `repeated_call` (`$0.019213`). |
| `0014` | `3,396 ms` | `web-automation.wait_for_text("Launch date")` | `environment.view_not_settled` | `false` | `41,051` (**yes**) | **Critical:** even `wait_for_text` refused while `"Launch date"` already in view. |
| `0016` | `3,426 ms` | `web-automation.read(n43v7)` | `environment.view_not_settled` | `false` | `41,051` (**yes**) | Refused on parent `tr` handle. |
| `0018` | `3,530 ms` | `web-automation.read(n67cy)` | `environment.view_not_settled` | `false` | `41,051` (**yes**) | Refused; 7th consecutive refusal (`core.no_progress.8`). |
| `0020` | *(stopped)* | `web-automation.read(n67cy)` | *(halted in-flight)* | — | — | Stopped cleanly via `pnpm.cmd lab stop real-wiki-r3`. |

---

## Commands Run & Observed Results

1. **Live run launch:**
   ```powershell
   $env:FLUXIQ_LAB_INSTANCE='real-wiki-r3'; pnpm.cmd lab real-attempt --task-file packages/test-runner/real-site-tasks/wikipedia-apollo-11.json --live-llm --llm-provider anthropic --llm-model claude-haiku-5-5 --llm-max-cost-usd 0.25 --attempts 2
   ```
   - Admitted as `real-wiki-r3` (`run-mxbqdljj-99afce12`), prelude built `scenario-lab` and `extension`, isolated Core built Next.js (`51s` compile + typecheck/static gen), visible Chrome opened side-panel chat (`view-dom input`), ran steps `0001–0020`, exited with code `1` upon supervisor stop.
2. **Live supervision & early stop:**
   - Monitored `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\real-wiki-r3-16976\watch-alerts.ndjson`, `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbqdljj-99afce12\watch-alerts.ndjson`, `watch-status.json`, and `steps/index.md` live.
   - Observed `repeated_call` alert at step `0012` (`$0.019213`) and 7 consecutive `environment.view_not_settled` refusals through step `0018`.
   - Executed `pnpm.cmd lab stop real-wiki-r3` -> exit code `0`: stopped launch `launch-mxbqcvgl-5015428d` (PID `16976`) and its process tree cleanly; verified `0` running background tasks.
3. **Forensic artifact audit:**
   - Inspected `entry.json`, `watch-status.json`, `watch-alerts.ndjson`, `steps/index.md`, `core.log`, and every step `0001–0020` (`meta.json`, `call.json`, `result.json`, `request.json`, `response.json`, `response.txt`, `decision.json`).

## Not Verified

- **Attempt 2 replay, offline simulation, judge verdict, and Flow chart generation (`flow.png`/`flow.svg`):** Not reached because Attempt 1 deadlocked on `environment.view_not_settled` and was stopped early to avoid burning the remaining `$0.216` budget.
- **Exact internal signal keeping `loading: loading` true on `/wiki/Apollo_11`:** This worker brief is read-only on source and scoped to run artifacts; checking `loading.ts` / browser tab status / Wikimedia network requests on `/wiki/Apollo_11` is the immediate next code-level diagnostic step.

## Artifact Paths

- **`steps/index.md`:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbqdljj-99afce12\steps\index.md`
- **`review.md`:** *(not generated — run stopped mid-Attempt 1)*
- **`attempt.json`:** *(not generated — run stopped mid-Attempt 1)*
- **`watch-alerts.ndjson`:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbqdljj-99afce12\watch-alerts.ndjson`
- **`debugs/<runId>.md`:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxbqdljj-99afce12.md`
- **`flow.png`:** *(not generated — no Flow saved)*
- **`flow.svg`:** *(not generated — no Flow saved)*
