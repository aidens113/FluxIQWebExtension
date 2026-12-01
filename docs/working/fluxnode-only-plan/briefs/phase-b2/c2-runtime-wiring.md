# Brief c2: runtime wiring and environment scope at FluxNode start (t1114 phase B2)

Tier: worker. Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ`, package `packages/fluxiq` (paths below are under its `src/`). t1113's environment registry (`fluxiq.runtimeBundles`, `framework/index.ts:166`; `framework/environments/`) is now merged in.

**Goal.**
1. `programs/_shared/runtime.ts:395-401`: pass `runtimes: fluxiq.runtimeBundles` (the process's registry, never a new one) to `createFluxNodeService`, and bind the conversations' environments: `automationStudio.conversations.bindEnvironments(automationStudioConversationEnvironmentsOf(fluxiq.runtimeBundles, automationStudio.projects))` beside the existing `bindFluxNodes` (line ~516). Without it, chat tasks that must register a new FluxNode refuse in production. Remove the stale "does not exist yet" comments.
2. Hand-over T1: bind the real environment scope at FluxNode start. `framework/automation-service/service/fluxnode/runtime-view/environment-scope.ts` defines the port `FluxNodeEnvironmentScope` (`environmentOf`, `allows`) and `create-fluxnode-service.ts:78,149` consumes it. Bind it in production from t1113's `environmentScopeAllows` (`framework/environments/scope/scope-allows.ts`) and the environment's own `scope.start`, finding the environment for the selected runtime view through the registry. It must fail closed: unknown environment, a throwing check, a refused start or a refused scope each refuse before anything starts, with the plain cause the file already writes. Update the file's header comment (t1113 is merged now). Tests both ways: a FluxNode whose scope and start the environment allows starts; each refusal case is refused with its cause.
3. Regenerate the assistant tools with `FLUXIQ_REGENERATE_ASSISTANT_TOOLS=1` (find how `programs/_shared/assistant/tests/generated-module.test.ts` reads it), then re-run that test without the variable and confirm it passes. Keep t1117's IAM regeneration from dev; do not hand-edit generated output.

**Owned:** `programs/_shared/runtime.ts` and its tests; `framework/automation-service/service/fluxnode/runtime-view/**`, `create-fluxnode-service.ts`, and new test files under `service/fluxnode/tests/` or `runtime-view/tests/`; `programs/_shared/assistant/**` generated files and that test.

**Must not touch:** `framework/environments/**` (c1), `service/fluxnode/act-consequences.ts`, `carry-on/**`, `answer-first/**`, `runtime/llm/**`, `public/index.ts`, `programs/automation-studio/**`, `client-gateway/**`, versions, baselines, git (never run mutating git), working docs other than your report.

**Context:** `docs/working/fluxnode-only-plan/reports/phase-b/interfaces.md` (downstream tree), I-2, I-4 and I-10 only.

**Rules:** file tools only for writes (no shell redirects, no `sed -i`). Both repositories are public: write no exploit steps or descriptions of past weaknesses.

**Acceptance (quote each command and its output):**
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` in `packages/fluxiq` -> no errors in your files (others work in parallel; list errors outside yours, do not fix);
- `npx vitest run src/programs/_shared src/framework/automation-service/service/fluxnode` -> all pass;
- `node scripts/structure-audit.mjs` at the Core root -> no new violation in your files.

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/phase-b2/c2-runtime-wiring.md`. End with the return contract.
