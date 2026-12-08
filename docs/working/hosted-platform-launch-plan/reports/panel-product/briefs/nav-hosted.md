# Brief: nav-hosted (worker, Sonnet) - panel-product team

Goal: the panel's navigation becomes the hosted product's, with hosted-only entries hidden when off.
Tree: Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1191/!FluxIQ` (edit only there). Never run mutating git.
Order and labels (`apps/web/src/features/panel-shell/nav/items/panel-nav-items.ts`):
Overview `/` (page "home"), Projects `/projects`, Flows `/flows`, Runs `/runs`, Cloud `/cloud` (lists cloud browsers; new page
"cloud", hosted, also current on `/cloud/**`), Data `/data` (append `?project=<id>` for the open project, via
`dataHref` from `features/panel-kit`), Chats `/chats`, API and access `/security` (relabel of Security; hint "API keys,
sign-in, devices, people and activity"), Usage and billing `/billing` (new page "billing", hosted; it is also
current on `/usage/**`), Settings `/settings`. Keep hints short and plain; no em dashes.
Hosted rule: an item marked hosted shows only when its feature is on. "cloud" is on when the discovery
document (`apps/web/src/app/api/discovery/build-discovery-document.ts`, `buildDiscoveryDocument(process.env)`)
carries `cloudEnvironments === true` (hosted-runs is adding that field; read it defensively, absent = off).
"billing" is on when the deployment profile (`resolveFluxIQDeploymentSettings(process.env).profile` from
`fluxiq/platform/profile`) is "service". Compute the on-set server side in `apps/web/src/app/(panel)/layout.tsx`
through one new function in a new folder `apps/web/src/app/product/hosted/` (with barrel and tests), and pass
the visible pages to `PanelShell`. The preset still filters too (both must allow an item). Add "cloud" and
"billing" to `PanelPage` and to every preset in `app/product/preset/panel-presets.ts`. Phone layout: the rail is
a grid of 4 per row (`panel-shell.css`); keep every item visible at 390px and 320px (5 per row if it reads
better; check the label ellipsis).
Owns: `apps/web/src/features/panel-shell/**`, `apps/web/src/app/(panel)/layout.tsx`, `apps/web/src/app/(panel)/tests/**`,
`apps/web/src/app/product/preset/panel-presets.ts`, `.../preset/is-hidden-panel-path.ts`, `.../preset/tests/**`,
new `apps/web/src/app/product/hosted/**`.
Must not touch: `app/product/preset/current-panel-preset.ts`, `resolve-panel-preset.ts`, `app/product/server/**`,
`packages/**`, `features/programs/**`, `features/panel-kit/**`, any `(panel)/cloud|billing|usage|environments` page,
`apps/web/e2e/**`.
Read: Core `AGENTS.md` "code structure" rules via `docs/architecture/code-structure.md` (one export per file,
barrel per directory, tests in `tests/`), and the files above.
Checks (run from the tree root, read the output):
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1191/!FluxIQ`
- `node scripts/structure-audit.mjs`
- `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run pp-nav -- pnpm --filter @fluxiq/web exec vitest run src/features/panel-shell src/app/product src/app/(panel)/tests src/tests/middleware.test.ts`
  (quote the path with parentheses for your shell). Never `pnpm check`, `tsc --noEmit`, a full build or whole suite.
Acceptance: tests show hosted items hidden for a local profile and with cloudEnvironments absent, shown when on;
nav order and labels as above; existing nav tests updated, all green.
Report: `C:/Users/osrs_/FluxStuff/fxwork/t1191/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/panel-product/nav-hosted.md`
(short: what changed, exact commands and observed output, not verified). End with the return contract.
