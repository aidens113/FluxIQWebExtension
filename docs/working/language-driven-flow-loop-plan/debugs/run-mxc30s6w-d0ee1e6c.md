# Debug Audit: `run-mxc30s6w-d0ee1e6c` (`wikipedia-apollo-11`, Wave 6)

## Run Summary

- **Run ID:** `run-mxc30s6w-d0ee1e6c`
- **Instance:** `real-wiki-r6`
- **Task:** `real-site/wikipedia-apollo-11` (`https://en.wikipedia.org/` -> search `'Apollo 11'`, open article, return launch date, landing date, crew members, mission duration)
- **Model / Provider:** `anthropic` / `claude-haiku-5-5` (`--llm-max-cost-usd 0.25 --attempts 2`)
- **Outcome:** **STOPPED in Attempt 1 (FAIL — 10x consecutive `environment.view_not_settled` deadlock on `/wiki/Apollo_11`)** via `pnpm.cmd lab stop real-wiki-r6` at step `0024`/`0025` (`$0.042521` of `$0.25` spent; >`$0.20` saved by stopping early).
- **Attempt 1 Verdict:** Stopped (non-progressing `environment.view_not_settled` spin loop; `watch-alerts.ndjson` fired `repeated_call` at step `0012`).
- **Attempt 2 Verdict:** Not reached (`Attempt 2 decision calls: N/A — not reached`).
- **Flow Saved / Charts:** No Flow saved (`review.md`, `flow.png`, `flow.svg` were not generated because Attempt 1 was stopped before completion).
- **Artifacts:**
  - Steps index: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxc30s6w-d0ee1e6c\steps\index.md`
  - Review: `not generated (stopped in Attempt 1)`
  - Flow charts: `not generated (no Flow saved)`
  - Watch alerts: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxc30s6w-d0ee1e6c\watch-alerts.ndjson`
  - Debug report: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxc30s6w-d0ee1e6c.md`

---

## Mandatory Checklist Verification

| Check | Result | Observed Evidence |
| --- | --- | --- |
| 1. `/wiki/Apollo_11` settles fast with zero renderer freeze/timeout (`t1172`/`t1173` `analyzeLists` 86ms perf fix) | **PARTIAL / FAIL on settle** | **Zero renderer freeze/timeout on capture**: `captureMergedEnvironmentView` succeeded cleanly and produced a complete `59,976`-char (`1,042`-line) view of `https://en.wikipedia.org/wiki/Apollo_11`. **However, `/wiki/Apollo_11` did NOT settle**: step `0004` (`web-automation.type` with `submit: true`) took **`31,522ms`** (hitting `TAB_READY_DEADLINE_MS = 20_000ms` in `waitForTabReady`), returned `settled: false` / `loading: loading`, and stayed permanently locked at `settled: false` across steps `0006`–`0024` (`71+` seconds). |
| 2. Accurate Apollo 11 infobox facts (launch, landing, crew, duration) & prose verification PASS | **NOT REACHED (facts present in raw view)** | Step `0004`'s captured view ALREADY contained all four requested infobox facts (`July 16, 1969, 13:32:00`, `July 24, 1969, 16:50:35 UTC`, `Neil Armstrong` / `Michael Collins` / `Buzz Aldrin`, `8 days, 3 hours, 18 minutes, 35 seconds`), but Attempt 1 never reached `complete` or judge verification because Core refused all 10 follow-up `web-automation.read` calls with `environment.view_not_settled`. |
| 3. Attempt 1 & Attempt 2 PASS with 0 Attempt 2 decision calls | **FAIL (Attempt 1 stopped; Attempt 2 not reached)** | Attempt 1 stopped at step `0025` (`$0.042521` across 12 completed LLM calls: 1 `chat` `$0.000544` + 11 `decide` `$0.041976`, plus 1 interrupted in-flight `0025-decide`). Attempt 2 never started. |
| 4. Prompt cache hit % & 0 `>100k` calls | **0 `>100k` calls (PASS); Cache Hit `40.96%` (LOW — P1 finding)** | `264,173` cache-hit / `644,984` total input tokens (`40.96%`), `380,811` cache-miss, `18,830` cache-write, `2,654` output tokens across 12 completed calls. Max single call: `0023-decide` at `61,784` input tokens (`0` calls `>100k`). Cache hit % was dragged down because the `62,827`-char `core.current_view` block sits **after** the ephemeral cache breakpoint and missed cache on every single decide call (`~34k–36k` uncached tokens/step). |
| 5. 0 legacy `tN` IDs & subtle issues | **PASS (0 legacy `tN` IDs); 4 issues logged below** | `0` legacy `tN` IDs across all 25 step folders (`[nnbwr]`, `[npqkj]`, `[n4bxc]`, `[ntdm2]`, `[nvb64]`, `[nep5d]`, `[nr3h4]`, `[nyit2]`, `[nuvnq]`, etc. — all Core hash IDs). |

