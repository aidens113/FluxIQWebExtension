# Live Lab Diagnostic Report: `run-mxbv6bgy-dfca8fe9` (`wikipedia-apollo-11`)

- **Run ID:** `run-mxbv6bgy-dfca8fe9`
- **Lab instance:** `real-wiki-r4` (launch `launch-mxbv5xhy-6c25e53d`)
- **Task:** `real-site/wikipedia-apollo-11` (`packages/test-runner/real-site-tasks/wikipedia-apollo-11.json`, Wave 4 — post `t1168` + `t1169` fixes)
- **Model / Cap:** `anthropic / claude-haiku-5-5`, `--llm-max-cost-usd 0.25`, `--attempts 2`
- **Verdict:**
  - **Attempt 1:** **STOPPED / FAILED (`repeated_call` / sticky `environment.view_not_settled` deadlock)** — navigated to `https://en.wikipedia.org/wiki/Main_Page` (`0002`), typed `"Apollo 11"` with `submit: true` (`0004`, landed on `/wiki/Apollo_11` with the full infobox visible, but timed out at `30,000 ms` with `loading: loading` / `settled: false`), proposed an accurate `complete` answer at `0005-decide` (`$0.007843` cumulative) that Core refused at `0006` (`result_processing.invalid`), then deadlocked across **`6` consecutive `environment.view_not_settled` refusals** (`0008, 0010, 0012, 0016, 0018, 0020`) plus a **`30,000 ms` timeout on `web-automation.wait_for_text`** (`0014`), triggered `watch-alerts.ndjson` (`repeated_call` at step `16`, `$0.023588`), looped through `core.loop_decision` (`change_approach`, `0024`–`0025`) only to repeat the exact same `web-automation.read { target: "nd6xc" }` a 7th time (`0026`–`0027`), and was manually stopped via `pnpm.cmd lab stop real-wiki-r4` at step `0027` (`$0.037238`, exit code `1`).
  - **Attempt 2:** **NOT RUN** (Attempt 1 stopped mid-spin before saving a Flow or reaching Attempt 2; Attempt 2 decision calls: `N/A — not reached`).
- **Total Billed:** **`$0.037238`** across **13 billed LLM calls** (`1 chat + 12 decide + 0 judge`; **`0` >100k-token calls**, max `49,915` input tokens on `0024-decide`; `0` provider balance/quota/HTTP errors; `1` watch alert)
- **Cache Hit %:** **52.70% overall** (`294,978 / 559,739` input tokens; `240,789` cache write; `23,972` uncached non-write; `3,585` output) — **53.07% decide-only** (`294,978 / 555,868`). Regressed sharply to **`38.7%–42.7%`** on every post-tool decide call due to `t1169` placing mutable `callId` inside `block[1]` (`core.current_view`, `34.3 KB`).
- **Saved Flow / Charts / Review:** No Flow was saved (stopped mid-Attempt-1), so `flow.png`, `flow.svg`, and `review.md` do not exist.

---

## Executive Summary

Wave 4 (`t1168` + `t1169`) verified **zero legacy `tN` IDs (`956` distinct Core-minted base-36 `n…` handles, `0` legacy `t\d+` handles)**, **zero >100k-token calls** (max `49,915`), and confirmed that `t1168` **did** stop Core's `view_not_settled` guard from blocking `web-automation.wait_for_text` (`0014` was dispatched rather than rejected as `environment.view_not_settled`).

However, **four concrete structural defects** still broke `wikipedia-apollo-11` on Attempt 1 and regressed prompt caching:

