# t1124 lifecycle wiring: report

## Outcome
Partial. The wiring and tests are done and pass. The brief's real-sql acceptance command crashed its worker twice (unrelated tests in the `service` directory), so that exact command has no pass result.

## What changed and why
Core `packages/fluxiq/src/framework/automation-service/service.ts`:
- `generateFlowBootstrapAdaptationInternal`: right after `buildId` is minted, inside `withBootstrapGenerationLock`, `await this.domainBuildState.startBuild({ projectId, flowId, buildId })`; the rest of the locked body (the `creation.run` call) is in `try { ... } finally { await this.domainBuildState.endBuild({ projectId, flowId, buildId }); }`.
- `close()`: `() => this.domainBuildState.close()` added to the list of closers.
- `runAutomationStudioRecoveryExploration`: no longer exists anywhere under `packages/` after t1114 (grep finds no match), so item 2 is skipped.

New test `packages/fluxiq/src/framework/automation-service/tests/service-bootstrap/tests/build-state-lifecycle.test.ts` (real store over a temp root, real service builds with a mock provider; a spy writes a build value and a Flow value inside `startBuild`):
- build values gone after a build that ends on an unusable answer; Flow's own value survives;
- gone after a build whose provider throws;
- a new build retires a build left by a stopped host (written through another service over the same root);
- closing the service calls the store's `close` once.
Mutation check: with the `endBuild` line commented out, 2 of 4 tests failed; restored afterwards.

## Commands run and observed results
- `FLUXIQ_TEST_GROUP=real-sql npx vitest run .../build-state-lifecycle.test.ts` -> 4 passed.
- `FLUXIQ_TEST_GROUP=parallel npx vitest run src/runtime/flow-authoring/domain-build-state src/framework/automation-service/service` -> Test Files 269 passed, Tests 1713 passed.
- `FLUXIQ_TEST_GROUP=real-sql npx vitest run src/runtime/flow-authoring/domain-build-state src/framework/automation-service/service` -> "Worker exited unexpectedly" (tinypool), twice (once also with `--no-file-parallelism`, no output lines matched).
- `FLUXIQ_TEST_GROUP=real-sql npx vitest run --no-file-parallelism src/runtime/flow-authoring/domain-build-state src/framework/automation-service/tests/service-bootstrap` -> 6 files, 36 tests passed (includes the 4 new and the domain-build-state store tests).
- `pnpm --filter fluxiq check` -> tsc ran with no errors printed (build-cache step line, no failure).
- `node scripts/structure-audit.mjs` -> "structure-audit: passed (445 warning(s), 1325 baselined)", 17 baseline entries can be lowered (not mine to record).

## Not verified
- The exact real-sql acceptance command over `src/framework/automation-service/service` (worker crash; cause not diagnosed, possibly memory with the whole directory in one worker).
- A successful (non-throwing, non-unusable) build ending: no existing test drives a build to a real success; the finally covers it by construction.

## Open questions
- Two Core hosts on one root: noted in the t1124-build-state report; unchanged.