---

## Step-by-Step Audit (`0001`–`0025`)

| Step | Kind | Duration | Action / Summary | Input Tokens | Cache Hit (%) | Cache Miss | Cache Write | Output | Cost |
| --- | --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `0001` | `chat` | `1,154ms` | `ok` | `3,871` | `0` (`0.0%`) | `3,871` | `3,867` | `121` | `$0.000544` |
| `0002` | `tool` | `6,354ms` | `web-automation.navigate` `https://en.wikipedia.org/wiki/Main_Page` -> `done` (`settled: true`, `33,922` chars) | - | - | - | - | - | - |
| `0003` | `decide` | `2,273ms` | `tool_call core.run_node` (`type "Apollo 11"`, `submit: true`) | `39,644` | `11,619` (`29.3%`) | `28,025` | `9,308` | `236` | `$0.003269` |
| `0004` | `tool` | **`31,522ms`** | `web-automation.type` `{handle:"nnbwr", text:"Apollo 11", submit:true}` -> `done` (**`settled: false`**, `loading: loading`, `59,976` chars, `sha=841DCA479D98`) | - | - | - | - | - | - |
| `0005` | `decide` | `3,174ms` | `tool_call core.run_node` (`read nnbwr` `"Search Wikipedia"`) | `57,073` | `20,927` (`36.7%`) | `36,146` | `2,800` | `252` | `$0.004020` |
| `0006` | `tool` | `3,846ms` | `web-automation.read` `nnbwr` -> **`environment.view_not_settled`** (`sha=841DCA479D98`) | - | - | - | - | - | - |
| `0007` | `decide` | `2,171ms` | `tool_call core.run_node` (`read nnbwr`) | `59,038` | `23,727` (`40.2%`) | `35,311` | `1,793` | `209` | `$0.003918` |
| `0008` | `tool` | `3,852ms` | `web-automation.read` `nnbwr` -> **`environment.view_not_settled`** (`sha=841DCA479D98`) | - | - | - | - | - | - |
| `0009` | `decide` | `2,787ms` | `tool_call core.run_node` (`read nnbwr`) | `59,348` | `25,520` (`43.0%`) | `33,828` | `134` | `219` | `$0.003751` |
| `0010` | `tool` | `4,599ms` | `web-automation.read` `nnbwr` -> **`environment.view_not_settled`** (`sha=841DCA479D98`) | - | - | - | - | - | - |
| `0011` | `decide` | `2,421ms` | `tool_call core.run_node` (`read nnbwr`) | `59,930` | `25,654` (`42.8%`) | `34,276` | `134` | `225` | `$0.003800` |
| `0012` | `tool` | `3,896ms` | `web-automation.read` `nnbwr` -> **`environment.view_not_settled`** (`watch-alerts.ndjson` fired `repeated_call`) | - | - | - | - | - | - |
| `0013` | `decide` | `3,370ms` | `tool_call core.run_node` (`read nnbwr`) | `60,241` | `25,788` (`42.8%`) | `34,453` | `134` | `242` | `$0.003828` |
| `0014` | `tool` | `3,517ms` | `web-automation.read` `nnbwr` -> **`environment.view_not_settled`** (`sha=841DCA479D98`) | - | - | - | - | - | - |
| `0015` | `decide` | `2,266ms` | `tool_call core.run_node` (`read nnbwr`) | `60,554` | `25,922` (`42.8%`) | `34,632` | `134` | `216` | `$0.003834` |
| `0016` | `tool` | `3,512ms` | `web-automation.read` `nnbwr` -> **`environment.view_not_settled`** (`sha=841DCA479D98`) | - | - | - | - | - | - |
| `0017` | `decide` | `3,147ms` | `tool_call core.run_node` (`read npqkj` `"Apollo 11"`) | `60,858` | `26,056` (`42.8%`) | `34,802` | `130` | `253` | `$0.003871` |
| `0018` | `tool` | `3,577ms` | `web-automation.read` `npqkj` -> **`environment.view_not_settled`** (`sha=841DCA479D98`) | - | - | - | - | - | - |
| `0019` | `decide` | `2,175ms` | `tool_call core.run_node` (`read npqkj`) | `61,171` | `26,186` (`42.8%`) | `34,985` | `136` | `222` | `$0.003875` |
| `0020` | `tool` | `3,670ms` | `web-automation.read` `npqkj` -> **`environment.view_not_settled`** (`sha=841DCA479D98`) | - | - | - | - | - | - |
| `0021` | `decide` | `2,215ms` | `tool_call core.run_node` (`read n4bxc` `"From Wikipedia, the free encyclopedia"`) | `61,472` | `26,322` (`42.8%`) | `35,150` | `130` | `208` | `$0.003885` |
| `0022` | `tool` | `3,799ms` | `web-automation.read` `n4bxc` -> **`environment.view_not_settled`** (`sha=841DCA479D98`) | - | - | - | - | - | - |
| `0023` | `decide` | `2,943ms` | `tool_call core.run_node` (`read npqkj`; `no_progress` warning shown) | `61,784` | `26,452` (`42.8%`) | `35,332` | `130` | `251` | `$0.003926` |
| `0024` | `tool` | `3,710ms` | `web-automation.read` `npqkj` -> **`environment.view_not_settled`** (`sha=841DCA479D98`) | - | - | - | - | - | - |
| `0025` | `decide` | - | Interrupted in-flight by `pnpm.cmd lab stop real-wiki-r6` | - | - | - | - | - | - |
| **Total** | **12 LLM** | - | **1 chat + 11 decide completed** | **`644,984`** | **`264,173` (`40.96%`)** | **`380,811`** | **`18,830`** | **`2,654`** | **`$0.042521`** |

