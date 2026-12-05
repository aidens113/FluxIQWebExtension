# Live Run Debug: `run-mxai4kf7-bae344c5` (`real-site/eldorado-osrs-mining`)

## What happened
- **Model & Budget:** `claude-haiku-5-5` (Anthropic), `$0.25` task ceiling, 4 attempts via extension chat.
- **Outcome:** Failed during initial browser navigation before any chat message or model call (`0` steps, `0` model calls, `$0.00` spent).
- **Observed error:** `page.goto: net::ERR_NAME_NOT_RESOLVED at https://www.eldorado.gg/`.
- **Evidence folder:** `test-runs/attempts/run-mxai4kf7-bae344c5`.

## Root cause
Commit `708f68c1e` updated `launchGuardedPersistentContext` to forward `policy.publicWeb` to `networkContainmentArgs`, but `openChromeChatSession` launches Chromium through `run-scenario/browser-session/launch-browser.ts` (`launchBrowser`) instead of `launchGuardedPersistentContext`, and `launchBrowser` still called `networkContainmentArgs(...)` without `{ publicWeb }`.

## What changed next
- Updated `packages/test-runner/src/run-scenario/browser-session/launch-browser.ts` to accept `options?: { publicWeb?: boolean }` and forward it to `networkContainmentArgs(...)`.
- Updated `packages/test-runner/src/extension-chat-check/open-chrome-session.ts` to pass `{ publicWeb: true }` from `input.policy.publicWeb` into `launchBrowser(...)`.
- Rebuilding `test-runner`, committing, and relaunching `lab real-attempt` on `eldorado-osrs-mining.json` with `claude-haiku-5-5` and `$0.25` cap.
