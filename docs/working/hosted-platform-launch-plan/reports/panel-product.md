# panel-product: report (2026-12-07)

Outcome: CHAIN2_OUTCOME. Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1191/!FluxIQ`. Nothing is committed. Worker
reports are in `reports/panel-product/`, and their briefs are in `reports/panel-product/briefs/`.

## Items

1. **Kit.** The lead published and committed it (027dfc83a and before). It lives in
   `apps/web/src/features/panel-kit/`, with a usage note in `docs/architecture/panel-kit.md`. After the commit I
   added `PageSection busy` and `dataHref` and recorded both in the note.
2. **Run in cloud.**
   - It is on each Flow row (`flows/list/FlowsListPage.tsx`) and in the Flow page header (`flows/editor/FlowEditor.tsx`).
   - It links to `/cloud/run?project=&flow=` and shows only when discovery says `cloudEnvironments: true`.
   - **Watch live** is on the run detail page (`runs/detail/RunPage.tsx`). It goes to `/cloud/browsers/<environmentId>`,
     reading `environmentId` from the top level of the run summary (`runs/model`).
   - Every data link goes to `/data?project=&flow=&run=` (G8).
3. **Review of other workstreams' pages.** Not done: none had reached me by the time of this report.
4. **P4 (programs UI retired).**
   - `features/programs/**` is deleted. Its components moved into kit subfolders, and its transport moved to
     `features/engine-requests/`.
   - 158 files that imported them now use the new paths, and the `/programs` redirects are gone.
   - `/api/programs/[programId]/[endpoint]` and its callers are untouched.
   - The root error, loading and not-found pages no longer say "programs".
   - The whole legacy compute-control program is removed: the program, the contracts, the web tool, its CSS, the
     preset and tool entries, the exports, the docs and the tests.
5. **P5 (branding and presets).**
   - The `panel.preset` and `panel.brand.{name,logo,accent}` settings are read from the settings file and the
     workspace; see `docs/architecture/settings.md`. They are edited with the Settings Branding tool.
   - `FLUXIQ_PANEL_PRESET` is removed.
   - Every preset lists Branding and Compute.
6. **P6 (e2e specs).** E2E_STATUS
7. **Navigation.**
   - The order is Overview, Runs, Cloud, Flows, Data, API and access, Usage and billing, Settings. Projects and Chats
     are reachable from their pages.
   - Cloud shows only when discovery says `cloudEnvironments`, and Usage and billing only on the service profile.
   - Settings has a Compute entry at `/settings/compute`, shown to people who hold `compute:View`. Its page is
     fleet's. Compute Control is gone.
8. **Chat (Core `ui-components/src/chat/**`, `src/theme/**`, extension `panel/chat/**`).** No defects were filed.

## Workers

| Worker | Tier | Outcome | What I verified |
| --- | --- | --- | --- |
| nav-hosted | Sonnet | Done | I fixed `app/product/hosted/` myself. It imported past a barrel, and it caught and dropped a failure: bad settings now throw, and its test expects that. The changed-files typecheck and the audit pass. |
| brand-presets | Sonnet | Done | I fixed its workaround: the Branding and Compute ids are now real entries in every preset. I removed a try/catch that swallowed failures in `current-panel-settings.ts` and added the test mocks this needed. |
| programs-move | Sonnet | Partial | I fixed the module cycle it left. `retired-endpoints/` now sits under `engine-requests`, and `data-request-policy.ts` imports it from there. I fixed the 4 deep imports this exposed and lowered the baseline. I updated `workspace.md`. |
| adopt-kit A | Sonnet | Done | Runs, Flows and Overview are on the kit. The Flow page's breadcrumb is now an "All Flows" back link. |
| adopt-kit B | Sonnet | Partial | Chats, API and access, and Settings were done. I did the Projects page myself (`automation-studio/hierarchy/ProjectBrowser.tsx`: kit `PageHeader` and `ErrorState`, dead CSS removed, test updated). `security/sign-in` is not adopted; it belongs to hosted-sign-in. |
| compute-control-removal | Sonnet | Partial | I finished it. The generated IAM files are regenerated in chain 2. The e2e mentions are left to the e2e worker. I removed Compute Control from `current-system.md`, `roadmap.md`, `global-programs.md` and two IAM comments. |
| e2e-specs | Sonnet | E2E_OUTCOME | E2E_VERIFIED |

Every vitest run for the team went through one serial chain that I ran (workers ran none), because the heavy gate
queue was long.

## Integration changes I made

- `app/(panel)/layout.tsx`: the nav uses `effectivePanelPreset()` and `visiblePanelPages`. The layout and
  branding tests now mock `next/headers` and `workspaceFluxIQ`.
- **Middleware defect (found and fixed).**
  - Cause: the middleware ran on the edge, where the settings file loader is never registered. A `panel.preset` in
    the settings file was silently ignored there, so the 404 guard for hidden screens and Settings tools did not
    apply it. This broke when the preset moved from an environment variable into the settings file.
  - Fix: a new Node-only package entry `fluxiq/settings-file` (`packages/fluxiq/src/settings-file.ts` plus a
    `package.json` export) registers the loader. `apps/web/src/middleware.ts` imports it and sets
    `runtime: "nodejs"`, which is stable in Next 15.5.
  - Test: `src/tests/middleware.test.ts` reads a preset from a real temporary settings file.
  - Documented in `settings.md`.
- Structure: `pnpm structure:baseline` lowered 10 entries and removed 19, including the import-cycles entries for
  `engine-requests/api.ts` and `subflows/subflow-host.ts`.
- Merge conflicts: MERGE_CONFLICTS

## Version

`fluxiq` (0.89.9, published: it has `publishConfig`) gains the export `./settings-file` and loses the
compute-control exports and contracts. Under the global rule, both call for a **minor** bump below 1.0
(0.89.9 → 0.90.0), made once for this unit at merge. I bumped nothing, as instructed; the lead decides. Core's own
docs set no release rule beyond this (`platform.md` notes that no check enforces a bump).

## Commands and results

CHAIN2_RESULTS

- `node scripts/structure-audit.mjs` → rc 0, after my fixes.
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd <tree>`, run before the build:
  402 files, 7 errors.
  - 6 came from the stale Core build (new `fluxiq/settings` exports).
  - 1 was real (`data-request-policy.ts`, a missing import) and is fixed.
  - After the build: TYPECHECK_AFTER.

## Not verified

- A live browser, apart from the e2e run.
- The other workstreams' pages (not received).
- The middleware on Node under `next start`, apart from the e2e preset rounds.

## Open questions for the lead

- The `compute.control` permission stays. Per your ruling, identity-enterprise removes it.
- When a hosted feature is off, its routes are only hidden in the nav, not answered with 404. The owners of those
  pages gate them.
- The `/settings/compute` entry exists before fleet's page lands.