---

## Root-Cause Diagnosis

### 1. [P0 Blocker — Primary Root Cause] Permanent `environment.view_not_settled` Deadlock After Unsettled Post-Navigation View

Every single step from `0004` through `0024` (spanning `71` seconds from `16:58:16.348Z` to `16:59:27.615Z`) returned the **byte-for-byte identical** `59,976`-char view (`SHA-256` prefix `841DCA479D98`) with header:
```text
The environment is still changing; this view may be out of date.
title: "Apollo 11 - Wikipedia"
url: https://en.wikipedia.org/wiki/Apollo_11
loading: loading
```

The failure has two coupled halves across the extension and Core:

#### Half A — Step `0004` (`web-automation.type` with `submit: true`) hit the 20s `waitForTabReady` deadline (`31,522ms` total) and captured `settled: false` (`loading: loading`)
- In `apps/extension/src/runtime/click-landing.ts:366-368`, `web-automation.type` with `submit: true` is classified as `"press"` (`sendClickCheckingLanding`), which waits for navigation landing (`judgeLanding`).
- Back in `apps/extension/src/runtime/action-runner.ts:225-236`, because `navigated === true`, `action-runner.ts` calls `waitForTabReady(resolvedTabId)` (`TAB_READY_DEADLINE_MS = 20_000ms`, `apps/extension/src/runtime/automation-tab.ts:369`), then `attachEnvironmentView` -> `captureMergedEnvironmentView`.
- Inside `apps/extension/src/content/environment-view/capture.ts:84-85, 327-341`, `safeLoadingSummary(doc)` called `loadingEvidence()` (`apps/extension/src/content/evidence/loading.ts:58-70`) and returned `{ busy: true, summary: "loading" }` -> `settled: false`.
- **Proof that `document.readyState === "loading"` (not an indicator or busy region):** In `safeLoadingSummary`, `"interactive"` prints `loading: interactive`, `busyRegions` prints `"N busy"`, `indicators` prints `"progressbar|status|spinner ..."`, and `pendingNavigation` alone prints `"pending-navigation"`. The only way `context.loading === "loading"` is produced is `doc.readyState === "loading"` (or `ev.documentState === "loading"`). Even though `/wiki/Apollo_11`'s entire DOM (infobox, lead, Background, Personnel, Pre-launch) had rendered cleanly (`59,976` chars with zero renderer freeze), Chrome/Wikipedia had not transitioned `readyState`/`tab.status` to `complete` before the 20s deadline.

