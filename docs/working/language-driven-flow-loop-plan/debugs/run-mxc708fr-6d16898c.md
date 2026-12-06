# Debug Audit: `run-mxc708fr-6d16898c` (`wikipedia-apollo-11`, Wave 7)

## Run Summary

- **Run ID:** `run-mxc708fr-6d16898c`
- **Instance:** `real-wiki-r7` (`launch-mxc6zp49-6f476e3a`, pid `16104`)
- **Task:** `real-site/wikipedia-apollo-11` (`packages/test-runner/real-site-tasks/wikipedia-apollo-11.json`)
- **Model / Provider:** `anthropic` / `claude-haiku-5-5` (`--llm-max-cost-usd 0.25 --attempts 2`)
- **Total Settled Cost:** `$0.017277` across `6` completed LLM calls (`1` chat `$0.000544`, `5` decide `$0.016733`; `0` judge calls).
- **Attempt 1 Verdict:** **STOPPED (FAIL — `environment.view_not_settled` 109-second deadlock loop despite `t1174` + `t1175`)** — Step `0004` (`web-automation.type` with `submit: true`) navigated to `https://en.wikipedia.org/wiki/Apollo_11` (`27,661 ms`) with all 4 required Apollo 11 infobox facts already visible in `[nvtbi]`, but returned `settled: false` (`loading: loading`, `50,720` chars, `sha256: 85E5040F213D23F4`). Every subsequent tool call (`0006` `read`, `0008` `read`, `0010` `read`) stalled for **`~109 s`** (`108,930 ms`, `109,148 ms`, `108,744 ms`) and failed with **`environment.view_not_settled`** returning the exact same unchanged view (`sha256: 85E5040F213D23F4`). When `0012` (`web-automation.read_list` on `[nvtbi]`) entered a 4th consecutive 109-second deadlock, the run was stopped immediately via `pnpm.cmd lab stop real-wiki-r7`.
- **Attempt 2 Verdict:** **NOT RUN** (stopped during Attempt 1).
- **Attempt 2 Decision Calls:** **`N/A` (Attempt 2 did not run)** (target: `0`).
- **Artifacts:**
  - Steps index: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxc708fr-6d16898c\steps\index.md`
  - Review: `not generated (stopped in Attempt 1 before completion/review synthesis)`
  - Flow chart (PNG): `not generated (no Flow was saved; stopped in Attempt 1 exploration)`
  - Flow chart (SVG): `not generated (no Flow was saved; stopped in Attempt 1 exploration)`
  - Watch status: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxc708fr-6d16898c\watch-status.json` (`alerts: 0`; launch alerts file `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\real-wiki-r7-16104\watch-alerts.ndjson` stayed empty)
  - Debug report: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxc708fr-6d16898c.md`

---

## Mandatory Checklist Verification

| # | Check | Result | Observed Evidence |
| --- | --- | --- | --- |
| 1 | Zero `view_not_settled` deadlock (`t1174` `active-page.ts` follow-up push + `t1175` `live-call.ts` active view refresh) | **FAIL (3x completed + 1x in-flight 109s deadlocks)** | Verified both fixes were compiled into the live run bundles (`noteUnsettledView` / `isQuietPaintedViewCandidate` / `onUnsettledView` present in `.lab-instances\real-wiki-r7\build\background\index.js`; `refreshEnvironmentUnsettledView` present in `!FluxIQ\packages\fluxiq\dist\framework\environments\evidence\run-node\live-call.js` + `retries/refresh-view.js`). Despite both, `0006` (`108,930 ms`), `0008` (`109,148 ms`), and `0010` (`108,744 ms`) all failed `environment.view_not_settled` with byte-for-byte identical `settled: false` / `loading: loading` views (`sha256: 85E5040F213D23F4`), and `0012` stalled in the same loop. |
| 2 | Accurate Apollo 11 infobox facts (launch, landing, crew, duration) & prose answer rendered in chat (`text` non-null) | **FAIL (no answer produced)** | All 4 required facts **were** already present in step `0004`'s rendered view (`[nvtbi]` infobox: `Launch date` `July 16, 1969`, `Landing date` `July 24, 1969`, crew `Neil Armstrong` / `Buzz Aldrin` / `Michael Collins`, `Mission duration` `8 days, 3 hours, 18 minutes, 35 seconds`), but the `view_not_settled` deadlock prevented `read` / `read_list` / completion, so no chat answer was ever rendered. |
| 3 | Attempt 1 & Attempt 2 PASS with `0` Attempt 2 decision calls | **FAIL** | Attempt 1 stopped at step `0012` after 3 consecutive 109-second `environment.view_not_settled` failures + 4th in-flight stall; Attempt 2 never started. |
| 4 | Prompt cache hit % & `0` `>100k` calls | **PARTIAL (`41.29%` cache hit, `0` `>100k`)** | Overall: `106,228` cache-hit / `257,270` total input tokens (**`41.29%`**; `151,042` miss, `17,636` write, `1,339` output across 6 calls). Max single call: `0011-decide` at `54,532` input tokens (**`0` calls `>100k`**). Hit rate was capped below 50% because the `53,111`-char identical Apollo 11 view sat after the `[C]` cache breakpoint on every decide turn (`0005`–`0011`). |
| 5 | `0` legacy `tN` IDs & subtle issues audit | **PASS on `0` `tN` IDs; 4 subtle defects found** | `0` legacy `tN` handles across all 12 step folders (all refs used Core hash IDs: `ndoup`, `nvtbi`, etc.). Subtle defects found: (a) misleading `effectUnknown` note on `0004` despite URL/title change, (b) uncached 53k view suffix, (c) watchdog `0` alerts on 5.5m slow deadlock, (d) `t1175` probe timeout amplification (`3x 35s = 109s`). |
| 6 | `flow.png` / `flow.svg` exist if a Flow was saved | **N/A (no Flow saved)** | Stopped during Attempt 1 exploration (`flows.status = "draft"` in isolated `project.sqlite`; no saved Flow and no `attempt-1/` output folder). |

---

## Root-Cause Diagnosis

### 1. [P0] Exact Mechanism of the `109 s` `environment.view_not_settled` Deadlock (`t1174` + `t1175` Compounding Failure)

#### A. Why every `view_not_settled` call took ~`109 s` (`108,930 ms`, `109,148 ms`, `108,744 ms`)
Tracing Core's retry loop (`packages/fluxiq/src/framework/environments/evidence/run-node/live-call.ts:169-188`, `retries/refresh-view.ts:11-73`, `engine/automation/retry-policy.ts:56-59`, `client-gateway/service/config.ts:43-44`):
1. `AUTOMATION_STUDIO_DEFAULT_NODE_RETRY_POLICY` executes **`maxAttempts: 4`** with backoff delays **`[250, 1_000, 2_000]` ms** (`3,250 ms` total backoff).
2. On Attempt 1 (`waitedUnsettled === false`), `live-call.ts:180-187` refuses with `environment.view_not_settled` and waits `250 ms`.
3. On Attempts 2, 3, and 4 (`waitedUnsettled === true`), `live-call.ts:171` calls `refreshEnvironmentUnsettledView(context, sessionId, seen)`.
4. `findViewRefreshProbe` (`refresh-view.ts:11-53`) selects the only `environmentAllowsUnsettled` action declared in `domain/src/environment/actions.ts:71` (`wait_for_text`, whose schema is `z.object({ text: z.string() })` with no optional timeout) and dispatches **`web-automation.wait_for_text({ text: "." })`** (`refresh-view.ts:39`).
5. **Each of the 3 `wait_for_text` probes went unanswered and timed out in the Client Gateway at `35,000 ms`** (`commandTimeoutMs: 30_000` + `reconcileAnswerMs: 5_000`):
   $$\text{250 ms} + 35{,}000 + \text{1,000 ms} + 35{,}000 + \text{2,000 ms} + 35{,}000 = 108{,}250\text{ ms} \approx 108.9\text{ s}$$
   This matches all three observed durations (`108,930 ms`, `109,148 ms`, `108,744 ms`) to within `<1 s`.
6. Because `outcome.status !== "answered"`, `refreshEnvironmentUnsettledView` returned without updating `store.latest(sessionId)`, leaving Core's cached view **byte-for-byte identical** (`50,720` chars, `sha256: 85E5040F213D23F4`, `settled: false`, `loading: loading`) across all 5.5 minutes (`0004`, `0006`, `0008`, `0010`).

#### B. Why `t1174` (`active-page.ts`) never pushed a settled view AND why the `wait_for_text` probe timed out at `35 s`
1. **Unbounded synchronous `captureEnvironmentView` storm on a massive page (`active-page.ts:114-126, 257-332` vs `environment-view/capture.ts:22-45`):**
   - Step `0004` (`web-automation.type.done`) took **`27,661 ms`**: `waitForTabReady` hit its `TAB_READY_DEADLINE_MS = 20_000 ms` deadline (`automation-tab.ts:369`), and the single `captureMergedEnvironmentView` call on the massive Apollo 11 Wikipedia DOM (`50,720`-char rendered view, hundreds of citations/links/tables) took **`~7.6 s`**.
   - Immediately after `0004` sent its result (`command-router.ts:77-79`), `onUnsettledView` invoked `active-page.ts:noteUnsettledView(tabId)`, scheduling `checkSettledView` every **`400 ms`** (`DEFAULT_SETTLED_VIEW_POLL_MS = 400`).
   - `checkSettledView` calls `captureMergedEnvironmentView`, whose `withTimeout(..., FRAME_SNAPSHOT_WAIT_MS = 10_000, undefined)` drops the promise if the content script takes `>10 s` on Apollo 11 (especially under concurrent multi-instance CPU load) — **resetting `watch.inFlight = false` while the synchronous `captureEnvironmentView()` in `content/message-handler.ts:203` is still blocking the tab's JS main thread!** `scheduleSettledViewPoll` then queues another `{ type: "captureEnvironmentView" }` message `400 ms` later, saturating the tab's main thread continuously.
2. **Heavyweight `web-automation.wait_for_text({ text: "." })` probe stacks 3+ full-DOM captures onto the saturated tab (`refresh-view.ts` + `wait-for-text.ts` + `execute.ts` + `server-command-channel.ts`):**
   - Instead of a lightweight view-refresh query, `t1175` dispatches a full `web-automation.wait_for_text` action.
   - Executing `wait_for_text` runs `captureActionBoundary("before")` (`server-command-channel.ts:395`), `waitForCondition` + **`deps.captureSnapshot()`** (`wait-for-text.ts:53`, a full legacy DOM snapshot!), **`deps.captureView()`** (`execute.ts:259`, a full `captureEnvironmentView`!), and `captureActionBoundary("after")` (`server-command-channel.ts:537`).
   - Competing with the `400 ms` `active-page.ts` capture storm and 20s heartbeat `sendBrowserState` on the same Apollo 11 tab main thread pushed every `wait_for_text` probe past the gateway's `30 s + 5 s = 35 s` command timeout (9 consecutive timeouts across steps `0006`, `0008`, `0010`).
   - **Additional structural gap in `t1175`:** Even if `wait_for_text` *had* responded in time while Wikipedia subresources still kept `document.readyState === "loading"`, `execute.ts:259` returns raw `captureEnvironmentView()` with `settled: false` (it never applies `active-page.ts`'s `isQuietPaintedViewCandidate` / `asSettledView` promotion), so `refreshEnvironmentUnsettledView` would still have stored `settled: false` and refused the call!

### 2. [P1] Misleading `effectUnknown` Note on `0004` After Verified Navigation (`live-call.ts:268-270, 379`)

- Step `0004` (`web-automation.type` with `submit: true`) clearly navigated from `https://en.wikipedia.org/wiki/Main_Page` (`"Wikipedia, the free encyclopedia"`) to `https://en.wikipedia.org/wiki/Apollo_11` (`"Apollo 11 - Wikipedia"`).
- Because the post-action view had `settled: false`, `environmentActEffect` returned `"unknown"` (`effectUnknown: true`), attaching:
  > `"The client says web-automation.type was done, and the page cannot show whether it did anything. It was not made again. Check for what it left before making it again."`
