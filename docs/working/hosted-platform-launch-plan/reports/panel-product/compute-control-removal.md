# compute-control-removal report

## Outcome
Partial. The compute-control program is removed from source, web, tests, docs and registers. The generated IAM files were NOT regenerated: the regeneration is a vitest run through the heavy gate, and it sat in the gate queue for about 55 minutes without a slot, so I stopped it.

## What changed and why
Core tree `fxwork/t1191/!FluxIQ`.
- Deleted `packages/fluxiq/src/programs/compute-control/**`, `packages/contracts/src/program-api/compute-control/**`, `apps/web/.../settings-page/tools/compute-control/**`, `tools/operational/payloads/validateComputeSnapshot.ts`, `programs/tests/global-compute-control.test.ts`, `apps/web/src/app/styles/global-programs/05-compute-control.css`.
- Unregistered it: `programs/index.ts`, `programs/_shared/catalog.ts`, `programs/_shared/runtime.ts` (service, `computeControl` field, API registration, and the `compute.nodes` repository kind), `contracts/program-api/index.ts`, `platform/iam/catalog/operator-programs.ts`.
- Dropped the `compute.nodes` storage kind with no reader: `framework/uncommitted-v2-adoption.ts`, `docs/operations/data-and-state.md`.
- `packages/fluxiq/package.json`: removed exports `./compute` and `./compute-control` (both pointed at it). `scripts/validate-packages.mjs`: removed both from the runtime smoke list. Fleet must add its own `./compute` export if it wants one.
- Web: `SettingsToolView.tsx` case, `engine-tools.ts` entry, `panel-presets.ts` preset entry, `settings-tool.css` rule, `global-responsive-certification.css` selectors, `globals.css` import, `technical-details/capabilities.ts`, `next.config.ts` redirect regex, `payloads/index.ts` export.
- `scripts/structure-audit/bounds-register.json`: removed the two compute-control rows only.
- Docs: `docs/architecture/program-layout.md`, `docs/reference/framework-reference.md`, `packages/fluxiq/docs/reference/framework-reference.md`, `docs/operations/data-and-state.md`.
- Tests edited: see list below.

## Commands run and observed results
- Grep proof (`rg -l "compute-control|computeControl|ComputeControl" ...`) prints only: `apps/web/e2e/{surface-matrix,panel-settings,panel-redirects,panel-presets,panel-accessibility,accessibility-baseline}.spec.ts` (e2e is not mine), and the two generated files `packages/contracts/src/iam/actions.generated.ts`, `packages/fluxiq/src/platform/iam/catalog/generated/assistant-tools.generated.json` (not regenerated).
- `typecheck-changed.mjs --cwd <tree>`: 164 files, 6 errors, 281.6 s. All six are `fluxiq/settings` missing exports (`PANEL_SETTINGS_REGISTRY`, `serverPanelSettings`, `PANEL_PRESET_IDS`, `resolvePanelSettings`, `PanelSettings`) in `app/api/panel/settings/build-response.ts`, `app/product/preset/*`, `app/product/server/current-panel-settings.ts`: another worker's in-flight panel-settings work (probably an unrebuilt `fluxiq` dist). None touch my files.
- `node scripts/structure-audit.mjs`: "passed (478 warning(s), 1134 baselined)", no FAIL lines. It also says "1 baseline entries can be lowered"; I did not run `pnpm structure:baseline` (shared file, cannot tell if it is mine).
- Regeneration (not completed): `FLUXIQ_REGENERATE_IAM_CATALOG=1 FLUXIQ_REGENERATE_ASSISTANT_TOOLS=1 pnpm exec vitest run src/platform/iam/catalog/tests/live-registry.test.ts src/programs/_shared/assistant/tests/generated-module.test.ts` in `packages/fluxiq` through the heavy gate as `compute-control-removal-regen`; queued, no output, stopped by me. The repo's generator is that test (docs/architecture/platform.md "To regenerate"); it rewrites `packages/contracts/src/iam/actions.generated.ts` and `platform/iam/catalog/generated/{read-only-actions,destructive-actions}.generated.ts`, and the assistant test rewrites `assistant-tools.generated.json`.

## Not verified
- No vitest was run (per brief). The regeneration above is still to do; until it is, the live-registry and generated-module tests will fail on drift (that is expected and is the regeneration's job).
- The `compute.control` permission (type `Permission`, `roles.ts`, `program-iam-gate.ts`) no longer guards any endpoint. I left the permission itself (it is out of the listed paths and used by many tests). `permission-matrix.test.ts` no longer expects it among endpoint permissions.

## Open questions or contradictions found
- `apps/web/e2e/**` (must-not-touch) still names compute-control in six specs and `apps/web/e2e/support/seed-fixtures.mjs:678` seeds the `compute.nodes` kind. The lead or the e2e owner must update them.
- Possibly dead `compute.control` permission (see above): decide whether to remove it.

## Test files to run (supervisor, via the heavy gate)
Changed:
- `packages/fluxiq/src/programs/tests/{index,permission-matrix,history-kept,global-program-runtime}.test.ts`
- `packages/fluxiq/src/programs/_shared/tests/api-iam.test.ts`, `_shared/iam/tests/permission-policy.test.ts`
- `packages/fluxiq/src/framework/tests/storage-migration.test.ts`
- `apps/web/src/features/settings-page/tools/tests/{request-ownership.test.ts,operational-payload-recovery.test.tsx}`, `.../tools/operational/payloads/tests/validators.test.ts`, `.../settings-page/model/tests/engine-tools.test.ts`
- `apps/web/src/features/programs/tests/phase7-responsive-contract.test.ts`, `.../programs/technical-details/tests/TechnicalDetails.test.tsx`
- `apps/web/src/app/product/preset/tests/panel-presets.test.ts`, `apps/web/src/app/(panel)/settings/[tool]/tests/page.test.tsx`
Plus, after regeneration: `packages/fluxiq/src/platform/iam/catalog/tests/` and `packages/fluxiq/src/programs/_shared/assistant/tests/generated-module.test.ts`.
Folders: `packages/fluxiq/src/programs/`, `packages/fluxiq/src/platform/iam/catalog/`, `apps/web/src/features/settings-page/`.
