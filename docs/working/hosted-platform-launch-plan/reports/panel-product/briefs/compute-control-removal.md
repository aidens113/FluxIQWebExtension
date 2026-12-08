# Brief: compute-control-removal (worker, Sonnet) - panel-product team

Goal: Core gets one compute system. Remove the legacy compute-control preview program entirely (lead's decision,
2026-12-07; the fleet workstream's Settings > Compute page at `/settings/compute` replaces it; nothing in the SDK
uses it). No backward compatibility: no alias, redirect, stub or reader of its old data; change callers in the same unit.
Remove:
- `packages/fluxiq/src/programs/compute-control/**` (registry, heartbeats, command queue, leases, store, handlers, ui
  contracts, metadata) and its registration (`programs/index.ts`, `programs/_shared/catalog.ts`, `_shared/runtime.ts`).
- `packages/contracts/src/program-api/compute-control/**` and its export line in `program-api/index.ts`.
- Its entries in `packages/fluxiq/src/platform/iam/catalog/operator-programs.ts` (granted for those lines only), then
  regenerate the generated IAM files (`platform/iam/catalog/generated/*.json`, `packages/contracts/src/iam/actions.generated.ts`)
  with the repository's own generator script (find it: grep the generated file's header or `scripts/`); never by hand.
- The web tool: `apps/web/src/features/settings-page/tools/compute-control/**`, its case in
  `tools/SettingsToolView.tsx`, `tools/operational/payloads/validateComputeSnapshot.ts` if only it uses it, CSS rules in
  `tools/settings-tool.css` that only it uses, the `compute-control` entry in `features/settings-page/model/engine-tools.ts`,
  and `"compute-control"` in every preset in `apps/web/src/app/product/preset/panel-presets.ts`.
- Package exports or files listed in `packages/fluxiq/package.json`, `scripts/validate-packages.mjs`,
  `scripts/structure-audit/bounds-register.json` (remove its rows only), and any storage record kind it owned
  (`framework/tests/storage-migration.test.ts` shows it): drop the kind with no migration reader.
- Tests that only test it; edit tests that list it among others (`programs/tests/*`, `_shared/tests/api-iam.test.ts`,
  `_shared/iam/tests/permission-policy.test.ts`, web `settings-page/tools/tests/*`, `features/programs/**/tests`).
- Docs that describe it as current: `docs/architecture/program-layout.md`, `docs/reference/framework-reference.md`,
  `packages/fluxiq/docs/reference/framework-reference.md`, `docs/operations/data-and-state.md`. Leave `docs/working/**`
  history alone.
Tree: Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1191/!FluxIQ` (run every command from there). Never mutating git.
Owns: everything listed above. Must not touch: `features/panel-kit/**`, `features/panel-shell/**`, `features/runs|flows|home|
projects|chats|security/**`, `apps/web/e2e/**`, `platform/compute/**` (fleet's), any other IAM catalog line.
Checks (read the output):
- Grep proof, must print nothing outside `docs/working/` and `dist/`:
  `rg -l "compute-control|computeControl|ComputeControl" --glob "!**/node_modules/**" --glob "!**/dist/**" --glob "!docs/working/**"`
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1191/!FluxIQ`
- `node scripts/structure-audit.mjs > <scratch file> 2>&1` then read its FAIL lines (it takes several minutes).
- Do NOT run vitest or builds yourself: the supervisor batches the team's tests through the heavy gate. List in your report the
  exact test files and folders you changed or that cover what you removed, so the supervisor can run them.
Report: `C:/Users/osrs_/FluxStuff/fxwork/t1191/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/panel-product/compute-control-removal.md`.
End with the return contract.
