# Live Run Debug: `run-mxaj0fqu-b1340c5b` (`real-site/eldorado-osrs-mining`)

## What happened
- **Model & Budget:** `claude-haiku-5-5` (Anthropic), `$0.25` task ceiling, 4 attempts via extension chat.
- **Distance travelled:** Real Chrome extension (`dist/chrome`, `<all_urls>`) opened `https://www.eldorado.gg/` cleanly, navigated and clicked the Accounts menu (`0002` and `0004` both `web.action.succeeded`!), and Haiku located the exact target `"Old School RuneScape"` link (`handle: t527`, `osrs-accounts-for-sale`).
- **Prompt caching:** `22,141`–`23,914` tokens read from cache on every decision; ~11k uncached tokens were the live 20 KB page view.
- **Where it failed & why we stopped early:** Total spend `~$0.013` across 17 steps. Decisions `0005`, `0007`, `0012`, `0014`, and `0016` all failed with `llm.provider_output_invalid` (`response.decision.input.summary is not a key this object takes`). Cancelled live after 5 identical refusals.

## Model-visibility audit & root cause
On Anthropic native `tool_use` (`core_run_node`), Haiku repeatedly emitted:
```json
{
  "callId": "step.osrs.1",
  "input": {
    "node": "web.output.dom-click",
    "parameters": { "target": { "handle": "t527" } },
    "consequences": [],
    "summary": "Open the Old School RuneScape accounts section..."
  }
}
```
putting `summary` inside `input` instead of beside `callId` and `input`. Core's `automationStudioLlmDecisionFromToolCall` passed `input.summary` through unchanged (putting it two levels deep at `response.decision.input.summary`, out of reach of `automationStudioAnthropicReplyKeyUp`), and `core.decision_check` then replied with the DeepSeek JSON-envelope shape (`{ kind: "evidence_tool_decision", summary, decision: { oneOf: [...] } }`) instead of the Anthropic tool shape, leaving Haiku repeating the same placement 5 times.

## What changed next
- Updated Core `packages/fluxiq/src/runtime/llm/provider-task/decision-tools/decision-from-tool-call.ts` (`fluxiq 0.84.1`) to lift a misplaced string `summary` from `call.input.input` up to the wrapper's `summary` when the tool's own `input` schema expects an object without a `summary` field, and to parse a JSON-stringified object `input` when valid.
- Added unit tests in `packages/fluxiq/src/runtime/llm/provider-task/decision-tools/tests/decision-tools.test.ts`.
- Verifying Core tests, rebuilding `fluxiq`, committing/pushing Core `dev`, and relaunching `lab real-attempt` on `eldorado-osrs-mining.json` with `claude-haiku-5-5` and `$0.25` cap.
