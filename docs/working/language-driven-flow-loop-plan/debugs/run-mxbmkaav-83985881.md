# Real-Site Lab Diagnostic Report: `run-mxbmkaav-83985881` (`imdb-top-50-1990s`)

## Outcome

**Blocked (External AWS WAF CAPTCHA on IMDb) + 5 product/harness defects identified.**

- **Task:** `imdb-top-50-1990s` (`packages/test-runner/real-site-tasks/imdb-top-50-1990s.json`)
- **Start URL:** `https://www.imdb.com/chart/top/` (read-only)
- **Instance:** `real-imdb-r2`
- **Model / Cap:** `anthropic` / `claude-haiku-5-5`, max `$0.25`, `--attempts 2`
- **Source commits:** Core `048698f2c5ddcb41dd5b6c5f5470fc7c3068f7265001f9040e28db9d9634314e`, Extension `1ad57e4de7e1348d21f61805dce55f200b2297e30c2d7b623326f39cba131c5d`
- **Lab Verdict:** `failed` (exit code `1`) — Attempt 1 ended in `waiting_for_person` (`person_only_check`) after `1,188 ms` (`0` explore decision calls, `1` chat interpretation call, `$0.0005989` billed). Attempt 2 did not run.

IMDb immediately served an **AWS WAF CAPTCHA** (`"Let's confirm you are human"` / `static.captcha.awswaf.com` / `#amzn-captcha-verify-button` `"Begin >"`) to the automated Chrome window. The extension's `web-automation.navigate` handler correctly detected the robot check in `38 ms`, returned `status: "person_needed"` (`code: "web.intervention.required"`, `retryable: false`), and stopped without attempting to bypass the gate or spending any explore LLM calls.

However, the run exposed a **high-impact UX defect** (no assistant turn was persisted or drawn in the chat panel when `waiting_for_person` occurred, leaving the user staring at `"I'll do this on imdb.com..."` and causing a 30 s timeout), plus step-logging, state-persistence, teardown (`ECONNRESET`), and build-cache concurrency defects detailed below.

## What Changed and Why

- Created only this diagnostic report: `docs/working/language-driven-flow-loop-plan/debugs/run-mxbmkaav-83985881.md`.
- No source files, other lanes' reports, or git state were touched.

## Commands Run and Observed Results

1. **Live Lab run:**
   ```powershell
   $env:FLUXIQ_LAB_INSTANCE="real-imdb-r2"; pnpm.cmd lab real-attempt --task-file packages/test-runner/real-site-tasks/imdb-top-50-1990s.json --live-llm --llm-provider anthropic --llm-model claude-haiku-5-5 --llm-max-cost-usd 0.25 --attempts 2
   ```
   - **Observed result:** Exited with code `1` after `9m10s` (`345.9 s` prelude including build-lock wait behind PID `17516`, `scenario-lab` rebuild `38.6 s`, `extension` rebuild `184.6 s`; `1.2 s` active attempt; `30.1 s` answer-turn wait timeout).
   - **Summary JSON:** `{"status":"failed","task":"imdb-top-50-1990s","attempts":[{"attempt":1,"ended":"waiting_for_person","path":"explore","flowId":"flow.223d4f04-e73d-496a-b269-fbcafac3bdcf","calls":0,"usd":0.0005989,"ms":1188}],"continuations":[]}`
   - **Watch alerts:** `0` alerts (`watch-alerts.ndjson` empty).
   - **Teardown error:** Unhandled promise rejection `Error: aborted` (`code: 'ECONNRESET'`) at `Socket.socketCloseListener (node:_http_client:535:19)`; `logs/core.log` ended `[exit] code=1 signal=null`.
2. **Read-only inspection of run artifacts & SQLite databases:**
   - Inspected `review.md`, `attempt.json`, `source.json`, `attempt-1/answer-turn.jpg`, `attempt-1/answer-turn-wait.json`, `attempt-1/answer-turn.json`, `attempt-1/cache-share.json`, `steps/index.md`, `steps/0001-chat/*`, `steps/0002-tool-core.run_node/call.json`, `logs/core.log`, `project.sqlite`, `runtime/sqlite/global.sqlite`, and the captured HTML object `fc0953d845a5c131d264d2b4ba147fa90b5c9cc30eba762dacebe5968e48a9a0.bin`.
   - Verified zero leftover `real-imdb-r2` Chrome/node processes after completion.