#### Half B — Once Core's `store.latest(sessionId)` holds `settled: false`, Core refuses all `web-automation.read` calls locally without ever re-querying the extension, and nothing pushes a fresh settled view
- In Core (`!FluxIQ/packages/fluxiq/src/framework/environments/evidence/run-node/live-call.ts:168-172`):
  ```ts
  if (!view.settled && !environmentAllowsUnsettled(call.actionName, action)) return refusedLazy("environment.view_not_settled", ..., () => store.latest(sessionId)?.settled === true);
  ```
- In `domain/src/environment/actions.ts:46-52`, `web-automation.read` has `returns: "data"` and no `allowUnsettled`, so `environmentAllowsUnsettled("read", action)` (`!FluxIQ/packages/fluxiq/src/framework/environments/targets/allows-unsettled.ts:14-20`) returns `false`. (Only `wait_for_text` is exempt!)
- Therefore, for all 10 calls (`0006`–`0024`), Core **never dispatched anything to the extension**. Instead, `environmentRetryWait` (`!FluxIQ/packages/fluxiq/src/framework/environments/evidence/run-node/retries/wait.ts:9-25`) waited `~3.5–4.6s` on `store.onKept(...)` for a passive `web-automation.view` update from the extension and then returned the same frozen `sha=841DCA479D98` view.
- On the extension side, the **only** passive publisher of `web-automation.view` is `ActivePage.sendBrowserState()` (`apps/extension/src/background/connection/active-page.ts:108-123`), which fires only on `chrome.tabs.onUpdated` (`changeInfo.url || changeInfo.title || changeInfo.status`), `onActivated`, or reconnect (`apps/extension/src/background/index.ts:118-128`).
- There is **no** follow-up re-capture loop/listener when an action returns `settled: false` (e.g., content-script `load`/`readystatechange` push or background re-poll once `action-runner.ts` returns an unsettled view), and **no** Core pull/refresh request to the client when `view.settled === false` during `environmentRetryWait`. Thus, if `tabs.onUpdated(status: "complete")` fired before Step `0004`'s response overwrote `store.latest(sessionId)`—or never fired because a Wikipedia subresource hung—Core is **permanently deadlocked** at `settled: false`.

