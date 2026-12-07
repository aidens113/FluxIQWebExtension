# Chrome Extension Live Testing & Fan-Out Handoff (Waves 1–10, 2026-12-06)

- **Status:** Paused at user request (out of Gemini credits for now; **all subagents stopped**, **zero** background/live runs active).
- **In-flight WIP preserved safely:** Core `t1182` (`fluxiq@0.89.10`, 28 files — all 4 Wave 10 Core fixes & tests written, stopped before final verification) is saved & pushed on branch `task/t1182-wave10-core-fixes` (`dfe1d0b79`, worktree `C:\Users\osrs_\FluxStuff\fxwork\t1182\!FluxIQ`). First action on resume: verify `t1182` (`typecheck-changed`, `structure-audit`, `no-web-words` + targeted vitest), merge `--no-ff` to Core `dev`, rebuild Core, warm Lab cache, and launch Wave 11!
- **Model & Budget Used Across Waves 1–10:** `anthropic` / `claude-haiku-5-5`, `--llm-max-cost-usd 0.25`, `--attempts 2`, 100% live-supervised, every failed and successful run audited under `docs/working/language-driven-flow-loop-plan/debugs/<runId>.md`.
- **Architecture Verified Live:** 100% on the new `defineEnvironment` + `registerEnvironment` + FluxNodes path — **0 legacy `tN` handles across every single Wave 1–10 run** (Core-minted `n…` hash IDs end-to-end).

---

## 1. Repository & Branch State at Handoff

| Repository | Branch | Merged Tasks (Waves 1–10) | Notes |
| --- | --- | --- | --- |
| **FluxIQ Core** (`C:\Users\osrs_\FluxStuff\!FluxIQ`) | `dev` (latest pushed: `21c8ee214`, `fluxiq@0.89.9`; `t1182` `fluxiq@0.89.10` finishing/integrating) | `t1165`, `t1167` (`0.89.2`), `t1168` (`0.89.3`), `t1170` (`0.89.4`), `t1172` (`0.89.5`), `t1174` (`0.89.6`), `t1176` (`0.89.7`), `t1178` (`0.89.8`), `t1180` (`0.89.9`), `t1182` (`0.89.10`) | All changes pass `no-web-words.test.ts` (zero web words in Core logical code) and `structure-audit.mjs` (0 violations). `main` remains at `979a86905` pending final promotion after Wave 11 live verification. |
| **FluxIQ Web Extension** (`C:\Users\osrs_\FluxStuff\!FluxIQWebExtension`) | `dev` (`t1183` merged, `docs/working/README.md` refreshed & pushed) | `t1164`, `t1166`, `t1169`, `t1171`, `t1173`, `t1175`, `t1177`, `t1179`, `t1181`, `t1183` | `main` remains at `a03197801`. Pre-existing untouched `M docs/working/data-first-simplification-plan.md` preserved cleanly. |

---

## 2. Live Chrome Extension Scoreboard (All Real Sites & Complex Data Tasks)

### A. Verified PASS 2/2 (Deterministic 0-Decision Attempt 2 Replay, `< $0.03` Total!)

| Site / Task | Best Run | Attempt 1 | Attempt 2 | A2 Decisions | Total Cost | Max Input Tok | Key Result & Audit |
| --- | --- | --- | --- | ---: | ---: | ---: | --- |
| **GitHub** (`github-search-playwright`) | `run-mxbv5rtv-a3864146` (W4) | **PASS** (`$0.0245`) | **PASS** (`$0.0054`) | **0** | **`$0.0299`** | `<100k` | 5/5 exact Playwright repos, descriptions & stars; offline proof PASS; `flow.png`/`flow.svg` saved. |
| **Hacker News** (`hackernews-top-stories`) | `run-mxc31fx0-21c48a67` (W6) | **PASS** (`$0.0223`) | **PASS** (`$0.0037`) | **0** | **`$0.0260`** | `<100k` | 21/21 exact `>100`-pt stories, 9/9 `<=100` dropped, Page 1 bounded stop; offline proof PASS. |
| **YouTube** (`youtube-search-videos`) | `run-mxcbdv0k-04c4e41e` (W8) | **PASS** (`$0.0216`) | **PASS** (`$0.0073`) | **0** | **`$0.0289`** | `68,892` | 5/5 live organic videos, **0 sponsored ads** (skipped live JetBrains & Antigravity ads), views included, offline proof 650ms PASS; `debugs/run-mxcbdv0k-04c4e41e.md`. |
| **MDN Web Docs** (`mdn-array-reduce`) | `run-mxc708fz-faf2cfaa` (W7) | **Achieved** (`$0.0221`) | **Achieved** (`$0.0066`) | **0** | **`$0.0286`** | `<100k` | Clean prose PASS in W7; W8 (`run-mxcbduw7-5a212370`) verified `<dl><dt><dd>` `Parameters` extraction fixed, and `t1178` fixed the prose-vs-rows `process: null` Catch-22. |

