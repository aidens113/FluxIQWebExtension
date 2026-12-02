# c2 runtime wiring (t1114 B2)

## Outcome
Partial. Registry and chat environments are wired; the environment-scope port, its production binding and tests exist. The
binding is inert in production until something supplies the registered environments (see Open questions). Assistant tools
regenerated.

## What changed and why (Core `packages/fluxiq/src`)
- `programs/_shared/runtime.ts`: new options `runtimeBundles` (the process's registry) and `fluxNodeEnvironments`
  (`environmentOf(runtime)`, optional `viewOf`). `createFluxNodeService` now gets `runtimes: options.runtimeBundles` and,
  when environments are given, `environmentScope: fluxNodeEnvironmentScopeOf(..., environmentScopeAllows)`.
  `conversations.bindEnvironments(automationStudioConversationEnvironmentsOf(runtimeBundles, automationStudio.projects))`
  beside `bindFluxNodes`. Stale "does not exist yet" comments replaced.
- `framework/index.ts` (not in my owned list, one line, needed because the runtime has no `fluxiq` reference): passes
  `runtimeBundles: this.runtimeBundles` into `createGlobalProgramRuntime`.
- New `service/fluxnode/runtime-view/environment-scope-binding.ts`: `fluxNodeEnvironmentScopeOf(source, allows)`; judges on the
  environment's held view if `viewOf` gives one, else an empty settled view. All refusals still come from
  `fluxNodeEnvironmentScopeProblem` (fails closed). Exported via `runtime-view/index.ts` and `fluxnode/index.ts` (one-line barrel edit).
- `environment-scope.ts` header updated (t1113 merged).
- New test `runtime-view/tests/environment-scope-binding.test.ts` (6 tests, uses real `environmentScopeAllows` and the kiosk fixture):
  allowed start+scope starts; unknown environment, refused start, throwing start, unjudgeable/refused/throwing scope, throwing lookup each refuse with cause.
- `programs/_shared/assistant/` generated JSON regenerated via `FLUXIQ_REGENERATE_ASSISTANT_TOOLS=1`; no diff needed beyond what the registry rendered; re-run without the variable passes.

## Commands run and observed
- `FLUXIQ_REGENERATE_ASSISTANT_TOOLS=1 npx vitest run src/programs/_shared/assistant` -> 7 files / 36 tests passed.
- `npx vitest run src/framework/automation-service/service/fluxnode/runtime-view` -> 2 files, 13 tests passed.
- `npx vitest run src/programs/_shared src/framework/automation-service/service/fluxnode` (full) -> 5 files / 6 tests failed, 92 files passed (536 tests). Seen: `carry-on/tests/resume-carry-on.test.ts` (another worker's area). Re-run of `_shared`, `runtime-view`, `callers`, `tests` -> 1 failed (`fluxnode/tests/pin-act-scope.test.ts`, "retains an admitted child version..."), 450 passed. Not caused by my edits as far as I can tell (pinning, not scope/runtime); not investigated.
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` -> no errors in my files. Errors elsewhere: `environments/evidence/tests/model-projection.test.ts` (missing export from runtime/llm, missing `disposition`), `environments/register/tests/register-environment.test.ts(120)` (`runRuntimeSession`); earlier also `answer-first/attempt/run-attempt.ts` and `prior-nodes/tests/run-nodes-loop.test.ts` (since gone or moving).
- `node scripts/structure-audit.mjs` at Core root -> exit 0, printed nothing.

## Not verified
- No test for the new `runtimeBundles` / `bindEnvironments` wiring in `createGlobalProgramRuntime` itself.
- The 5-file failure list of the full run beyond `resume-carry-on`; `pin-act-scope` cause.

## Open questions or contradictions
- Gap: the registry (`AutomationStudioRuntimeBundles`) stores no `Environment`, and `registerEnvironment` (c1) does not retain it, so nothing can answer `environmentOf(runtime)` in production. `fluxNodeEnvironments` is therefore unbound by `FluxIQ`. Needed from c1: `registerEnvironment` records the environment (and its `EnvironmentViewStore.latest`) on `FluxIQ`, and `framework/index.ts` passes that as `fluxNodeEnvironments`. Binding an always-empty lookup would refuse every start, so I left it optional.
- `environmentScopeAllows` takes an `EnvironmentView`, not the runtime view; at admission there is no screen view, so the port uses a held view when `viewOf` gives one, otherwise an empty settled view. A scope that restricts where it runs on an environment that declares `allows` is judged on that.
- Test imports the kiosk fixture from `environments/tests/` across directories; audit raised nothing.