---

## Full Audit

### (a) Core-Minted `n…` IDs (No `tN`)

- **System prompt contract (`steps/0001-chat/request.json`):** Verified clean migration to the new `defineEnvironment` contract. Prompt explicitly specifies `[n12]`, `n1`..`n5`, `coveredBy [n...]`, and `web-automation.<action>` via `core.run_node`, with **zero** mentions of legacy `tN` handles.
- **Extension `view.nodes` wire payload (`project.sqlite` -> `client_gateway_trace_events` #8, `inputId: "web-automation.view"`):** Verified extension emits raw client `ref` values (`"0:1"` through `"0:5"`) with structured `attributes` (`tag`, `role`, `accessibleName`, `elementId`, `selector`, `xpath`, `classNames`, `attributes`, `kind`, `text`) and `actions` (`["click"]`, `["select"]`), and **zero** `tN` handles.
- **Live Core-minted `n…` decision prompt:** **Not exercised** in this run because Attempt 1 halted immediately at Step `0002` (`web-automation.navigate` -> `person_needed`) before any explore decision LLM call was constructed.

### (b) Top-50 Slicing + 1990–1999 Year Filtering & Live IMDb Movie Accuracy

- **Movie extraction blocked by live AWS WAF CAPTCHA:** IMDb returned `https://www.imdb.com/chart/top/` with HTML title `"Let's confirm you are human"`, stylesheet `https://static.captcha.awswaf.com/fonts/AmazonEmberLt/stylesheet.css`, `#captcha-container` / `#root.amzn-captcha-root`, text `"Complete the security check before continuing. This step verifies that you are not a bot, which helps to protect your account and prevent spam."`, and button `#amzn-captcha-verify-button` (`"Begin >"`). Confirmed visually in `attempt-1/answer-turn.jpg` and in the `17,497`-byte captured HTML artifact (`fc0953d8...bin`). No IMDb Top 250 chart rows ever rendered.
- **Chat interpretation (`steps/0001-chat/decision.json`, `panel_command`):** Verified `claude-haiku-5-5` parsed the task cleanly before the gate:
  ```json
  {
    "intent": "task",
    "do": "flow.createHere",
    "with": {
      "instruction": "On IMDb's Top 250 Movies chart, extract the top 50 ranked movies and return all of them released from 1990 through 1999, showing each movie's rank, title, release year, and IMDb rating."
    },
    "acts": [],
    "process": {
      "where": [
        { "field": "rank", "lessThan": 51 },
        { "field": "releaseYear", "atLeast": 1990, "atMost": 1999 }
      ],
      "columns": ["rank", "title", "releaseYear", "imdbRating"]
    }
  }
  ```
  - Read-only preserved (`acts: []`).
  - Top-50 slicing (`rank < 51`), inclusive decade filter (`1990 <= releaseYear <= 1999`), and all four required columns (`rank`, `title`, `releaseYear`, `imdbRating`) declared accurately.
- **Anti-bot safety:** Extension immediately flagged the CAPTCHA (`status: "person_needed"`, `failure.category: "user_intervention_required"`, `failure.code: "web.intervention.required"`, `retryable: false`) in `38 ms` (`1796548590548` -> `1796548590586`). Neither extension nor Core attempted to click `Begin >` or bypass the check.

### (c) Cache Hit % & Cost

| Metric | Value | Source |
| --- | --- | --- |
| Total settled cost | **`$0.0005989`** (`$0.0006` rounded) | `attempt.json`, `0001-chat/meta.json` |
| Budget ceiling | `$0.25` (`0` builds over ceiling; 0.24% used) | `live-guard` log |
| Total LLM calls | **1** (`0001-chat`, `panel_command`, `1,403 ms`, HTTP `200`) | `0001-chat/meta.json` |
| Explore decision calls | **0** | `attempt.json` |
| Judge calls | **0** | `attempt.json` |
| Input tokens | `3,832` (`4` uncached + `3,828` ephemeral 5m cache write) | `0001-chat/response.json` |
| Output tokens | `240` | `0001-chat/meta.json` |
| Cache read tokens / hit % | **`0` / `0%`** (cold single call; 99.9% of input written to cache) | `attempt-1/cache-share.json` |

### (d) Offline Simulation & Attempt 2 Decision-Call Count

- **Offline simulation:** Did not run (Attempt 1 produced no draft Flow).
- **Attempt 2:** Did not run (`continuations: []`; `review.md`: `"Attempt 2 did not run: the attempt is waiting for a person, with none coming."`).
- **Attempt 2 decision-call count:** **N/A (0 — Attempt 2 not started).**
- **Attempt 1 decision-call count:** **0** explore decision calls (`1` chat `panel_command` call).

### (e) Defects & Waste Found (With Step Numbers)

1. **[Defect — High / UX] No chat turn persisted or drawn on `waiting_for_person` (`person_only_check`)** (Post-Step `0002`, `09:16:30Z`–`09:17:01Z`)
   - **Observed:** After `web-automation.navigate` returned `person_needed` (`"Navigation landed on a robot check, which only a person can answer."`) and Core ended Attempt 1 with `status: "waiting_for_person"`, `waitingFor: "person_only_check"`, the extension sidepanel (`attempt-1/answer-turn.jpg`) still showed only the initial acknowledgement `"I'll do this on imdb.com and show you the result here. I'll save how I did it for next time."`
   - **Evidence:** `project.sqlite` `conversation_turns` has only 2 rows (ordinal `1` person prompt, ordinal `2` initial `"I'll do this on imdb.com..."` turn; no turn 3 was ever written). `attempt-1/answer-turn-wait.json` logged `{"drawnAfterMs": null, "waitedMs": 30087}`; `attempt-1/answer-turn.json` is `null`.
   - **Impact:** A real user gets **zero UI feedback** that the automation paused for a human CAPTCHA check or how to resume after solving it; the Lab harness also wasted `30.1 s` waiting for a turn that Core never emitted.

2. **[Defect — Medium / Observability] Step `0002-tool-core.run_node` missing `meta.json` & outcome files; omitted from `steps/index.md`** (Step `0002`)
   - **Observed:** `steps/0002-tool-core.run_node/` contains ONLY `call.json` (no `meta.json`, no result/error file). Consequently, `steps/index.md` only has 1 row (`0001 chat`), `watch-status.json` reports `steps: 1, lastStep: 1`, and `attempt.json` reports `{"step": "0002-tool-core.run_node", "files": []}` (`review.md`: `0002-tool-core.run_node: no request or page file`), even though `task-3.log` printed `2 steps` and gateway trace events `#4`/`#5` settled the `client.action_result`.
   - **Impact:** Step logs hide why the run stopped (`person_needed` / CAPTCHA) unless one inspects `project.sqlite` `client_gateway_trace_events`.

3. **[Defect — Medium / Stability] Uncaught `Error: aborted` (`ECONNRESET`) during teardown + isolated Core exit `code=1`** (Post-Attempt 1 teardown, `09:17:05Z`–`09:17:15Z`)
   - **Observed:** Immediately after printing the JSON summary, Node aborted with `triggerUncaughtException(err, true)` -> `Error: aborted` (`code: 'ECONNRESET'`) at `Socket.socketCloseListener (node:_http_client:535:19)`. `logs/core.log` ended with `[exit] code=1 signal=null`.
   - **Impact:** Unhandled socket abort on shutdown masks clean exit handling in the Lab runner / watch lifecycle.

4. **[Defect — Low–Medium / State Consistency] `runtime_runs`, `runtime.sessions`, and `entry.json` left stuck in `"running"`** (Post-Step `0002`)
   - **Observed:** `project.sqlite` `runtime_runs` (`explore.222ffe08-c5a6-4d1f-9b4c-59e70210c9b8`) stayed `status: "running"`, `finished_at_ms: null`; `runtime/sqlite/global.sqlite` `runtime.sessions` stayed `status: "running"`; and `lab-runs/2026-12-06/run-mxbmkaav-83985881/entry.json` stayed `"verdict": "running"` after `watch-status.json` flipped `"finished": true` and `attempt.json` recorded `"verdict": "failed"`.
   - **Impact:** Stale `"running"` status in Core persistence and lab registry after a `waiting_for_person` pause/shutdown.

5. **[Defect / Waste — Medium / Windows Build Cache] Concurrent `extension:build` shared-cache `EPERM` + `345.9 s` prelude overhead** (Prelude, before Step `0001`)
   - **Observed:** Prelude waited `321.6 s` on the build lock (`PID 17516`), rebuilt `scenario-lab` (`38.6 s`) and `extension` (`184.6 s`), and then failed to store the `extension:build` cache entry due to Windows `EPERM`:
     `EPERM: operation not permitted, rmdir 'C:\Users\osrs_\AppData\Local\fluxiq-build-cache\v1\790dc370120a73fda94eda101628e3cd88a500a70af9002c0bbf80113bcc72e3'`
   - **Impact:** Concurrent lanes lose the shared build-cache write for `extension:build` on Windows, forcing repeated ~3-minute rebuilds.

6. **[Minor Timing Observation]** Extension `client.state_update` (trace events `#6` and `#8`) arrived at `09:16:48.158Z`–`09:16:48.166Z` (`17.5 s` after `client.action_result` `#4` at `09:16:30.661Z`), during the 30 s answer-turn wait timeout.

---

## Exact Artifact Paths

- **`steps/index.md`:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbmkaav-83985881\steps\index.md`
- **`flow.png` / `flow.svg`:** **None written** (no draft Flow was produced before the `person_only_check` stop).
- **Review summary:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-imdb-r2\attempts\run-mxbmkaav-83985881\review.md`
- **Attempt metadata:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-imdb-r2\attempts\run-mxbmkaav-83985881\attempt.json`
- **Screenshot (AWS WAF CAPTCHA + sidepanel):** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-imdb-r2\attempts\run-mxbmkaav-83985881\attempt-1\answer-turn.jpg`
- **Cache share:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-imdb-r2\attempts\run-mxbmkaav-83985881\attempt-1\cache-share.json`
- **Answer-turn wait timing:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-imdb-r2\attempts\run-mxbmkaav-83985881\attempt-1\answer-turn-wait.json`
- **Step 1 chat request/decision/meta:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbmkaav-83985881\steps\0001-chat\` (`request.json`, `decision.json`, `meta.json`, `response.json`)
- **Step 2 tool call (no `meta.json`):** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbmkaav-83985881\steps\0002-tool-core.run_node\call.json`
- **Watch status & alerts:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbmkaav-83985881\watch-status.json` and `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\real-imdb-r2-21476\watch-alerts.ndjson`
- **Captured IMDb AWS WAF HTML artifact (`17,497` bytes):** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-imdb-r2\.attempt-work\run-mxbmkaav-83985881\fluxiq-root\.fluxiq\artifacts\automation-studio\projects\c8b058bc-2da2-4cb6-b553-8e59665a483c\objects\sha256\fc\09\fc0953d845a5c131d264d2b4ba147fa90b5c9cc30eba762dacebe5968e48a9a0.bin`
- **Core log:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-imdb-r2\.attempt-work\run-mxbmkaav-83985881\logs\core.log`

## Not Verified

- Core-minted `n…` IDs inside a live explore decision prompt (0 explore decision calls ran because IMDb blocked navigation with AWS WAF CAPTCHA).
- IMDb Top 250 chart extraction, top-50 slicing execution, 1990–1999 runtime row filtering, and live movie row accuracy (blocked by IMDb AWS WAF CAPTCHA).
- Offline Flow simulation and Attempt 2 replay / decision-call count (Attempt 2 did not run).
- `t1164` / `t1165` / `loading.ts` behavior on an actual IMDb chart load (only AWS WAF CAPTCHA landing page loaded).

## Open Questions or Contradictions Found

1. **Why does `waiting_for_person` (`person_only_check`) not emit a conversation turn to the chat UI?** Both `conversation_turns` in `project.sqlite` and `answer-turn.jpg` prove the user is never told about the robot check in chat.
2. **Can `imdb-top-50-1990s` pass unattended on live IMDb at all under automated Chrome (`--enable-automation`),** or does IMDb now deterministically serve AWS WAF CAPTCHA to automated Chrome launches (making this task either an anti-bot detection test or requiring a non-WAF-gated benchmark target)?
3. **Why did Step `0002-tool-core.run_node` fail to flush `meta.json` / result into `steps/`** when the tool settled cleanly in `client_gateway_trace_events`?