**Recommended structural fixes (root cause, no caps):**
1. **Extension:** When `action-runner.ts` returns a view with `settled: false`, or when a document transitions `readystatechange`/`load` to `complete`, push a fresh `web-automation.view` update via `client.state_update` (and also verify why `waitForTabReady` + `click-landing` took `31.5s` on `/wiki/Apollo_11` and whether `document.readyState === "loading"` vs `interactive` is stalling on a subresource or double-wait).
2. **Core:** When `live-call.ts` encounters `!view.settled`, either actively ask the client for a fresh view during the retry wait (instead of passively hoping `store.onKept` fires) or allow read-only/refresh probing to observe live settlement when a stale unsettled view was returned by a prior action.

---

### 2. [P1] Prompt Cache Hit Rate Only `40.96%` Because `core.current_view` (`62.8KB`) Sits After the Ephemeral Cache Breakpoint

Inspecting `request.json` blocks for `0005-decide`, `0013-decide`, and `0023-decide`:
- `0005-decide`: `block[0]` (`20,616` chars, `cache_control: ephemeral`), `block[4]` (`5,622` chars, `cache_control: ephemeral`), **`block[5]` (`62,827` chars = `core.current_view`, `cache_control: null`)**.
- `0013-decide`: `block[8]` (`357` chars, `cache_control: ephemeral`), **`block[10]` (`62,827` chars = unchanged `core.current_view`, `cache_control: null`)**.
- Because every new tool-result entry is appended *before* `core.current_view`, the `62.8KB` (`~34k–35k` token) Wikipedia view fell **outside** the cached prefix on every single turn (`0005` through `0023`), causing **`33,828`–`36,146` cache-miss tokens per call** even when the view was byte-for-byte identical for 10 consecutive turns!
- Placing a stable `core.current_view` inside the cached prefix (or keeping unchanging view content before volatile per-turn tool results/budget/draft deltas) would have turned `~35k` uncached tokens/turn into cache hits (~85%+ hit rate instead of `40.96%`).

---

### 3. [P1] Misleading `effectUnknown` Note on Step `0004` + Empty-Read Draft Guard Steered Haiku Into the `read` Loop

- Even though Step `0004` successfully navigated from `https://en.wikipedia.org/wiki/Main_Page` to `https://en.wikipedia.org/wiki/Apollo_11` and its view already displayed all four requested Apollo 11 infobox facts, Core attached `note` (`live-call.ts:363`):
  > `"The client says web-automation.type was done, and the page cannot show whether it did anything. It was not made again. Check for what it left before making it again."`
- Simultaneously, `core.result_processing` stated `"Result: no rows: the draft has no read step yet."`
- Together, these caused Haiku to spend 10 turns calling `web-automation.read` on `[nnbwr]` (`Search Wikipedia`), `[npqkj]` (`Apollo 11`), and `[n4bxc]` (`From Wikipedia, the free encyclopedia`), never trying `wait_for_text` (the only action `environmentAllowsUnsettled` would have sent to the extension!) and never reaching `complete`.

---

### 4. [P2] Minor Operational Notes

- **`llm_evidence_loop.no_progress` did not force recovery:** At `0023-decide`, Core injected `llm_evidence_loop.no_progress` (`stepsWithoutProgress: 9`, `repeatingToolIds: ["core.run_node"]`), yet `core.loop_decision` was not enforced and Haiku emitted a 10th `web-automation.read` (`0024`), whereas `watch-alerts.ndjson` had already raised `repeated_call` at step `0012` (`$0.019302`).
- **Build-cache `EPERM` during concurrent Wave 6 launches:** `extension:build` succeeded cleanly (`292.5s`, all 3 targets `chrome`/`firefox`/`e2e-chromium` verified 26 files), but could not write to the shared build cache due to concurrent Windows `unlink` `EPERM` on `C:\Users\osrs_\AppData\Local\fluxiq-build-cache\v1\...\files\54`.
- **Clean stop verification:** `pnpm.cmd lab stop real-wiki-r6` terminated the launch tree (PID `23744` + children); `taskkill` reported PID `16924` could not be terminated only because it had already exited (`Get-Process -Id 16924` and `Win32_Process` sweep confirmed `0` leftover `real-wiki-r6` processes).
