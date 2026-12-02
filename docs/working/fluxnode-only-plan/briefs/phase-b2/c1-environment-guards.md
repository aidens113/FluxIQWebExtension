# Brief c1: environment guards on the merged tree (t1114 phase B2)

Tier: worker-heavy. Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ`, package `packages/fluxiq` (paths below are under its `src/`).

**Goal.** Core `tsc` has two errors after merging t1113 into t1114, both in t1113's tests, and t1113 left one temporary table for t1114 to replace.
1. `framework/environments/evidence/tests/model-projection.test.ts:14` imports `automationStudioFlowDraftSeedFromFlow`, which t1114 deleted. That test proves hidden attribute values never reach the model when a saved Flow is shown to it. Find how a FluxNode repair (or a later attempt) reads a saved Flow back for the model on the path that actually runs today (start at `framework/automation-service/service/fluxnode/` and `service/answer-first/`), and point the guard at that function, so the proof covers the live path. If no such read-back exists, say exactly how repair edits a saved Flow and point the guard at whatever the model is shown.
2. `framework/environments/register/tests/register-environment.test.ts:120` calls the removed `runRuntimeSession`. Rewrite that case to run through the FluxNode service (`createFluxNodeService` / `service.fluxNodes`), keeping what it proves.
3. Hand-over T2: delete `framework/environments/permission/act-consequences.ts`'s private `CONSEQUENCES` copy so `environmentActConsequences` reads `FLUXNODE_ACT_CONSEQUENCES` (exported from `framework/automation-service/service/fluxnode/index.ts`). Keep `environmentActConsequences`' behaviour (order, throw on an unknown class). If importing that barrel creates an import cycle or breaks an `importBoundaries` rule in `scripts/structure-audit/config.mjs`, choose the cut the code-structure rules allow (e.g. move the table to a module both may import) and explain it.

**Owned:** `framework/environments/evidence/tests/model-projection.test.ts`, `framework/environments/register/tests/register-environment.test.ts`, `framework/environments/permission/**`, and, only if item 3 needs it, `framework/automation-service/service/fluxnode/act-consequences.ts` plus its barrel line.

**Must not touch:** anything else under `service/fluxnode/**` (another worker edits it), `programs/**`, `runtime/llm/**`, `answer-first/attempt/**`, `public/index.ts`, versions, baselines, git (never run mutating git), working docs other than your report.

**Context:** Core `AGENTS.md` sections "HARD RULE: FluxNodes" and "Code Structure"; `docs/architecture/code-structure.md` only if you move a file.

**Rules:** write files with file tools only (no shell redirects, no `sed -i`). Both repositories are public: write no exploit steps or descriptions of past weaknesses.

**Acceptance (quote each command and its output in your report):**
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` in `packages/fluxiq` -> no errors in your files (other workers run in parallel; name any error outside your files without fixing it);
- `npx vitest run src/framework/environments` in `packages/fluxiq` -> all pass;
- `node scripts/structure-audit.mjs` at the Core root -> no new violation in your files.

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/phase-b2/c1-environment-guards.md`: what the model is shown on repair (file and function), what you changed, commands and output, not verified. End with the return contract.
