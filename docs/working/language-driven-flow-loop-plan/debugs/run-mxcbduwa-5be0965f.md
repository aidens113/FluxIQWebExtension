# Debug Audit: `run-mxcbduwa-5be0965f` (`wikipedia-apollo-11`, Wave 8)

## Run Summary

- **Run ID:** `run-mxcbduwa-5be0965f`
- **Instance:** `real-wiki-r8` (`launch-mxcbdalj-a255ef37`, pid `20736`; isolated Core pid `7772`)
- **Task:** `real-site/wikipedia-apollo-11` (`packages/test-runner/real-site-tasks/wikipedia-apollo-11.json`)
- **Model / Provider:** `anthropic` / `claude-haiku-5-5` (`--llm-max-cost-usd 0.25 --attempts 2`)
- **Total Settled Cost:** `$0.009756` across `12` completed LLM calls (`1` chat `$0.000544`, `11` decide `$0.009212`; `0` judge calls; `0026-decide` was in flight at stop).
- **Overall Prompt Cache Hit Rate:** **`81.23%`** (`243,423` cache-hit / `299,689` total input tokens; `56,266` miss, `16,483` write, `2,566` output; max single call `0003-decide` at `39,656` input tokens; **`0` calls `>100k`**).
- **Attempt 1 Verdict:** **STOPPED (FAIL — `environment.view_not_settled` 0-node view deadlock despite `t1176` + `t1177`)** — Step `0004` (`web-automation.type` `"Apollo 11"` with `submit: true`) navigated to `https://en.wikipedia.org/wiki/Apollo_11` (`17,630 ms`), but Core's view remained stuck on an early **0-node** `tabs.onUpdated` capture (`157` chars, `sha256: 11C064BEB58A3720`, `settled: false`, `loading: loading`). While `t1177` successfully eliminated the Wave 7 `109 s` timeout amplification (reducing each `environment.view_not_settled` refusal to **`6.60–6.93 s`**), **7 consecutive `web-automation.read` calls** (`0006`, `0013`, `0017`, `0019`, `0021`, `0023`, `0025`) over `68.9 s` (`20:52:38.741Z` -> `20:53:47.662Z`) all failed `environment.view_not_settled` with the exact same byte-for-byte 0-node view (`sha256: 11C064BEB58A3720`). After the watchdog raised `repeated_call` (`core.run_node` x4) at `20:53:23.865Z` and the loop confirmed non-progressing through step `0025`, the run was stopped cleanly via `pnpm.cmd lab stop real-wiki-r8`.
- **Attempt 2 Verdict:** **NOT RUN** (stopped during Attempt 1).
- **Attempt 2 Decision Calls:** **`N/A` (Attempt 2 did not run)** (target: `0`).
- **Artifacts:**
  - Steps index: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcbduwa-5be0965f\steps\index.md`
  - Review: `not generated (stopped in Attempt 1 before completion/review synthesis)`
  - Flow chart (PNG): `not generated (no Flow was saved; stopped in Attempt 1 exploration)`
  - Flow chart (SVG): `not generated (no Flow was saved; stopped in Attempt 1 exploration)`
  - Watch status: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcbduwa-5be0965f\watch-status.json` (`steps: 24, acts: 1, decisionsWithoutAct: 10, stepsSinceEvidence: 20, alerts: 1`)
  - Watch alerts: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxcbduwa-5be0965f\watch-alerts.ndjson` (and `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\real-wiki-r8-20736\watch-alerts.ndjson`)
  - Debug report: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxcbduwa-5be0965f.md`

---

## Mandatory Checklist Verification

