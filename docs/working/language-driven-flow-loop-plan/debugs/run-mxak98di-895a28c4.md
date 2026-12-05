# Live Run Debug: `run-mxak98di-895a28c4` (`real-site/eldorado-osrs-mining`)

## What happened
- **Model & Budget:** `claude-haiku-5-5` (Anthropic), `$0.25` task ceiling, 4 attempts via extension chat.
- **Major milestone proven live:**
  - `dataset_captures` worked end-to-end across Chrome's background router and Core WebSocket (`web.hierarchy.v1`: 24 records, 324,464 bytes, 24 chunks, `state: complete`; `web.records.v1`: 24 records, 27,980 bytes, 24 chunks, `state: complete`, `issues: []`).
  - Haiku navigated `eldorado.gg` -> Accounts -> OSRS Accounts -> searched `"mining"` -> hit our new `invalid_input` refusal once (no more misleading `target_unobserved`!) -> ran `web.dom.extract_list` (`web.inspect.succeeded`!) -> called `core.set_result_processing` (`result_processing.set`) -> completed (`kind=complete`, saved a 5-node Flow).
  - Attempt 2 immediately began replaying the saved Flow with `0` model calls (`browser-navigate` + first `dom-click` succeeded).
- **Where it failed & why we stopped early:**
  1. Attempt 1's cost jumped 10x from `$0.004`/call to `$0.041`/call on steps `0021`, `0023`, `0025`, `0027` (`$0.163` in 4 calls!), pushing Attempt 1 to `$0.193` so Haiku ran out of budget before adding the `mining > 30` filter and 10-page pagination (`budget_out`).
  2. Attempt 2's replay failed on step 3 (`0031-flow-web.output.dom-click`) with `executor.fault.transient_text`: the click itself succeeded in `548 ms`, then `host.after` called `send.capture_snapshot` which timed out (`13,035 ms`). Stopped the run immediately before Attempt 2 could burn more API calls re-exploring.

## Model-visibility audit & root causes
1. **Core `core.current_view` duplication on `core.recall_result` (`70 KB -> 140 KB` uncached every call!):**
   - `0017` had `core.current_view = 70.2 KB` (`group=top` 41.8 KB + `group=holder:read` 28.3 KB for `step.read.3`).
   - On `0020`, Haiku called `core.recall_result("step.read.3")`, and Core appended a full `70.1 KB` duplicate copy under `group=tool:core.recall_result:restored` EVEN THOUGH `step.read.3` was already live in `core.current_view`. That doubled `core.current_view` to `140.4 KB` (`74,908` uncached tokens!) on every remaining call (`0021`, `0023`, `0025`, `0027`), burning `$0.163` in 4 calls.
2. **WebExt 100-character Tailwind DOM selector column names (`28 KB` preview bloat!):**
   - `domain/src/runtime/llm-evidence/structure/generated-label.ts` had `CLASS_PATH` requiring the very first segment to have a `.class` or `:pseudo`, so custom-element paths like `eld-card > a.bg-base-1.block.cursor-pointer > section.flex.flex-col.h-40 > ... > div.offer-title` failed `CLASS_PATH.test(path)` immediately. Even without that, Tailwind utility classes rarely carry digits, so they missed `GENERATED_TOKEN`.
   - Every column got a 100-character Tailwind CSS path key repeated across all 24 rows (`28 KB` in `preview.values`), forcing Haiku to copy 100-char Tailwind keys in `core.set_result_processing` and polluting answer headers.
3. **WebExt replay `host.after` snapshot timeout (`HOST_STATE_COMMAND_TIMEOUT_MS = 5_000`):**
   - `domain/src/runtime/host-runtime.ts:163` still hardcoded `5_000 ms` (stale copy of Core's old timeout; Core's default is `20_000 ms` and exploration's `capture.ts:566` leaves whole-tab looks unbounded by 5s). On `eldorado.gg`, clicking OSRS Accounts loads a heavy SPA, so `host.after`'s `capture_snapshot` timed out during replay even though the click succeeded in 548 ms.

## What changed next
- **WebExt:** Updated `domain/src/runtime/llm-evidence/structure/generated-label.ts` so `CLASS_PATH` accepts bare root tags (e.g., `eld-card > ...`) and treats multi-segment child selector paths with CSS classes as generated paths (producing clean short names `url`, `link_text`, `image_src`, `price` via `webLlmReadableColumnNames`). Added regression test in `column-names.test.ts`.
- **WebExt:** Raised `HOST_STATE_COMMAND_TIMEOUT_MS` in `domain/src/runtime/host-runtime.ts` from `5_000` to `20_000` to match Core's default action timeout, updating `bounds-register.json` and host-runtime unit tests.
- **Core (alerting user before editing):** Updating `packages/fluxiq/src/runtime/llm/decision-context/current-view.ts` so `core.recall_result`'s `restored` group does not duplicate top-level or held members whose exact `callId` is already live in `core.current_view`.
