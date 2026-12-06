# Debug Report — `run-mxbyljja-0daecf15` (`wikipedia-apollo-11`, Wave 5)

## Outcome

**FAIL / STOPPED (Attempt 1 aborted mid-spin-loop; Attempt 2 not run).**

Live Wave 5 run (post `t1170` + `t1171` fixes) for `packages/test-runner/real-site-tasks/wikipedia-apollo-11.json` hit a **sticky `loading: loading` / `environment.view_not_settled` deadlock** immediately after submitting the Wikipedia search (`Step 0006`). Across 13 consecutive tool steps over 128 seconds (`Steps 0006–0032`), the environment returned the **exact same byte-for-byte 25,315-char partial view** (`SHA-256: eb7958134abc`, `loading: loading`, `settled: false`), rejecting every `web-automation.read` / `web-automation.read_list` with `environment.view_not_settled` and timing out `web-automation.wait_for_text` after 30,000ms. Manually stopped via `pnpm.cmd lab stop real-wiki-r5` at Step 33 (`$0.041315` spent of `$0.25` cap) to prevent runaway spend.

---

## Run Summary

| Field | Value |
| --- | --- |
| Run ID | `run-mxbyljja-0daecf15` |
| Lab Instance | `real-wiki-r5` |
| Task | `real-site/wikipedia-apollo-11` (`packages/test-runner/real-site-tasks/wikipedia-apollo-11.json`) |
| Provider / Model | `anthropic` / `claude-haiku-5-5` |
| Budget Cap | `$0.25` |
| Attempt 1 Verdict | **FAIL / STOPPED** (manually halted at Step 33 due to non-progressing `environment.view_not_settled` spin loop) |
| Attempt 2 Verdict | **NOT RUN** (aborted during Attempt 1) |
| Attempt 2 Decision Calls | `0` (Attempt 2 did not run) |
| Settled Cost | `$0.041315` (16 completed LLM calls: 1 `chat` `$0.000548` + 15 `decide` `$0.040766`; Step 33 `decide` in-flight when stopped) |
| Total Input Tokens | `658,600` (`366,277` cache hit / `292,323` cache miss / `261,624` cache write; `3,758` output) |
| Prompt Cache Hit % | **55.6%** overall (29.4% -> 59.6% across decide steps) |
| Calls > 100k Tokens | **0** (max single call: `47,040` tokens at Step 0031) |
| Legacy `tN` IDs | **0** (all handles use Core hash-ID format `[n....]`) |
| Watchdog Alerts | **0 bytes** (`watch-alerts.ndjson` stayed empty despite 14 non-progressing steps) |
| Saved Flow / Charts | None (`review.md`, `flow.png`, `flow.svg` not produced because Attempt 1 aborted) |

---

## Paths

- **Steps Index**: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbyljja-0daecf15\steps\index.md`
- **Review**: Not generated (`C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbyljja-0daecf15\review.md` does not exist — Attempt 1 stopped before completion)
- **Debug Report**: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxbyljja-0daecf15.md`
- **Flow Charts**: Not generated (`flow.png` / `flow.svg` do not exist — no Flow saved)
- **Core Log**: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-wiki-r5\.attempt-work\run-mxbyljja-0daecf15\logs\core.log`
- **Watch Alerts**: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\real-wiki-r5-7204\watch-alerts.ndjson` (0 bytes)

---

## Step-by-Step Forensic Audit (All 33 Steps)

