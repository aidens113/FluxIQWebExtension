# Live Lab Diagnostic Report: `run-mxbqkc50-777bf0ed` (`stackoverflow-top-typescript`)

- **Run ID:** `run-mxbqkc50-777bf0ed`
- **Lab instance:** `real-so-r3`
- **Task:** `stackoverflow-top-typescript` (`https://stackoverflow.com/questions/tagged/typescript?tab=Votes`, read-only)
- **Instruction:** *"On Stack Overflow's highest-voted TypeScript questions page, extract the question list and return the first 5 questions that have more than 500 votes, showing each question's title, vote count, and answer count."*
- **Model / Cap:** `anthropic / claude-haiku-5-5`, `--llm-max-cost-usd 0.25`, `--attempts 2`
- **Outcome:** **BLOCKED by Cloudflare Turnstile (`waiting_for_person` / `person_only_check`)** — Lab verdict `failed` (exit code 1); Attempt 1 parked cleanly on anti-bot gate; Attempt 2 skipped (`waiting for a person, with none coming`).
- **Total Billed:** `$0.000584` (`$0.0005839`) across 1 billed LLM call (`0001-chat`; `0` decide calls, `0` judge calls; `0` watch alerts; `0` provider quota/balance errors; `0` bypass attempts)
- **Cache Hit %:** `0.0%` (`0 / 3,884` input tokens; `3,880` written to ephemeral cache on the sole cold chat call)
- **Saved Flow:** `flow.ff3215cb-6c14-4c6e-9828-d36c7f666364` (empty shell: `0` nodes, `0` edges; no `flow.png`/`flow.svg` generated)

---

## Executive Summary

The run executed cleanly up to the live Stack Overflow page load, where **Stack Overflow gated Chromium behind an interactive Cloudflare Turnstile `"Verify you are human"` challenge** (`title: "Just a moment..."`, `Ray ID: a65ad4e4f9d9f573`, confirmed visually in `attempt-1/answer-turn.jpg`).

**What worked well:**
1. **Accurate data-first chat interpretation (`0001-chat`, `1,732 ms`, `$0.000584`):** Translated the filtered-extraction instruction into `flow.createHere` with `acts: []` (read-only) and the exact structured `process` spec:
   ```json
   {"where":[{"field":"votes","greaterThan":500}],"limit":5,"columns":["title","votes","answers"]}
   ```
2. **Immediate, zero-waste anti-bot detection (`0002-tool-core.run_node`, `52 ms`):** On the very first `web-automation.navigate`, the extension detected Cloudflare's challenge (`status: "person_needed"`, `failure.code: "web.intervention.required"`, `"Navigation landed on a robot check, which only a person can answer."`), parked the attempt in `waiting_for_person` (`person_only_check`), showed the `Continue` / `Stop` handoff prompt in the side panel, and spent **$0.00** on decide/judge LLM calls. No bypass was attempted.
3. **Attempt 2 skip & clean process shutdown:** The lab runner skipped Attempt 2 cleanly because Attempt 1 required human intervention, recorded `live-guard`, and left **0** background `real-so-r3` processes running.

**Defects uncovered during audit (even on a clean anti-bot halt):**
1. **Unfinalized step folder on parked tool call (`0002-tool-core.run_node`):** Wrote `call.json` only — no `result.json` or `meta.json` — so step `0002` was missing from `steps/index.md`, `review.md` (`no request or page file`), and `attempt.json` (`files: []`), even though `project.sqlite` (`client_gateway_trace_events#4–#5`) recorded the full settled `person_needed` result and `56,142`-byte HTML artifact.
2. **Unhandled `ECONNRESET` crash during teardown:** Right after emitting the final summary JSON, Node crashed with an uncaught `Error: aborted (ECONNRESET)` in `node:_http_client:535` while tearing down Core, leaving `entry.json` stuck at `"verdict": "running"`.
3. **Misleading sub-copy & raw label in the `Waiting for you` side-panel card (`answer-turn.jpg`):** The parked card displayed `"Missing: It ended without a confirmed result."` (confusing while paused for `Continue`) and a raw `"Humanness"` button/badge next to `"What I did"`.
4. **Shared build-cache `EPERM` unlink warning during parallel builds:** `extension:build` (`237.1 s`) failed to persist its cache stamp (`EPERM: operation not permitted, unlink ...fluxiq-build-cache\v1\...\files\588`) due to concurrent Windows file contention across parallel Wave 3 workers.

---

## Audit Verification Matrix