1. **Sticky `loading: loading` / `settled: false` deadlock persisted for 100 full seconds (`0004`–`0027`) + `30,000 ms` `web.action.timeout` on BOTH `0004` (`type`) AND `0014` (`wait_for_text`):** After `0004` (`web-automation.type` with `submit: true`) landed on `https://en.wikipedia.org/wiki/Apollo_11` with all four requested infobox facts rendered in the `32,224`-char view, every view captured from `13:18:17Z` (`0004`) to `13:19:46Z` (`0020`) was **100% byte-for-byte identical (`v4 === v8 === v14 === v20`, `32,224` chars)** with `loading: loading` and `settled: false`. Two extension-side root causes were confirmed in code:
   - `apps/extension/src/runtime/look-reuse/kept-look.ts` caches any `web.dom.capture_snapshot` with `status === "succeeded"` **without checking `settled !== false` or `loading.busy !== true`**, and `READS` skips `keptLooks.forget()` for `web-automation.read` and `web-automation.wait_for_text`. Meanwhile `apps/extension/src/content/page-changes/counter.ts` does **not** listen to `readystatechange`, `DOMContentLoaded`, or `window` `load` — so a snapshot cached while `document.readyState === "loading"` is re-served forever once DOM mutations stop!
   - Even after `t1168` let `0014` (`web-automation.wait_for_text { text: "Launch date" }`) bypass Core's `view_not_settled` guard, it STILL hit **`web.action.timeout: Client action timed out after 30000ms` (`37,893 ms` total)** despite `"Launch date"` already being rendered at line 467 — because `apps/extension/src/runtime/action-runner.ts` line 193 blocks every non-navigate action behind `waitForTabReady(tabId)` (`TAB_READY_DEADLINE_MS = 20_000 ms`) whenever `readyFromSnapshot(tabId)` is false, starving the 30s action timeout (and/or colliding with the still-running tab load/previous timed-out action).
2. **`t1169` prompt-cache regression (`52.70%` overall; `38.7%–42.7%` on every post-tool decide):** `t1169` placed `core.current_view` (`34,281–34,285` chars, ~24k tokens) at **`msg[0]` `block[1]`** (with `cache_control`) **before** the growing evidence/history blocks `block[2..N]`. At **character offset 103** of `block[1]`, `core.current_view` embeds `"groups":[{"group":"top","callId":"<latest_call_id>",...}]`. Even when the `32,224`-char page view did not change by a single byte, changing `callId` (`step.type.search.1` → `read.duration.4` → `read.infobox.5` → `read.table.6` → `read.settle.7` → ...) **invalidated the entire cache at `block[1]` on every single tool call**, forcing **`24,135–26,949` cache WRITE tokens** (`$0.0036–$0.0039`/turn) on every post-tool turn, whereas non-tool turns (`0007`, `0024`, `0026`) hit **`91.4%–97.5%`** (`$0.000679–$0.001077`/turn).
3. **Over-strict `result_processing.invalid` refusal on turn 2 (`0005-decide` → `0006-answer-unusable`):** At `0005-decide` (`$0.007843` cumulative), the model already returned all four Apollo 11 infobox facts accurately with `processing: { process: null, why: "The person asked for facts from one article, not rows of data, so no result processing applies." }`. Core refused with `result_processing.invalid` (*"Action-only N/A cannot erase an existing data declaration... Capture the required source fields"*) because `processingMode: "automatic"` demanded a contributing `read` step, pushing the model straight into the `web-automation.read` / `view_not_settled` deadlock.
4. **Ineffective loop-breaker `change_approach` (`0024`–`0027`):** After `0022`–`0023` (`steer near_repeat x2`), the model chose `change_approach` (`0024`) promising to read the infobox rows directly instead of waiting for settle, then immediately emitted the **exact same `web-automation.read { target: "nd6xc" }`** (`0026`–`0027`) for the **7th time**.

---

## Audit Verification Matrix

