# d3: red tests after the dev merge (t1114 phase B2)

## Outcome
Partial. The test-runner file is green (6/6). The domain file went from 2 pass / 9 fail to 10 pass / 1 fail. The one left is a product defect outside my owned paths.

## What changed and why
1. `domain/src/runtime/llm-evidence/tests/recovery-selector-hints.test.ts`
   - The look refusal: `navigate_in_scope` with `{}` is refused unless it is Core's opening call (id `initial.<toolId>`, `execute.ts:244`). The `exploration` helper gains `opening()`, which makes that call, and the two sites that called with `{}` use it. Each case still proves what it did before.
   - `detect_repeating_structure` and `describe_element` are retired (`harness-options/tests/options.test.ts` pins it). The structure-detection test now asserts they are neither offered nor dispatchable, and that an unkept packet gives `evidence_unrecognized`. The description test now covers a handle printed by the recovery's current view, and an edited view not being kept.
   - "this build was shown nothing" asserted on the same runtime that had been shown the page by the opening call. It now asks a fresh runtime, which is what the sentence says.
2. `packages/test-runner/src/attempt-lane/scripted-model/scripts/tests/current-page.test.ts`, test 2. Core's `automationStudioLlmPageChannelProjection` is now a deprecated compatibility projection (`view-channel/projection.ts`): every view is delivered whole as `core.current_view`, with no `core.page_window`, no changes and no parts. That matches AGENTS.md ("the model gets the entire page"). The test asserted the retired window shape. It now asserts that no window and no `changes` are sent, that a current view is, and that `currentPageOf` reads the second view. The reader (`evidence.ts`) is unchanged: its window and change handling still serve older requests, covered by tests 3 to 6.

## Commands run and observed results
- `cd domain && DOMAIN_TEST_BUILD_LABEL=b2-d3 node scripts/test-domain.mjs llm-evidence/tests/recovery-selector-hints` -> `ok` for 1-3 and 5-11, `not ok 4`; pass 10, fail 1.
- `node scripts/build-cache/cli.mjs test-runner:build` -> only the t1109 `src/cli.ts` and `src/commands.ts` errors; dist emitted.
- `cd packages/test-runner && node --test dist/attempt-lane/scripted-model/scripts/tests/current-page.test.js` -> pass 6, fail 0.
- `node scripts/structure-audit.mjs` -> `structure-audit: passed (243 warning(s), 524 baselined).`

## Not verified
Test 4 is red and I did not fix it.

## Open questions or contradictions found
**Product cause for the remaining red test** (test 4, "an exploration of more than twenty-four pages never evicts the failure page..."). After 25 navigations only the newest 12 explored pages still resolve (positions 13 to 24); positions 1 to 12 give `evidence_unrecognized`. Each recovery navigation retains two packets in `tools.ts` `toolPackets` (bound `RETAINED_SHOWN_PACKETS = 24`): once under the raw binding's page key (`execute.ts` `shown` -> `retainSelectors(binding)`), and once under the key of the projected result the model read (`execute.ts` `publication` -> `retainSelectors(binding, evidence)`). The two texts differ (the projected view carries the `SOURCE "view.<hash>"` line added in 4eab11a3a), so a page uses two of the 24 slots and the window holds 12 pages. The failure window is unaffected. The test is right and I left its assertions as they were. A fix belongs in `execute.ts` or `tools.ts`: retain only the key the model was shown, or count pages and not packets. I did not edit those files, per the brief.
