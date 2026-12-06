# Debug Audit: `run-mxceovwv-1477e4ce` (`wikipedia-apollo-11`, Wave 9)

## Run Summary

- **Run ID:** `run-mxceovwv-1477e4ce`
- **Instance:** `real-wiki-r9` (`launch-mxceoes4-03d419ae`, pid `16444` / runner pid `17644`)
- **Task:** `real-site/wikipedia-apollo-11` (`packages/test-runner/real-site-tasks/wikipedia-apollo-11.json`)
- **Model / Provider:** `anthropic` / `claude-haiku-5-5` (`--llm-max-cost-usd 0.25 --attempts 2`)
- **Wave 9 Build:** Rebuilt isolated `extension:build` (including `t1179` shared transport, `onUnsettledView` on missing/unsettled view, 0-node suppression, fast `wait_for_text`, and `style-memo`) + `scenario-lab:build`; reused `test-contracts`, `domain:host-build`, `domain:build`, `browser-host`, `test-evidence`, `test-runner`.
- **Total Settled Cost:** **`$0.044157`** across **`13` completed LLM calls** (`1` chat `$0.000544`, `12` decide `$0.043613`, `0` judge; `0026-tool-core.run_node` stopped mid-flight).
- **Prompt Cache Hit Rate:** **`41.34%`** overall (`275,119` hit / `665,522` total input tokens; `390,403` miss, `31,135` write, `3,175` output). Decide calls: **`41.58%`** (`275,119` / `661,651`). Max single call: `0025-decide` at **`59,127`** input tokens (**`0` calls `>100k`**).
- **Attempt 1 Verdict:** **STOPPED (FAIL — 10x consecutive `environment.view_not_settled` non-progressing spin loop on `/wiki/Apollo_11`)** — `0002` navigated to `/wiki/Main_Page` cleanly (`settled: true`, `7,489 ms`). `0004` (`web-automation.type` `"Apollo 11"` with `submit: true`, `24,855 ms`) navigated to `https://en.wikipedia.org/wiki/Apollo_11` and eliminated Wave 8's 0-node stub (`1,221` real nodes, `50,050`-char rendered view containing all 4 requested Apollo 11 facts), **but returned `settled: false` with `context.loading: "loading"`**. Across the next **`10` consecutive tool calls (`0006`–`0024`)** spanning `~95 s` (plus `0026` in-flight), Core refused every `web-automation.read_list` / `web-automation.read` with `environment.view_not_settled` (`6,654–7,291 ms` each), returning the **exact same byte-for-byte `50,050`-char view (`sha256: 5da686b2887b`, `loading: loading`, `settled: false`)** without ever settling. Stopped live via `pnpm.cmd lab stop real-wiki-r9`; verified `0` leftover `real-wiki-r9` processes.
- **Attempt 2 Verdict:** **NOT RUN** (stopped during Attempt 1 spin loop).
- **Attempt 2 Decision Calls:** **`N/A` (Attempt 2 did not run)** (target: `0`).
- **Artifacts:**
  - Steps index: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxceovwv-1477e4ce\steps\index.md`
  - Review: `not generated (stopped during Attempt 1 before completion/review synthesis)`
  - Flow chart (PNG): `not generated (no Flow was saved; flow.4cf1f986-a8d7-46db-97d8-791f96891f5b has publication.status = "draft", nodes = 0, edges = 0 in isolated global.sqlite)`
  - Flow chart (SVG): `not generated (no Flow was saved; draft with 0 nodes)`
  - Watch status: `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxceovwv-1477e4ce\watch-status.json` (`steps: 23, acts: 8, decisionsWithoutAct: 2, loops: 0, loopDecisions: 0, stepsSinceEvidence: 3, alerts: 0`; launch alerts `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\real-wiki-r9-16444\watch-alerts.ndjson` stayed `0` bytes; run-local `watch-alerts.ndjson` not created)
  - Debug report: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxceovwv-1477e4ce.md`

