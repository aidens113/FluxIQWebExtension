# Wave 10 Verification Debug — `wikipedia-apollo-11` (`run-mxciabr9-6daf463f`)

- **Run ID:** `run-mxciabr9-6daf463f`
- **Instance:** `real-wiki-r10` (`launch-mxci9hrk-ba86284e`)
- **Task:** `packages/test-runner/real-site-tasks/wikipedia-apollo-11.json` (`real-site/wikipedia-apollo-11`)
- **Model / Budget:** `anthropic` / `claude-haiku-5-5`, `--llm-max-cost-usd 0.25`, `--attempts 2`
- **Source hashes (`source.json`):**
  - Core: `b38f91a98b4169dbd9c706044b9373d30f958206dd6d679e6e4e4edab7bccc33`
  - Extension: `8df0b3f752c049cd35d13bd94ff08a580eb6f0013c403c9e5040313f982e0502`
- **Outcome:** **FAIL — stopped live at Attempt 1, Step 12** via `pnpm.cmd lab stop real-wiki-r10` after 3 consecutive `environment.view_not_settled` deadlocks (Steps 0006, 0008, 0010) and a 4th identical retry starting in Step 0012, all returning the exact same stale 51,289-byte view (`sha256: 942F0AD3C5690D33...`) for >83 seconds. Zero leftover `real-wiki-r10` processes verified after stop.

---

## 1. `/wiki/Apollo_11` Settle & Answer Check

- **Did `/wiki/Apollo_11` settle cleanly?** **No.** `3` completed `environment.view_not_settled` deadlocks (Steps 0006, 0008, 0010) + `1` in-flight (Step 0012 when stopped).
- **Chat answer returned (`text` non-null):** **No.** Attempt 1 never exited exploration; no final chat answer was produced.
- **Distance travelled:**
  - Step 0001 (`chat`): accepted instruction ($0.000547).
  - Step 0002 (`web-automation.navigate`): loaded `https://en.wikipedia.org/wiki/Main_Page` cleanly (`settled: true`, 6,416 ms).
  - Step 0003 (`decide`) -> Step 0004 (`web-automation.type` on `[nuya2]` `"Search Wikipedia"`, `text: "Apollo 11"`, `submit: true`): navigated to `https://en.wikipedia.org/wiki/Apollo_11` (`web-automation.type.done`, 24,887 ms), leaving Core's view store with a half-parsed `settled: false` / `loading: loading` view (`51,289` chars) that already showed the infobox (`[nsus4]` July 16, 1969, `[nsweb]` July 24, 1969, `[nbbto]` 8 days, 3 hours, 18 minutes, 35 seconds, `[n4xcw]` crew row).
  - Steps 0005–0012: model attempted `web-automation.read` on `[nfmls]` (`step.read.title`, `step.read.title.2`) and on the 4 infobox fields (`step.read.fields.1`, `step.read.settle.3`). Every `read` failed with `environment.view_not_settled` (24.8s, 29.4s, 19.8s).

---

## 2. Attempt Verdicts, Attempt 2 Decisions & Offline Proof

- **Attempt 1 verdict:** `STOPPED / FAIL` (live-stopped at Step 12 on non-progressing `environment.view_not_settled` spin loop; `entry.json` remained `"running"` at stop time; no `review.md` generated).
- **Attempt 2 verdict:** Not reached (`N/A` — stopped during Attempt 1).
- **Attempt 2 decision calls:** `N/A` (target `0`).
- **Offline proof result:** Not reached (`N/A` — no Flow saved).

---

## 3. Cost, Prompt Cache Hit %, and Max Input Tokens

| Step | Kind | Summary / Result | Input Tokens | Output Tokens | Cache Hit | Hit % | Cache Write | Cost (USD) |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0001 | `chat` | `ok` | 3,895 | 121 | 0 | 0.0% | 3,891 | $0.000547 |
| 0002 | `tool` | `web-automation.navigate.done` (6,416 ms) | - | - | - | - | - | - |
| 0003 | `decide` | `tool_call core.run_node` (`type`) | 40,461 | 235 | 0 | 0.0% | 21,144 | $0.004692 |
| 0004 | `tool` | `web-automation.type.done` (24,887 ms) | - | - | - | - | - | - |
| 0005 | `decide` | `tool_call core.run_node` (`read` title) | 53,500 | 225 | 21,144 | 39.5% | 2,618 | $0.003625 |
| 0006 | `tool` | `environment.view_not_settled` (24,773 ms) | - | - | - | - | - | - |
| 0007 | `decide` | `tool_call core.run_node` (`read` title.2) | 55,508 | 206 | 23,762 | 42.8% | 1,839 | $0.003561 |
| 0008 | `tool` | `environment.view_not_settled` (29,403 ms) | - | - | - | - | - | - |
| 0009 | `decide` | `tool_call core.run_node` (`read` fields.1) | 55,815 | 357 | 25,601 | 45.9% | 134 | $0.003459 |
| 0010 | `tool` | `environment.view_not_settled` (19,803 ms) | - | - | - | - | - | - |
| 0011 | `decide` | `tool_call core.run_node` (`read` settle.3) | 56,527 | 327 | 25,735 | 45.5% | 136 | $0.003503 |
| 0012 | `tool` | *(in-flight when stopped)* | - | - | - | - | - | - |

