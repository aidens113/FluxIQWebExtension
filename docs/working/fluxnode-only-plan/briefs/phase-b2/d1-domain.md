# Brief d1: domain build and the domain tests that named removed doors (t1114 phase B2)

Tier: worker. Downstream tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension`; Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ` (built and current; read it, do not edit it).

**Goal.**
1. `node scripts/build-cache/cli.mjs domain:build` fails: Core's `fluxiq/automation` no longer exports `AutomationStudioRuntimeTargetOverrideEvidenceValidation` and `AutomationStudioRuntimeTargetOverrideFailedAction`, used in `domain/src/runtime/llm-evidence/{runtime-contract/runtime.ts,target/override.ts,target/equivalence.ts}` (and `tests/recovery-selector-hints.test.ts`). Find in Core what replaced them (or whether the feature they typed was removed with the runtime session) and make the domain use that. If the domain code they type is now dead, remove it with its proof. Never re-add a type to Core.
2. Rewrite these test files, which call removed Core endpoints or methods (`generateFlowBootstrapAdaptation`, `runRuntimeSession`, the removed run endpoints), to run FluxNodes through Core's FluxNode service (`service.fluxNodes`, `createFluxNodeService`; see Core `packages/fluxiq/src/framework/automation-service/service/fluxnode/index.ts` and its tests for usage), keeping what each one proves:
   - `domain/src/io/tests/gateway-output-dispatcher-definition.test.ts`
   - `domain/src/io/tests/gateway-output-dispatcher-durable-reconcile.test.ts`
   - `domain/src/io/tests/required-context.ts` (test support)
   - `domain/src/runtime/tests/carried-row-service-repair.test.ts`
   - `domain/src/runtime/tests/carried-service-repair.test.ts`
   - `domain/src/runtime/tests/paging-progress/tests/playback.test.ts`
   If a test proves something that no longer exists, delete only that case and say why.
   Another worker is narrowing `fluxiq/automation` so `AutomationStudioService`'s public type loses `generateFlowBootstrapAdaptation`; never call it.

**Owned:** the eight files above.

**Must not touch:** every other file under `domain/src/**` (a separate sweep owns them; report failures there, do not fix them), Core, versions, baselines, git (never run mutating git), working docs other than your report.

**Context:** repository-layout `docs/architecture/repository-layout.md` "Test Build Labels" (lines 755-785).

**Rules:** file tools only for writes (no shell redirects, no `sed -i`). Both repositories are public: write no exploit steps or descriptions of past weaknesses. Never raise a timeout.

**Acceptance (quote each command and its output):**
- `node scripts/build-cache/cli.mjs domain:build` -> exit 0;
- `cd domain && DOMAIN_TEST_BUILD_LABEL=b2-d1 node scripts/test-domain.mjs runtime/llm-evidence io/tests runtime/tests/carried runtime/tests/paging-progress` -> your files pass; list any failure in files you do not own with its first error line;
- `pnpm --filter @fluxiq-web-extension/domain check` -> exit 0, or the remaining errors listed by file (none in your files);
- `node scripts/structure-audit.mjs` -> no violation in your files.

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/phase-b2/d1-domain.md`. End with the return contract.