---

## Mandatory Checklist Verification

| # | Check | Result | Observed Evidence |
| --- | --- | --- | --- |
| 1 | `/wiki/Apollo_11` settles cleanly (`0` `view_not_settled` deadlocks) and returns accurate launch date, landing date, crew members, and mission duration in chat (`text` non-null) | **FAIL** (0-node stub fixed, but `view_not_settled` deadlock persists) | `0004` landed on `https://en.wikipedia.org/wiki/Apollo_11` with `1,221` nodes (`50,050` chars, `hash=5da686b2887b`) containing all 4 facts (`Launch date: July 16, 1969, 13:32:00`, `Landing date: July 24, 1969, 16:50:35 UTC`, `Neil Armstrong`, `Buzz Aldrin`, `Michael Collins`, `Mission duration: 8 days, 3 hours, 18 minutes, 35 seconds`), proving Wave 9's 0-node suppression worked. However, `0004` returned `settled: false, loading: "loading"`, and `0006`–`0024` hit **`10` consecutive `environment.view_not_settled`** refusals (plus `0026` in-flight). No chat answer was produced. |
| 2 | Attempt 1 & Attempt 2 verdicts + Attempt 2 decision calls (`0` target) | **FAIL** | Attempt 1 stopped live at step `0026` (`$0.044157`) during non-progressing `view_not_settled` spin loop; Attempt 2 did not run (`N/A`). |
| 3 | Settled cost, prompt cache hit %, max single-call input tokens (`0` `>100k`) | **PASS on `<100k`; LOW cache hit (`41.34%`)** | Settled cost **`$0.044157`** (`13` calls: `1` chat `$0.000544`, `12` decide `$0.043613`). Cache hit **`41.34%`** (`275,119` / `665,522`; decide `41.58%`). Max single call: `0025-decide` at **`59,127`** input tokens (**`0` calls `>100k`**). |
| 4 | `0` legacy `tN` IDs + subtle issues / root-cause audit | **PASS on `0` `tN` IDs; 1 P0 compound blocker, 2 P1 defects, 2 P2 defects** | Regex scan across all `26` step folders (`[t\d+]`, `"handle":"tN"`, `"target":"tN"`, `"list":"tN"`) found **`0`** legacy `tN` IDs (all refs used Core hash IDs: `nco47`, `nfgpb`, `nxkq7`, `nvwxe`, etc.). Root causes detailed below. |
| 5 | Exact artifact paths (`steps/index.md`, `review.md`, `debugs/<runId>.md`, `flow.png`, `flow.svg`) | **VERIFIED** | `steps/index.md` exists (`1,741` bytes); `review.md`, `flow.png`, `flow.svg` not generated because no Flow was saved (`flow.4cf1f986-a8d7-46db-97d8-791f96891f5b` in isolated `global.sqlite` has `publication.status = "draft"`, `nodes = 0`, `edges = 0`). |

---

## Step Timeline & Timing Evidence

