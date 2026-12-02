# D3: downstream one-door rule

## Outcome
Done for the owned work. Domain uses outside `client/` are listed, not fixed (they are test code that must be rewritten to run FluxNodes).

## What changed and why
- `scripts/structure-audit/rules/restricted-references.mjs` and `rules/tests/restricted-references.test.mjs`: copied byte for byte from Core (adds `tests: false`).
- `scripts/structure-audit/config.mjs`: new restrictedReferences entry "Core engine entry". Names: generateFlowBootstrapAdaptation, runRuntimeSession, startRuntimeSession. Strings: the 14 endpoint names as regex literals (same form as Core, so the config names none as a string). `allow: []`, `tests: false`.
- `packages/test-contracts/src/evaluation.ts` (doc comment) and `tests/evaluation-contracts.test.mjs`: example route `run-runtime-session` replaced by the live `get-runtime-build-identity`; the contract (any `/api/...` route accepted) is unchanged.

## Commands run and observed results
- `node scripts/check/core-mirror.mjs` -> "1 mirror set(s) match FluxIQ Core ... structure-audit (88 files)".
- `node --test scripts/structure-audit/rules/tests/restricted-references.test.mjs` -> 17 pass, 0 fail.
- test-contracts: `pnpm test` refuses (Core's build cache is stale in the sibling tree, not my doing). Ran `node --test tests/*.test.mjs src/tests/*.test.mjs` directly -> 184 pass, 0 fail.
- `node scripts/structure-audit.mjs` -> 12 violations total; 5 are engine-entry (restricted-references), all in test-runner files being edited by others:
  - packages/test-runner/src/demo-workspace/panel-run.ts:121 (run-runtime-session route)
  - packages/test-runner/src/existing-fluxiq-control.ts:315 (cancel-runtime-session)
  - packages/test-runner/src/ui-e2e/assertions/runtime-debug.ts:32 (run-runtime-session route)
  - packages/test-runner/src/ui-e2e/topology.ts:31 (generate-flow-bootstrap-adaptation) and :37 (run-runtime-session)
  The other 7 are not mine: 3 docs-links in b12 report, 2 failure-as-empty and 1 naming in test-runner demo-workspace, 1 imports in test-runner commands.ts. No baseline entries added.

## Not verified
- The rule reads no test code (`tests: false`), so these still name removed endpoints/methods and are invisible to the audit (will fail tsc or at runtime instead). Domain files outside `client/` (all test code or test support; owner must rewrite to run FluxNodes):
  - domain/src/io/tests/gateway-output-dispatcher-definition.test.ts
  - domain/src/io/tests/gateway-output-dispatcher-durable-reconcile.test.ts
  - domain/src/io/tests/required-context.ts
  - domain/src/runtime/tests/carried-row-service-repair.test.ts
  - domain/src/runtime/tests/carried-service-repair.test.ts
  - domain/src/runtime/tests/paging-progress/tests/playback.test.ts
  No non-test domain source outside client/ names them.
- Other test-only holders, not owned: apps/extension e2e cancel-run/cancel-build specs, apps/extension src tests (no-legacy-run-endpoints, core-api), test-runner server-probe/readiness/existing-fluxiq-control tests, scripts/lab/live-guards/tests/recorded-failures.mjs.
- Domain tests were not edited or run.

## Open questions
- `apps/extension/src/tests/no-legacy-run-endpoints.test.ts` presumably names the endpoints deliberately (asserting absence); fine under `tests: false`.
