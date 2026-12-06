# Live Lab Diagnostic Report — `run-mxbmf0qp-83435416` (`amazon-search-products`)

- **Run ID:** `run-mxbmf0qp-83435416`
- **Instance / Launch:** `real-amz-r2` / `launch-mxbmei0f-f3b79d1c`
- **Task:** `packages/test-runner/real-site-tasks/amazon-search-products.json` (`https://www.amazon.com/`)
- **Model / Cap / Attempts:** `anthropic` / `claude-haiku-5-5` / `$0.25` cap / `--attempts 2`
- **Outcome:** **Blocked (Amazon CAPTCHA / anti-bot wall)** — stopped immediately via `pnpm.cmd lab stop real-amz-r2` during Attempt 1 (step 0022) after verifying Amazon served `https://www.amazon.com/checkpoint/continue?token=%28withheld%29` (`"Check the box to continue."` / checkbox `"I am human"` / button `"Continue shopping"`). Total spend before stop: **`$0.024155`** (11 LLM calls).

## Artifacts & Exact Paths

- **Steps index:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbmf0qp-83435416\steps\index.md`
- **Run directory:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbmf0qp-83435416`
- **Watch status:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-06\run-mxbmf0qp-83435416\watch-status.json`
- **Core log:** `C:\Users\osrs_\FluxStuff\!FluxIQWebExtension\test-runs\instances\real-amz-r2\.attempt-work\run-mxbmf0qp-83435416\logs\core.log`
- **`flow.png` / `flow.svg`:** **Not generated** — Attempt 1 was halted during exploration on the Amazon CAPTCHA checkpoint before any Flow was saved or rendered.

## What Changed and Why

- No source files, other reports, or git state were modified.
- Created this diagnostic report at `docs/working/language-driven-flow-loop-plan/debugs/run-mxbmf0qp-83435416.md`.
- Stopped `real-amz-r2` via `pnpm.cmd lab stop real-amz-r2` immediately upon detecting Amazon's interactive `"I am human"` anti-bot checkpoint (`/checkpoint/continue`) in step 0012/0018 views, per policy (never bypass CAPTCHA/anti-bot gates).

## Commands Run and Observed Results

1. Launch live Lab run:
   ```powershell
   $env:FLUXIQ_LAB_INSTANCE="real-amz-r2"; pnpm.cmd lab real-attempt --task-file packages/test-runner/real-site-tasks/amazon-search-products.json --live-llm --llm-provider anthropic --llm-model claude-haiku-5-5 --llm-max-cost-usd 0.25 --attempts 2
   ```
   - Prelude rebuilt `scenario-lab:build`, `domain:host-build`, `extension:build` (`98.8s`); isolated Core Next.js web build compiled and booted (`Ready in 10.1s`).
   - Attempt 1 ran steps `0001`–`0021` (step `0022` in flight at stop), reaching `$0.024155` settled estimate across 11 calls (1 chat + 10 decide), before being stopped on the Amazon CAPTCHA wall. Exit code `1` after stop.
2. Stop only this instance upon detecting Amazon CAPTCHA:
   ```powershell
   pnpm.cmd lab stop real-amz-r2
   ```
   - Exited `0`: `[lab] stopped instance real-amz-r2's launch launch-mxbmei0f-f3b79d1c (real-site/amazon-search-products, started 2026-12-06T09:09:43.215Z, process 17516) and its process tree; the ledger recorded 1 finish entry for it.`

---

## Audit Checklist

### (a) Core-minted `n…` IDs (no legacy `tN`) — **PASS**

Scanned all `steps/*/result.json` views for `[n[a-z0-9]{3,}]` vs legacy `[t\d+]`:

| Step | Tool | View size | `[n…]` count | `[tN]` count |
| --- | --- | ---: | ---: | ---: |
| 0002 | `navigate` | 33,351 chars | 677 | 0 |
| 0004 | `click` | 33,329 chars | 676 | 0 |
| 0006 | `type` | 33,023 chars | 694 | 0 |
| 0012 | `wait_for_text` | 12,232 chars | 236 | 0 |
| 0018 | `wait_for_text` | 12,232 chars | 236 | 0 |

