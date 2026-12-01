# Brief c7: the offline engine runs for every environment (t1114 phase B2/C)

Tier: worker-heavy. Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ`, package `packages/fluxiq` (paths under its `src/`).

**Problem (phase C lane p1a, `docs/working/fluxnode-only-plan/reports/phase-b2/p1a-phase-c-core.md` in the downstream tree, "Structural gap").** The offline engine reads recordings only where a domain binds a trace-state half (`bindTraceStateDomain`); only the web extension's host does. `registerEnvironment` (`framework/environments/register/`) binds none, so for every environment defined through `defineEnvironment` the engine never runs, and p1a reads the code as also refusing environment acts inside the engine's own gateway. That breaks the user's hard rule in Core `AGENTS.md` ("the offline engine is never left out", "the same for every client and environment").

**Goal.**
1. Make `registerEnvironment` give the offline engine what it needs to replay that environment's recordings (its trace-state half, built from what the environment already declares: its nodes, actions, recording mapper), so the engine runs a Flow against recorded state with exactly the recorded inputs, no live acts and no model calls. Generic only: no web words in Core. If the environment definition lacks something the engine truly needs, add it to the shape in the smallest way, optional with a clear default, and say so (contracts public API change for the lead's versions list).
2. Prove inside FluxNode runs on the made-up kiosk environment (`framework/environments/tests/made-up-environment.ts`, `framework/tests/kiosk-fluxnode-lane.ts`), provider calls counted: the engine runs after the draft on the exploration's recording and passes with 0 calls in the engine; two recordings with different states are repaired until both pass with 0 engine calls; a replaced recording is deleted with its reason noted on the Flow; `core.run_offline` costs no call beyond the one asking for it; a later run replays with 0 calls and skips the engine. Put the tests in `service/fluxnode/tests/phase-c/tests/` (new files) or `framework/environments/**/tests/`.

**Owned:** `framework/environments/**`, `service/answer-first/offline-engine/**`, `service/offline-trial/**`, `runtime/automation-runtimes/**`, `framework/tests/kiosk-*.ts`, `packages/contracts/src/environment-nodes*` (only if item 1 needs it), and new test files named above.

**Must not touch:** other `service/fluxnode/**` source (another worker edits it now), `service.ts`, `programs/_shared/runtime.ts`, `client-gateway/**` and `client-gateway-websocket/**` (t1119), downstream files, versions, baselines, git (never run mutating git), working docs other than your report.

**Rules:** file tools only for writes. Both repositories are public: write no exploit steps or descriptions of past weaknesses. No timeout raised, no cap added. Mark real-SQLite tests `// @fluxiq-test-group real-sql`.

**Acceptance (quote each command and its output):**
- `npx vitest run src/framework/environments src/framework/automation-service/service/answer-first/offline-engine src/framework/automation-service/service/fluxnode/tests/phase-c src/framework/tests` in `packages/fluxiq` -> all pass;
- contracts `npx vitest run src/environment-nodes` if you touched contracts -> pass;
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` -> no errors in your files;
- `node scripts/structure-audit.mjs` at the Core root -> passed (the `web-vocabulary` rule included).

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/phase-b2/c7-engine-for-every-environment.md`: a table of measured calls per stage with the test that measured each. End with the return contract.