| Step | Time (UTC) | Duration | Action / Kind | Result / Tokens / Cost | View Hash (`settled`) |
| --- | --- | ---: | --- | --- | --- |
| `0001-chat` | `22:24:20.832` | — | chat | `in=3,871` (`hit=0`, `write=3,867`), `out=121`, `$0.000544` | — |
| `0002-tool` | `22:24:29.468` | `7,489 ms` | `web-automation.navigate` (`Main_Page`) | `web-automation.navigate.done` | `eb55383ecb65` (`true`, `34,629c`) |
| `0003-decide` | `22:24:37.241` | `5,901 ms` | decide (`type "Apollo 11" submit:true`) | `in=39,320` (`hit=0`, `write=19,947`), `out=235`, `$0.004548` | — |
| `0004-tool` | `22:24:42.926` | **`24,855 ms`** | `web-automation.type` (`nco47`, `submit: true`) | `web-automation.type.done` + `effectUnknown` note | **`5da686b2887b`** (`false`, `50,050c`, `loading: loading`) |
| `0005-decide` | `22:25:07.990` | `3,488 ms` | decide (`read_list nfgpb`) | `in=52,395` (`hit=19,947` `38.1%`), `out=324`, `$0.003672` | — |
| `0006-tool` | `22:25:11.319` | **`7,109 ms`** | `web-automation.read_list(nfgpb)` | `environment.view_not_settled` (`ok=false`) | **`5da686b2887b`** (`false`, identical) |
| `0007`–`0024` | `22:25:18`–`22:26:39` | **`6,654–7,291 ms`** per tool | 7x `read_list(nfgpb)` + 1x `read(nfgpb)` + 1x `read(nxkq7)` | **9 more identical `environment.view_not_settled`** | **`5da686b2887b`** (`false`, identical on all 10) |
| `0025-decide` | `22:26:39.294` | `1,689 ms` | decide (`read_list nfgpb`) | `in=59,127` (`hit=27,130` `45.9%`), `out=233`, `$0.003591` | — |
| `0026-tool` | `22:26:40.884` | stopped | `web-automation.read_list(nfgpb)` | stopped live via `pnpm.cmd lab stop real-wiki-r9` | — |

---

## Root-Cause Diagnosis

### 1. [P0] Compound `environment.view_not_settled` Deadlock on `/wiki/Apollo_11` (`0004` + `0006–0026`)

Wave 9 (`t1179`) **did** fix the 0-node stub (`0004` captured `1,221` real nodes with all 4 Apollo 11 facts) and **did** wire the shared `this.transport` (`apps/extension/src/background/connection.ts:297-301, 348`, `server-command-channel.ts:142`) and `onUnsettledView` (`action-runner.ts:112-122`, `command-router.ts:77-79`). Yet `/wiki/Apollo_11` remained permanently stuck in `settled: false, loading: "loading"` across **`~110 s`** and **`10` consecutive tool calls** due to four interlocking defects:

#### A. `0004` hit `waitForTabReady`'s `20,000 ms` deadline + slow `~4.8 s` capture + no quiet-painted promotion on merged captures
- `0004` (`web-automation.type` with `submit: true`) took **`24,855 ms`** (`core.log`: `24,860 ms`).
- After the search submission triggered navigation (`action-runner.ts:245-255`), `waitForTabReady(resolvedTabId)` waited until **`TAB_READY_DEADLINE_MS = 20,000 ms`** (`apps/extension/src/runtime/automation-tab.ts:369, 442`) because Wikipedia subresources kept `tab.status !== "complete"` / `document.readyState === "loading"`.
- `action-runner.ts:255` then ran `captureMergedEnvironmentView` -> `{ type: "captureEnvironmentView" }` -> `content/message-handler.ts:203` -> `captureEnvironmentView(options)`, taking **`~4,855 ms`** (`24,855 - 20,000 ms`) even with `style-memo` enabled (under 4-worker parallel Wave 9 load on Wikipedia's huge `/wiki/Apollo_11` DOM).
- `captureEnvironmentView` (`apps/extension/src/content/environment-view/capture.ts:86-87, 329-342`) called `loadingEvidence()` (`apps/extension/src/content/evidence/loading.ts:61-88`), saw `document.readyState === "loading"` with `quietForMs() < 400 ms`, and emitted `settled: false` with `context.loading: "loading"`.
- Unlike `execute.ts:263`, the background `captureEnvironmentView` message path (`content/message-handler.ts:203`) never runs quiet-painted promotion, so `0004` returned `settled: false` directly to Core's `EnvironmentViewStore`.

#### B. Core's `refreshEnvironmentUnsettledView` probe times out at `3,250 ms` on every call (`6,654–7,291 ms` exact signature)
- Core's default retry policy is `AUTOMATION_STUDIO_DEFAULT_NODE_RETRY_POLICY.backoffMs = [250, 1_000, 2_000]`.
- In `C:\Users\osrs_\FluxStuff\!FluxIQ\packages\fluxiq\src\framework\environments\evidence\run-node\retries\refresh-view.ts:70`, `probeTimeoutMs` is computed as the sum of `backoffMs` = **`3,250 ms`**.
- On every tool call `0006`–`0024`:
  - Attempt 1 fails `environment.view_not_settled` -> waits `250 ms`.
  - Attempt 2 (`live-call.ts:171-173`) invokes `refreshEnvironmentUnsettledView`, which synthesizes `web-automation.wait_for_text({ text: "." })` and executes it with `timeoutMs = 3,250 ms`.
  - Because `captureEnvironmentView()` on `/wiki/Apollo_11` takes `~4.8+ s` (`> 3,250 ms`), **every single probe hit the `3,250 ms` `probe_aborted` timeout before the extension replied!**
  - Then retry 2 waits `1,000 ms` and retry 3 waits `2,000 ms`: `250 + 3,250 + 1,000 + 2,000` = **`6,500 ms`** (+ `154–791 ms` overhead = the exact **`6,654–7,291 ms`** observed on all 10 tool calls in `core.log`!).

#### C. `promoteQuietPaintedView` in `apps/extension/src/content/actions/execute.ts:266-278` is a dead-code no-op whenever `loadingEvidence().busy` is `true`
- Even when each `web-automation.wait_for_text({ text: "." })` probe finished in the content script (`execute.ts:262-263`), look at `execute.ts:266-271`:
  ```ts
  function promoteQuietPaintedView(view: EnvironmentView): EnvironmentView {
    if (view.settled !== false || view.nodes.length === 0) return view;
    const loading = view.context?.loading?.trim();
    if (loading !== undefined && loading !== "" && !PASSIVE_LOADING.test(loading)) return view;
    if (typeof document !== "undefined" && loadingEvidence().busy) return view;
    ...
  ```
- `captureEnvironmentView()` (`capture.ts:86-87`) **just** set `settled = !safeLoadingSummary(doc).busy`, where `safeLoadingSummary` calls `loadingEvidence()`. Line `270` re-checks `loadingEvidence().busy` immediately afterward, sees `true` (because `document.readyState === "loading"` kept `pendingNavigation: true`), and **unconditionally returns the unpromoted `settled: false` view**!
- Because `wait_for_text` finished late with `settled: false` (instead of promoted `settled: true`), `server-command-channel.ts:555` (`noteObservedEnvironmentView(tabId, result.view)`) hit `active-page.ts:143-147` (`if (!view.settled) return;`) and **never pushed a settled `client.state_update` to Core**.

#### D. `ActivePage` settled-view watch cancellation & late-view drop (`active-page.ts:119-155, 301-390`)
- Three interacting bugs prevented `ActivePage.noteUnsettledView` from breaking the deadlock even after 110 seconds:
  1. **Watch-replacement cancellation (`active-page.ts:124-130, 367`):** Every late-finishing `wait_for_text` returning `settled: false` triggers `command-router.ts:78` -> `noteUnsettledView(tabId)`, which calls `clearSettledViewWatch(tabId)` and inserts a brand-new `watch` object into `this.settledViewWatches`. Any in-flight `checkSettledView(tabId, ...)` returning from `await this.runExclusiveViewCapture(tabId)` then hits `active-page.ts:367` (`if (this.settledViewWatches.get(tabId) !== watch) return;`) and **discards its captured view without promoting (`asSettledView`) or sending it to Core**!
  2. **Unrescheduled skip on concurrent capture (`active-page.ts:308-311, 337-340`):** When the `2,000 ms` `watch.timer` fires (`tabCompleteHint = false`), if `pendingViewCaptures.has(tabId) || isEnvironmentViewCapturePending(tabId)` is true (e.g., an overlapping `sendBrowserState` / `wait_for_text` capture), `checkSettledView` returns immediately without rescheduling `watch.timer` and without setting `watch.pendingCompleteHint`, leaving the watch permanently inert.
  3. **No promotion on `onLateView` (`active-page.ts:139-147`):** If `captureMergedEnvironmentView` exceeds `FRAME_SNAPSHOT_WAIT_MS = 10,000 ms` under parallel CPU load, `checkSettledView` exhausts its one-shot `watch.followUpUsed = true` (`active-page.ts:349`) with `view === undefined`. When the late frame reply finally arrives via `onLateView` -> `noteObservedEnvironmentView`, line `143` drops `!view.settled` without calling `isQuietPaintedViewCandidate` / `asSettledView`, and line `145` (`if (!this.settledViewWatches.has(tabId))`) refuses to re-arm because the dead `watch` entry is still in the map.

---

### 2. [P1] Lab Watcher Completely Missed the 10-Step Spin Loop (`alerts: 0`, `watch-alerts.ndjson` = `0` bytes)

- **Observed:** `watch-status.json` at step `23` reported `acts: 8, decisionsWithoutAct: 2, loops: 0, stepsSinceEvidence: 3, alerts: 0`, and `test-runs/lab-watch/real-wiki-r9-16444/watch-alerts.ndjson` stayed **`0` bytes** despite 10 consecutive identical `environment.view_not_settled` failures!
- **Root cause (`scripts/lab/run-watch/is-act-node.mjs:6` & `read-step.mjs:75`):**
  1. `READ_ONLY` in `is-act-node.mjs:6` is `/(^|[.-])(capture_snapshot|extract_list|extract|wait_for_text|wait_for_selector|wait_for|read|inspect|merge)$/u` — **`read_list` is missing!** So `isActNode("web-automation.read_list")` returned **`true`** (classifying every `web-automation.read_list` call as a mutating act!).
  2. `read-step.mjs:75` sets `event.act = !event.initial && isActNode(event.node)` **without checking `meta.effectApplied !== false` or `result.ok !== false`**.
  3. Because every refused `web-automation.read_list` (`ok: false, effectApplied: false, resultCode: "environment.view_not_settled"`) was treated as `event.act === true`, `create-watch-state.mjs:173-181, 231, 244-246` reset `state.noAct = 0`, cleared `state.calls`, and reset `state.lastEvidence = event.step` on every spin step — completely blinding `repeated_call`, `no_act`, and `no_new_evidence` alerts!

---

### 3. [P1] Core Repeat-Guard & Loop Detector Allowed Unbounded `view_not_settled` Spinning (`0` Loop Decisions Across 10 Identical Failures)

- **Root cause (`C:\Users\osrs_\FluxStuff\!FluxIQ\packages\fluxiq\src\runtime\llm\repeat-guard\retry-later.ts:9-13`):**
  - `environment.view_not_settled` carries `transient: true, retryable: true, effect: "unacted"` (`retries/not-ready.ts:6`), so `automationStudioLlmEvidenceRetriesLater` returns `true` indefinitely, exempting repeated calls from `llm_evidence_loop.repeat_refused` and loop escalation (`loops: 0, loopDecisions: 0`).
  - Core's `core.no_progress` fired **`8` consecutive times** (`iterations 4–11`, `0025-decide` block `[15]`): *"The last 10 steps told you nothing you did not already have... If the draft answers the instruction, complete now."*
  - Yet Haiku could **not** complete (block `[20]` `core.result`: *"Result: no rows: the draft has no read step yet"*), could **not** run `read` / `read_list` (blocked by `environment.view_not_settled`), and the refusal message (`"The page has not settled yet. Nothing was done."`) never told Haiku that `web-automation.wait_for_text` is allowed while unsettled (and even if called, `execute.ts:270` prevented it from settling).

---

### 4. [P2] Additional Subtle Defects Observed

1. **Prompt cache hit capped at `41.34%` despite byte-for-byte identical `50,050`-char view across 11 turns (`0005`–`0025`):**
   - In `0025-decide/request.json`, `cache_control` sits on `sys[0]`, `msg[0][0]` (`19,586` chars), and `msg[0][14]` (prior tool call history), while `msg[0][16]` (`core.current_view`, **`52,852` chars / ~31k tokens**) is placed **after** the last cache breakpoint — causing `30,308–32,767` `cacheMissInputTokens` on every single turn (`0005`–`0025`) even though `core.current_view` was byte-for-byte unchanged (`hash=5da686b2887b`).
2. **Misleading `0004` `effectUnknown` note on successful navigation (`live-call.ts:270-272, 381`):**
   - `0004` (`web-automation.type` `"Apollo 11"` with `submit: true`) visibly navigated from `https://en.wikipedia.org/wiki/Main_Page` (`"Wikipedia, the free encyclopedia"`) to `https://en.wikipedia.org/wiki/Apollo_11` (`"Apollo 11 - Wikipedia"`), yet because `view.settled === false`, Core reported *"The client says web-automation.type was done, and the page cannot show whether it did anything."*
3. **Lab index lock contention under 4-worker parallel launch:**
   - Startup log recorded `[lab runs] C:\Users\osrs_\FluxStuff\lab-runs\.index.lock is still held after 15000 ms; writing without it` and `494,313 ms` waiting on the build lock (`prelude.total = 571,888 ms`).

---

## Recommended Fixes (Root-Cause, No Caps)

1. **`apps/extension/src/content/actions/execute.ts:270` (`promoteQuietPaintedView`):** Remove the self-defeating `loadingEvidence().busy` re-check (or only block promotion on active `busyRegions.length > 0 || indicators.length > 0`, never on `documentState === "loading"` / `pendingNavigation` when `nodes.length > 0` and passive loading summary already matched). Apply the same quiet-painted promotion to `captureEnvironmentView` / `captureMergedEnvironmentView` after `waitForTabReady` completes/times out when `nodes.length > 0` and no active spinners/busy regions exist.
2. **`apps/extension/src/background/connection/active-page.ts`:**
   - Do **not** clear/replace an already-running `settledViewWatch` when `noteUnsettledView(tabId)` is called redundantly on the same tab (`active-page.ts:124`), so an in-flight `checkSettledView` is never aborted at line `367` by a probe's `onUnsettledView` callback.
   - Promote quiet painted views in `noteObservedEnvironmentView` (`active-page.ts:139-147`) when `wasUnsettled && isQuietPaintedViewCandidate(view)` so late replies from `onLateView` or `wait_for_text` settle Core immediately.
   - If `checkSettledView` skips because a capture is already in flight (`active-page.ts:337-340`), chain a follow-up check once `awaitPendingEnvironmentViewCapture(tabId)` completes rather than silently dropping the timer.
3. **`C:\Users\osrs_\FluxStuff\!FluxIQ\packages\fluxiq\src\framework\environments\evidence\run-node\retries\refresh-view.ts:70` & `apps/extension/src/content/environment-view/`:**
   - Profile & speed up `captureEnvironmentView` on large Wikipedia pages (`~4.8 s` -> `<1 s`; suspect `scanDocumentLayers` per-control `elementFromPoint` + `selectorFor` across 1,221+ nodes), and ensure `refreshEnvironmentUnsettledView`'s probe timeout is large enough to cover a real capture or accepts late-arriving `client.state_update` pushes reliably.
4. **`scripts/lab/run-watch/is-act-node.mjs:6` & `read-step.mjs:75`:** Add `read_list` to `READ_ONLY` and require `meta.effectApplied !== false && result?.ok !== false` before setting `event.act = true`.
5. **Core `repeat-guard` / loop escalation:** Track consecutive identical `environment.view_not_settled` refusals on an unchanged `viewDigest` so a genuinely stalled client transitions to explicit loop escalation / stall failure instead of spinning with `loops: 0`.
