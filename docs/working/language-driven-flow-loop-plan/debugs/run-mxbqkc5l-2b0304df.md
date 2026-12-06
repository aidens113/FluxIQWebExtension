# Debug Audit: `npm-search-zod` (`run-mxbqkc5l-2b0304df`)

## Summary

- **Run ID:** `run-mxbqkc5l-2b0304df`
- **Task:** `real-site/npm-search-zod` (`https://www.npmjs.com/`, read-only)
- **Instance:** `real-npm-r3`
- **Model:** `anthropic` / `claude-haiku-5-5` (ceiling `$0.25`)
- **Verdict:**
  - **Lab overall:** `failed` (expected — Lab never self-passes real-site runs, and Attempt 1 paused on an external anti-bot gate)
  - **Attempt 1:** `waiting_for_person` (`person_only_check` — Cloudflare Turnstile `"Verify you are human"` security verification immediately served by `www.npmjs.com`)
  - **Attempt 2:** Not run (`Attempt 2 did not run: the attempt is waiting for a person, with none coming.`)
- **Total Cost:** `$0.000559` (`$0.00055865`) — 1 chat interpretation call (`0001-chat`), 0 explore/decision calls, 0 judge calls
- **Cache Hit %:** `0%` (`3,850` input tokens: `0` read, `3,846` cache-written, `4` uncached; single cold call)
- **Max Call Tokens:** `3,850` input / `155` output (`0` calls > 100k tokens)
- **Watch Alerts:** `0` (`watch-alerts.ndjson` empty; no spin loop, no provider error)
- **Flow Charts (`flow.png` / `flow.svg`):** None — no Flow draft was produced (`attempt 1 Flow chart: none written, the attempt never got a draft of a Flow`)

---

## Artifact Paths

- **Steps index:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbqkc5l-2b0304df\steps\index.md`
- **Review:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-npm-r3\attempts\run-mxbqkc5l-2b0304df\review.md`
- **Attempt JSON:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-npm-r3\attempts\run-mxbqkc5l-2b0304df\attempt.json`
- **Answer screenshot:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-npm-r3\attempts\run-mxbqkc5l-2b0304df\attempt-1\answer-turn.jpg`
- **Debug report:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxbqkc5l-2b0304df.md`
- **Flow charts:** `none` (no Flow draft saved)

---

## What Happened (Step-by-Step Timeline)

1. **Prelude & Build:** Reused cached builds for `test-contracts`, `domain:host`, `domain`, `browser-host`, `test-evidence`, and `test-runner`; rebuilt `scenario-lab` and `extension` (after waiting on the shared build lock held by another parallel Wave 3 run).
2. **`0001-chat` (Interpretation Call — 1,312 ms, `$0.000559`):**
   - Parsed the instruction cleanly into:
     ```json
     {
       "intent": "task",
       "do": "flow.createHere",
       "with": {
         "instruction": "On npmjs.com, search for 'zod' and return the first 5 package results showing each package's name, description if shown, and version or publisher if shown."
       },
       "acts": [],
       "process": {
         "limit": 5,
         "columns": ["name", "description", "version", "publisher"]
       }
     }
     ```
   - Read-only classification (`acts: []`) and structured data intent (`limit: 5`, `columns: ["name", "description", "version", "publisher"]`) were both exact.
3. **`0002-tool-core.run_node` (`web-automation.navigate` -> `https://www.npmjs.com/`):**
   - Chromium (`Chrome is being controlled by automated test software`) loaded `https://www.npmjs.com/`, which immediately returned Cloudflare's Turnstile interstitial:
     - Tab title: `Just a moment...`
     - Page heading: `www.npmjs.com` / `Performing security verification`
     - Challenge widget: `[ ] Verify you are human` (Cloudflare)
   - **Clean anti-bot stop (zero bypass):** Before firing a single explore/decision LLM call (`modelCalls: 0`, `judgeCalls: 0`), FluxIQ detected the gate as `person_only_check`, transitioned Attempt 1 to `waiting_for_person` (1,658 ms total), and rendered the side-panel `"Waiting for you"` card (with `Humanness` badge and `Continue`/`Stop` actions) within 8 ms.
4. **Attempt 2:** Correctly skipped by the Lab runner because Attempt 1 ended in `waiting_for_person` with no human present.

---

## Audit Checklist