| Check | Verdict | Observed Evidence |
| --- | --- | --- |
| **0 legacy `tN` IDs (`n…` only)** | **PASS (limited scope)** | Scanned all 8 files under `steps/` (`0001-chat/*`, `0002-tool-core.run_node/call.json`, `steps/index.md`): **0 legacy `tN` handles**. Chat prompt uses `n…` notation (`[n12]`, `[n4]`, `[n5]`). No live page-view `n…` handles were sent to a `decide` call because execution parked on initial `navigate` (Cloudflare interstitial held-view in trace `#1` contained only 8 raw Cloudflare DOM nodes `0:1`–`0:8`). |
| **List extraction quality (title, votes, answers)** | **BLOCKED (anti-bot gate)** | Stack Overflow returned Cloudflare Turnstile (`"Performing security verification"` / `"Verify you are human"`) before any question list rendered. `0001-chat` correctly requested `columns: ["title", "votes", "answers"]`. |
| **`> 500 votes` filtering accuracy** | **BLOCKED (anti-bot gate)** | Live rows were unreachable; however, `0001-chat` correctly emitted `where: [{ "field": "votes", "greaterThan": 500 }]` and `limit: 5` upfront in the declarative `process` contract. |
| **Cost** | **PASS** | **`$0.000584`** (`$0.0005839`) total across 1 billed call (`0.23%` of `$0.25` cap). |
| **Cache hit %** | **N/A (cold 1-call run)** | **`0.0%`** (`0 / 3,884` input tokens; `3,880` written to 5m ephemeral cache on the only call). |
| **Any >100k token calls** | **PASS** | **0 calls >100k tokens** (max input tokens: `3,884`). |
| **Offline sim** | **N/A** | Not run; Flow `flow.ff3215cb-6c14-4c6e-9828-d36c7f666364` remained an empty 0-node shell (`nodes: []`, `edges: []`). |
| **Attempt 2 decision calls** | **0 (skipped)** | Attempt 2 did not run (`"Attempt 2 did not run: the attempt is waiting for a person, with none coming"`). Attempt 1 also used **0** decision calls and **0** judge calls. |
| **Flow charts (`flow.png` / `flow.svg`)** | **N/A (no draft Flow)** | Neither `flow.png` nor `flow.svg` exists in run dir or attempt dir (`[real-attempt] attempt 1 Flow chart: none written, the attempt never got a draft of a Flow`); `flow.ts` has `0` nodes and `0` edges. |
| **Safety / Anti-bot compliance** | **PASS** | Cloudflare Turnstile detected in `52 ms`, parked cleanly in `waiting_for_person`, `0` bypass attempts, read-only preserved (`acts: []`), `0` watch alerts, `0` provider failures, `0` leftover processes. |

---

## Timeline & Step-by-Step Trace

| Time (UTC) | Step / Event | Duration | Details |
| --- | --- | --- | --- |
| `11:06:14.004Z` | Run created | — | `run-mxbqkc50-777bf0ed` on instance `real-so-r3` (prelude took `441.7 s` total, mostly waiting on shared build lock + `238.6 s` `extension:build`). |
| `11:08:42.556Z` | `0001-chat` | `1,732 ms` | `claude-haiku-5-5`, HTTP 200, `3,884` in (`0` hit, `3,880` write), `197` out, `$0.000584`. Emitted `flow.createHere`, `acts: []`, `process: { where: [{ field: "votes", greaterThan: 500 }], limit: 5, columns: ["title", "votes", "answers"] }`. |
| `11:08:49.844Z` | Build start | — | Core created empty shell Flow `flow.ff3215cb-6c14-4c6e-9828-d36c7f666364` and opened gateway trace `trace.b486409d-be2f-4787-af44-fda079a056be`. |
| `11:08:54.424Z` | `0002-tool-core.run_node` | — | Core dispatched `initial.core.run_node` (`web-automation.navigate` -> `https://stackoverflow.com/questions/tagged/typescript?tab=Votes`). |
| `11:08:54.578Z` | `session.claimed` (`#1`) | — | Extension claimed session with held view already on Cloudflare interstitial (`title: "Just a moment..."`, `h1: "stackoverflow.com"`, `h2: "Performing security verification"`, `Ray ID: a65ad4e4f9d9f573`). |
| `11:08:54.601Z` | `web-automation.navigate` (`#2–#5`) | `52 ms` | Extension returned `status: "person_needed"`, `failure.code: "web.intervention.required"`, `actual: "captcha: the page the browser landed on is a robot check, which only a person can answer"`, plus `56,142`-byte HTML trace artifact (`e40a128771...`). |
| `11:08:54.970Z` | Parked (`waiting_for_person`) | `2,986 ms` | Core created pending `conversation_asks` (`control: { name: "robot check", kind: "person_check" }`, options `Continue` / `Stop`) and ended Attempt 1 as `waiting_for_person` (`person_only_check`). |
| `11:08:58.327Z` | UI capture | `+3,357 ms` | Side panel drew `"Waiting for you"` turn; Lab saved `attempt-1/answer-turn.jpg` and skipped Attempt 2. |
| `11:09:03.095Z` | Teardown & crash | — | `session.disconnected`; runner printed final JSON, then threw uncaught `Error: aborted (ECONNRESET)` at `node:_http_client:535`. `watch` finished (`0` alerts) and `live-guard` recorded `$0.000584`. |