| # | Check | Result | Observed Evidence |
| --- | --- | --- | --- |
| 1 | `/wiki/Apollo_11` settles cleanly (`0` `view_not_settled` `109 s` deadlocks) | **PARTIAL / FAIL (`0` `109 s` deadlocks, but `7x` `6.6–6.9 s` `view_not_settled` deadlock on 0-node view)** | Confirmed all `t1176` + `t1177` symbols were compiled into the live run bundles (`runExclusiveViewCapture`, `hasPendingEnvironmentViewCapture` in `.lab-instances\real-wiki-r8\build\background\index.js`; `promoteQuietPaintedView`, `isQuietPaintedDocument` in `content\index.js`; `probeTimeoutMs` in `!FluxIQ\packages\fluxiq\dist\...\retries\refresh-view.js`). `t1177` cut each `view_not_settled` failure from `109 s` down to `6,599–6,925 ms`, **but `/wiki/Apollo_11` never settled**: Core remained stuck for `68.9 s` on an empty 0-node `loading: loading` view (`157` chars, `sha256: 11C064BEB58A3720`) across `0004` and 7 consecutive `environment.view_not_settled` failures (`0006`, `0013`, `0017`, `0019`, `0021`, `0023`, `0025`). |
| 2 | Accurate Apollo 11 infobox facts (launch, landing, crew, duration) rendered in chat (`text` non-null) | **FAIL (no DOM nodes ever reached Core; no answer rendered)** | Because `0004` and all 7 retries delivered a 0-node view (`title`, `url`, `loading: loading` only), the Apollo 11 infobox was never shown to the model and no chat response was ever produced. |
| 3 | Attempt 1 & Attempt 2 PASS with `0` Attempt 2 decision calls | **FAIL** | Attempt 1 stopped at step `0026` (`25` completed steps + `0026-decide` in flight) after watchdog `repeated_call` alert and 7 consecutive `environment.view_not_settled` failures; Attempt 2 never started. |
| 4 | Prompt cache hit % & `0` `>100k` calls | **PASS (`81.23%` cache hit, `0` `>100k` calls)** | Overall: `243,423 / 299,689` input tokens (**`81.23%`**, up from `41.29%` in Wave 7; individual decide steps `0005`–`0024` hit **`87.39%–93.61%`**). Max single call: `0003-decide` at `39,656` input tokens (**`0` calls `>100k`**). Note: hit % was artificially boosted after `0004` because the stalled Apollo 11 view was only `157` chars instead of `50k+` chars. |
| 5 | `0` legacy `tN` IDs & subtle issues audit | **PASS on `0` `tN` IDs; 5 concrete root-cause defects found** | `0` legacy `tN` handles across all 26 step folders (`n4awd` used on Main Page). Because the 0-node view offered no handles, Haiku fabricated `"handle": "firstHeading"` on all 7 `read` calls and called `core.show_more({ run: "step.type.search" })` twice (`0008`, `0010`). Five structural defects diagnosed below. |
| 6 | `flow.png` / `flow.svg` exist if a Flow was saved | **N/A (no Flow saved)** | Stopped during Attempt 1 exploration before any Flow could be saved; neither `review.md` nor `flow.png`/`flow.svg` was generated. |

---

## Root-Cause Diagnosis