- Following that note literally, Haiku wasted 3 consecutive turns (`0005`, `0007`, `0009`) saying *"I'll check the current state of the search box before doing anything else, since the last type action may or may not have landed"* and calling `web-automation.read(target: "ndoup")` — even though the Apollo 11 article and infobox were already on screen. Only after Core's `core.no_progress.4` steer before `0011` did Haiku pivot to `web-automation.read_list(list: "nvtbi")`.

### 3. [P2] Uncached 53k Identical View Suffix Capped Prompt Cache Hit Rate at `41.29%`

- Across `0005`, `0007`, `0009`, and `0011`, the `53,111`-char Apollo 11 view (identical on every turn) was placed **after** the final `[C]` cache breakpoint:
  - `0009-decide`: `blocks = 20616[C]+4443+670+1177+4697+4844+355[C] + 53111 + ...` -> `25,116` hit / `53,945` total (`46.56%`).
  - `0011-decide`: `blocks = ...+355[C] + 684 + 53111 + ...` -> `25,254` hit / `54,532` total (`46.31%`).
- Each turn re-paid ~`29k` uncached input tokens for the unchanged view.

### 4. [P2] Watchdog Raised `0` Alerts Across 5.5 Minutes of Identical `view_not_settled` Failures

- `watch-status.json` at stop recorded `steps: 11, acts: 1, decisionsWithoutAct: 4, stepsSinceEvidence: 7, alerts: 0` and `watch-alerts.ndjson` stayed empty even after 3 consecutive ~109-second `environment.view_not_settled` failures (`0006`, `0008`, `0010`) and a 4th in-flight stall (`0012`). Repeated `environment.view_not_settled` with unchanged view digest should trip an immediate watch alert.

