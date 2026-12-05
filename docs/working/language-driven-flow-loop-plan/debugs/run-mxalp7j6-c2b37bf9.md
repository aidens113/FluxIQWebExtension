# Live Run Debug: `run-mxalp7j6-c2b37bf9` (`real-site/eldorado-osrs-mining`)

## What happened
- **Model & Budget:** `claude-haiku-5-5` (Anthropic), `$0.25` task ceiling, 4 attempts via extension chat. Total spend: `$0.24598` (0 builds over ceiling; all 3 continuations held `held: true, refused: []`).
- **What worked:**
  - Attempt 1 built the 10-page Flow, tested 20 replay steps live across 10 pages, and our fixed judge (`0084`) succeeded via `core_check_answer`, catching that Exploration Haiku had set `limit: 10` (10 rows instead of 10 pages).
  - Our 20s replay snapshot timeout fix worked 100%: Attempts 2, 3, and 4 all replayed cleanly through `browser-navigate`, `dom-hover`, `dom-click` (Accounts), `dom-click` (OSRS Accounts), `dom-type` (`"mining"`), `builtin.control.merge`, and `builtin.control.repeat` with 0 model calls.
- **Where it failed:**
  1. **Primary blocker — EVERY saved-Flow replay of `web.output.dom-extract_list` failed in `0 ms` with `capture.not_authorized`:**
     - `runtime_action_summaries` showed `error_summary: "capture.not_authorized"` on `web.output.dom-extract_list` (`send.extract_list`, `ms: 0`) across Attempts 2, 3, and 4.
     - Root cause: `packages/fluxiq/src/framework/automation-service/service/answer-first/flow-run/flow-run.ts:187` invoked `runAutomationStudioDetachedCandidate` without entering `runWithAutomationStudioEvidenceBuildScope({ projectId, flowId, buildId })`. Because the outer chat attempt runs under activity scope `kind: "build"`, `automationStudioActivityRunScope()` returned `undefined`, `automationStudioEvidenceBuildScope()` returned `undefined`, and `web.output.dom-extract_list` is a non-lasting read (no `commandContext`), so Core's `datasetCaptures.owner()` returned `undefined` and `ClientGatewayDatasetCaptureHandler.issue()` threw `capture.not_authorized` before sending the command.
  2. **Secondary cost waste — `0082-judge` wrapped its valid JSON verdict in a ```` ```json ... ``` ```` fence (`$0.052` wasted):**
     - `0082` returned a complete valid JSON `diagnosis` wrapped in ```` ```json\n{...}\n``` ````. Because `messages.ts` checked `trimmedText.startsWith("{")`, it missed the fence and spent `$0.052` retrying (`0084` succeeded), leaving Attempt 1 only `$0.044` to repair `limit: 10`.
  3. **Minor column-label polish:** `domain/src/runtime/llm-evidence/structure/stored-label.ts` stripped only ` url`, leaving `... > img.rounded src` and `alt` unshortened in `answer-turn.json` headers.

## What changed next
- **Core (`fluxiq 0.84.3`):**
  - Wrap `runAutomationStudioDetachedCandidate` in `flow-run.ts:187` with `runWithAutomationStudioEvidenceBuildScope({ projectId: input.projectId, flowId: input.flowId, buildId: `${runId}.flow-run` }, ...)`, with a unit test in `flow-run/tests/run-session.test.ts`.
  - Unwrap optional markdown ```` ```json ... ``` ```` fences in `messages.ts` for `acceptJsonTextFallback`, with a unit test in `native-decision.test.ts`.
- **WebExt:** Extend `LINK_SUFFIX` in `domain/src/runtime/llm-evidence/structure/stored-label.ts` to strip trailing attribute suffixes (`url`, `src`, `alt`, etc.) before `webLlmGeneratedLabel`.
- Rebuild Core + WebExt, commit/push, and relaunch `lab real-attempt` on `eldorado-osrs-mining.json` (`claude-haiku-5-5`, `$0.25` cap).
