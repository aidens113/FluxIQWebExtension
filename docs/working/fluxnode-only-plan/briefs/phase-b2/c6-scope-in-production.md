# Brief c6: environment scope checked in production (t1114 phase B2)

Tier: worker. Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ`, package `packages/fluxiq` (paths under its `src/`).

**Problem (from lane c2's report).** `programs/_shared/runtime.ts:411-421` binds the FluxNode scope port only when `options.fluxNodeEnvironments` is given, and `framework/index.ts:229` never gives it: `registerEnvironment` (`framework/environments/register/register-environment.ts:44`) puts a runtime bundle in `fluxiq.runtimeBundles` but keeps no record of the `Environment` itself. So in production no environment's `scope.start` or `environmentScopeAllows` is ever consulted at FluxNode start.

**Goal.**
1. Keep the registered `Environment` where the binding can find it by runtime (for example an optional `environment` on the runtime bundle in `runtime/automation-runtimes/`, set by `registerEnvironment`; choose the cut the code-structure rules allow), and have `framework/index.ts` pass `fluxNodeEnvironments` so the port is always bound in production.
2. Fail closed for every runtime a registered environment serves: unknown environment, a missing environment record, a throwing check, a refused start or a refused scope each refuse before anything starts (`runtime-view/environment-scope.ts` already words each cause).
3. The process's own domain (the registry's fallback view, a domain that registered no environment definition, which is how the web domain runs today) is not refused by this check: it has no environment scope rules to apply. Make that an explicit, commented branch, never an accident of an unbound port, and test it.
4. Tests through the real wiring (`new FluxIQ(...)` or `createGlobalProgramRuntime` with `registerEnvironment` and the made-up kiosk environment in `framework/environments/tests/made-up-environment.ts`; `framework/tests/kiosk-fluxnode-lane.ts` shows a lane): an allowed FluxNode starts, a refused start and a refused scope are refused with their causes, and a FluxNode on the fallback domain still starts.

**Owned:** `runtime/automation-runtimes/**`, `framework/environments/register/**`, `framework/index.ts` (the runtime options block only), `programs/_shared/runtime.ts`, `framework/automation-service/service/fluxnode/runtime-view/**`, and new test files for this.

**Must not touch:** other `service/fluxnode/**` files, `answer-first/**`, `runtime/llm/**`, `public/**`, `client-gateway/**` (t1119), versions, baselines, git (never run mutating git), working docs other than your report. Another worker adds phase C tests under `service/fluxnode/tests/` at the same time; do not edit theirs.

**Context:** Core `AGENTS.md` "Code Structure"; `docs/working/fluxnode-only-plan/reports/phase-b2/c2-runtime-wiring.md` (downstream tree).

**Rules:** file tools only for writes (no shell redirects, no `sed -i`). Both repositories are public: write no exploit steps or descriptions of past weaknesses.

**Acceptance (quote each command and its output):**
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` in `packages/fluxiq` -> no errors in your files;
- `npx vitest run src/runtime/automation-runtimes src/framework/environments src/framework/automation-service/service/fluxnode/runtime-view src/programs/_shared src/framework/tests` -> all pass;
- `node scripts/structure-audit.mjs` at the Core root -> passed.

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/phase-b2/c6-scope-in-production.md`. End with the return contract.