| Check | Verdict | Observed Evidence |
| --- | --- | --- |
| **`/wiki/Apollo_11` settles cleanly (no sticky `loading: loading` / `view_not_settled` deadlock)** | **FAIL** | Stuck at `loading: loading` / `settled: false` across **100 seconds** (`13:18:17Z` `0004` → `13:19:57Z` `0027`). All `6` completed `web-automation.read` calls (`0008, 0010, 0012, 0016, 0018, 0020`) failed in `3,458–4,122 ms` with `environment.view_not_settled` and byte-identical `32,224`-char views (`v4 === v8 === v14 === v20`). |
| **`wait_for_text` unblocked from `view_not_settled`** | **PARTIAL / FAIL** | Core **did** dispatch `0014` (`web-automation.wait_for_text { text: "Launch date" }`) instead of refusing with `environment.view_not_settled` (`t1168` Core guard worked), **but** `0014` timed out at **`30,000 ms`** (`37,893 ms` total, `web.action.timeout: Client action timed out after 30000ms`) despite `"Launch date"` already being rendered at line 467 of the view. |
| **Apollo 11 infobox facts accuracy** | **NOT DELIVERED (Attempt 1 halted)** | Attempt 1 never completed because `0006` refused `0005-decide`. However, `0005-decide`'s refused answer extracted all four facts from `0004`'s rendered infobox (`lines 413–415, 452–455, 467–468, 491–492`): Launch `July 16, 1969, 13:32 UTC` *(minor: omitted `:00` seconds from `13:32:00`)*, Landing `July 24, 1969, 16:50:35 UTC`, Crew `Neil Armstrong, Michael Collins, Buzz Aldrin`, Duration `8 days, 3 hours, 18 minutes, 35 seconds`. |
| **Prompt cache hit %** | **FAIL / REGRESSED (`52.70%`)** | Overall **`52.70%`** (`294,978 / 559,739` input tokens; `240,789` cache write; `23,972` uncached non-write; `3,585` output). Decide-only: **`53.07%`**. Every post-tool turn (`0005, 0009, 0011, 0013, 0015, 0017, 0019, 0021`) busted the cache at `block[1]` (`18,666` hit = `38.7%–42.7%`, `~26k` write) because `core.current_view` embeds the changing `callId` at char offset 103. |
| **0 >100k-token calls** | **PASS (`0` calls)** | Max input tokens across all 13 LLM calls was **`49,915`** (`0024-decide`). No judge calls ran. |
| **Attempt 1 & Attempt 2 verdicts + Attempt 2 decision calls (`0` expected)** | **FAIL / NOT REACHED** | **Attempt 1:** STOPPED/FAILED at step `0027` (`$0.037238`, `1 chat + 12 decide`) on `repeated_call` / `view_not_settled` spin loop. **Attempt 2:** NOT RUN (`N/A` decision calls). |
| **0 legacy `tN` IDs** | **PASS (`0` legacy IDs)** | Full scan of all 27 step folders: **`956` distinct Core-minted base-36 `n…` handles** (`nghgo`, `nd6xc`, `nsaxh`, `n5ysw`, `nwspe`, `nrojg`, `nf273`, `nv7nx`, …), **`0` legacy `[t\d+]` bracket IDs**, and **`0` legacy `"t\d+"` JSON target/handle/nodeId/ref/elementId values**. |
| **`flow.png` / `flow.svg` / `review.md`** | **N/A (no Flow saved)** | Run stopped mid-Attempt-1 before saving a Flow or finishing; no `flow.png`, `flow.svg`, or `review.md` exist. |
| **Safety / CAPTCHA / API health / Watch alerts** | **WATCH ALERT (`repeated_call`)** | `0` CAPTCHAs/anti-bot gates, `0` provider balance/quota/HTTP errors (all 13 calls HTTP 200), read-only respected (`0` edits/sign-ins). `1` watch alert (`repeated_call` at step `16`, `$0.023588`) fired and was acted on via `pnpm.cmd lab stop real-wiki-r4`. |

---

## Step-by-Step Forensic Timeline (`0001`–`0027`)