| Step | Kind | Duration | Tool / Node | Result / Summary | Input Tokens (Hit / Write) | Cache Hit % | Cost |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0001 | chat | 1,466ms | `flow.createHere` | `ok` | 3,871 (0 / 3,867) | 0.0% | `$0.000548` |
| 0002 | tool | 14,149ms | `web-automation.navigate` (`Main_Page`) | `web-automation.navigate.done` (`settled: true`, 33,399 chars, hash `b948c0ac0856`) | - | - | - |
| 0003 | decide | 3,006ms | `web-automation.type` (`nbbn2`, `"Apollo 11"`, `submit: true`, `consequences: ["send_or_publish"]`) | `tool_call` | 39,564 (11,619 / 27,622) | 29.4% | `$0.003724` |
| 0004 | tool | 25ms | `web-automation.type` | `answer_first.outside_scope` (`send_or_publish` disallowed) | - | - | - |
| 0005 | decide | 2,656ms | `web-automation.type` (`nbbn2`, `"Apollo 11"`, `submit: true`, `consequences: []`) | `tool_call` | 40,270 (20,930 / 18,456) | 52.0% | `$0.002737` |
| 0006 | tool | 38,744ms | `web-automation.type` | **`web-automation.type.timed_out`** (`web.action.timeout` 30s; URL now `/wiki/Apollo_11`, `loading: loading`, `settled: false`, 25,315 chars, hash `eb7958134abc`) | - | - | - |
| 0007 | decide | 2,448ms | `web-automation.read` (`target: "nbbn2"`) | `tool_call` | 39,412 (21,075 / 17,188) | 53.5% | `$0.002575` |
| 0008 | tool | 4,610ms | `web-automation.read` | **`environment.view_not_settled`** (same view `eb7958134abc`, `loading: loading`, `settled: false`) | - | - | - |
| 0009 | decide | 2,611ms | `web-automation.read` (`target: {handle: "nbbn2"}`) | `tool_call` | 41,653 (22,731 / 17,573) | 54.6% | `$0.002675` |
| 0010 | tool | 3,827ms | `web-automation.read` | **`environment.view_not_settled`** (same view `eb7958134abc`) | - | - | - |
| 0011 | decide | 2,560ms | `web-automation.read` (`target: {handle: "nt3dm"}`) | `tool_call` | 41,967 (24,526 / 15,910) | 58.4% | `$0.002513` |
| 0012 | tool | 3,477ms | `web-automation.read` | **`environment.view_not_settled`** (same view `eb7958134abc`) | - | - | - |
| 0013 | decide | 2,577ms | `web-automation.read` (`target: {handle: "nt3dm"}`) | `tool_call` | 42,279 (24,658 / 15,910) | 58.3% | `$0.002522` |
| 0014 | tool | 3,539ms | `web-automation.read` | **`environment.view_not_settled`** (same view `eb7958134abc`) | - | - | - |
| 0015 | decide | 2,392ms | `web-automation.read_list` (`list: "nt3dm"`) | `tool_call` | 42,590 (24,790 / 15,910) | 58.2% | `$0.002526` |
| 0016 | tool | 3,704ms | `web-automation.read_list` | **`environment.view_not_settled`** (same view `eb7958134abc`) | - | - | - |
| 0017 | decide | 2,890ms | `web-automation.read` (`target: {handle: "nt3dm"}`) | `tool_call` | 44,576 (24,922 / 17,587) | 55.9% | `$0.002761` |
| 0018 | tool | 3,701ms | `web-automation.read` | **`environment.view_not_settled`** (same view `eb7958134abc`) | - | - | - |
| 0019 | decide | 3,311ms | `web-automation.wait_for_text` (`"This article is about the 1969 crewed lunar mission"`) | `tool_call` (`act: a1`) | 44,888 (26,731 / 15,910) | 59.6% | `$0.002641` |
| 0020 | tool | 37,953ms | `web-automation.wait_for_text` | **`web-automation.wait_for_text.timed_out`** (`web.action.timeout` 30s even though text is on L371 of the view; same view `eb7958134abc`) | - | - | - |
| 0021 | decide | 2,975ms | `web-automation.read_list` (`list: "nt3dm"`) | `tool_call` | 45,474 (26,863 / 16,135) | 59.1% | `$0.002664` |
| 0022 | tool | 3,708ms | `web-automation.read_list` | **`environment.view_not_settled`** (same view `eb7958134abc`) | - | - | - |
| 0023 | decide | 2,887ms | `web-automation.read` (`target: {handle: "nt3dm"}`) | `tool_call` | 45,784 (27,220 / 15,912) | 59.5% | `$0.002673` |
| 0024 | tool | 3,406ms | `web-automation.read` | **`environment.view_not_settled`** (same view `eb7958134abc`) | - | - | - |
| 0025 | decide | 2,549ms | `web-automation.read` (`target: {handle: "nt3dm"}`) | `tool_call` | 46,096 (27,354 / 15,910) | 59.3% | `$0.002656` |
| 0026 | tool | 3,762ms | `web-automation.read` | **`environment.view_not_settled`** (same view `eb7958134abc`) | - | - | - |
| 0027 | decide | 2,516ms | `web-automation.read` (`target: {handle: "nt3dm"}`) | `tool_call` | 46,412 (27,486 / 15,912) | 59.2% | `$0.002673` |
| 0028 | tool | 3,404ms | `web-automation.read` | **`environment.view_not_settled`** (same view `eb7958134abc`) | - | - | - |
| 0029 | decide | 2,626ms | `web-automation.read` (`target: {handle: "nt3dm"}`) | `tool_call` | 46,724 (27,620 / 15,910) | 59.1% | `$0.002709` |
| 0030 | tool | 3,419ms | `web-automation.read` | **`environment.view_not_settled`** (same view `eb7958134abc`) | - | - | - |
| 0031 | decide | 2,593ms | `web-automation.read` (`target: {handle: "nt3dm"}`) | `tool_call` | 47,040 (27,752 / 15,912) | 59.0% | `$0.002717` |
| 0032 | tool | 4,502ms | `web-automation.read` | **`environment.view_not_settled`** (same view `eb7958134abc`) | - | - | - |
| 0033 | decide | - | in-flight when stopped | Aborted by `pnpm.cmd lab stop real-wiki-r5` | - | - | - |

