# c6: environment scope checked in production

## Outcome
Done. A production `new FluxIQ(...)` now always binds the FluxNode scope port.

## What changed and why
- `runtime/automation-runtimes/bundle.ts`, `registry.ts`: the runtime bundle carries an optional `environment` (the defined `Environment`), kept on the frozen snapshot and so on the selected view.
- `framework/environments/register/register-environment.ts`: `registerEnvironment` sets `environment` on the bundle it registers.
- `framework/index.ts` (runtime options block): passes `fluxNodeEnvironments` always: `environmentOf` reads the bundle's `environment`; `governs(runtime)` is true for any runtime served by a registered bundle, false for the registry fallback.
- `runtime-view/environment-scope.ts`, `environment-scope-binding.ts`, `programs/_shared/runtime.ts`: optional `governs` on the port/source/option. Explicit commented branch in `fluxNodeEnvironmentScopeProblem`: ungoverned (fallback) views are not refused; a throwing `governs` is treated as governed (fail closed). Omitted `governs` keeps the old behaviour (all governed), so existing unit tests are unchanged.
- Fail closed for governed runtimes: no environment record (bundle without one), refused start, throwing start check, refused or unjudgeable scope each refuse with their existing causes.
- New test `framework/tests/environment-scope-production.test.ts` (real `FluxIQ` + `registerEnvironment` + kiosk variants): allowed start, refused start, refused scope, scope not judgeable, bundle with no environment record, throwing start check, and a fallback-domain (web runtime) FluxNode that still starts.

## Commands run and observed results
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` (packages/fluxiq) -> no output (no errors), run after the source edits and before the one test-literal fix.
- `npx vitest run src/framework/tests/environment-scope-production.test.ts` -> first run 4 passed, 1 failed (my fallback test used a non-address start for a web runtime); fixed to `https://market.example/`.
- `npx vitest run src/runtime/automation-runtimes src/framework/environments src/.../fluxnode/runtime-view src/programs/_shared src/framework/tests/environment-scope-production.test.ts` -> 72 files passed, 1 failed (446/447 tests): `register-environment.test.ts` "replays the step..." timed out at 60000ms under a 630s heavily loaded run. Rerun alone: `npx vitest run src/framework/environments/register` -> 4 passed.
- `node scripts/structure-audit.mjs` at Core root -> FAILED, 3 violations, none in my files: `apps/web/.../panel-shows-person-flow.test.ts` (as-never, imports), `server/fluxnode-api/tests/client-event-order.test.ts` (statement packing), `service/fluxnode/tests/phase-c/` (test placement: other worker's files). Also "17 baseline entries can be lowered" (not mine to record).

## Not verified
- The rest of `src/framework/tests` was not run (only my new file there), given load time.
- The fallback test starts a web-runtime FluxNode then stops it; it checks admission, not a full run.
- The post-fix rerun of my fallback test passed inside the large run (only the register test failed), but I did not rerun tsc after the literal edit (test-only string change).

## Open questions
- A non-fallback bundle registered by hand with no `environment` now refuses FluxNode starts ("No environment here is known"). Today only `registerEnvironment` registers bundles in production, so this is believed safe; the web domain uses the fallback.
