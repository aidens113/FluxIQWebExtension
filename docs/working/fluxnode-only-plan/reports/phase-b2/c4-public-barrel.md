# c4: narrow `fluxiq/automation` (t1114 B2)

## Outcome
Done.

## What changed and why
- `packages/fluxiq/src/framework/automation-service/public/index.ts`: a local `AutomationStudioService` type and constructor value now shadow the star export. The type is `Engine & { readonly generateFlowBootstrapAdaptation: never }`, so the in-process build entry has no callable type for a host. Hosts still construct it (`new AutomationStudioService(options)`), the binders return the narrowed type (the `this` type of the intersection), and the type stays a subtype of the class, so Core functions that take the class still accept it. Also re-exports nothing else new.
- I first tried `Omit<Engine, ...>`; it dropped the private members, so `programs/_shared/runtime.ts`, `framework/index.ts` and others stopped accepting it. The intersection avoids that.
- Removed from the public type: only `generateFlowBootstrapAdaptation`. I checked every other method name that builds or runs (`createFlowBootstrapAdaptation`, `processFinalizedRecording`, `getFlowBootstrapGenerationRuntimeReadiness`, session/run readers): none starts a build or run in process; they record, read or process data. Not removed.
- Limit, stated plainly: this closes the type, not the runtime property (the class still has the method; Core-internal code imports the class from `service.ts`). The constructor value uses one `as unknown as` cast.
- `public/tests/service-entry.test.ts` (new): type-level `expectTypeOf(...).toBeNever()` for the method on the type and on a binder's return; it fails `tsc` if the method comes back. Plus a construct check.
- `fluxiq/automation-studio` (`programs/automation-studio/index.ts`) does not export the class; no change.

## Commands run and observed results
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` in `packages/fluxiq` (after the final edit) -> no errors in my files or from the type change. Unrelated errors from other workers' files: `environments/evidence/tests/model-projection.test.ts` (missing `AutomationStudioLlmEvidenceEntry`, `disposition`), `environments/register/tests/register-environment.test.ts(141)` (`disposition`), `fluxnode/runtime-view/tests/environment-scope-binding.test.ts` (acts typing). Not fixed.
- Same tsc in `apps/web` -> no output (clean).
- `npx vitest run src/framework/automation-service/public` -> 2 files, 4 tests passed (299s, machine loaded). Note vitest does not check types; the type test is enforced by tsc above.
- `node scripts/structure-audit.mjs` (Core root) -> my first `as never` cast failed the `as-never` rule; replaced with `as unknown as`. Final: 2 violations, both not mine: `programs/_shared/runtime.ts` import (line 27) and `environment-scope-binding.test.ts` statement-packing (line 51).

## Not verified
Downstream typecheck. Runtime still exposes the method (type-level closure only).

## Open questions or contradictions found
Downstream imports that break: none found by grep (no `generateFlowBootstrapAdaptation` use in downstream `apps/`, `domain/src`, `scripts`). Three downstream `packages/test-runner/src/run-scenario/browser-session/{core-identity,host-identity,server-adapter-identity}/tests/server-probe.test.ts` match the name; likely string or probe text, not a call; the owner should confirm. In Core, internal tests (`service/answer-first/**/tests`) match the name but typecheck clean.