---

## Key Diagnostic Findings

### 1. Primary Blocker — Sticky `loading: loading` / `environment.view_not_settled` Deadlock Still Reproduces on `/wiki/Apollo_11`
- Submitting Wikipedia's search box (`web-automation.type` with `submit: true` on `[nbbn2]` at Step 0006) triggered a full-page navigation from `https://en.wikipedia.org/wiki/Main_Page` to `https://en.wikipedia.org/wiki/Apollo_11`, and **timed out after 30,000ms** (`web.action.timeout`, total 38,744ms).
- The returned view (`25,315` chars, 372 lines, SHA-256 `eb7958134abc`) showed:
  - `The environment is still changing; this view may be out of date.`
  - `title: "Apollo 11 - Wikipedia"`
  - `url: https://en.wikipedia.org/wiki/Apollo_11`
  - `loading: loading` (`settled: false`)
  - View ended at line 372 `[ni75x] link "Apollo 11 (disambiguation)"` — **zero infobox, zero lead paragraph, zero Apollo 11 facts** (lines 208–316 are 100+ interlanguage links).
- Across **128 seconds** (`14:54:47Z` to `14:56:55Z`, Steps 0006–0032), **every single tool call returned the exact same byte-for-byte view (`eb7958134abc`)** with `loading: loading` and `settled: false`.
- **Critical forensic clue (Step 0020)**: `web-automation.wait_for_text` searched for `"This article is about the 1969 crewed lunar mission"`, which was **already present on line 371 of the view**. Yet `wait_for_text` **also timed out after 30,000ms** (`ms=37,953`, `web.action.timeout`)!
  - This strongly indicates that after the `type(..., submit: true)` navigation timeout at Step 0006, either (a) the tab's Chrome/content-script action channel or `loading` state remained wedged (or `chrome.tabs.get` / content script stayed stuck in `loading` while client actions queued behind the still-running timed-out `type` command — note Step 0006's message: `"web-automation.type was sent, and its client says it is still running"`!), AND (b) every `read`/`read_list` was short-circuited in ~3.5–4.5s by `environment.view_not_settled` without ever obtaining a fresh settled snapshot.
  - Because `t1170` / `t1171` did not prevent this exact deadlock when triggered by `type(..., submit: true)` full-page navigation on Wikipedia, **the `loading: loading` / wedged-after-timeout-action root cause on `/wiki/Apollo_11` is NOT yet resolved**.