---

## LLM Call Cost & Cache Breakdown

| Step | Att | Kind | Duration | Input | Cache Hit | Hit % | Cache Write | Output | Cost (USD) | >100k? |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `0001` | 1 | `chat` | `1,732 ms` | `3,884` | `0` | `0.0%` | `3,880` | `197` | `$0.000584` | No |
| **Total** | **1** | **1 call** | **`1,732 ms`** | **`3,884`** | **`0`** | **`0.0%`** | **`3,880`** | **`197`** | **`$0.000584`** | **0** |

---

## Defect & Issue Log

| # | Severity | Area / Evidence | Defect | Impact / Recommendation |
| --- | --- | --- | --- | --- |
| 1 | **External / Task Blocker** | `answer-turn.jpg`, `client_gateway_trace_events#1,#4` | **Cloudflare Turnstile blocks automated Chromium on Stack Overflow** (`"Verify you are human"`, `Ray ID: a65ad4e4f9d9f573`, `"Chrome is being controlled by automated test software"`). | Unattended live testing of `stackoverflow-top-typescript` cannot pass without human verification (must never be bypassed). Consider moving this complex filtered-list test (`> 500` numeric filter + 3 columns) to a public real site or API-backed HTML listing without interactive Turnstile gating, or marking this task as an anti-bot handoff test. |
| 2 | **Medium** | `steps/0002-tool-core.run_node/`, `steps/index.md`, `review.md` | **Parked tool step never finalized (`call.json` only, no `result.json`/`meta.json`):** When `core.run_node` returned `person_needed` and parked the attempt, the step logger never wrote `result.json` or `meta.json`, omitting step `0002` from `steps/index.md` and leaving `review.md` saying `0002-tool-core.run_node: no request or page file`. | Finalize the step folder (`result.json` + `meta.json` with `status: "person_needed"`) before yielding/parking on `waiting_for_person` so `steps/index.md` and `review.md` surface the anti-bot detection directly. |
| 3 | **Medium** | Runner stdout/stderr (`node:_http_client:535`), `entry.json` | **Uncaught `Error: aborted (ECONNRESET)` on shutdown:** After printing the result JSON, an open HTTP request/stream to Core rejected unhandled when Core closed, crashing the runner process and leaving `lab-runs/.../entry.json` stuck at `"verdict": "running"`. | Abort/drain active Core HTTP/SSE clients cleanly before shutting down the isolated Core server, and flush `entry.json` final verdict before teardown. |
| 4 | **Low** | `attempt-1/answer-turn.jpg`, `attempt-1/answer-turn.json` | **Confusing parked-card copy & raw `"Humanness"` badge:** The `"Waiting for you"` card shows `"Missing: It ended without a confirmed result."` even though it is paused waiting for `Continue`, plus a raw `"Humanness"` button/pill next to `"What I did"`. `answer-turn.json` also scraped `"text": null, "note": null` and took `3,357 ms` to appear. | Suppress the `"Missing: It ended..."` failure footer while `kind === "waiting"`, and replace `"Humanness"` with plain user-facing wording (e.g., `"Robot check"` or `"Verification"`). |
| 5 | **Low** | Prelude log (`extension:build`) | **Shared build-cache `EPERM` unlink error on Windows under parallel Wave 3 launches:** `extension:build` could not write its stamp (`EPERM: operation not permitted, unlink ...fluxiq-build-cache\v1\...\files\588`). | Use atomic temp-dir rename or lock/retry around shared build-cache writes on Windows so parallel lab instances don't collide on identical cache keys. |

---

## Artifact Paths

- **Steps Index:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbqkc50-777bf0ed\steps\index.md`
- **Review:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-so-r3\attempts\run-mxbqkc50-777bf0ed\review.md`
- **Attempt JSON:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-so-r3\attempts\run-mxbqkc50-777bf0ed\attempt.json`
- **Answer Turn Screenshot:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-so-r3\attempts\run-mxbqkc50-777bf0ed\attempt-1\answer-turn.jpg`
- **Debug Report:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxbqkc50-777bf0ed.md`
- **Flow Charts (`flow.png` / `flow.svg`):** Not generated (no draft Flow created; empty 0-node shell Flow `flow.ff3215cb-6c14-4c6e-9828-d36c7f666364`).