---

## Step Accounting & Cost Breakdown

| Step | Kind | Action / Tool | Duration (ms) | Outcome / Summary | Cost (USD) | Input Tok | Cache Hit | Hit % | Cache Write | Out Tok |
| --- | --- | --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `0001` | `chat` | `panel_command` | `1,328` | `ok` (`flow.createHere`) | `$0.000544` | `3,871` | `0` | `0.00%` | `3,867` | `121` |
| `0002` | `tool` | `web-automation.navigate` | `6,678` | `web-automation.navigate.done` (`settled: true`) | `-` | `-` | `-` | `-` | `-` | `-` |
| `0003` | `decide` | `core.run_node` | `2,414` | `type("Apollo 11", submit: true)` on `ndoup` | `$0.003285` | `39,647` | `11,619` | `29.31%` | `9,305` | `266` |
| `0004` | `tool` | `web-automation.type` | `27,661` | `web-automation.type.done` (`settled: false`, `/wiki/Apollo_11`) | `-` | `-` | `-` | `-` | `-` | `-` |
| `0005` | `decide` | `core.run_node` | `2,493` | `read(ndoup)` (`check.apollo.read.1`) | `$0.003456` | `51,648` | `20,924` | `40.51%` | `2,391` | `230` |
| `0006` | `tool` | `web-automation.read` | `108,930` | `environment.view_not_settled` (3x 35s probe timeout) | `-` | `-` | `-` | `-` | `-` | `-` |
| `0007` | `decide` | `core.run_node` | `2,241` | `read(ndoup)` (`check.apollo.read.2`) | `$0.003419` | `53,627` | `23,315` | `43.48%` | `1,801` | `219` |
| `0008` | `tool` | `web-automation.read` | `109,148` | `environment.view_not_settled` (3x 35s probe timeout) | `-` | `-` | `-` | `-` | `-` | `-` |
| `0009` | `decide` | `core.run_node` | `2,308` | `read({ handle: "ndoup" })` (`check.search.read.3`) | `$0.003260` | `53,945` | `25,116` | `46.56%` | `138` | `244` |
| `0010` | `tool` | `web-automation.read` | `108,744` | `environment.view_not_settled` (3x 35s probe timeout) | `-` | `-` | `-` | `-` | `-` | `-` |
| `0011` | `decide` | `core.run_node` | `2,459` | `read_list(nvtbi)` (after `core.no_progress.4`) | `$0.003313` | `54,532` | `25,254` | `46.31%` | `134` | `259` |
| `0012` | `tool` | `web-automation.read_list` | `STOPPED` | In-flight 4th `view_not_settled` stall; stopped via `lab stop` | `-` | `-` | `-` | `-` | `-` | `-` |
| **Total** | **12 folders (11 complete)** | **6 completed LLM calls** | — | **STOPPED (Attempt 1)** | **`$0.017277`** | **`257,270`** | **`106,228`** | **`41.29%`** | **`17,636`** | **`1,339`** |

