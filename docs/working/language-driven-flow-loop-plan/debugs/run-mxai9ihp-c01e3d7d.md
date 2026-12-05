# Live Run Debug: `run-mxai9ihp-c01e3d7d` (`real-site/eldorado-osrs-mining`)

## What happened
- **Model & Budget:** `claude-haiku-5-5` (Anthropic), `$0.25` task ceiling, 4 attempts via extension chat.
- **Distance travelled:** Isolated Core booted cleanly, Chrome opened `https://www.eldorado.gg/` with the extension side-panel chat, attempt 1 typed the instruction into the chat, and `0001-chat` (`panel_command`) succeeded in `2.6 s` (`$0.000628`, 4,236 input / 197 output tokens, 4,232 cache-write tokens) returning `{"intent":"task","do":"flow.createHere","with":{"instruction":"..."},"acts":[],"process":{"where":[{"field":"mining level","greaterThan":30}],"limit":null}}`.
- **Where it stopped:** No FluxNode run started (`0` explore calls, `1` total step, `$0.000628` total spent). Turn 3 in the isolated project's `conversation_turns` recorded:
  > `"I stopped because the environment this project works in does not say what it runs on, so there is nothing to run it in. Nothing was changed."`
  The Lab watcher waited in `followAttempt` (`no attempt yet | 1 steps`) and was cancelled by the supervising agent at ~3 minutes once the SQLite turn revealed the immediate refusal.

## Root cause
Core's chat-to-FluxNode bridge (`packages/fluxiq/src/runtime/conversations/fluxnodes/environments.ts`) resolves a project's runtime via `fluxiq.runtimeBundles.forDomain(project.domainId ?? null).runtime`, and refuses (`run-request.ts:67`) when `runtime` is `undefined`.
`domain/src/runtime/service.ts` (`registerWebAutomationRuntime`, called by `registerFluxIQHost`) populated `fluxiq.runtimeBundles.fallback`'s `evidence`, `host`, and `nodes`, but never assigned `fluxiq.runtimeBundles.fallback.runtime = WEB_AUTOMATION_DOMAIN_ID` (`"web-automation"`). As a result, every real chat-initiated FluxNode build in the web panel/extension stopped immediately on turn 3 with no runtime!

## What changed next
- Set `fluxiq.runtimeBundles.fallback.runtime = WEB_AUTOMATION_DOMAIN_ID` inside `registerWebAutomationRuntime` (`domain/src/runtime/service.ts`).
- Added an assertion in `domain/src/tests/domain.test.ts` verifying `fluxiq.runtimeBundles.forDomain(WEB_AUTOMATION_DOMAIN_ID).runtime === WEB_AUTOMATION_DOMAIN_ID` and `forRuntime(WEB_AUTOMATION_DOMAIN_ID) === fallback`.
- Verifying `domain.test.ts`, `ten-scenario-offline-proof.test.ts`, and `registration.test.ts`, committing, rebuilding `domain` + `domain:host-build`, and relaunching `lab real-attempt` on `eldorado-osrs-mining.json` with `claude-haiku-5-5` and `$0.25` cap.