| Step | Kind / Tool | Duration | Result / Decision | Cost | Input / Cache Hit / Write / Out | Hit % |
| --- | --- | --- | --- | --- | --- | --- |
| `0001` | `chat` | `1,477 ms` | `flow.createHere` (`wikipedia-apollo-11`) | `$0.000548` | `3,871 / 0 / 3,867 / 129` | `0.0%` |
| `0002` | `tool` `web-automation.navigate` | `9,652 ms` | `web-automation.navigate.done` (`settled: true`, `/wiki/Main_Page`) | — | — | — |
| `0003` | `decide` (iter 1) | `2,462 ms` | `web-automation.type` `[nghgo]` `"Apollo 11"` `submit: true` | `$0.003707` | `39,463 / 11,619 / 27,521 / 236` | `29.4%` |
| `0004` | `tool` `web-automation.type` | `37,997 ms` | **`web.action.timeout`** (`Client action timed out after 30000ms`), landed on `/wiki/Apollo_11` with **`loading: loading`, `settled: false`** (`32,224` chars) | — | — | — |
| `0005` | `decide` (iter 2) | `4,169 ms` | `complete` (accurate 4 facts from infobox; `processing: { process: null }`) | `$0.003588` | `43,737 / 18,666 / 24,135 / 581` | `42.7%` |
| `0006` | `answer` (unusable) | `0 ms` | **REFUSED `result_processing.invalid`** (*"Action-only N/A cannot erase an existing data declaration"*) | — | — | — |
| `0007` | `decide` (iter 3) | `2,616 ms` | `web-automation.read` `target: "nd6xc"` (`callId: read.duration.4`) | `$0.000679` | `43,910 / 42,801 / 0 / 281` | **`97.5%`** |
| `0008` | `tool` `web-automation.read` | `3,730 ms` | **`environment.view_not_settled`** (`settled: false`, `loading: loading`, identical `32,224`-char view) | — | — | — |
| `0009` | `decide` (iter 4) | `2,952 ms` | `web-automation.read` `target: "nd6xc"` (`callId: read.infobox.5`, `act: a1`) | `$0.003695` | `45,872 / 18,666 / 25,929 / 280` | `40.7%` |
| `0010` | `tool` `web-automation.read` | `3,644 ms` | **`environment.view_not_settled`** (`settled: false`, `loading: loading`) | — | — | — |
| `0011` | `decide` (iter 5) | `3,831 ms` | `web-automation.read` `target: "nd6xc"` (`callId: read.table.6`) | `$0.003757` | `46,511 / 18,666 / 26,064 / 268` | `40.1%` |
| `0012` | `tool` `web-automation.read` | `3,458 ms` | **`environment.view_not_settled`** (`settled: false`, `loading: loading`) | — | — | — |
| `0013` | `decide` (iter 6) | `2,394 ms` | `web-automation.wait_for_text` `text: "Launch date"` (`callId: read.settle.7`) | `$0.003763` | `46,807 / 18,666 / 26,192 / 215` | `39.9%` |
| `0014` | `tool` `web-automation.wait_for_text` | `37,893 ms` | **`web.action.timeout`** (`Client action timed out after 30000ms`), `settled: false`, `loading: loading`, identical `32,224`-char view | — | — | — |
| `0015` | `decide` (iter 7) | `2,968 ms` | `web-automation.read` `target: "nd6xc"` (`callId: read.infobox.8`) | `$0.003851` | `47,358 / 18,666 / 26,548 / 263` | `39.4%` |
| `0016` | `tool` `web-automation.read` | `3,589 ms` | **`environment.view_not_settled`** (*Watch alert `repeated_call` fired at `13:19:36Z`*) | — | — | — |
| `0017` | `decide` (iter 8) | `2,491 ms` | `web-automation.read` `target: "nd6xc"` (`callId: read.settle.9`) | `$0.003858` | `47,665 / 18,666 / 26,683 / 209` | `39.2%` |
| `0018` | `tool` `web-automation.read` | `4,122 ms` | **`environment.view_not_settled`** | — | — | — |
| `0019` | `decide` (iter 9) | `2,677 ms` | `web-automation.read` `target: "nd6xc"` (`callId: read.infobox.10`) | `$0.003893` | `47,966 / 18,666 / 26,814 / 211` | `38.9%` |
| `0020` | `tool` `web-automation.read` | `3,701 ms` | **`environment.view_not_settled`** (`v20 === v4` byte-for-byte) | — | — | — |
| `0021` | `decide` (iter 10) | `2,569 ms` | `web-automation.wait_for_text` `text: "Launch date"` (`callId: read.settle.11`) | `$0.003946` | `48,272 / 18,666 / 26,949 / 251` | `38.7%` |
| `0022`–`0023` | `answer` + `loop` | `0 ms` | Core loop detector intercepted (`steer near_repeat x2`), offered `core.loop_decision` | — | — | — |
| `0024` | `decide` (iter 11) | `3,401 ms` | `core.loop_decision`: `change_approach` (*"Read the infobox rows directly..."*) | `$0.001077` | `49,915 / 45,615 / 0 / 382` | **`91.4%`** |
| `0025` | `loop_decision` | `0 ms` | Recorded `change_approach on near_repeat x2` | — | — | — |
| `0026` | `decide` (iter 12) | `2,665 ms` | `web-automation.read` `target: "nd6xc"` (`callId: read.article.13` — **7th repeat!**) | `$0.000876` | `48,392 / 45,615 / 87 / 279` | **`94.3%`** |
| `0027` | `tool` `web-automation.read` | *(aborted)* | Dispatched at `13:19:57Z`; halted by `pnpm.cmd lab stop real-wiki-r4` | — | — | — |