- **Max single call input tokens:** `0011-decide` = `54,532` (`0` calls `>100k`).
- **Legacy `tN` handles:** `0`.
- **Commands run:**
  - `$env:FLUXIQ_LAB_INSTANCE='real-wiki-r7'; pnpm.cmd lab real-attempt --task-file packages/test-runner/real-site-tasks/wikipedia-apollo-11.json --live-llm --llm-provider anthropic --llm-model claude-haiku-5-5 --llm-max-cost-usd 0.25 --attempts 2` -> launched `run-mxc708fr-6d16898c`, stalled in 4x consecutive 109-second `environment.view_not_settled` loop in Attempt 1.
  - `pnpm.cmd lab stop real-wiki-r7` -> cleanly stopped `launch-mxc6zp49-6f476e3a` (pid `16104`) and its process tree (`exit 0`).

---

## Recommended Root-Cause Fixes

1. **Extension (`active-page.ts` + `environment-view/capture.ts`):**
   - Never overlap `captureEnvironmentView` polls when a prior capture times out (`withTimeout` does not cancel synchronous content-script work); wait for the actual `sendToTab` promise to settle or back off significantly (e.g., `2–3 s`, bounded retry/probe, and skip full DOM re-capture when a quick lightweight readiness probe `{ readyState, url, nodeCount }` can confirm quietness first).
   - Optimize `captureEnvironmentView` on large documents (like Wikipedia articles) so a single capture never approaches `10 s` (`FRAME_SNAPSHOT_WAIT_MS`).
   - Also apply the quiet painted-DOM promotion (or check `document.readyState !== "loading"` / quiet painted check) inside the action post-view / `wait_for_text` reply path, not only in `active-page.ts` background polling.
2. **Core (`refresh-view.ts` / `live-call.ts`):**
   - Replace the heavyweight `web-automation.wait_for_text({ text: "." })` refresh hack with a dedicated lightweight client state/view refresh request (or at minimum do not re-dispatch a 35s-timeout probe 3x on retries when attempt 2 already went unanswered, and skip `captureSnapshot()` on `web-automation.wait_for_text`).
   - In `environmentActEffect`, treat a verified `context.url` / `context.title` change as `"changed"` even when `after.settled === false`, instead of emitting the misleading `"the page cannot show whether it did anything"` note.
3. **Lab Watchdog:** Emit a watch alert on `>= 2` consecutive `environment.view_not_settled` failures with unchanged view digest so slow `109 s`-per-step deadlocks alert immediately.