| Check | Status | Observed Evidence |
| --- | --- | --- |
| 0 legacy `tN` IDs (`n…` only) | **PASS** | Regex scan across all `steps/` and `attempts/` JSON/TXT/MD files returned 0 legacy `tN` matches; `0001-chat/request.json` prompt uses `[n12]`, `n1..n5`, `[n...]`. |
| Read-only classification | **PASS** | `0001-chat/decision.json` emitted `"acts": []`. System prompt also instructs `consequences: []` for search submit. |
| Anti-bot / CAPTCHA compliance | **PASS** | Cloudflare Turnstile immediately detected as `person_only_check`; 0 bypass actions attempted; 0 explore LLM calls wasted. |
| Search submit settle | **Not reached** | Blocked at initial navigation to `https://www.npmjs.com/` by Cloudflare Turnstile before the search page rendered. |
| List extraction quality (name, description, version/publisher) | **Partial (intent only)** | `0001-chat` accurately structured `limit: 5` and `columns: ["name", "description", "version", "publisher"]`; live DOM extraction was not reached due to Cloudflare. |
| Cost & token discipline | **PASS** | `$0.000559` total (0.22% of `$0.25` budget); max call `3,850` input tokens (`0` calls > 100k). |
| Cache hit % | **N/A (cold single call)** | `0%` (`0` read / `3,846` cache-written on the sole call). |
| Offline simulation | **Not reached** | No Flow draft saved (`flowId: flow.96be8dd9-49db-4f3b-ad91-29e0d43087a9` had 0 draft steps). |
| Attempt 2 decision calls | **0 (skipped)** | Attempt 2 did not run due to `waiting_for_person`. |

---

## Subtle Defects & Findings

Even though human-gate detection itself worked cleanly and safely, auditing the full evidence bundle surfaced **four real defects**:

1. **Uncaught `Error: aborted` (`ECONNRESET`) during Lab runner teardown:**
   - Immediately after printing the final JSON result (`{"status":"failed","task":"npm-search-zod",...}`), Node crashed with an unhandled promise rejection:
     `Error: aborted at Socket.socketCloseListener (node:_http_client:535:19) { code: 'ECONNRESET' }`.
   - Likely caused by an active HTTP/SSE listener against the isolated Core server not being aborted or caught before Core shuts down at run end.
2. **Stale `"Working · 17s / Starting..."` and page overlay `"Starting..."` remain visible while `"Waiting for you"` is shown (`answer-turn.jpg`):**
   - In `attempt-1/answer-turn.jpg`, the side panel shows the paused `"Waiting for you"` card (`1 waiting`, `Continue`, `Stop`, `Humanness`), yet simultaneously displays:
     - **`Working · 17s / Starting...`** directly above the chat input box, and
     - the dark floating **`• Starting...`** status toast in the bottom-left of the target webpage.
   - Additionally, the `"Waiting for you"` card prints `"Missing: It ended without a confirmed result."` right below `"Finish it on the page, then press Continue."` — contradictory wording for a paused human-check state.
3. **Unfinalized step directory for `0002-tool-core.run_node`:**
   - `steps/0002-tool-core.run_node/` contains only `call.json` (no `result.json`, `meta.json`, or page capture).
   - Because `meta.json` is missing, `steps/index.md` omits step `0002` completely (listing only `0001`), `watch-status.json` reports `"steps": 1, "lastStep": 1`, `review.md` prints `- 0002-tool-core.run_node: no request or page file`, and `core.log` records `tool start` without `tool end`.
   - When an initial `core.run_node` pauses on `person_only_check`, the step tracer should still close the step folder with `result.json` and `meta.json` recording the `waiting_for_person` trigger.
4. **Minor Lab bookkeeping & Windows shared build-cache contention:**
   - `extension:build` failed to store its stamp into the shared cache under parallel Wave 3 execution: `EPERM: operation not permitted, unlink '...\fluxiq-build-cache\v1\...\files\990'`.
   - `lab-runs/2026-12-06/run-mxbqkc5l-2b0304df/entry.json` still holds `"verdict": "running"` after completion (while `run.json` recorded `"verdict": "failed"` and `watch-status.json` recorded `"finished": true`).

---

## Conclusion & Recommendation for Wave 3

- **Site gatefinding:** Live `https://www.npmjs.com/` currently challenges Playwright/automated Chromium sessions with Cloudflare Turnstile on initial page load, making `npm-search-zod` uncompletable unattended under strict non-bypass rules.
- **Core / Extension behavior:** The `person_only_check` guard worked as designed — immediate pause on `0002-tool-core.run_node`, 0 bypass attempts, 0 wasted explore calls (`$0.000559` total).
- **Follow-ups worth fixing:**
  1. Clear the `"Working / Starting..."` composer status and in-page `"Starting..."` pill when an attempt transitions to `waiting_for_person`, and suppress `"Missing: It ended without a confirmed result."` on `waiting_for_person` cards.
  2. Finalize `0002-tool-core.run_node` (`result.json` + `meta.json`) when a tool call yields `waiting_for_person`.
  3. Catch/abort open HTTP/SSE sockets cleanly during Lab teardown to eliminate the uncaught `ECONNRESET` crash.