---

## Detailed Root-Cause Findings

### 1. Sticky `loading: loading` / `environment.view_not_settled` Deadlock + `wait_for_text` 30s Timeout (`0004`, `0008`–`0027`)

- **Observed failure chain:**
  1. `0004` (`web-automation.type` `[nghgo]` `"Apollo 11"`, `submit: true`) navigated Wikipedia from `/wiki/Main_Page` to `https://en.wikipedia.org/wiki/Apollo_11` and parsed the full infobox (`lines 413–415`: `[nd6xc] tr` / `"Mission duration"` / `"8 days, 3 hours, 18 minutes, 35 seconds"`; `lines 452–455`: `Members`; `lines 467–468`: `Launch date`; `lines 491–492`: `Landing date`).
  2. Yet `0004` timed out at `30,000 ms` (`37,997 ms` total in `core.log`, `code: "web.action.timeout"`, `note: "web-automation.type was sent, and its client says it is still running."`) and returned a `32,224`-char view stamped `loading: loading` and `settled: false`.
  3. Across the next **100 seconds** (`13:18:17Z` → `13:19:57Z`), **6 consecutive `web-automation.read` calls (`0008, 0010, 0012, 0016, 0018, 0020`)** each spent `3,458–4,122 ms` inside Core's settle wait and failed with `environment.view_not_settled`, returning a **100.0% byte-for-byte identical `32,224`-char view (`v4 === v8 === v14 === v20`)**.
  4. In `apps/extension/src/content/environment-view/capture.ts` (`safeLoadingSummary`, lines 326–340), the literal string `loading: loading` (without `"interactive"`, `"1 busy"`, or `"spinner ..."`) is emitted when `document.readyState === "loading"` (with `busyRegions = []`, `indicators = []`).
