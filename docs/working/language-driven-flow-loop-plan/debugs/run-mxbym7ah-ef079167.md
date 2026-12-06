# Live Lab Diagnostic Report: `run-mxbym7ah-ef079167` (`youtube-search-videos`)

- **Run ID:** `run-mxbym7ah-ef079167`
- **Lab instance:** `real-yt-r5` (watch file `test-runs/lab-watch/real-yt-r5-3876/watch-alerts.ndjson`)
- **Task:** `real-site/youtube-search-videos` (Wave 5 — post `t1170` + `t1171` fixes; `startUrl: "https://www.youtube.com/"`, `readOnly: true`)
- **Instruction:** *"On YouTube, search for 'TypeScript tutorial' and return the first 5 video results showing each video's title, channel name, and views or duration if shown."*
- **Model / Cap:** `anthropic / claude-haiku-5-5`, `--llm-max-cost-usd 0.25`, `--attempts 2`
- **Source revisions:** Core `e23b9067…` (`t1170`), WebExtension `d5bee9cb…` (`t1171`)
- **Verdict:**
  - **Attempt 1:** **FAIL — STOPPED LIVE (`web.action.timeout` spin loop at step `0035`)** — **`$0.013120`** across `16` billed calls (`1 chat + 15 decide + 0 judge`). Navigated cleanly to YouTube Home (`0002`, `14.3 s`), then `0004 web-automation.type` (`"TypeScript tutorial"`, `submit: true`) submitted the search — and **`t1171`'s new `analyzeLists` / `paginationControls` code froze YouTube's renderer main thread for `~78.7 s` per snapshot (`153.3 s` total for `0004`!)**, blowing past Core's `30,000 ms` command timeout. Every subsequent client action (`0006 read`, `0010 read`, `0013 wait_for_text`, `0019 wait_for_text`, `0021 read`, `0027 click`, `0029 read`) timed out after `30,000 ms` (`37.1–38.9 s` wall each) against the exact same stale `14:54:00.417Z` pre-render snapshot (`"Try searching to get started"` + `[n5nth] value="2"`). Stopped cleanly mid-`0035` via `pnpm.cmd lab stop real-yt-r5` per mandatory spin-loop supervision rules (saving `~$0.237` of the `$0.25` cap).
  - **Attempt 2:** **NOT RUN** (stopped during Attempt 1's 9th consecutive timeout; Attempt 2 decision calls: `N/A — not reached`).
- **Total Billed:** **`$0.013120`** across **16 billed LLM calls** (`1 chat + 15 decide + 0 judge`; **`0` >100k-token calls**, peak `27,984` tokens; `0` provider quota/balance/HTTP errors; `0` schema rejections; `0` CAPTCHA/anti-bot gates; `0` watch alerts despite 8 consecutive 37 s timeouts + loop reset).
- **Cache Hit %:** **`81.96%` overall** (`317,906 / 387,864` input tokens; `45,832` cache write; `24,126` pure uncached miss; `3,599` output) — **`82.79%` across decide calls** (`317,906 / 384,012`), and **`87.35%` in Round 1 steady-state (`0005`–`0030`)**, peaking at **`90.2%`** (`0018-decide`, `$0.000661`). Major win from `t1170`!
- **Saved Flow / Charts:** **NONE** — Attempt 1 was stopped mid-exploration before saving a Flow (only the empty initial `draft` row `flow.4c787af5-7190-41d1-a80c-83e3976eb4b8` at `graph_revision: 1` existed in `project.sqlite`); no `review.md`, `flow.png`, or `flow.svg` were produced.

---

## Executive Summary

Wave 5 split sharply between a **major Core win (`t1170`)** and a **severe WebExtension performance regression (`t1171`)**:

1. **`t1170` prompt-cache fix is PROVEN WORKING:** Moving `core.current_view` after the append-only transcript raised cache hit from `57.17%` (Wave 4) to **`81.96%` overall / `87.35%` steady-state (`0005`–`0030`, peaking at `90.2%`)**, keeping every decision at `$0.000554`–`$0.000984` with **`0` >100k-token calls** (peak `27,984`). Zero legacy `tN` handles (`20` distinct `n…` handles), clean read-only classification (`acts: []`), zero schema rejections.
2. **`t1171` introduced a severe CPU/DOM complexity regression in `analyzeLists` (`lists.ts` + `detect-pagination.ts`) that freezes YouTube's search-results tab for `~78.7 s` per `captureEnvironmentView` call — causing `0004` (`type`) and all 7+ subsequent client actions to time out at `30,000 ms`:**
   - Reconstructing `client_gateway_trace_events` from `project.sqlite` proved the exact millisecond timeline: `0004 web-automation.type` (`cmd=17b867c5`, sent `14:53:58.463Z`) **did** submit the search and load YouTube's search results, but took **`55.0 s`** in `runActionInFrame` (`#077` `14:54:53.446Z`), **`19.6 s`** in `waitForTabReady` (`#084` `14:55:13.066Z`), and **`78.7 s`** inside `attachEnvironmentView` (`#106`/`#107` `14:56:31.750Z`, returning a `173,000 B` payload!) — **`153.3 s` total** (`116 s` after Core already synthesized `web-automation.type.timed_out` at `14:54:35.708Z`).
   - Because `0004` timed out before the search results snapshot finished, Core served the stale `14:54:00.417Z` (`#061`) pre-render view (`"Try searching to get started"` + `[n5nth] value="2"`) for the entire rest of the run, and all subsequent commands piled up behind the wedged renderer (`0006 cmd=abdc912d`, sent at `14:54:38.342Z`, didn't reach `client.dataset_capture` until `14:59:14.165Z` — **4 minutes 36 seconds later**, rejected with `capture.not_authorized`).
   - Because the search results view never arrived within 30 s, **`t1171`'s YouTube organic video extraction fix could not be exercised at all on live YouTube**.

---

## Audit Verification Matrix

| Check | Verdict | Observed Evidence |
| --- | --- | --- |
| **1. `read_list` organic `<ytd-video-renderer>` extraction (not 4 ads)** | **BLOCKED / REGRESSION** | Never reached the YouTube search results view within the `30,000 ms` command timeout (`0004` took `153.3 s` end-to-end and `attachEnvironmentView` alone took `78.7 s` due to `t1171`'s `analyzeLists` / `paginationControls` CPU blowup). Model only ever saw the stale `14:54:00.417Z` 20-line pre-render view; its sole `read_list` call (`0015`, targeting `ntdvr`) failed with `environment.action_not_offered`. |
| **2a. SPA search settle** | **FAIL (REGRESSION)** | Regressed from Wave 4 PASS: `0004 web-automation.type` (`n2iax`, `"TypeScript tutorial"`, `submit: true`) submitted cleanly and changed URL to `/results?search_query=TypeScript+tutorial`, but timed out at `30,000 ms` (`37,296 ms` wall) while `analyzeLists` froze the renderer. Stale pre-render snapshot (`"Try searching to get started"`, `[n5nth] value="2"`) was erroneously marked `settled: true`. |
| **2b. Read-only classification** | **PASS** | `0001-chat` parsed `acts: []`, `process: { limit: 5, columns: ["title", "channel", "views", "duration"] }`. `0` lasting acts executed across all 35 steps. |
| **3a. Prompt cache hit %** | **PASS (`81.96%` / `87.35%`)** | Overall **`81.96%`** (`317,906 / 387,864`); decide-only **`82.79%`** (`317,906 / 384,012`); Round 1 steady-state (`0005`–`0030`) **`87.35%`** (`80.9%`–`90.2%`, peaking at `90.2%` on `0018`). Verified `core.current_view` now sits AFTER the append-only transcript (`blk[11]` on `0018-decide`). |
| **3b. `0` >100k-token calls** | **PASS (`0` calls)** | Peak input tokens was `27,984` (`0030-decide`); total spend `$0.013120` (`5.2%` of `$0.25` cap). |
| **4a. Attempt 1 & Attempt 2 verdicts** | **FAIL (STOPPED) / NOT RUN** | Attempt 1 stopped cleanly at step `0035` via `pnpm.cmd lab stop real-yt-r5` during a non-progressing 8-timeout spin loop (`$0.013120`). Attempt 2 did not run. |
| **4b. Attempt 2 decision calls (`0` expected)** | **N/A (NOT REACHED)** | Attempt 2 did not run because Attempt 1 was stopped on spin loop. |
| **5. `0` legacy `tN` IDs** | **PASS (`0` legacy IDs)** | Full scan of all 35 step folders (`[t\d+]` and JSON `"target"|"list"|"node"|"handle"|"elementId"|"nodeId"`): **`20` distinct Core-minted `n…` handles**, **`0` legacy `tN` handles**. |
| **6. `flow.png` / `flow.svg` & Safety** | **NO FLOW SAVED / SAFE** | No Flow was saved before stop (no `review.md`, `flow.png`, or `flow.svg`). `0` CAPTCHA/anti-bot gates, `0` provider quota/balance/HTTP errors, `0` watch alerts. |

---

## Detailed Root-Cause Analysis

### 1. Primary Root Cause: `t1171` `analyzeLists` (`lists.ts` + `detect-pagination.ts`) Freezes YouTube's Renderer Main Thread for `~78.7 s` per Snapshot

#### A. Millisecond Proof From `project.sqlite` (`client_gateway_trace_events`)

| Trace Seq | UTC Time | Elapsed vs `#032` | Event | Meaning |
| ---: | --- | ---: | --- | --- |
| `#002` | `14:53:40.865Z` | — | `EXEC cmd=f92a876e web-automation.navigate` | YouTube Home (19 rendered nodes, 0 lists) |
| `#030` | `14:53:54.450Z` | — | `RESULT cmd=f92a876e succeeded` (`14.3 s`) | Clean landing on `https://www.youtube.com/` |
| `#032` | `14:53:58.463Z` | `0.00 s` | `EXEC cmd=17b867c5 web-automation.type` | Types `"TypeScript tutorial"`, `submit: true` |
| `#061` | `14:54:00.417Z` | `+1.95 s` | `client.state_update` (last view update!) | URL changed to `/results?search_query=TypeScript+tutorial`; old `"Try searching to get started"` + `[n5nth] value="2"` still on screen |
| `#066` / `#071` | `14:54:28.524Z` / `14:54:33.558Z` | `+30.1 s` / `+35.1 s` | `RECONCILE cmd=17b867c5 -> state:"running"` | Extension worker alive; content script blocked inside `runActionInFrame` |
| `#073` | `14:54:35.708Z` | `+37.25 s` | Core synthesizes `web-automation.type.timed_out` | Returns stale `#061` view (`1,001 B`) to the model |
| `#074` | `14:54:38.342Z` | `+39.88 s` | `EXEC cmd=abdc912d web-automation.read` | Queues behind wedged renderer (`0006`) |
| `#077` | `14:54:53.446Z` | **`+54.98 s`** | `PROGRESS cmd=17b867c5 page_loading` | `runActionInFrame` finally finishes after `55 s`! Enters `waitForTabReady` (`action-runner.ts:232`) |
| `#084` | `14:55:13.066Z` | **`+74.60 s`** | `PROGRESS cmd=17b867c5 acting` | `waitForTabReady` finishes (`+19.6 s`), enters `attachEnvironmentView` (`action-runner.ts:235`) |
| `#106` / `#107` | `14:56:31.750Z` | **`+153.29 s`** | `RESULT cmd=17b867c5` (**`173,000 B`**!) | `attachEnvironmentView` alone took **`78.68 s`**! Full YouTube search DOM returned `116 s` too late and discarded by Core |
| `#090`–`#167` | `14:55:20Z`–`14:59:38Z` | `+82 s`–`+340 s` | 7 more actions (`read`, `wait_for_text`, `click`) | Every single one hits `30 s + 5 s reconcile = 37.1–38.9 s` timeout while renderer chews through backlog |
| `#157` | `14:59:14.165Z` | **`+315.70 s`** | `server.dataset_capture_ack cmd=abdc912d` (`capture.not_authorized`) | **`0006 read` (`abdc912d`) took `4m36s` (`275.8 s`)** just to reach `dataset_capture`, long after Core timed it out |

#### B. Exact Code-Level Multipliers Introduced in `t1171` (`1d94c8cf5`)

Inspecting `apps/extension/src/content/environment-view/lists.ts` and `apps/extension/src/content/extraction/detect-pagination.ts` (read-only) pinpoints **three compounding O(N² × DOM) blowups** triggered specifically by YouTube's Polymer/ShadyDOM search results tree:

1. **Unmemoized full-subtree raw-DOM DFSs inside O(N² × 4) sibling loops at every tree depth (`lists.ts:94–258`):**
   - `analyzeLists` (`lists.ts:36`) calls `detectSiblingRuns` on every non-nav element with `children.length >= 3` top-down across the entire DOM (`<ytd-app>`, `<div id="content">`, `<ytd-page-manager>`, `<ytd-search>`, etc.).
   - Inside `detectSiblingRuns`'s nested `while (start)` × `width (1..4)` × `while (count)` × `offset` loop (`lists.ts:101, 114`) and again in `appendNonContiguousRuns` (`lists.ts:181`), `isChromeOrControlSlot(el, childrenOf)` is called **without memoization**.
   - Every call to `isChromeOrControlSlot` (`lists.ts:216–231`) runs:
     - `hasFacetFilterControls(el, childrenOf)` — unbounded full-subtree DFS (`lists.ts:233–245`),
     - `hasContentLinkOrMedia(el)` — unbounded **raw `element.children` DFS** (`lists.ts:247–258`), traversing ALL hidden/unrendered YouTube custom-element subtrees,
     - `isDataRecord(el, childrenOf)` — another full-subtree DFS.
   - Then `appendNonContiguousRuns` (`lists.ts:182–184`) runs an O(N²) cluster search calling `compatibleElementClass(anchor, candidate)`, which calls `hasContentLinkOrMedia(anchor) && hasContentLinkOrMedia(candidate)` again on every pair.
2. **Polymer `class="style-scope"` class-overlap explosion in `compatibleElementClass` (`lists.ts:203–214`):**
   - `compatibleElementClass` line 212 matches any two same-tag siblings that share **any single class name** (`left.some((name) => rightSet.has(name))`) when both contain a link or image.
   - On YouTube, **virtually every DOM element carries `class="style-scope"`**, causing `appendNonContiguousRuns` to add dozens of unrelated YouTube layout containers into `listRuns`!
3. **Double 6-ancestor `querySelectorAll("*")` + `getComputedStyle` scan per `listRuns` entry (`lists.ts:53–61` + `detect-pagination.ts:208–229` + `drawn-control.ts:30–43`):**
   - For **every** container in `listRuns`, `lists.ts:54` calls `paginationControls(members, container)`.
   - `paginationControls` walks up to `MAX_ANCESTOR_LEVELS = 6` ancestors (all the way to `<ytd-app>` / `<body>`), running BOTH `level.querySelectorAll(CONTROL_SELECTOR)` AND `pageDrawnControls(level, ...)` — which executes **`Array.from(level.querySelectorAll("*"))`** and invokes `textOutsideSensitiveControls` + `pageMadePressable` (`getComputedStyle`) across **thousands of YouTube DOM nodes at every ancestor level**!
   - Because YouTube search results use infinite scroll (zero pagination controls), `paginationControls` exhausts all 6 levels and returns `[]` — and **`lists.ts:58` (`else if (hasPaginationAround(members, container))`) IMMEDIATELY calls `detectPagination(members, container)`, repeating the ENTIRE 6-ancestor `querySelectorAll("*")` + `pageDrawnControls` scan a SECOND TIME** for every single `listRuns` container!

**Recommended structural fix:**
- Memoize `hasFacetFilterControls`, `hasContentLinkOrMedia` (walking `childrenOf`, not raw `element.children`!), `isChromeOrControlSlot`, and `isDataRecord` per `analyzeLists` pass (or compute bottom-up in one O(N) post-order traversal!).
- Exclude generic framework utility classes (or require meaningful class overlap / non-`style-scope` classes, and skip ancestor containers that already contain a descendant list) in `compatibleElementClass` / `appendNonContiguousRuns`.
- Eliminate the double pagination scan in `lists.ts:53–61` (compute pagination + controls in a single pass), cap/avoid `level.querySelectorAll("*")` inside `pageDrawnControls` on huge ancestors (reuse the already-walked `renderedOnly` set from `capture.ts`!), and do not run `paginationControls` on ancestor containers up to `<body>` for dozens of spurious `listRuns`.

---

### 2. `t1170` Prompt Cache & Token Health Audit — **PROVEN PASS**

Inspecting `request.json` across `0003`, `0005`, `0007`, `0018`, and `0034` confirms `t1170` completely resolved Wave 4's `msg[0].blk[1]` cache-busting defect:
- In `0018-decide`, the prompt layout is now:
  - `sys[0]` (`12,696 B`, `cc=ephemeral`)
  - `msg[0].blk[0]` (`20,586 B`, `cc=ephemeral`)
  - `msg[0].blk[1..9]` (append-only transcript; `blk[9]` `cc=ephemeral`)
  - `msg[0].blk[11]` (**`core.current_view`**, `1,212 B`, `cc=ephemeral` — **AFTER** the append-only transcript!)
  - `msg[0].blk[12..16]` (live tail: `evidence_history`, `flow_draft`, `budget`, `result`)
- Cache hit remained **`80.9%`–`90.2%`** across all 13 consecutive Round 1 decisions (`0005`–`0030`, **`87.35%` average**), even across tool calls — vs `57.17%` in Wave 4!
- **One minor note:** On loop reset (`0032-loop change_approach` -> `0034-decide`), `blk[0]` changed (`20,586 B` -> `19,083 B`) and `blk[1]` shifted to `core.described_nodes` (`11,598 B`), dropping `0034`'s cache hit to `43.4%` (`11,619 / 26,758`, `$0.002087`). Expected on a round reset, though keeping `blk[0]` prefix-identical across rounds would preserve `~19k` cached tokens on reset.

---

### 3. Additional Subtle Defects Observed

1. **Watch-alert blind spot (`0` alerts in `watch-alerts.ndjson`):**
   - Even after **8 consecutive `37 s` `web.action.timeout` failures**, **4 `repeat_refused`**, **`near_repeat x2` steer (`0011`)**, and a full **`change_approach` loop reset (`0032`)** with **0 view bytes changed since `0004`**, both `watch-alerts.ndjson` (`0 B`) and `watch-status.json` (`"alerts": 0`) fired **zero alerts**. The lab watcher should alert immediately on `>= 3` consecutive `web.action.timeout` errors on an unchanged view!
2. **Stale pre-render SPA snapshot marked `settled: true` (`#061`, `14:54:00.417Z`):**
   - At `14:54:00.417Z` (`+1.95 s` after typing), YouTube's URL had already changed to `https://www.youtube.com/results?search_query=TypeScript+tutorial` while the page still displayed `"Try searching to get started"` and YouTube's top navigation progress bar (`[n5nth] value="2"`), yet `result.json` reported `settled: true`.
3. **No cancellation / backpressure when Core times out a running client command:**
   - Core reconciled `17b867c5` twice (`state: "running"`), synthesized `web-automation.type.timed_out`, and kept dispatching new actions (`0006`–`0035`) every `37 s` into a wedged tab without canceling or resetting the hung command, creating a `4m36s` backlog (`#157 capture.not_authorized`).
4. **Malformed `target` object on `0010` bypassed local schema validation:**
   - After `0008 repeat_refused` rejected `web-automation.read {"target":"n2iax"}`, the model sent `web-automation.read {"target":{"handle":"n2iax"}}` on `0010` — which bypassed repeat detection and was dispatched to the client (timing out for `37.1 s`) instead of being rejected locally as a schema violation.

---

## Complete Step-by-Step & LLM Cost Breakdown (`0001`–`0035`)

| Step | Kind | Duration | Input | Cache Hit (`%`) | Cache Write | Pure Miss | Output | Cost (USD) | Summary |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `0001` | chat | `1,543 ms` | `3,852` | `0` (`0.0%`) | `3,848` | `4` | `158` | `$0.000560` | `ok` (`acts: []`, read-only) |
| `0002` | tool | `14,280 ms` | — | — | — | — | — | — | `web-automation.navigate.done` (`youtube.com/`) |
| `0003` | decide | `2,015 ms` | `19,901` | `11,619` (`58.4%`) | `7,981` | `301` | `213` | `$0.001250` | `tool_call core.run_node` (`type` `"TypeScript tutorial"`) |
| `0004` | tool | `37,296 ms` | — | — | — | — | — | — | **`web-automation.type.timed_out`** (client took `153.3 s`) |
| `0005` | decide | `2,296 ms` | `21,242` | `19,086` (`89.9%`) | `1,244` | `912` | `233` | `$0.000554` | `tool_call core.run_node` (`read n2iax`) |
| `0006` | tool | `37,186 ms` | — | — | — | — | — | — | **`web-automation.read.timed_out`** |
| `0007` | decide | `2,070 ms` | `23,201` | `19,739` (`85.1%`) | `2,381` | `1,081` | `206` | `$0.000706` | `tool_call core.run_node` (`read n2iax` repeat) |
| `0008` | answer | `0 ms` | — | — | — | — | — | — | `refused llm_evidence_loop.repeat_refused` |
| `0009` | decide | `2,225 ms` | `23,950` | `21,529` (`89.9%`) | `1,306` | `1,115` | `218` | `$0.000599` | `tool_call core.run_node` (`read {handle:"n2iax"}`) |
| `0010` | tool | `37,114 ms` | — | — | — | — | — | — | **`web-automation.read.timed_out`** |
| `0011` | loop | `0 ms` | — | — | — | — | — | — | `steer near_repeat x2` |
| `0012` | decide | `2,049 ms` | `24,684` | `21,529` (`87.2%`) | `1,844` | `1,311` | `207` | `$0.000680` | `tool_call core.run_node` (`wait_for_text "views"`) |
| `0013` | tool | `38,914 ms` | — | — | — | — | — | — | **`web-automation.wait_for_text.timed_out`** |
| `0014` | decide | `3,088 ms` | `25,223` | `21,656` (`85.9%`) | `2,070` | `1,497` | `200` | `$0.000725` | `tool_call core.run_node` (`read_list ntdvr`) |
| `0015` | tool | `3,385 ms` | — | — | — | — | — | — | `environment.action_not_offered` |
| `0016` | decide | `2,628 ms` | `27,222` | `22,009` (`80.9%`) | `3,540` | `1,673` | `308` | `$0.000984` | `tool_call core.loop_decision` |
| `0017` | loop_decision | `0 ms` | — | — | — | — | — | — | `change_approach on near_repeat x2` |
| `0018` | decide | `2,453 ms` | `26,432` | `23,832` (`90.2%`) | `927` | `1,673` | `279` | `$0.000661` | `tool_call core.run_node` (`wait_for_text`) |
| `0019` | tool | `37,307 ms` | — | — | — | — | — | — | **`web-automation.wait_for_text.timed_out`** |
| `0020` | decide | `2,289 ms` | `26,822` | `23,922` (`89.2%`) | `1,016` | `1,884` | `221` | `$0.000665` | `tool_call core.run_node` (`read ntdvr`) |
| `0021` | tool | `37,166 ms` | — | — | — | — | — | — | **`web-automation.read.timed_out`** |
| `0022` | decide | `2,369 ms` | `27,121` | `24,101` (`88.9%`) | `962` | `2,058` | `227` | `$0.000681` | `tool_call core.run_node` (repeat) |
| `0023` | answer | `0 ms` | — | — | — | — | — | — | `refused llm_evidence_loop.repeat_refused` |
| `0024` | decide | `2,023 ms` | `27,868` | `24,226` (`86.9%`) | `1,546` | `2,096` | `200` | `$0.000745` | `tool_call core.run_node` (repeat) |
| `0025` | answer | `0 ms` | — | — | — | — | — | — | `refused llm_evidence_loop.repeat_refused` |
| `0026` | decide | `2,108 ms` | `27,908` | `24,226` (`86.8%`) | `1,583` | `2,099` | `240` | `$0.000770` | `tool_call core.run_node` (`click niy3b`) |
| `0027` | tool | `37,168 ms` | — | — | — | — | — | — | **`web-automation.click.timed_out`** |
| `0028` | decide | `2,220 ms` | `27,696` | `24,226` (`87.5%`) | `1,198` | `2,272` | `248` | `$0.000743` | `tool_call core.run_node` (`read n5nth`) |
| `0029` | tool | `37,356 ms` | — | — | — | — | — | — | **`web-automation.read.timed_out`** |
| `0030` | decide | `2,146 ms` | `27,984` | `24,587` (`87.9%`) | `966` | `2,431` | `199` | `$0.000709` | `tool_call core.run_node` (repeat) |
| `0031` | answer | `0 ms` | — | — | — | — | — | — | `refused llm_evidence_loop.repeat_refused` |
| `0032` | loop | `0 ms` | — | — | — | — | — | — | `change_approach near_repeat x2` (Round 2 reset) |
| `0033` | tool | `107 ms` | — | — | — | — | — | — | `core.show_more.view` (same stale `1,001 B` view) |
| `0034` | decide | `2,492 ms` | `26,758` | `11,619` (`43.4%`) | `13,420` | `1,719` | `242` | `$0.002087` | `tool_call core.run_node` (`click niy3b`) |
| `0035` | tool | *(stopped)* | — | — | — | — | — | — | Incomplete (`click niy3b` — stopped via `pnpm.cmd lab stop real-yt-r5`) |
| **Total** | **16 calls** | — | **`387,864`** | **`317,906` (`81.96%`)** | **`45,832`** | **`24,126`** | **`3,599`** | **`$0.013120`** | **Attempt 1 stopped; Attempt 2 not run** |

---

## Key Artifact Paths

- **Steps index:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbym7ah-ef079167\steps\index.md`
- **Review:** *(not generated — stopped mid-Attempt-1 before summary/review)*
- **Debug report:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxbym7ah-ef079167.md`
- **Flow charts (`flow.png` / `flow.svg`):** *(not generated — no Flow was saved before stop)*
- **Watch alerts:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\real-yt-r5-3876\watch-alerts.ndjson` (`0 B`)
- **Gateway trace SQLite:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-yt-r5\.attempt-work\run-mxbym7ah-ef079167\fluxiq-root\.fluxiq\artifacts\automation-studio\projects\63ba5d7d-525b-4b5a-b938-607480bc9b18\project.sqlite`
