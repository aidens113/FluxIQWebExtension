# Brief d3: two downstream test files red after the dev merge (t1114 phase B2)

Tier: worker. Downstream tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension` (branch has downstream dev merged in: t1120, t1122, t1123). Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ` is built and current; read only.

**Goal.** Make two test files pass, fixing at the cause. Decide first whether the test or the product is wrong: the product's current rules win (repository `AGENTS.md`: "No look action", the page reaches the model whole, the model never asks to look).
1. `domain/src/runtime/llm-evidence/tests/recovery-selector-hints.test.ts`: tests 57-64 fail with `web.recovery.navigate_in_scope was refused: {"ok":false,"code":"web.look.retired","message":"Use the current view. A navigation requires a destination."}`. The test calls `recovery.call("web.recovery.navigate_in_scope", {})` (lines ~192 and ~283) to see the page, which `harness-options/execute.ts:244` now refuses (a look). Rewrite those cases to get the page the way the product now gives it (the current view that arrives with the recovery's results, or a navigation with a real destination such as line 245 uses), keeping what each case proves about selector hints. Run: `cd domain && DOMAIN_TEST_BUILD_LABEL=b2-d3 node scripts/test-domain.mjs llm-evidence/tests/recovery-selector-hints`.
2. `packages/test-runner/src/attempt-lane/scripted-model/scripts/tests/current-page.test.ts`, test 2 "changes after the whole page are applied in order: lines gone, arrived and reworded" fails with `Cannot read properties of undefined (reading 'value')`. Trace why (likely a change in the page-diff shape from t1122 or Core), and fix the test or the scripted-model reader beside it. Build and run: `node scripts/build-cache/cli.mjs test-runner:build` (errors in `src/cli.ts` and `src/commands.ts` are t1109's held files; ignore them, the build still emits), then `cd packages/test-runner && node --test dist/attempt-lane/scripted-model/scripts/tests/current-page.test.js`.

**Owned:** those two test files, and in the test-runner only the scripted-model source the second test covers (`packages/test-runner/src/attempt-lane/scripted-model/scripts/**`).

**Must not touch:** any other `domain/src/**` file (a sweep owns them; name a product cause there in your report instead of fixing it), `packages/test-runner/src/{cli.ts,commands.ts}` and other t1109 held files, `apps/extension/src/background/connection/**`, Core, versions, baselines, git (never run mutating git), working docs other than your report.

**Rules:** file tools only for writes (no shell redirects, no `sed -i`). Both repositories are public: write no exploit steps or descriptions of past weaknesses. Never weaken an assertion to pass; never raise a timeout.

**Acceptance (quote each command and its output):** both runs above pass; `node scripts/structure-audit.mjs` -> passed.

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/phase-b2/d3-red-tests-after-merge.md`. End with the return contract.