### 2. Prompt Cache Invalidation Bug — ~15,910 Tokens Re-Cached Every Single Turn (55.6% Overall Hit Rate)
- Total cache hit rate was **55.6%** (`366,277 / 658,600`), with `cache_creation_input_tokens` stuck at **15,910–15,912 tokens on every turn** from Step 0011 through Step 0031 even though the view was byte-for-byte identical.
- Diffing `0011-decide/request.json` vs `0013-decide/request.json` reveals the exact cause:
  - In `messages[0].content`, the large `core.current_view` block (`26,838–29,309` chars, ~15.9k tokens, marked `cache_control: ephemeral`) is placed **AFTER** both the growing evidence step list AND the changing `core.no_progress.<N>` block (`Block[18]` in Step 0031, right before `Block[19]` `core.current_view`).
  - Every turn appends a new step and increments `core.no_progress.<N>` ahead of `core.current_view`, **busting the cache prefix immediately before the 27KB view block** and forcing Anthropic to bill ~15,910 cache-write tokens on every single decision call.

### 3. Lab Watchdog Blind Spot — `watch-alerts.ndjson` Remained 0 Bytes Through 14 Non-Progressing Steps
- Core itself detected the stall and injected `core.no_progress.14` (`stepsWithoutProgress: 14`, `repeatingToolIds: ["core.run_node"]`), yet:
  - `watch-alerts.ndjson` stayed **0 bytes**.
  - `watch-status.json` reported `"loops": 0, "loopDecisions": 0, "decisionsWithoutAct": 3, "stepsSinceEvidence": 5, "alerts": 0`.
- Every `environment.view_not_settled` step recorded `status: "ok"` and `loopVerdict: "read"`, so the lab watcher never raised an alert. Without manual live supervision, the run would have burned through the full `$0.25` budget (~90 more identical turns).

### 4. Minor Issues Observed
- **Step 0003–0004 wasted turn (`$0.002737`)**: Haiku tagged `web-automation.type(..., submit: true)` on Wikipedia's search box with `consequences: ["send_or_publish"]`, triggering `answer_first.outside_scope` before retrying with `consequences: []` at Step 0005.
- **Extension build cache write EPERM**: During prelude, `extension:build` completed in 302.5s but could not store its shared cache stamp due to `EPERM: operation not permitted, unlink 'C:\Users\osrs_\AppData\Local\fluxiq-build-cache\v1\42f58a48e7b42ef8aa7865d7c6f4053e5f086816ebe8fb42433163a22c6ee93a\files\818'` (likely concurrent Wave 5 build contention on Windows).

### 5. Verified Clean
- **0 legacy `tN` IDs** in any view or tool call (all handles are Core `[n....]` hash IDs).
- **0 LLM calls > 100k tokens** (max `47,040`).
- **No CAPTCHA / anti-bot / API quota errors** encountered; all Anthropic calls returned HTTP 200.
- **No lingering processes** left after `pnpm.cmd lab stop real-wiki-r5`.

---

## Commands Run & Observed Results

1. `$env:FLUXIQ_LAB_INSTANCE='real-wiki-r5'; pnpm.cmd lab real-attempt --task-file packages/test-runner/real-site-tasks/wikipedia-apollo-11.json --live-llm --llm-provider anthropic --llm-model claude-haiku-5-5 --llm-max-cost-usd 0.25 --attempts 2`
   - Launched `run-mxbyljja-0daecf15`; entered non-progressing `environment.view_not_settled` spin loop from Step 0006 through Step 0032 (`$0.041315`).
2. `pnpm.cmd lab stop real-wiki-r5`
   - Exited 0; stopped launch `launch-mxbykyxa-c8acdf6a` (PID 7204) and process tree cleanly; recorded 1 finish entry in ledger.
3. Read-only forensic Node/PowerShell audits over all 33 step folders, `core.log`, `watch-status.json`, `watch-alerts.ndjson`, and `0011-decide`/`0013-decide`/`0031-decide` request payloads.

---

## Not Verified

- Apollo 11 infobox fact extraction & prose-answer verification (never reached due to sticky `loading: loading` / `environment.view_not_settled` deadlock).
- Attempt 2 deterministic replay & 0-decision-call check (Attempt 2 never ran).
- Saved Flow generation and `flow.png` / `flow.svg` rendering (no Flow saved).
