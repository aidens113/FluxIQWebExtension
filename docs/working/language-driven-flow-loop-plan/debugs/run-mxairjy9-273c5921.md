# Live Run Debug: `run-mxairjy9-273c5921` (`real-site/eldorado-osrs-mining`)

## What happened
- **Model & Budget:** `claude-haiku-5-5` (Anthropic), `$0.25` task ceiling, 4 attempts via extension chat.
- **Distance travelled:** Isolated Core booted, Chrome opened `https://www.eldorado.gg/` with the extension side-panel chat, `0001-chat` parsed `flow.createHere` (`$0.000645`), and the FluxNode exploration started cleanly!
- **Prompt caching verified on web:** Call 3 (`0003-decide`) wrote `21,238` cached input tokens (`$0.002774`); call 5 (`0005-decide`) read `21,238` cached input tokens (`0` cache writes, `$0.000431`!). Subsequent decisions cost `$0.0004–$0.0006` each.
- **Where it failed & why we stopped early:** Total spend `$0.0059` across 15 steps. Step `0002` (`initial.core.run_node` -> `web.output.browser-navigate` to `https://www.eldorado.gg/`) and every subsequent navigate retry (`0006`, `0008`, `0010`, `0015`) failed with `web.action.rejected.not_permitted_here` and detail `{ reason: "start_location_not_reached", startLocation: "https://www.eldorado.gg/" }`. Cancelled live after observing 4 identical refusals and loop steer `no_progress x3`.

## Model-visibility audit & root causes
1. **Wrong extension manifest loaded on real-site runs (`packages/test-runner/src/attempt-lane/live/attempt/session.ts:86`):** `openLiveAttemptSession` passed `paths.extensionPath` (`apps/extension/dist/e2e-chromium`), whose `manifest.e2e.json` intentionally restricts `host_permissions` and `content_scripts` to `http://127.0.0.1/*` and `http://localhost/*`. On `https://www.eldorado.gg/`, Chrome denied every `capture_snapshot` and `navigate` call with `BROWSER_PERMISSION_DENIED` (`not_permitted_here`).
2. **Navigate failure detail masked as `start_location_not_reached` (`domain/src/runtime/llm-evidence/node-run/run.ts:386`):** When `web.output.browser-navigate` itself failed from an unreadable initial tab (`!current`), `run.ts` discarded `refused.detail` (`page_not_scriptable`) and replaced it with `webStartLocationRefusal(startLocation)`, telling Haiku it hadn't reached `https://www.eldorado.gg/` yet and trapping it in a retry loop of the same failing navigation.
3. **Model tool-call formatting (`0003-decide`, `0012-decide`):** Haiku twice emitted a malformed `core_run_node` tool call (`input` serialized as JSON string on step 3; `summary` nested inside `input` on step 12). Core's `core.decision_check` caught both and Haiku corrected itself on the very next call while preserving the `21,238`-token prompt cache.

## What changed next
- Updated `openLiveAttemptSession` (`session.ts`) so `input.realSiteUrl` loads `apps/extension/dist/chrome` (which has `<all_urls>` host permissions and content scripts, built by the Lab prelude alongside `e2e-chromium`).
- Updated `domain/src/runtime/llm-evidence/node-run/run.ts:386` so when `webMovesThePage(node)` fails with `!current`, it preserves `refused.detail` instead of overwriting it with `start_location_not_reached`.
- Added unit coverage in `domain/src/runtime/llm-evidence/node-run/tests/start-location.test.ts`.
- Verifying tests + typecheck, committing, and relaunching `lab real-attempt` on `eldorado-osrs-mining.json` with `claude-haiku-5-5` and `$0.25` cap.
