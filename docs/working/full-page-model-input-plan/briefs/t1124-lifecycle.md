# Brief: wire the build-state lifecycle into Core's service

**Goal.** t1124 gave Core's domain build state lifecycle methods. None are called yet:
- `startBuild({ projectId, flowId, buildId })` retires every build of the Flow this host is not running;
- `endBuild(...)` removes a build's values and keeps the Flow's own;
- `close()` closes the store's kept SQLite connection.

Until they are called, ended builds' state stays on disk. Wire them in. The branch now holds t1114, which owns these files and has merged.

**Trees.** Core `C:/Users/osrs_/FluxStuff/fxwork/t1124/!FluxIQ`, downstream `C:/Users/osrs_/FluxStuff/fxwork/t1124/!FluxIQWebExtension`, branch `task/t1124-build-state`. Read the "change the lead needs to make" part of `docs/working/full-page-model-input-plan/reports/t1124-build-state.md` (downstream).

**Do:**
1. **Every Flow build.** In Core `packages/fluxiq/src/framework/automation-service/service.ts`, `generateFlowBootstrapAdaptationInternal`:
   - right after the build id is minted, inside `withBootstrapGenerationLock`, call `await this.domainBuildState.startBuild({ projectId, flowId, buildId })`;
   - wrap the rest of the locked body in `try { ... } finally { await this.domainBuildState.endBuild({ projectId, flowId, buildId }); }`.

   The line numbers in the report predate t1114, so find the places by name.
2. **Recovery exploration.** If `runAutomationStudioRecoveryExploration` (`runtime/adaptation/recovery/annotation/exploration.ts`) still exists and runs in production after t1114, pass the store in and call `endBuild({ projectId, flowId, buildId: runId })` in a `finally`. If t1114 removed it or it is never called, say so and skip it.
3. **Closing.** When the service closes, call `await this.domainBuildState.close()` beside the other stores it closes.
4. **Tests.**
   - A build's values are gone after the build ends, whether it ended normally or threw.
   - A new build of a Flow retires an older build left by a stopped host.
   - The Flow's own values survive.
   - Closing the service closes the store.

   Put them beside the service's existing build tests, using the real store over a temporary root.

**Owned:** `service.ts`, `exploration.ts` (if it is live), and the tests beside them.

**Must not touch:** anything else, git, working docs except your report. Write files with the file tools only; never touch mtimes.

**Acceptance** (quote each command and its output):
- the new tests;
- `vitest run src/runtime/flow-authoring/domain-build-state src/framework/automation-service/service` in both groups (`FLUXIQ_TEST_GROUP=parallel` and `real-sql`);
- `pnpm --filter fluxiq check`;
- `node scripts/structure-audit.mjs` in Core.

**Report** to `docs/working/full-page-model-input-plan/reports/t1124-lifecycle.md` (downstream). End with the return contract.