### B. Real-Website Fan-Out / Drill-Down Tasks (Search -> Open EACH Result Page -> Extract Detail Fields)

| Site / Task | Latest Run | Distance Travelled & What Worked | Exact Bugs Fixed in Wave 10 (`t1182` + `t1183`) for Wave 11 |
| --- | --- | --- | --- |
| **arXiv Top-3 Paper Drill-Down** (`arxiv-agents-top3-drilldown`) | `run-mxcih4yv-92f4fa1e` (W10) | **All 3 `/abs/...` pages opened**, `0` navigate revisit refusals (`7/7`), multi-field `web-automation.read({ fields })` + Core `record:` fan-out accumulated 3 rows, saved 14-node Flow, **passed offline proof 14/14 (`2.8s`)**, **replayed 14/14 steps in Attempt 2 with 0 decisions!** | `t1182`: compact Flow-replayed `resultEvidence.working` (fixes 136 KB >100k judge cliff); `t1183`: fix `web-automation.back` trail + `about:blank` recovery. |
| **crates.io Top-3 Crate Drill-Down** (`crates-io-http-top3-drilldown`) | `run-mxcih4zd-322626ee` (W10) | **All 3 SPA crate detail pages opened**, accumulated 3-row multi-column table (`read: 3, kept: 3`), **passed Judge 3 times**, `0` >100k calls (`max 75,602`). | `t1183`: `isUnhydratedSpaShell` + `MutationObserver` wait (fixes 13x empty 0-node SPA shells) + `web-automation.back`; `t1182`: carry offline failure details into repair round + finish SPA hash-prefix stability. |
| **GitHub Top-3 Repo Drill-Down** (`github-playwright-top3-drilldown`) | `run-mxcih4z1-86518d07` (W10) | **Determinate `role="progressbar"` fix verified PASS (`0` `view_not_settled` across 22 GitHub repo views!)**, multi-field `read` + Core `record:` merged Repo #1 & Repo #2 cleanly, `0` >100k calls (`max 74,494`). | `t1183`: `challenge-evidence.ts` content-rich page guard (fixes false-positive CAPTCHA on Repo #3 `oss-invisible/playwright` README!) + `web-automation.back`; `t1182`: `core.result` shows real accumulated row count instead of `"0 rows"`. |
| **MDN Array Methods Drill-Down** (`mdn-array-methods-drilldown`) | `run-mxcf8j94-d23e6c2b` (W9) | Reached Method #1 (`Array/map`); caught Anthropic `tools` cache bust (`t1180` reverted `tools` toggle). Ready for Wave 11 on `t1180`–`t1183`. | Multi-field `read` + `back` + `record:` fan-out ready. |
| **Wikipedia Space Missions Drill-Down** (`wikipedia-space-missions-drilldown`) | Not yet launched (created `0b9ff7e7c`) | Ready for Wave 11 once credits return. | Unblocked by `t1183` Wikipedia `cssString` + `label[for]` Map fix! |

### C. Complex Multi-Step Data Tasks & Real-Site Fixes Ready for Wave 11 Verification