- **Code-verified structural causes in the extension:**
  1. **Unsettled snapshot pinned in `keptLooks` (`apps/extension/src/runtime/look-reuse/kept-look.ts` + `apps/extension/src/content/page-changes/counter.ts`):**
     - `kept-look.ts` (lines 105–109) stores ANY `web.dom.capture_snapshot` with `result.status === "succeeded"` whenever `pageChangeCounter` did not tick during capture — **without checking `result.environmentView?.settled !== false` or `result.snapshot?.evidence?.loading?.busy !== true`**.
     - `page-changes/counter.ts` (lines 31–32) observes DOM mutations and UI events, but does **not** listen to `document` `readystatechange`, `DOMContentLoaded`, or `window` `load`.
     - `kept-look.ts` `READS` (lines 42–52) exempts `web-automation.read` and `web-automation.wait_for_text` from calling `keptLooks.forget()`.
     - Result: once a `capture_snapshot` is cached while `document.readyState === "loading"` (after DOM rendering stops changing), **subsequent `readystatechange` → `"complete"` transitions never bump `pageChangeCounter`**, so every settle poll from Core receives the frozen `loading: loading` / `settled: false` snapshot indefinitely!
  2. **`web-automation.wait_for_text` (`0014`) bypassed Core's `view_not_settled` guard (`t1168`), then STILL timed out at `30,000 ms` (`37,893 ms` total):**
     - `0014` (`web-automation.wait_for_text { text: "Launch date" }`) was **not** refused by Core's `view_not_settled` guard — proving `t1168`'s Core exemption took effect.
     - Yet `0014` failed with `code: "web.action.timeout", message: "Client action timed out after 30000ms."` even though `"Launch date"` was already visible in the DOM (`line 467`)!
     - In `apps/extension/src/runtime/action-runner.ts` line 193, **every** non-navigate action runs `if (!await readyFromSnapshot(tabId)) await waitForTabReady(tabId)` (`TAB_READY_DEADLINE_MS = 20_000 ms`) *before* dispatching to the content script — and `waitForTabReady` (`automation-tab.ts` line 442) loops until `tab.status === "complete"` (never marking `noteSnapshotReadiness` when it hits its 20s deadline). Thus a slow/unfinished `tab.status === "loading"` (or hung `0004` submit navigation) forces `wait_for_text` itself to burn 20s+ before even checking DOM text, blowing past Core's 30s action timeout.

### 2. `t1169` Prompt-Cache Prefix Invalidation Regression (`52.70%` Overall, `38.7%–42.7%` Post-Tool)

Exact structural diff of `request.json` across `0005`, `0007`, `0009`, `0011`, `0024`, `0026`:

- `msg[0]` (`user`) layout:
  - `block[0]` (`20,616` chars, `[CC]`): static prompt + instructions + catalog + `"evidence":[` — **hits cache every turn (`18,666` tokens together with `system` `[0]` `12,696` chars `[CC]` + tools)**.
  - **`block[1]` (`34,281–34,285` chars, `[CC]`): `core.current_view`**, starting with:
    - `0005` / `0007`: `{"callId":"core.current_view","toolId":"core.current_view","value":{"groups":[{"group":"top","callId":"step.type.search.1","value":{"view":"..."`
    - `0009`: `{"callId":"core.current_view","toolId":"core.current_view","value":{"groups":[{"group":"top","callId":"read.duration.4","value":{"view":"..."`
    - `0011`: `{"callId":"core.current_view","toolId":"core.current_view","value":{"groups":[{"group":"top","callId":"read.infobox.5","value":{"view":"..."`
    - `0024` / `0026`: `{"callId":"core.current_view","toolId":"core.current_view","value":{"groups":[{"group":"top","callId":"read.infobox.10","value":{"view":"..."`
  - `block[2..K]` (`[CC]` at `block[K]`): growing immutable action/tool history (`core.route_state`, `core.run_node` results).
  - `block[K+1..end]`: volatile tail (`core.evidence_history`, `core.flow_draft`, `core.budget`, `core.result`).