- **Zero** legacy `tN` handles appeared anywhere in any view or model call.
- **Note on ID length stability:** On the homepage (steps 0002–0006), the search box ID was 5-char `[nxc6l]`; after navigating to `/checkpoint/continue` (steps 0012 & 0018), the same header search box became 6-char `[nxc6lm]` (and other nodes like `[nfs7v]` -> `[nfs7vw]`, `[nykxt]` -> `[nykxtg]`), indicating Core expanded hash IDs from 5 to 6 chars on collision/re-minting. In step 0019 Haiku tried stale 5-char `nxc6l` instead of `nxc6lm`, producing `environment.node.gone`.

### (b) Sponsored + Organic card merge & split-span price deduplication — **NOT VERIFIED (Blocked)**

- Amazon redirected the search submission (`step 0006`) to `https://www.amazon.com/checkpoint/continue?token=%28withheld%29` (`"Check the box to continue."` / `[ntpg7] checkbox "I am human"`).
- No Amazon `/s?k=...` search results page ever rendered, so Sponsored+Organic list merging and split-span price deduplication could not be observed.

### (c) Snapshot timeouts & `redacted_input` offline-sim failure

- **Snapshot timeouts — NONE OBSERVED (PASS so far):** Zero snapshot timeouts occurred across all 21 completed steps (`navigate` 8,146 ms, `click` 4,982 ms, `type` 5,202 ms, `read_list`/`read` 78–135 ms).
- **`loading.ts` settle gating — ACTIVE (see Defect #3/#4 below):** At steps 0008 (3,365 ms) and 0010 (3,331 ms), `read_list` returned `environment.view_not_settled` while `core.route_state.3` reported `"state.view.context.loading": "spinner · spinner · spinner"` on `/checkpoint/continue`.
- **`wait_for_text` lost-client-reply timeout — DEFECT (see Defect #5 below):** Steps 0012 (11,471 ms) and 0018 (11,322 ms) timed out waiting for the client answer to `wait_for_text` and falsely returned `.done` even though the requested text `"results"` never appeared on the page.
- **`redacted_input` offline-sim failure — NOT VERIFIED (Blocked):** Run stopped during Attempt 1 exploration before Flow compilation / offline simulation.

### (d) Cache Hit % & Per-Call Cost

| Step | Kind | Input | Cache Hit | Hit % | Cache Miss | Cache Write | Output | Est. Cost |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0001 | `chat` | 3,813 | 0 | 0.0% | 3,813 | 3,809 | 117 | `$0.000535` |
| 0003 | `decide` | 40,022 | 11,451 | 28.6% | 28,571 | 28,194 | 211 | `$0.003782` |
| 0005 | `decide` | 40,867 | 19,969 | 48.9% | 20,898 | 19,949 | 271 | `$0.002924` |
| 0007 | `decide` | 41,751 | 20,258 | 48.5% | 21,493 | 20,335 | 201 | `$0.002961` |
| 0009 | `decide` | 44,405 | 20,709 | 46.6% | 23,696 | 22,381 | 206 | `$0.003239` |
| 0011 | `decide` | 44,667 | 23,206 | 52.0% | 21,461 | 19,983 | 224 | `$0.002990` |
| 0013 | `decide` | 33,038 | 23,305 | 70.5% | 9,733 | 8,075 | 305 | `$0.001561` |
| 0015 | `decide` | 33,386 | 24,325 | 72.9% | 9,061 | 7,154 | 222 | `$0.001439` |
| 0017 | `decide` | 33,853 | 24,424 | 72.1% | 9,429 | 7,369 | 212 | `$0.001477` |
| 0019 | `decide` | 34,410 | 24,523 | 71.3% | 9,887 | 7,616 | 200 | `$0.001524` |
| 0021 | `decide` | 36,126 | 24,624 | 68.2% | 11,502 | 9,061 | 201 | `$0.001723` |
| **TOTAL** | **11 calls** | **386,338** | **216,794** | **56.1%** | **169,544** | **153,926** | **2,370** | **`$0.024155`** |

- **Average cost per `decide` call:** `$0.002362` (`$0.002924`–`$0.003782` while carrying the 33 KB homepage view in steps 0003–0011; `$0.001439`–`$0.001723` on the 12 KB checkpoint view in steps 0013–0021).
- **Cache observation:** Because `core.current_view` (~20k tokens on homepage, ~7–9k tokens on checkpoint) sits after the cached prefix and is rewritten each turn, cache write volume (`153,926` tokens) remained high on steps 0003–0011 (`28.6%`–`52.0%` hit), improving to `68.2%`–`72.9%` once the view shrank to 12 KB.

### (e) Attempt 2 Decision-Call Count — **NOT VERIFIED (Blocked)**

- Attempt 2 never started because Attempt 1 hit the Amazon CAPTCHA wall and was stopped.

---

## Defects & Waste Found (with Step Numbers)

1. **External Blocker — Amazon anti-bot CAPTCHA checkpoint (steps 0008–0022):**
   - Submitting the search form on `https://www.amazon.com/` triggered an immediate redirect to `https://www.amazon.com/checkpoint/continue?token=%28withheld%29` displaying `[nq6hz] h4 "Check the box to continue."`, `[ntpg7] checkbox "I am human" unchecked`, and `[necxz] button "Continue shopping" disabled`.
   - The Lab's watch daemon recorded `alerts: 0` and did not detect/halt the CAPTCHA wall automatically; manual supervision stopped `real-amz-r2`.

2. **Defect — `web-automation.type` with `submit: true` returned `settled: true` BEFORE navigation started (steps 0005–0008):**
   - At step 0006 (`type` `"stainless steel electric kettle"` into `[nxc6l]` with `submit: true`, `5,202 ms`), the tool returned `web-automation.type.done` + `settled: true` while still on `url: https://www.amazon.com/` (`title: "Amazon.com. Spend less. Smile more."`) with the search box still focused and an autocomplete/nav layer covering 19 controls (`[nznf2] layer covers=19`).
   - Because `type` claimed `settled: true` on the old page, Haiku assumed search results had already loaded and called `web-automation.read_list` on homepage carousel `[n37nl]` (Holiday deals / napkins / advent calendar) at step 0007. By the time step 0008 executed, the delayed navigation had transitioned the tab to `/checkpoint/continue`.

3. **Defect — Stale `core.current_view` paired with newer `core.route_state` after `environment.view_not_settled` (steps 0008–0011):**
   - At step 0008 (`read_list n37nl`) and step 0010 (`read_list n37nl` retry), `loading.ts` rejected the call with `environment.view_not_settled` (`3,365 ms` and `3,331 ms`) because `/checkpoint/continue` had `"state.view.context.loading": "spinner · spinner · spinner"`.
   - In steps 0009 and 0011, `core.route_state.3` ALREADY showed `state.view.context.url = "https://www.amazon.com/checkpoint/continue?token=%28withheld%29"`, `I am human`, and `Continue shopping`, yet `core.current_view` STILL served the stale `step3.type` homepage snapshot (`url: https://www.amazon.com/`, `[n37nl] list`). That contradictory state caused Haiku to retry `read_list n37nl` (step 0009, wasting `$0.003239` + `3.3s`).

4. **Defect — `web-automation.wait_for_text` false positive on lost client reply (steps 0012 & 0018):**
   - Haiku called `web-automation.wait_for_text { text: "results" }` at steps 0011 and 0017.
   - Both calls hung for ~11.4 seconds (`11,471 ms` at step 0012; `11,322 ms` at step 0018) and then returned **success** (`resultCode: "web-automation.wait_for_text.done"`, `settled: true`) with:
     `note: "The client's answer to web-automation.wait_for_text did not come, and the page shows it was done."`
   - Verification of both `result.json` views confirms the substring `"result"` (case-insensitive) occurs **0 times** on `/checkpoint/continue`. Core's lost-reply recovery falsely declared `wait_for_text` satisfied without verifying that the requested text actually exists in the recovered view (and `core.flow_draft` kept `step5.wait_results` as `disposition: "kept", changed: "yes"`!).

5. **Defect — Model failed to recognize CAPTCHA wall in `core.current_view` and looped on gone handles (steps 0013–0021):**
   - From step 0013 onward, `core.current_view` explicitly showed `url: "https://www.amazon.com/checkpoint/continue?token=%28withheld%29"`, `"Check the box to continue."`, and `checkbox "I am human"`.
   - Instead of recognizing the anti-bot wall and reporting a blocker, Haiku insisted it was on "the Amazon search results page" and wasted 5 consecutive decide calls (`$0.007724` + ~23s):
     - Step 0013 -> 0014: `read_list n37nl` -> `environment.node.gone` (`78 ms`)
     - Step 0015 -> 0016: `read_list n37nl` **identical duplicate call** -> `environment.node.gone` (`115 ms`)
     - Step 0017 -> 0018: `wait_for_text "results"` -> false-positive `.done` (`11,322 ms`)
     - Step 0019 -> 0020: `read nxc6l` (stale 5-char ID; live ID was `nxc6lm`) -> `environment.node.gone` (`135 ms`)
     - Step 0021 -> 0022: `wait_for_text "results"` again (halted by `lab stop`)

6. **Defect / Waste — Clicking outer `"Dismiss"` wrapper was a silent no-op (steps 0003–0004):**
   - On the Amazon homepage, the `"International Shopping Transition Alert"` dialog exposed `[ndvn4] clickable "Dismiss"` wrapping `[nmho3] button`.
   - Clicking `[ndvn4]` returned `web-automation.click.done` (`4,982 ms`, `changed: "yes"` in draft), yet the dialog remained completely open (`covering: "2 layers covering 5 controls"` unchanged in step 0004), wasting 1 decide call (`$0.003782`) + 5s.

7. **Minor View Noise — Hidden Amazon CSS test markers leaking into view (steps 0002, 0004, 0006, 0012, 0018):**
   - 12 Amazon internal test elements appeared at the tail of every view (e.g., `[nfs7vw] "Test: amzn-nv-flyout-healthy-choice"`, `[nqyexm] "Test: nav-rufus-disc-txt"`, `[nx3opg] "Test: .sparkle-container"`).

---

## Not Verified

- Sponsored + Organic search-result card merging and split-span price deduplication on Amazon `/s` pages (blocked by Amazon `/checkpoint/continue` CAPTCHA).
- Offline simulation (`redacted_input` fix) and Flow compilation / rendering (`flow.png` / `flow.svg`).
- Attempt 2 replay behavior and decision-call count.

## Open Questions / Contradictions Found

1. **Lost-reply verification for `wait_for_text`:** Why did Core's lost-client-reply handler report `"the page shows it was done"` when `"results"` had 0 occurrences in the recovered view? `wait_for_text`'s post-condition check appears to treat any settled view (or non-error recovery) as satisfied without re-checking the `text` predicate.
2. **Client-side `wait_for_text` timeout:** Why did the extension client fail to answer `wait_for_text` within ~11.3s on both steps 0012 and 0018 instead of returning a clean `timeout` / `not_found` error?
3. **CAPTCHA / human-verification detection:** Neither Core's prompt guidance nor the Lab watcher halted the run when `/checkpoint/continue` + `"I am human"` appeared, leaving Haiku looping on stale handles. Should Core/domain surface anti-bot checkpoints explicitly (or guide the model to emit a blocker/pause rather than retrying)?