### 1. [P0] Why `0004` Shipped a Stale 0-Node `loading: loading` View and Never Triggered `onUnsettledView`
1. **Early `tabs.onUpdated` push overwrote Core's store with a 0-node loading stub:** When `0004` (`web-automation.type("Apollo 11", submit: true)`) navigated from `/wiki/Main_Page` to `/wiki/Apollo_11`, Chrome fired `tabs.onUpdated` (`changeInfo.url` / `changeInfo.title` / `changeInfo.status = "loading"`) while `<head><title>Apollo 11 - Wikipedia</title>` had parsed and `document.body` was still empty (`document_start` content script). `background/index.ts:124-128` -> `active-page.ts:handleTabUpdate` -> `sendBrowserState()` captured `{ nodes: [], settled: false, context: { title: "Apollo 11 - Wikipedia", url: "https://en.wikipedia.org/wiki/Apollo_11", loading: "loading" } }` in milliseconds and pushed it to Core (`client.state_update`), replacing Main Page in `EnvironmentViewStore`.
2. **Post-navigation `captureMergedEnvironmentView` timed out at `FRAME_SNAPSHOT_WAIT_MS = 10,000 ms`:** In `apps/extension/src/runtime/action-runner.ts:244-250`, after `waitForTabReady(resolvedTabId)` (`~7.6 s`), `attachEnvironmentView` called `captureMergedEnvironmentView` on the huge `/wiki/Apollo_11` DOM (`50,720`-char view under concurrent Wave 8 CPU load). The synchronous `captureEnvironmentView()` exceeded `FRAME_SNAPSHOT_WAIT_MS = 10,000 ms` (`~7.6 s + 10.0 s = 17,630 ms`, matching `0004`'s exact duration!), returning **`undefined`**.
3. **`attachEnvironmentView` dropped the view AND bypassed `t1176`'s `onUnsettledView` hook:**
   - `action-runner.ts:761` returns `lookedUp.result` unchanged when `view === undefined`, so `0004`'s `client.action_result` carried **no `view`**.
   - Core's `live-call.ts:251, 308` saw `result.view === undefined` and fell back to `store.latest(sessionId)` — the stale 0-node `loading: loading` view (`157` chars, `sha256: 11C064BEB58A3720`).
   - **Critical `t1176` gap (`command-router.ts:77-79`):** `if (tabId !== undefined && result.view?.settled === false) this.options.onUnsettledView?.(tabId, result.view)` **never fires when `result.view === undefined`** (i.e., when the post-action view capture timed out!). Thus `ActivePage.noteUnsettledView(tabId)` was never armed after `0004`.

### 2. [P0] `t1176` Non-Overlapping Capture Guard Is Defeated by a `WeakMap` Transport Mismatch (`server-command-channel.ts:503` vs `connection.ts:297-299`)
- `apps/extension/src/background/connection/environment-view/capture.ts:7` tracks in-flight content-script `captureEnvironmentView` IPCs in `pendingFrameCapturesByTransport = new WeakMap<TabSnapshotTransport, Map<number, Set<Promise<unknown>>>>()`.
- In `apps/extension/src/background/connection.ts:297-299`, `ActivePage` reads and writes using `this.transport`.
- **Bug:** In `apps/extension/src/background/connection/server-command-channel.ts:503`, `runtimeRouter()` passes a **brand-new object literal on every call**:
  ```ts
  captureEnvironmentView: (tabId) => captureMergedEnvironmentView({ sendToTab, allTabFrames: observedTabFrames }, tabId),
  ```
- Because that throwaway object is never `this.transport`, `ActivePage.isEnvironmentViewCapturePending(tabId)` and `awaitPendingEnvironmentViewCapture(tabId)` return `false` / resolve immediately while `server-command-channel.ts`'s `captureEnvironmentView` is still blocking the Apollo 11 tab's JS main thread. Consequently, `tabs.onUpdated (status === "complete")` and 20s heartbeat `sendBrowserState()` still overlap a second synchronous `captureEnvironmentView` IPC behind the in-flight one, causing both to miss `FRAME_SNAPSHOT_WAIT_MS = 10,000 ms` and push nothing to Core.

### 3. [P0] `t1177` `3,250 ms` Probe Timeout Abandons Heavyweight `wait_for_text` Probes, Saturates the Tab, and Discards Late Replies (`refresh-view.ts:70-100` + `wait-for-text.ts:53`)
- `t1177` (`packages/fluxiq/src/framework/environments/evidence/run-node/retries/refresh-view.ts:70`) sets `probeTimeoutMs = 250 + 1000 + 2000 = 3,250 ms` and dispatches **`web-automation.wait_for_text({ text: "." })`** once per refused call.
- Every one of the 7 `environment.view_not_settled` calls (`0006`, `0013`, `0017`, `0019`, `0021`, `0023`, `0025`) ran for **`6,599–6,925 ms`**, matching `250 ms + 3,250 ms (probe timeout) + 1,000 ms + 2,000 ms = 6,500 ms` to within `<450 ms`.
- Why every single probe missed `3,250 ms` AND kept `/wiki/Apollo_11` permanently wedged:
  1. `web-automation.wait_for_text` (`apps/extension/src/content/actions/wait-for-text.ts:53`) still executes a full legacy **`deps.captureSnapshot()`** **plus** `execute.ts:262`'s full **`deps.captureView()`** (`captureEnvironmentView`) **plus** `server-command-channel.ts:537`'s `captureActionBoundary("after")` — far slower than `3,250 ms` on Apollo 11.
  2. When `refresh-view.ts:82` resolves `probe_aborted` at `3,250 ms`, the heavyweight `wait_for_text` command is **not cancelled** in Chrome; 7 probes queued back-to-back over 69 s (one every ~9 s), keeping the Apollo 11 tab's main thread continuously blocked.
  3. Even when an abandoned `wait_for_text` probe finishes seconds later and sends its `client.action_result` (carrying a fresh settled Apollo 11 `view`!), `refreshEnvironmentUnsettledView` has already returned, the gateway command expired at `3,250 ms`, and Core discards the late `client.action_result` instead of updating `EnvironmentViewStore` (and `command-router.ts` does not also emit `client.state_update`).

### 4. [P1] `llm_evidence_loop` Never Refused 7x Identical `web-automation.read({ handle: "firstHeading" })` Calls on an Unchanged View
- At steps `0008` and `0010`, Core's repeat guard immediately refused the 2nd identical `core.show_more` call (`llm_evidence_loop.repeat_refused`) and forced `core.loop_decision` (`0015`).
- Yet Haiku then sent the exact same `web-automation.read({ target: { handle: "firstHeading" } })` **7 times in a row** (`0006`, `0013`, `0017`, `0019`, `0021`, `0023`, `0025`) on the byte-for-byte identical view (`sha256: 11C064BEB58A3720`), and Core never triggered `repeat_refused` or a loop steer — allowing an unbounded spin loop until the Lab watchdog fired `repeated_call` (`core.run_node` x4) at step `0019` (`20:53:23.865Z`).
- Also note: after `0015-loop_decision` (`change_approach`: *"Wait for the Apollo 11 article to finish loading with a text wait..."*), Haiku still ignored its own stated approach and immediately called `web-automation.read({ handle: "firstHeading" })` again at `0016`–`0024`.

### 5. [P1] Persistent `effectUnknown` Note on `0004` Despite Verified URL/Title Navigation
- Same Wave 7 defect persisted: `0004` navigated from `/wiki/Main_Page` to `/wiki/Apollo_11` (`title: "Apollo 11 - Wikipedia"`), yet because `settled === false`, Core attached `"The client says web-automation.type was done, and the page cannot show whether it did anything."` Combined with the 0-node view, this pushed Haiku into calling `core.show_more("step.type.search")` (`0008`, `0010`) and inventing `"firstHeading"` (`0006`–`0025`).

---

## Step Accounting & Cost Breakdown

| Step | Kind | Action / Tool | Duration (ms) | Outcome / Summary | Cost (USD) | Input Tok | Cache Hit | Hit % | Cache Write | Out Tok |
| --- | --- | --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `0001` | `chat` | `panel_command` | `1,113` | `ok` (`flow.createHere`) | `$0.000544` | `3,871` | `0` | `0.00%` | `3,867` | `121` |
| `0002` | `tool` | `web-automation.navigate` | `6,113` | `web-automation.navigate.done` (`/wiki/Main_Page`, `settled: true`) | `-` | `-` | `-` | `-` | `-` | `-` |
| `0003` | `decide` | `core.run_node` | `2,355` | `type("Apollo 11", submit: true)` on `n4awd` | `$0.003283` | `39,656` | `11,619` | `29.30%` | `9,321` | `261` |
| `0004` | `tool` | `web-automation.type` | `17,630` | `web-automation.type.done` (`/wiki/Apollo_11`, **0 nodes**, `settled: false`) | `-` | `-` | `-` | `-` | `-` | `-` |
| `0005` | `decide` | `core.run_node` | `2,345` | `read(firstHeading)` (`check.apollo.heading`) | `$0.000521` | `22,652` | `20,940` | `92.44%` | `572` | `253` |
| `0006` | `tool` | `web-automation.read` | `6,828` | `environment.view_not_settled` (`sha256: 11C064BEB58A3720`) | `-` | `-` | `-` | `-` | `-` | `-` |
| `0007` | `decide` | `core.show_more` | `1,552` | `show_more("step.type.search", 0..1)` | `$0.000670` | `24,616` | `21,512` | `87.39%` | `1,799` | `200` |
| `0008` | `tool` | `core.show_more` | `437` | `core.show_more.unknown_run` | `-` | `-` | `-` | `-` | `-` | `-` |
| `0009` | `decide` | `core.show_more` | `1,624` | `show_more("step.type.search", 0..1)` (repeat) | `$0.000496` | `24,903` | `23,311` | `93.61%` | `138` | `201` |
| `0010` | `answer` | `core.show_more` | `0` | `refused llm_evidence_loop.repeat_refused` | `-` | `-` | `-` | `-` | `-` | `-` |
| `0011` | `loop` | `core.show_more` | `0` | `steer near_repeat x2` | `-` | `-` | `-` | `-` | `-` | `-` |
| `0012` | `decide` | `core.run_node` | `1,163` | `read(firstHeading)` (`check.apollo.heading.2`) | `$0.000639` | `26,451` | `23,449` | `88.65%` | `0` | `209` |
| `0013` | `tool` | `web-automation.read` | `6,709` | `environment.view_not_settled` (`sha256: 11C064BEB58A3720`) | `-` | `-` | `-` | `-` | `-` | `-` |
| `0014` | `decide` | `core.loop_decision` | `1,700` | `change_approach` (stated: wait_for_text) | `$0.000650` | `26,363` | `23,449` | `88.95%` | `140` | `241` |
| `0015` | `loop_decision` | `core.loop_decision` | `0` | `change_approach on near_repeat x2` | `-` | `-` | `-` | `-` | `-` | `-` |
| `0016` | `decide` | `core.run_node` | `1,268` | `read(firstHeading)` (`check.apollo.heading.3`) | `$0.000549` | `25,614` | `23,589` | `92.09%` | `90` | `217` |
| `0017` | `tool` | `web-automation.read` | `6,925` | `environment.view_not_settled` (`sha256: 11C064BEB58A3720`) | `-` | `-` | `-` | `-` | `-` | `-` |
| `0018` | `decide` | `core.run_node` | `1,223` | `read(firstHeading)` (`check.apollo.heading.4`) | `$0.000570` | `25,925` | `23,679` | `91.34%` | `140` | `210` |
| `0019` | `tool` | `web-automation.read` | `6,599` | `environment.view_not_settled` (watchdog alert `repeated_call` x4) | `-` | `-` | `-` | `-` | `-` | `-` |
| `0020` | `decide` | `core.run_node` | `1,605` | `read(firstHeading)` (`check.apollo.view.5`) | `$0.000593` | `26,238` | `23,819` | `90.78%` | `140` | `218` |
| `0021` | `tool` | `web-automation.read` | `6,633` | `environment.view_not_settled` (`sha256: 11C064BEB58A3720`) | `-` | `-` | `-` | `-` | `-` | `-` |
| `0022` | `decide` | `core.run_node` | `2,204` | `read(firstHeading)` (`check.apollo.view.6`) | `$0.000610` | `26,546` | `23,959` | `90.25%` | `138` | `216` |
| `0023` | `tool` | `web-automation.read` | `6,673` | `environment.view_not_settled` (`sha256: 11C064BEB58A3720`) | `-` | `-` | `-` | `-` | `-` | `-` |
| `0024` | `decide` | `core.run_node` | `2,295` | `read(firstHeading)` (`look.apollo.heading.5`) | `$0.000630` | `26,854` | `24,097` | `89.73%` | `138` | `219` |
| `0025` | `tool` | `web-automation.read` | `6,622` | `environment.view_not_settled` (`sha256: 11C064BEB58A3720`) | `-` | `-` | `-` | `-` | `-` | `-` |
| `0026` | `decide` | — | `STOPPED` | In-flight LLM call when `lab stop real-wiki-r8` fired | `-` | `-` | `-` | `-` | `-` | `-` |
| **Total** | **26 folders (25 complete)** | **12 completed LLM calls** | — | **STOPPED (Attempt 1)** | **`$0.009756`** | **`299,689`** | **`243,423`** | **`81.23%`** | **`16,483`** | **`2,566`** |

- **Max single call input tokens:** `0003-decide` = `39,656` (`0` calls `>100k`).
- **Legacy `tN` handles:** `0`.
- **Commands run:**
  - `$env:FLUXIQ_LAB_INSTANCE='real-wiki-r8'; pnpm.cmd lab real-attempt --task-file packages/test-runner/real-site-tasks/wikipedia-apollo-11.json --live-llm --llm-provider anthropic --llm-model claude-haiku-5-5 --llm-max-cost-usd 0.25 --attempts 2` -> launched `run-mxcbduwa-5be0965f`; stopped after watchdog `repeated_call` alert and 7x `environment.view_not_settled` failures on a 0-node view (`exit 1` on stop).
  - `pnpm.cmd lab stop real-wiki-r8` -> cleanly stopped `launch-mxcbdalj-a255ef37` (pid `20736`) and its entire process tree (`exit 0`; verified `0` leftover `real-wiki-r8` processes).

---

## Recommended Root-Cause Fixes

1. **Extension — Share one `TabSnapshotTransport` instance (fix `WeakMap` bypass):**
   - Pass `connection.ts`'s shared `this.transport` into `ServerCommandChannel` -> `runtimeRouter()` (`server-command-channel.ts:503`), instead of allocating a fresh `{ sendToTab, allTabFrames: observedTabFrames }` literal per call, so `hasPendingEnvironmentViewCapture` / `waitForPendingEnvironmentViewCaptures` actually coordinate between action captures and `ActivePage` pushes.
2. **Extension — Arm `onUnsettledView` when post-action view capture times out (`result.view === undefined`) AND avoid pushing 0-node `loading` stubs mid-navigation:**
   - In `command-router.ts:77`, trigger `onUnsettledView(tabId)` when `result.view?.settled === false` **or** when a view-returning `web-automation.*` action succeeds with `result.view === undefined` (capture timed out).
   - In `active-page.ts:sendBrowserState`, do not overwrite Core's store with a 0-node `settled: false` (`loading: loading`) view while a navigation is still at `document_start` before `body` paints (or immediately arm `noteUnsettledView(tabId)` whenever `sendBrowserState` sends an unsettled view!).
3. **Extension — Make `captureEnvironmentView` fast on large articles AND drop legacy `captureSnapshot()` from `web-automation.wait_for_text`:**
   - Profile/optimize `captureEnvironmentView()` (`apps/extension/src/content/environment-view/capture.ts` — especially `scanDocumentLayers`, `renderedElements`, and `identityAttributes` on multi-thousand-element articles like `/wiki/Apollo_11`) so a single capture completes well under `1–2 s` instead of exceeding `FRAME_SNAPSHOT_WAIT_MS = 10,000 ms`.
   - In `apps/extension/src/content/actions/wait-for-text.ts:53`, skip the redundant full legacy `deps.captureSnapshot()` when `action.actionType === "web-automation.wait_for_text"` (environment actions consume `view`, not legacy `snapshot`).
4. **Core — Stop discarding late probe views & stop dispatching `wait_for_text` as a view-refresh hack:**
   - Replace `refresh-view.ts`'s `web-automation.wait_for_text({ text: "." })` probe with a lightweight view-refresh request (or at minimum have the extension also push `client.state_update` on view-carrying action completion when the tab was unsettled, and avoid queuing overlapping `wait_for_text` probes when one is already in flight on `sessionId`).
5. **Core — Bound repeated identical `environment.view_not_settled` failures in `llm_evidence_loop`:**
   - After `>= 3` consecutive `environment.view_not_settled` refusals with an unchanged view digest, surface a clear steer/escalation instead of letting the model loop indefinitely on the same read call.