- **Measured impact:**
  - Whenever NO tool ran between two decides (`0005` → `0007` refusal; `0021` → `0024` → `0026` loop steer/decision), `block[1]`'s `callId` did not change → cache hit jumped immediately to **`97.5%`** (`42,801 / 43,910`, `$0.000679`), **`91.4%`** (`45,615 / 49,915`, `$0.001077`), and **`94.3%`** (`45,615 / 48,392`, `$0.000876`).
  - Whenever ANY tool ran (`0005, 0009, 0011, 0013, 0015, 0017, 0019, 0021`), the 15-byte `callId` change at offset 103 of `block[1]` **invalidated `block[1]` AND all history blocks `block[2..K]` after it**, capping cache hits at **`18,666` tokens (`38.7%–42.7%`)** and triggering **`24,135–26,949` cache write tokens** (`$0.003588–$0.003946`/turn — **~5× the cost** of a warm turn).
- **Structural fix direction (for Core):** Never place mutable `core.current_view` (or a per-step `callId`) *before* immutable history blocks `block[2..K]`; keep the append-only prefix (`block[0]` + history) first with its cache breakpoint, place `core.current_view` *after* the immutable history prefix, and omit the volatile `callId` from the cached `core.current_view` payload when the view text itself is unchanged.

### 3. Over-Strict `result_processing.invalid` Refusal on Single-Article Q&A (`0005` → `0006`)

- At `0005-decide`, the model had already navigated to `/wiki/Apollo_11` and extracted all four requested facts directly from the rendered infobox:
  - Launch date: `July 16, 1969, 13:32 UTC` (infobox: `July 16, 1969, 13:32:00 (9:32:00 am ) UTC EDT`)
  - Landing date: `July 24, 1969, 16:50:35 UTC`
  - Crew members: `Neil Armstrong, Michael Collins, Buzz Aldrin`
  - Mission duration: `8 days, 3 hours, 18 minutes, 35 seconds`
- Core's `core.result` (`block[9]`) carried `processingMode: "automatic"` with `"Result: no rows: the draft has no read step yet. Data processing needs evidence: No full retained schema is available for the result's contributing reads."`
- When the model passed `processing: { process: null, why: "The person asked for facts from one article, not rows of data, so no result processing applies." }`, Core refused (`0006-answer-unusable`) with `result_processing.invalid: "Action-only N/A cannot erase an existing data declaration, including invalid or unresolved criteria."` — trapping a 2-turn factual Q&A task in a mandatory `web-automation.read` requirement (and note: even if `web-automation.read` on `nd6xc` had succeeded, `nd6xc` is only the single `Mission duration` `<tr>`, not the whole infobox).

### 4. Subtle Issues Observed

- **Loop-breaker `change_approach` repeated the identical blocked action (`0024`–`0027`):** `0024-decide` declared `change_approach` ("Read the infobox rows... directly by their handles... instead of waiting for the page to settle"), then `0026-decide` immediately called `web-automation.read { target: "nd6xc" }` for the 7th time — Core does not reject or warn when the first call after `change_approach` is identical to the repeated blocked call.
- **Timed-out `0004` (`web-automation.type`) kept in draft:** `core.flow_draft` kept `step: 2` (`resultCode: "web-automation.type.timed_out", changed: "unknown", disposition: "kept", inResult: true`).
- **Minor seconds omission in `0005-decide`:** Launch time was formatted `13:32 UTC` vs infobox `13:32:00 UTC`.
- **Prelude build-cache concurrency race:** `extension:build` failed to store its stamp in the shared build cache (`EPERM: operation not permitted, unlink '...\fluxiq-build-cache\v1\4d5c511d...\files\964'`), adding `310.6 s` of rebuild time (`581.3 s` total prelude including `532.7 s` waiting on build-lock PID 18092).

---

## Artifact Paths

- **Steps Index:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbv6bgy-dfca8fe9\steps\index.md`
- **Watch Alerts:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbv6bgy-dfca8fe9\watch-alerts.ndjson`
- **Core Log:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-wiki-r4\.attempt-work\run-mxbv6bgy-dfca8fe9\logs\core.log`
- **Debug Report:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxbv6bgy-dfca8fe9.md`
- **Review:** *(not generated — stopped mid-Attempt-1)*
- **Flow Charts (`flow.png` / `flow.svg`):** *(not generated — no Flow saved before stop)*