- **Settled cost:** **`$0.019388`** across 6 LLM calls (`1` chat `$0.000547` + `5` decisions `$0.018841`; saved >$0.23 of the $0.25 cap by stopping early).
- **Prompt cache hit %:** **`36.2%`** overall (`96,242 / 265,706` total input tokens; `39.5%–45.9%` on decisions 2–5).
- **Max single-call input tokens:** **`56,527`** (Step 0011) — **`0` calls `>100k`** (target `0` met).

---

## 4. Legacy `tN` ID Audit & Root Cause / Subtle Issues

### Legacy `tN` IDs
- **`0` legacy `[tN]` IDs** across all files in `steps/` (every node used hash IDs like `[nuya2]`, `[nfmls]`, `[nsus4]`, `[nsweb]`, `[nbbto]`, `[n4xcw]`).

### Primary Root Cause — `cssString()` Double-Escapes `"` After `CSS.escape()`, Crashing Every `captureEnvironmentView()` on `/wiki/Apollo_11`

Proven directly from the recorded WebSocket gateway trace (`client_gateway_trace_events` in `project.sqlite`):

1. **Exact error on every `web-automation.wait_for_text({ text: "." })` probe** (Seqs 55, 62, 67, 72):
   ```
   Failed to execute 'querySelectorAll' on 'Document':
   'label[for="\\"1201\\"_and_\\"1202\\"_program_errors"]' is not a valid selector.
   ```
2. **Exact broken code** (`apps/extension/src/content/identity/label.ts:62,157-159`):
   ```ts
   // line 62:
   for (const label of document.querySelectorAll(`label[for="${cssString(element.id)}"]`)) labels.push(label);

   // lines 157-159:
   function cssString(value: string): string {
     return CSS.escape(value).replace(/"/gu, '\\"');
   }
   ```
   **Exact same bug duplicated at `apps/extension/src/content/element-finder.ts:201`** (used at lines 86 and 90 for `[data-testid="..."]`, `[aria-label="..."]`, `[name="..."]`):
   ```ts
   function cssString(value: string): string { return CSS.escape(value).replace(/"/g, '\\"'); }
   ```
3. **Why it fails:**
   - The English Wikipedia Apollo 11 article contains an element with literal quotes in its `id`: `"1201"_and_"1202"_program_errors`.
   - `CSS.escape('"1201"_and_"1202"_program_errors')` **already** escapes each `"` as `\"`.
   - `.replace(/"/gu, '\\"')` then replaces the `"` inside `\"`, turning `\"` into `\\"`.
   - Inside `label[for="..."]`, CSS parses `\\` as an escaped literal backslash and the immediately following `"` as **closing the attribute string early**, throwing `DOMException: SyntaxError`.
4. **Why it manifested as an infinite `environment.view_not_settled` deadlock:**
   - **Seq 40 (`00:10:43.327Z`):** While `/wiki/Apollo_11` was still streaming (`document.readyState === "loading"`), `captureEnvironmentView()` ran **before** the parser reached `"1201"_and_"1202"_program_errors`. It succeeded and pushed a 405,782-byte `client.state_update` with `settled: false`, `loading: loading` (51,289 rendered chars, `sha256: 942F0AD3C5690D33`).
   - **Seq 42 (`00:10:44.898Z`):** `/wiki/Apollo_11` reached `status: "complete"` with `"1201"_and_"1202"_program_errors` in the DOM.
   - **Every capture from `00:10:44.898Z` onward crashed:**
     - `active-page.ts` `sendBrowserState` (Seq 44) & `checkSettledView` -> `captureMergedEnvironmentView` threw `SyntaxError` in content script -> silently returned `undefined`.
     - `step.type.search` post-navigation `attachEnvironmentView` (`action-runner.ts:270`) threw `SyntaxError` -> Seq 50 `client.action_result` arrived with **no `view`**.
     - Core's `t1180` `refreshEnvironmentUnsettledView` **did fire cleanly** on every `web-automation.read` call (Seqs 52, 59, 64, 71: `web-automation.wait_for_text` with `{"text":"."}`, `timeoutMs: 30000`). `waitForTextAction` succeeded in matching `"."`, then `execute.ts:262` called `deps.captureView()`, which threw `SyntaxError` in `label.ts:62` -> `message-handler.ts:215` returned `status: "failed"`, `code: "web.action.failed"`, **no `view`** (Seqs 55, 62, 67, 72).
     - Core's `store.latest(sessionId)` therefore remained permanently frozen on Seq 40's half-parsed `settled: false` view (`sha256: 942F0AD3C5690D33`).
   - Note on `t1181` & `t1180`: `t1181`'s determinate `role="progressbar"` filter held (`0` progressbar/spinner/busy indicators appeared in Seq 40's view — only `loading: loading` from `readyState === "loading"`), and `t1180`'s `refreshEnvironmentUnsettledView` correctly dispatched `web-automation.wait_for_text({ text: "." })`, but `t1181`'s `promoteQuietPaintedView` and `active-page.ts` settled-view push could never execute on the completed DOM because `captureEnvironmentView` threw before producing any view.

