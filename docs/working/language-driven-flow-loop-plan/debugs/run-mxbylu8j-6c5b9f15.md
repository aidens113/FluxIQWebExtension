# Live Lab Diagnostic Report: `run-mxbylu8j-6c5b9f15` (`mdn-array-reduce`)

- **Run ID:** `run-mxbylu8j-6c5b9f15`
- **Lab instance:** `real-mdn-r5` (watch file: `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\real-mdn-r5-2612\watch-alerts.ndjson` — `0 B`, `0` alerts)
- **Task:** `real-site/mdn-array-reduce` (Wave 5 — post `t1170` + `t1171` fixes; `startUrl: "https://developer.mozilla.org/en-US/"`, `readOnly: true`)
- **Instruction:** *"On MDN Web Docs, search for 'Array.prototype.reduce', open the Array.prototype.reduce() reference page, and return the method's syntax, parameter names, and a brief summary of its return value."*
- **Model / Cap:** `anthropic / claude-haiku-5-5`, `--llm-max-cost-usd 0.25`, `--attempts 2`
- **Verdict:**
  - **Attempt 1:** **FAIL / STOPPED (non-progressing offline-check spin loop)** — Stopped live via `pnpm.cmd lab stop real-mdn-r5` during Cycle 5 (`0063-decide`, `$0.087272` settled across `21` completed billed calls: `1 chat + 14 decide + 6 judge`, plus `1` aborted in-flight `0063-decide`). Navigation, MDN search (`"Array.prototype.reduce"`), and prose-answer verification **all succeeded on the first complete pass (`0018-decide` -> `0019-judge` `answersRequest: "yes"`, zero `citationsNotMatched` veto)** with an accurate answer covering syntax, parameters, and return value. However, immediately after `0019-judge` passed, offline Flow verification failed **`environment.target_ambiguous`** (`"More than one control matched the step's control, and none could be chosen."`) **4 times in a row** on Step 4 (`step4.read_summary`, `[nfpvj]`, gateway ref `0:44`). Core then looped **4 identical cycles** (`0020–0026` -> `0032–0038` -> `0044–0050` -> `0054–0060` -> Cycle 5 `0061–0063`) with `0` watch alerts, never editing out Step 4 and re-running judge + offline check indefinitely until manually stopped.
  - **Attempt 2:** **NOT RUN (`0` decision calls — `0` expected, N/A)** — Attempt 1 was stopped mid-run during the offline-check spin loop before any Flow was finalized/saved or Attempt 2 could start.
- **Total Billed:** **`$0.087272`** settled across **`21` billed LLM calls** (`1 chat` `$0.000550` + `14 decide` `$0.067373` + `6 judge` `$0.019349`; plus `0063-decide` aborted before response). **`0` calls >100k input tokens** (`0` >100k judge calls; max input across the entire run was `0019-judge` at `93,106` tokens). `0` provider quota/balance/HTTP errors; `0` schema rejections; `0` CAPTCHA/anti-bot gates; `0` watch alerts.
- **Cache Hit %:** **`51.01%` overall** (`657,787 / 1,289,452` input tokens; `482,615` cache write; `149,050` uncached miss; `10,925` output). Judge continuation calls averaged **`73.9%`** (`68.2%–84.4%`, `0` cache writes), whereas `decide` calls averaged only **`36.3%`** (`18.8%–69.1%`, `33,815–48,836` cache-write tokens on every MDN-article turn).
- **Saved Flow / Charts / Review:** **No Flow saved** (`flow.1c6400cb-d041-4885-a036-aea998ac6f5e.flow.ts` contains only the empty draft skeleton `nodes: [], edges: []`). Because Attempt 1 was stopped via `pnpm.cmd lab stop real-mdn-r5` during the spin loop, `review.md`, `flow.png`, and `flow.svg` were not generated.

---

## Executive Summary