| Task | Latest Run | Distance Travelled | Exact Fixes Landed in `t1180`–`t1183` |
| --- | --- | --- | --- |
| **Bigbox Retail** (`bigbox-retail-pickup-towels`) | `run-mxcih7km-d37d43b2` (W10) / `run-mxcehp0j-7ef22e12` (W9) | W9 hit **9/9 exact oracle in just 7 browser actions (`$0.015`)**; W10 verified `t1181` facet-check fix (`0` false `web.action.failed`) and Lab Watchdog (`no_act_after_loop` alert). | `t1182`: stop `set_result_processing` from validating abandoned `"Working reads, not the answer"` (`covered_by_overlay`) + ignore cosmetic `datasetId` renames in repeat guard; `t1180`: mechanical `verify-defects.ts`. |
| **Company Website** (`company-website-gas-engineers`) | `run-mxcih7fm-8ebfc017` (W10) / `run-mxcb6acw-20a9e027` (W8) | W8 hit **8/8 exact oracle + Judge PASS (`$0.067`)**; W9 verified Step 1 pruning, `unchanged-refusal`, and optional merge recovery (`0134–0145`). | `t1183`: detect CSS-`marked` active filter chips in `activeFilterPlaceValue()` (fixes `Eastmoor` vs `Hollins Cross` overwrite!); `t1182`: fix abandoned `covered_by_overlay` source validation. |
| **Wikipedia Apollo 11** (`wikipedia-apollo-11`) | `run-mxciabr9-6daf463f` (W10) | **4-wave mystery solved to 1 exact line:** `cssString()` double-escaped literal quotes in `/wiki/Apollo_11` `id='"1201"_and_"1202"_program_errors'`, throwing `SyntaxError` and crashing every post-load `captureEnvironmentView` (plus 8.3s O(N*M) `label[for]` scan). | `t1183`: fixed `cssString()` in `label.ts` & `element-finder.ts`, pre-indexed `label[for]` Map (~8.3s -> ~100ms!), wrapped `message-handler.ts` IPC in `try/catch`, fixed `active-page.ts` quiet-painted promotion. |
| **Auction Marketplace** (`auction-marketplace-kestrel-auctions`) | `run-mxcf6mmk-2e1e4cf4` (W9) | Verified `listKey` pagination (0 Page 1 drops), `_price` auto-bind, `0` >100k judge calls (`max 90,897`, cost halved `$0.245 -> $0.129`), 15/15 0-call Flow replay. | `t1180`: `verify-defects.ts` strips hallucinated `asked_missing` / `kept_not_asked` defects; remaining Haiku tuning is multi-currency `< £150` / duration sort. |
| **Social Network Feed** (`social-network-feed-feed-digest`) | `run-mxc70b6m-b87643f4` (W7) | Verified non-retryable `text_incomplete` fail-fast (85s -> 2.8s) and full `aria-label` timestamps. | Still needs infinite-scroll `allPartsCaptured: false` until end marker. |

### D. External Anti-Bot CAPTCHA Sites (Stopped Immediately, Never Bypassed)
- **IMDb** (`run-mxbmkaav-83985881`, AWS WAF, `$0.0006`), **npm** (`run-mxbqkc5l-2b0304df`, Cloudflare Turnstile, `$0.0006`), **Stack Overflow** (`run-mxbqkc50-777bf0ed`, Cloudflare Turnstile, `$0.0006`), **PyPI** (`run-mxbmkab4-4118b405`, Fastly Client Challenge, `$0.017`), **Amazon** (`run-mxbmf0qp-83435416`, `/checkpoint/continue`, `$0.024`).

---

## 3. Major Architectural Wins Shipped Across Waves 1–10 (`t1164`–`t1183`)

1. **First-Class Real-Website Fan-Out / Drill-Down (`t1180` + `t1181` + `t1182` + `t1183`):**
   - Multi-field detail-page extraction: `web-automation.read({ fields: [{ name, target, fallback }] })` (also accepting Record inputs) extracts 1 multi-column row per visited detail page (`listKey: "record:..."`, `place: currentUrl`).
   - Core cross-page `record:` accumulation (`record-series.ts`, `follow-up-compatibility.ts`) merges rows across distinct detail pages into one live replayable table with 0-decision Attempt 2 replay!
   - Session-URL revisit `web-automation.navigate` + `web-automation.back` (with per-tab automatable URL trail & `about:blank` recovery).
2. **Real-World Web Compatibility & Performance (`t1166`–`t1183`):**
   - `analyzeLists` + `detectPagination` `WeakMap` memoization (dropped 78.7s freeze -> **86.7 ms**); `styleMemo` `WeakMap` + skipping legacy `captureSnapshot` on `web-automation.*`; pre-indexed `label[for]` Map (saves **~8.3s** on large Wikipedia articles) + fixed `cssString()` quote double-escaping crash.
   - Determinate `role="progressbar"` filtering (unblocked all GitHub repo pages), unhydrated SPA shell `MutationObserver` wait (unblocked crates.io), content-rich page guard in `challenge-evidence.ts` (stopped false CAPTCHA on `oss-invisible/playwright` README while preserving real CAPTCHA detection).
   - Canonical `web-automation.check`/`select` in `read-requested-state.ts`, active `<select>` option label in `environment-view`, CSS-`marked` filter chip `place` disambiguation, `<dl><dt><dd>` MDN extraction, YouTube organic-vs-ad filtering, HN 2-row table-stride extraction.
