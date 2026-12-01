# Brief c4: narrow `fluxiq/automation` (t1114 phase B2)

Tier: worker. Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ`, package `packages/fluxiq` (paths under its `src/`). Downstream tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension`. The lead gave the go.

**Goal.** FluxNodes are the only way into Core's build and run engine. The structure audit stops a second caller in source, but the public entry `fluxiq/automation` (`framework/automation-service/public/index.ts`, via `export * from "../index.ts"`) still hands every host the `AutomationStudioService` class with its public `generateFlowBootstrapAdaptation` method (`framework/automation-service/service.ts:1378`). Close that in-process half.
- Hosts still construct the service (downstream `apps/product/src/hooks/seed-default-project.ts`, `apps/web`, `programs/_shared/runtime.ts`), and reach FluxNodes through it. So `fluxiq/automation` keeps exporting a constructible `AutomationStudioService`, but its public instance type has no engine entry. Suggested shape, in `public/index.ts` (a local export shadows the star export): import the class from `../service.ts`, `export type AutomationStudioService = Omit<Engine, "generateFlowBootstrapAdaptation" | ...>` and a value typed as a constructor returning that type. Keep any statics. Leave out every other method that starts or runs a build or run outside FluxNodes, if any remain; list what you removed and why.
- Core-internal code keeps importing the class from its internal path, unchanged. `fluxiq/automation-studio` (`programs/automation-studio/index.ts`) must not hand out the full class either; check and narrow it the same way if it does.
- Add a type-level test (in the `public/tests/` folder) that fails to compile, or fails, if the public type regains the engine method.
- Check every import of `fluxiq/automation` and `fluxiq/automation-studio` in Core (`apps/web`, `packages/*`) and downstream (`apps/`, `packages/`, `domain/src/`, `scripts/`). List any that break. Fix Core ones you own below; list downstream ones in the report without editing them (other workers own those files).

**Owned:** `framework/automation-service/public/**`, `programs/automation-studio/index.ts`, and their tests.

**Must not touch:** `service.ts` itself unless the narrowing cannot be done without it (then explain), `service/fluxnode/**`, `framework/environments/**`, `runtime/llm/**`, `programs/_shared/**`, package.json, downstream files, versions, baselines, git (never run mutating git), working docs other than your report.

**Context:** downstream `docs/working/fluxnode-only-plan/reports/phase-a.md` lines 305-318; Core `AGENTS.md` "Code Structure".

**Rules:** file tools only for writes (no shell redirects, no `sed -i`). Both repositories are public: write no exploit steps or descriptions of past weaknesses.

**Acceptance (quote each command and its output):**
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` in `packages/fluxiq` and in Core `apps/web` -> no errors from your change (others work in parallel; list unrelated errors, do not fix);
- `npx vitest run src/framework/automation-service/public` -> pass;
- `node scripts/structure-audit.mjs` at the Core root -> no new violation.

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/phase-b2/c4-public-barrel.md`: what the public type omits, every downstream import that changes. End with the return contract.