Wave 5 (`t1170` + `t1171`) **validated three major improvements** on MDN:
1. **`t1170` prose-answer verification PASSED on the first complete answer (`0019-judge`):** `0018-decide` produced a completely accurate prose answer (`reduce(callbackFn)` / `reduce(callbackFn, initialValue)`, parameters `callbackFn` and `initialValue`, accurate return value summary), and `0019-judge` returned `answersRequest: "yes"` (`answerRecords: { asked: false, siteShows: 0 }`, `defects: []`) with **zero `citationsNotMatched` veto**. (`0043-judge` and `0053-judge` also passed without veto; see Subtle Issue #4 for a one-off `0030 -> 0031` `citationsNotMatched` retry.)
2. **Zero `>100k` calls (including `0` >100k judge calls) and zero legacy `tN` IDs:** Max input across all 21 billed calls was `93,106` tokens (`0019-judge`, `$0.003953`, `70.1%` cache hit). Full scan of all 63 step folders confirmed **`1,844` distinct Core-minted base-36 `n…` handles** and **`0` legacy `tN` handles**.
3. **Clean MDN navigation, search, and read-only enforcement:** `0001-chat` parsed `acts: []` (read-only), `0004` clicked `[npr32]` (*Search the site*), `0006` typed `"Array.prototype.reduce"` into `[n237s]` with `submit: true` and landed cleanly on `https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce`. `0` lasting acts were executed.

However, **three root-cause defects** caused Attempt 1 to spin indefinitely after passing the judge and capped `decide` cache efficiency at `36.3%`:
1. **Offline Flow verification failed `environment.target_ambiguous` x4 on Step 4 (`[nfpvj]`, plain `<p>` intro paragraph) across 4 identical cycles (`0023–0026`, `0035–0038`, `0047–0050`, `0057–0060`):** Live `web-automation.read({ target: "nfpvj" })` (`0008`, ref `0:44`) succeeded, but replaying `node.bootstrap.*.main.s4` offline failed *"More than one control matched the step's control, and none could be chosen."* Step 4 wasn't even required for the answer (syntax/parameters/return value).
2. **Unbounded offline-check repair spin loop + missing `label` on Step 4 + silent `watch-alerts.ndjson`:** In `core.attempt_note.1`, Step 4 omitted its `label` field (unlike steps 2, 3, 5, 6, 7), causing `claude-haiku-5-5` to misblame *the search step* (`0029`, `0062`) instead of calling `amend_draft` to drop Step 4. Worse, Core accepted `decision: complete` (`0029`, `0042`, `0052`) **without verifying that the failed draft step was edited or `core_run_offline` passed**, ran 4 redundant LLM judge calls (`$0.01342`), re-ran the identical failing offline check, and restarted `loop start` (`iteration: 1`) indefinitely — even after emitting `"repeated": "This is the same draft failing the same way as before your last turn"` (`0040`, `0062`). Meanwhile `watch-alerts.ndjson` stayed `0 B` (`alerts: 0`, `loops: 0`).
3. **Post-`t1171` prompt-cache thrashing on multi-read article pages (`51.01%` overall; `36.3%` on `decide`):** `t1171` moved `core.current_view` *after* the append-only transcript (`blk[7..12]` instead of `blk[1]`). Because MDN's unchanged `core.current_view` is **`64,811 B` (~33k tokens, >55% of the prompt)**, inserting each new 860–5,557 B read result *before* `core.current_view` shifts the view block down by 1 index and busts its cache on **every single `decide` turn**, forcing **`33,815–48,836` cache-write tokens per turn** (`482,615` cache-write tokens = `37.4%` of all input tokens).

---

## Audit Verification Matrix

| Check | Verdict | Observed Evidence |
| --- | --- | --- |
| **1. Prose-answer verification PASSES without `citationsNotMatched` veto** | **PASS (with 1-off retry on `0030`)** | `0019-judge` (first real complete), `0043-judge`, and `0053-judge` all returned `answersRequest: "yes"` with `answerRecords: { asked: false, siteShows: 0 }` and **0 `citationsNotMatched` vetoes**. On `0030-judge`, Haiku accidentally set `asked: true, siteShows: 1` over `step 7`'s 20-row `read_list`, triggering `citationsNotMatched` -> `0031-judge` (`$0.003919`), which corrected `asked: false` and passed. |
| **2. Accurate syntax, parameters, and return value summary** | **PASS** | `0018-decide` (and `0029`, `0042`, `0052`) accurately reported from MDN's `Array.prototype.reduce()` page: syntax `reduce(callbackFn)` / `reduce(callbackFn, initialValue)`, parameters `callbackFn` (called with `accumulator`, `currentValue`, `currentIndex`, `array`) and `initialValue` (optional), and return value (*"the value that results from running the reducer callback to completion over the entire array, a single value"*). Read-only: `0` lasting acts. |
| **3a. `0` >100k judge calls (and `0` >100k calls total)** | **PASS (`0` calls >100k)** | Max input tokens across all 21 billed calls: **`93,106`** (`0019-judge`, `$0.003953`). All 6 judge calls ranged `69,190–93,106` tokens (`$0.002175–$0.003953`). All 14 decide calls ranged `26,485–67,272` tokens. |
| **3b. Prompt cache hit %** | **SUBOPTIMAL (`51.01%`)** | Overall **`51.01%`** (`657,787 / 1,289,452`; `482,615` cache write; `149,050` uncached miss). Judge continuations hit **`68.2%–84.4%`**, but `decide` turns on the unchanged 64.8 KB MDN page hit only **`18.8%–43.1%`** because every tool result inserted before `core.current_view` re-wrote ~34k–49k cached tokens. |
| **4a. Attempt 1 & Attempt 2 verdicts** | **FAIL (STOPPED) / NOT RUN** | Attempt 1 stopped live via `pnpm.cmd lab stop real-mdn-r5` during Cycle 5 (`0063`) of an unbounded offline-sim `environment.target_ambiguous` spin loop (`$0.087272`). Attempt 2 never started. |
| **4b. Attempt 2 decision calls (`0` expected)** | **N/A (`0` calls — not reached)** | Attempt 1 did not save a Flow or reach Attempt 2. |
| **5. `0` legacy `tN` IDs** | **PASS (`0` legacy `tN`)** | Full scan across all 63 step folders (bracketed `[t\d+]` and JSON `"target"|"list"|"node"|"handle"|"elementId"|"nodeId"|"id"` fields): **`1,844` distinct Core-minted base-36 `n…` handles**, **`0` legacy `tN` handles**. |
| **6. `flow.png` / `flow.svg` & Safety** | **NO FLOW SAVED / SAFE** | `flow.1c6400cb-d041-4885-a036-aea998ac6f5e.flow.ts` stayed empty (`nodes: [], edges: []`); no `flow.png`, `flow.svg`, or `review.md` created. `0` CAPTCHAs, `0` provider balance/quota errors, `0` lasting acts. Live supervisor stopped the spin loop cleanly (`launch-mxbylefq-88a7b851`, PID `2612`). |

---

## Step-by-Step Timeline & Billing Audit (`0001`–`0063`)

### Billed LLM Calls (21 settled + 1 aborted at `0063`)

| Step | Kind | Input | Cache Hit | Hit % | Cache Write | Uncached Miss | Output | Cost | Outcome / Note |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `0001-chat` | chat | `3,876` | `0` | `0.0%` | `3,872` | `4` | `131` | `$0.000550` | `intent: "task"`, `acts: []` (read-only) |
| `0003-decide` | decide | `26,485` | `11,619` | `43.9%` | `14,477` | `389` | `213` | `$0.002071` | `click [npr32]` (*Search the site*) |
| `0005-decide` | decide | `28,323` | `19,568` | `69.1%` | `7,798` | `957` | `246` | `$0.001389` | `type [n237s]` `"Array.prototype.reduce"`, `submit: true` |
| `0007-decide` | decide | `57,111` | `20,494` | `35.9%` | `35,460` | `1,157` | `248` | `$0.004877` | Arrived on MDN `reduce()` page; `read [nfpvj]` (intro `<p>`) |
| `0009-decide` | decide | `59,481` | `22,240` | `37.4%` | `35,777` | `1,464` | `278` | `$0.004980` | `read [nfjcp]` (Return value `<p>`); same 64.8 KB view re-cached |
| `0011-decide` | decide | `60,055` | `24,303` | `40.5%` | `34,077` | `1,675` | `586` | `$0.004963` | `complete` (premature — syntax/params not read via tool yet) |
| `0012-judge` | judge | `69,190` | `58,380` | **`84.4%`** | `0` | `10,810` | `1,021` | `$0.002175` | `answersRequest: "unknown"` (`asked_missing`: syntax & params) |
| `0014-decide` | decide | `60,582` | `24,666` | `40.7%` | `34,290` | `1,626` | `252` | `$0.004822` | After `0013 refused`; `read [nuy3z]` (Syntax block) |
| `0016-decide` | decide | `61,143` | `24,666` | `40.3%` | `34,656` | `1,821` | `338` | `$0.004930` | `read_list [normk]` (20 article sections x 64 noisy columns) |
| `0018-decide` | decide | `67,272` | `25,032` | `37.2%` | `40,236` | `2,004` | `480` | `$0.005720` | `complete` — full accurate prose answer (`process: null`) |
| `0019-judge` | judge | **`93,106`** | `65,268` | **`70.1%`** | `0` | `27,838` | `1,033` | `$0.003953` | **`answersRequest: "yes"` (`asked: false`, `0` vetoes)** |
| `0028-decide` | decide | `61,872` | `11,619` | `18.8%` | `48,836` | `1,417` | `346` | `$0.006535` | Cycle 2 (`blk[0]` mutated -> hit dropped to 18.8%); `loop_decision continue` |
| `0029-decide` | decide | `62,094` | `26,750` | `43.1%` | `33,815` | `1,529` | `492` | `$0.004893` | Cycle 2 `complete` (Step 4 unedited; misblamed "search field") |
| `0030-judge` | judge | `88,193` | `60,565` | `68.7%` | `0` | `27,628` | `774` | `$0.003755` | `answersRequest: "yes"`, accidentally set `asked: true, siteShows: 1` -> `citationsNotMatched` |
| `0031-judge` | judge | `88,800` | `60,565` | `68.2%` | `0` | `28,235` | `980` | `$0.003919` | Retry after `citationsNotMatched` -> `answersRequest: "yes"`, `asked: false` |
| `0040-decide` | decide | `61,981` | `18,233` | `29.4%` | `42,255` | `1,493` | `217` | `$0.005722` | Cycle 3 (`blk[5]` gained `"repeated"`); re-read `[nuy3z]` instead of dropping Step 4 |
| `0042-decide` | decide | `62,890` | `26,783` | `42.6%` | `34,075` | `2,032` | `487` | `$0.004974` | Cycle 3 `complete` (Step 4 still unedited) |
| `0043-judge` | judge | `77,692` | `60,858` | **`78.3%`** | `0` | `16,834` | `1,006` | `$0.002795` | `answersRequest: "yes"` (`asked: false`, `0` vetoes) |
| `0052-decide` | decide | `61,443` | `18,233` | `29.7%` | `41,479` | `1,731` | `557` | `$0.005819` | Cycle 4 `complete` immediately (Step 4 still unedited) |
| `0053-judge` | judge | `76,311` | `59,712` | **`78.2%`** | `0` | `16,599` | `989` | `$0.002752` | `answersRequest: "yes"` (`asked: false`, `0` vetoes) |
| `0062-decide` | decide | `61,552` | `18,233` | `29.6%` | `41,512` | `1,807` | `251` | `$0.005678` | Cycle 5 `loop_decision change_approach` (still misblaming "search step") |
| `0063-decide` | decide | - | - | - | - | - | - | - | **Aborted mid-flight by `pnpm.cmd lab stop real-mdn-r5`** (`request.json` only) |
| **TOTAL (21)** | - | **`1,289,452`** | **`657,787`** | **`51.01%`** | **`482,615`** | **`149,050`** | **`10,925`** | **`$0.087272`** | **`0` calls >100k** |

### Non-Billed Tool, Answer, and Flow Steps (`41` steps)
- **Live browser actions (`8`):** `0002` `navigate` (`https://developer.mozilla.org/en-US/`), `0004` `click [npr32]` (*Search the site*), `0006` `type [n237s]` (`"Array.prototype.reduce"`, `submit: true` -> landed directly on `Array/reduce`), `0008` `read [nfpvj]` (intro summary `<p>`), `0010` `read [nfjcp]` (Return value `<p>`), `0015` `read [nuy3z]` (Syntax block: `"reduce(callbackFn) reduce(callbackFn, initialValue)"`), `0017` `read_list [normk]` (20 article sections x 64 columns), `0041` `read [nuy3z]` (duplicate syntax read).
- **Answer gate (`1`):** `0013-answer-unusable` (`refused answer_first.judged_unsure` after `0012-judge`).
- **Repair-loop entry looks (`4`):** `0027`, `0039`, `0051`, `0061` (`core.show_more.view` at the start of Cycles 2–5).
- **Offline Flow verification (`28` steps across 4 identical failure cycles):**
  - Cycle 1 (`0020–0026`, `node.bootstrap.f03e538ccb332676.main`): `s1` navigate **PASS**, `s2` click **PASS**, `s3` type **PASS**, `s4` read **FAIL `environment.target_ambiguous` x4** (`0023–0026`).
  - Cycle 2 (`0032–0038`, `node.bootstrap.f03e538ccb332676.main`): identical **PASS x3 -> `s4` FAIL `environment.target_ambiguous` x4**.
  - Cycle 3 (`0044–0050`, `node.bootstrap.b3acbb522b2ac53f.main`, after adding step 10): identical **PASS x3 -> `s4` FAIL `environment.target_ambiguous` x4**.
  - Cycle 4 (`0054–0060`, `node.bootstrap.b3acbb522b2ac53f.main`): identical **PASS x3 -> `s4` FAIL `environment.target_ambiguous` x4**.

---

## Detailed Root-Cause Analysis

### 1. Primary Failure: Offline Flow Verification Fails `environment.target_ambiguous` on Step 4 (`[nfpvj]`, Plain `<p>` Paragraph)
- During live exploration (`0008`), `web-automation.read({ target: "nfpvj" })` (gateway ref `0:44`) succeeded cleanly and read MDN's opening paragraph.
- In `0006`'s page view (line 47), `[nfpvj]` is an unadorned text `<p>` inside MDN's article body (among `1,266` plain quoted text nodes on the page), with its inline `<code>`/`<a>` children split into child nodes:
  ```text
  L47: [nfpvj] "The method of instances executes a user-supplied \"reducer\" callback function on each element of the array, in order, passing in the return value from the calculation on the preceding element. The final result of running the reducer across all elements of the array is a single value."
  L48:   [nm4rz] "reduce()"
  L49:   [ny5sc] link "Array" /en-US/docs/Web/JavaScript/Reference/Global_Objects/Array · click
  ```
- When Core compiled the draft (`flowBootstrap` `f03e538ccb332676` and later `b3acbb522b2ac53f`) and verified it against `recording.5f9bbc37-d8ca-4663-958e-7fcb5af17c21`, steps `1–3` (navigate, click search, type+submit) passed deterministically, but Step 4 (`main.s4`, `web-automation.read` on `[nfpvj]`) failed **4 retries per verification pass (16/16 failures)** with `resultCode: "environment.target_ambiguous"` (*"More than one control matched the step's control, and none could be chosen."*).
- **Root question for Core/Domain target matching:** Why did a `<p>` element with a 280-character unique paragraph text tie with another node during offline node scoring? Likely either `visibleText` is stripped/low-weight or normalized away for `read` targets during offline descriptor matching, leaving only generic structural attributes (`tag: "p"`, empty `role`/`id`/`name`) shared by dozens of article paragraphs!

### 2. Secondary Failure (Spin Loop Multiplier): Unbounded Offline-Check Repair Cycles + Missing `label` + Silent Watch Alerts
Four compounding defects turned a single fixable Step-4 ambiguity into an unbounded spin loop:
1. **Missing `label` on failed Step 4 in `core.attempt_note.1`:**
   ```json
   {"step":2,"label":"Search the site","status":"passed"},
   {"step":3,"label":"Search","status":"passed"},
   {"step":4,"status":"failed","why":"More than one control matched the step's control, and none could be chosen."},
   {"step":5,"label":"The value that results from running the \"reducer\" callback function...","status":"not_covered"}
   ```
   Because Step 4 lacked `label`, `claude-haiku-5-5` misidentified the failure as *"the search field"* (`0029`) and *"the search step"* (`0062`) instead of the unneeded intro-paragraph read (`step4.read_summary`), and never called `amend_draft` (`drop` step 4) even though `amend_draft` and `core_run_offline` were in its tool list!
2. **Core accepts `complete` on an unedited failed draft and re-runs the full judge + offline check:**
   - Despite `core.attempt_note.1` instructing *"Edit the draft to fix them, then call core.run_offline to check the fix before you finish"*, Core did **not** reject `complete` (`0029`, `0042`, `0052`) when the draft still had the failing Step 4 and `core_run_offline` had never been called.
   - Instead, Core paid for **4 redundant judge calls (`0030`, `0031`, `0043`, `0053`, `$0.01342`)**, passed them all, re-ran the identical failing offline check, and started another `loop start` (`iteration: 1`)!
3. **Weak `"repeated"` detection & no offline-repair cap:**
   - Core did detect `"repeated": "This is the same draft failing the same way as before your last turn"` at `0040` and `0062`, but it was advisory text only (did not block `complete` or terminate). Adding a duplicate read (`0041`) changed the draft hash (`f03e538ccb332676` -> `b3acbb522b2ac53f`), clearing `"repeated"` at `0052` even though Step 4 was still broken identically.
4. **Watch-alert blind spot (`watch-alerts.ndjson` stayed `0 B`):**
   - At step 52 (`watch-status.json`), after 3 complete identical failure cycles and `$0.0788` spent, the watcher still reported `"loops": 0, "loopDecisions": 0, "alerts": 0` — because each offline-check failure restarted the inner loop at `iteration: 1`. Only manual live supervision (`pnpm.cmd lab stop real-mdn-r5`) prevented burning the full `$0.25` budget.

### 3. Prompt-Cache Thrashing Post-`t1171` (`51.01%` Overall; `18.8%–43.1%` on `decide`)
Byte-diffing `request.json` across `0003` -> `0062` shows exactly what `t1171` fixed and what remains broken:
- **What `t1171` fixed:** `core.current_view` is no longer at `blk[1]` before the transcript, and judge continuation (`continuation.reason: "continues_the_decider"`) achieved **`68.2%–84.4%` cache hits** (`0` cache writes) while staying under 100k tokens.
- **What still busts cache on EVERY `decide` turn on the same page (`482,615` cache-write tokens = `37.4%` of all input tokens):**
  - On `0007` -> `0009` -> `0011` -> `0014` -> `0016` -> `0018`, the MDN page view (`core.current_view`, **`64,811 B`**, ~33k tokens) was **byte-for-byte identical**, yet sat **after** the growing tool-result array (`blk[7]` -> `blk[8]` -> `blk[9]` -> `blk[10]` -> `blk[11]` -> `blk[12]`).
  - Inserting each new 861–5,557 B read result *before* `core.current_view` shifted `core.current_view` down by 1 block and busted Anthropic's prefix cache on every turn, re-writing **`34,077–40,236` tokens** per turn!
  - Furthermore:
    - At `0016` and `0018`, new `core.run_node` results were inserted *before* `core.completion_check.5` (shifting it from `blk[9]` -> `blk[10]` -> `blk[11]`).
    - At `0028-decide` (repair `loop start`), `blk[0]` mutated at byte 877 (`flowBootstrap.startLocation` omitted), dropping cache hit to **`11,619` (`18.8%`)** and writing **`48,836` tokens**.
    - At `0040-decide`, appending `"repeated"` inside `blk[5]` (`core.attempt_note.1`) dropped cache hit to **`18,233` (`29.4%`)** and wrote **`42,255` tokens**.
  - **Structural fix:** Keep the large page view anchored at the page-entry position in the append-only transcript (never re-emitting/relocating a 65 KB `core.current_view` block after subsequent same-page read results), and keep `blk[0]` byte-identical across repair loop restarts. That alone would push multi-read `decide` turns on MDN from ~37% cache hit to **>90%**.

### 4. Additional Subtle Issues Observed
1. **One-off `citationsNotMatched` retry at `0030-judge -> 0031-judge` (`$0.003919`):** Even though `0029-decide` explicitly declared `processing: { process: null, why: "The task asks for words only..." }`, `step 7` (`0017 read_list [normk]`) left 20 rows in the stored result. `0030-judge` accidentally output `answerRecords: { asked: true, siteShows: 1 }` and cited non-existent/paraphrased columns (`p_code`, `mdn-code-example_js_notranslate`), causing Core to fire `citationsNotMatched` (3 mismatches) and re-run `0031-judge` (`$0.003919`), which flipped to `asked: false` and passed. When `processing.process === null` for a prose-only answer, consider suppressing spurious `read_list` row tables from conflicting with judge row-citation checks.
2. **Noisy `0017 read_list [normk]` (20 rows x 64 CSS-class columns = `14,524 B`):** After `0012-judge` (`asked_missing`) refused `0011`, Haiku read `[nuy3z]` (syntax) cleanly and then ran `read_list` on `[normk]` (the entire MDN article section list), ingesting 64 auto-generated DOM-class columns (e.g., `figure_table-container_table_tbody_tr_1_td_2_code_number`) that bloated prompt context by `14.5 KB` and caused the `0030-judge` `20 rows` confusion.

---

## Artifact Paths

- **Steps Index:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbylu8j-6c5b9f15\steps\index.md`
- **Review:** N/A (not generated — Attempt 1 stopped live via `pnpm.cmd lab stop real-mdn-r5` during Cycle 5 spin loop; expected path `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbylu8j-6c5b9f15\review.md` does not exist)
- **Debug Report:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\docs\working\language-driven-flow-loop-plan\debugs\run-mxbylu8j-6c5b9f15.md`
- **Flow Charts (`flow.png` / `flow.svg`):** N/A (no verified Flow saved — `flow.1c6400cb-d041-4885-a036-aea998ac6f5e.flow.ts` has `nodes: [], edges: []`)
- **Watch Alerts File:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\lab-watch\real-mdn-r5-2612\watch-alerts.ndjson` (`0 B`, `0` alerts)
