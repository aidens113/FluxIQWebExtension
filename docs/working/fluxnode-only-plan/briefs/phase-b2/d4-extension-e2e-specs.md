# Brief d4: two extension e2e specs that name removed Core exports (t1114 phase B2)

Tier: worker. Downstream tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension`; Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ` (built and current; read only).

**Goal.** The extension check (`cd apps/extension && pnpm check`) fails only on two Playwright specs that import Core exports phase B removed with the runtime session and its recovery loop:
- `apps/extension/e2e/content/tests/exploration-state/tests/live-state-digest.spec.ts`: `buildAutomationStudioRuntimeRecoveryContext`, `runAutomationStudioRecoveryExploration`, `startAutomationStudioRecoveryDeadline` (8 errors, the rest follow from the missing types);
- `apps/extension/e2e/content/tests/extraction/tests/social-read-discloses-kept.spec.ts`: `verifyAutomationStudioRunResult`.
For each, find what the spec proves about the extension's content script (the browser side), and keep that proof with what replaced the Core part: a FluxNode run (`service.fluxNodes`, see `apps/extension/e2e/cancellation/tests/` for how lane d2 drives one from a spec) or the current result check (search Core `packages/fluxiq/src/runtime/result-verification/` and `framework/automation-service/service/answer-first/` for what verifies a run's result now). If a case proves only removed Core machinery, delete that case and say why. They are Playwright specs: make them compile; do not launch a browser.

**Owned:** those two spec files and any test support under their own `tests/` folders used only by them.

**Must not touch:** other extension files, `apps/extension/src/background/connection/**`, `domain/src/**`, Core, versions, baselines, git (never run mutating git), working docs other than your report.

**Rules:** file tools only for writes (no shell redirects, no `sed -i`). Both repositories are public: write no exploit steps or descriptions of past weaknesses. Lab and browser specs use only the ten realistic scenarios.

**Acceptance (quote each command and its output):** `cd apps/extension && pnpm check` -> exit 0; `node scripts/structure-audit.mjs` (repository root) -> passed.

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/phase-b2/d4-extension-e2e-specs.md`. End with the return contract.
