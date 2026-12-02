# Brief: domain tests that still use removed Core exports, or count 20 web outputs

**Goal.** Make downstream `dev` green for t1114's merge.

**Worktree.** `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension`, branch `task/t1114-fluxnode-only`. Its Core worktree, `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ`, is read-only for you. Rebuild Core's libraries there first (`pnpm --filter @fluxiq/contracts --filter @fluxiq/sdk --filter fluxiq --filter @fluxiq/client-gateway-websocket --filter @fluxiq/ui-components build`); never touch mtimes.

**Context.** t1114 removed Core's candidate authoring, runtime patch and recovery exploration exports, so FluxNode runs are the only way into the engine. These domain test files still name those exports. The domain check's test-config pass gives 29 type errors in them:
- `output-nodes/tests/trial-close-handler`
- `runtime/failure/tests/codes`
- `runtime/llm-evidence/harness-options/tests/options`
- `runtime/llm-evidence/script-examples/tests/*`
- `runtime/llm-evidence/script-guidance/tests/guidance`
- `runtime/llm-evidence/target/tests/{equivalence,renamed-control}`
- `runtime/llm-evidence/tests/control-intent/tests/host`
- `runtime/llm-evidence/tests/repair-proposal`
- `runtime/llm-evidence/tests/tools`
- `src/tests/opaque-target-execution`

Separately, `domain/src/tests/domain.test.ts` and its safety cases expect 20 web outputs. The domain has had 21 since t1106 added `web.dom.extract_hierarchy`. They also expect `extract_hierarchy` missing from the safe-outputs list, and older frame parameters. One recorded list-extraction case fails as well.

**Do:**
- **Removed exports.** For each test that uses a removed export: if the behaviour it checks still exists, rewrite it against today's API (FluxNode runs; see `domain/src/tests/web-fluxnode/` for the shared fixture). If it only tested the removed path, delete that test and give the reason in the report.
- **Count tests.** Fix the count, safe-list and frame-parameter tests to assert the current domain: 21 outputs, `extract_hierarchy` classed as the product classes it.
- **List-extraction case.** Trace it to its cause before changing it.
- Never weaken an assertion or skip a test.

**Owned:** the test files named above and `domain/src/tests/{domain.test.ts,safety*}`.

**Must not touch:**
- `domain/src/runtime/llm-evidence/{harness-options/execute.ts,tools.ts}` and `.../tests/recovery-selector-hints.test.ts` (another worker has them);
- any product source;
- Core;
- git;
- working docs except your report.

Write files with the file tools only.

**Acceptance** (quote each command and its output):
- `pnpm --filter @fluxiq-web-extension/domain check` exits 0, with the test-config pass clean;
- `DOMAIN_TEST_BUILD_LABEL=t1114-w1 node domain/scripts/test-domain.mjs <every changed file>` shows `# fail 0` and no load failure;
- `node scripts/structure-audit.mjs` passes.

**Report** to `docs/working/fluxnode-only-plan/reports/phase-b3/w1-stale-domain-tests.md`. End with the return contract.