### Additional Subtle / Secondary Issues Observed

1. **O(N × M) full-document `querySelectorAll('label[for=...]')` per non-labelable element with an `id` (`apps/extension/src/content/identity/label.ts:57-67`):**
   - Non-labelable elements (`h2`, `h3`, `span`, `li`, `sup` — thousands on Wikipedia) have `element.labels === undefined`, so `associatedLabelElements()` falls through to `document.querySelectorAll('label[for=...]')` on every single element with an `id`.
   - On `/wiki/Apollo_11` (1.81 MB HTML), `captureEnvironmentView` burned **~8.3 seconds** (Seq 71 `00:12:33.613Z` -> `startedAt/finishedAt` `00:12:41.950Z`) just walking the DOM up to `"1201"_and_"1202"_program_errors` before crashing. Indexing `document.querySelectorAll("label[for]")` once into a `Map<string, Element[]>` per capture (or gating on actual `<label for>` presence) eliminates both the O(N × M) scan AND the CSS selector escaping hazard completely.
2. **Uncaught synchronous throw in `captureEnvironmentView` IPC handler (`apps/extension/src/content/message-handler.ts:197-204`):**
   - Unlike `executeAction` (line 215), `typed.type === "captureEnvironmentView"` invokes `captureEnvironmentView(options)` synchronously without a `try/catch`, so a throw never calls `sendResponse` and forces `captureMergedEnvironmentView` to silently fail / time out (`FRAME_SNAPSHOT_WAIT_MS = 10_000`) with zero error surfaced to the worker or Core.
3. **Silent discard of probe errors in Core `refreshEnvironmentUnsettledView` (`!FluxIQ/.../run-node/retries/refresh-view.ts:105-124`):**
   - When the `wait_for_text` probe returns `outcome.status === "answered"` with `outcome.result.status === "failed"` and `view: undefined`, `refreshEnvironmentUnsettledView` ignores the error/failure completely and lets `live-call.ts` keep reporting `environment.view_not_settled` with no trace of the client's `SyntaxError`.
4. **Quiet-painted view dropped when `wasUnsettled === false` (`apps/extension/src/background/connection/active-page.ts:148-158`):**
   - In `noteObservedEnvironmentView(tabId, view)`, when `wasUnsettled` is `false` and `view` is a quiet painted candidate (`settled: false`, `loading: "loading"`, `nodes.length > 0`), line 152 promotes `observed.settled = true`, line 153 (`if (!observed.settled)`) is skipped, and line 158 (`if (!wasUnsettled) return`) exits without pushing the promoted settled view to Core (relying entirely on a subsequent `noteUnsettledView` poll).
5. **Heavy `captureTracePage()` cost on failed probes (~8.3s each):**
   - On Seq 72, `finishedAt` was `00:12:41.950Z` and `client.action_result` arrived at `00:12:50.294Z` (**+8.34s**) while `traceFor` fetched/hashed 1.81 MB HTML + 8 resources + 182 unavailable subresources on `/wiki/Apollo_11`, turning each failed `wait_for_text` probe into a 16–26s stall.
6. **Watcher did not alert before manual stop (`watch-alerts.ndjson` = 0 bytes):**
   - Even after 3 consecutive `environment.view_not_settled` tool failures with identical view hash (`decisionsWithoutAct: 4`, `stepsSinceEvidence: 7`, 83+ seconds elapsed), `watch-alerts.ndjson` stayed empty (`alerts: 0`).

---

## 5. Exact Artifact Paths

- **`steps/index.md`:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxciabr9-6daf463f\steps\index.md`
- **`review.md`:** *Not generated* (run stopped live at Attempt 1, Step 12 before completion; expected location would have been `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxciabr9-6daf463f\review.md`)
- **`debugs/<runId>.md`:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxciabr9-6daf463f.md`
- **`flow.png`:** *Not generated* (no Flow saved; stopped during Attempt 1 exploration)
- **`flow.svg`:** *Not generated* (no Flow saved; stopped during Attempt 1 exploration)
- **Additional diagnostic artifacts inspected:**
  - `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxciabr9-6daf463f\watch-status.json`
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\real-wiki-r10-20168\watch-alerts.ndjson`
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-wiki-r10\.attempt-work\run-mxciabr9-6daf463f\logs\core.log`
  - `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-wiki-r10\.attempt-work\run-mxciabr9-6daf463f\fluxiq-root\.fluxiq\artifacts\automation-studio\projects\d44f787d-97d1-4d37-8bf3-d18ca0cd3a9f\project.sqlite` (`client_gateway_trace_events` seqs 1–75)