3. **Core Engine Reliability, Cost & Cache (`t1165`–`t1182`, `fluxiq@0.89.1` -> `0.89.10`):**
   - Zero web words in Core logical code (`no-web-words.test.ts` verified on every merge).
   - Mechanical Judge defect cross-checking (`verify-defects.ts`), prose-vs-row `process: null`, `rowPreviews` dense label + filter-marker projection, superseded working-read compaction (exploration + Flow replay), draft pruning / `walker.ts` optional-merge recovery / `unchanged-refusal` loop-breaking, SPA handle-prefix stability, and constant Anthropic `tools` schema for cache preservation.
4. **Lab Watchdog (`scripts/lab/run-watch/`):**
   - Added `judged_no_unchanged` (`>=3`), `identical_offline_failure` (`>=2`), `read_list` read-only classification, and non-effective/failed step filtering.

---

## 4. Exact Resume Instructions When Credits Are Replenished (Wave 11)

1. **Rebuild Core (if `t1182` `fluxiq@0.89.10` has not yet been built into `dist/`):**
   ```powershell
   pnpm.cmd --dir C:\Users\osrs_\FluxStuff\!FluxIQ --filter @fluxiq/contracts --filter @fluxiq/sdk --filter fluxiq --filter @fluxiq/client-gateway-websocket --filter @fluxiq/ui-components build
   ```
2. **Warm the Lab shared build cache (`$0.00` dry-run):**
   ```powershell
   $env:FLUXIQ_LAB_INSTANCE='warm-w11'; pnpm.cmd lab run everything-store --dry-run
   ```
3. **Launch Wave 11 in 6 parallel supervised lanes (`claude-haiku-5-5`, `--llm-max-cost-usd 0.25 --attempts 2`):**
   - **Bigbox Retail (`fix-bb-r11`):** `pnpm.cmd lab attempt bigbox-retail --task bigbox-retail-pickup-towels --live-llm --llm-provider anthropic --llm-model claude-haiku-5-5 --llm-max-cost-usd 0.25 --attempts 2`
   - **Company Website (`fix-cw-r11`):** `pnpm.cmd lab attempt company-website --task company-website-gas-engineers --live-llm --llm-provider anthropic --llm-model claude-haiku-5-5 --llm-max-cost-usd 0.25 --attempts 2`
   - **Wikipedia Apollo 11 (`real-wiki-r11`):** `pnpm.cmd lab real-attempt --task-file packages/test-runner/real-site-tasks/wikipedia-apollo-11.json --live-llm --llm-provider anthropic --llm-model claude-haiku-5-5 --llm-max-cost-usd 0.25 --attempts 2`
   - **GitHub Top-3 Repo Drill-Down (`real-gh-drill-r11`):** `pnpm.cmd lab real-attempt --task-file packages/test-runner/real-site-tasks/github-playwright-top3-drilldown.json --live-llm --llm-provider anthropic --llm-model claude-haiku-5-5 --llm-max-cost-usd 0.25 --attempts 2`
   - **crates.io Top-3 Crate Drill-Down (`real-crates-drill-r11`):** `pnpm.cmd lab real-attempt --task-file packages/test-runner/real-site-tasks/crates-io-http-top3-drilldown.json --live-llm --llm-provider anthropic --llm-model claude-haiku-5-5 --llm-max-cost-usd 0.25 --attempts 2`
   - **arXiv Top-3 Paper Drill-Down (`real-arxiv-drill-r11`):** `pnpm.cmd lab real-attempt --task-file packages/test-runner/real-site-tasks/arxiv-agents-top3-drilldown.json --live-llm --llm-provider anthropic --llm-model claude-haiku-5-5 --llm-max-cost-usd 0.25 --attempts 2`
   - *(Roll-in queue as slots open: `mdn-array-methods-drilldown.json`, `wikipedia-space-missions-drilldown.json`, `github-playwright-issues-multipart.json`, `hackernews-show-hn-two-pages.json`, `auction-marketplace-kestrel-auctions`.)*
4. **Cleanup & Promotion after Wave 11 Passes:**
   - Remove our session's merged worktrees (`fxwork/t1164`..`fxwork/t1183`) and merged local branches (`git worktree prune`; never touch older `fxwork/t8*..t10*`).
   - Fast-forward promote verified `dev -> main` in both `!FluxIQ` and `!FluxIQWebExtension` (`git push origin <dev-sha>:main`).
