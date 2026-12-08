# programs-move report (worker, Sonnet)

## Outcome
Partial. Everything in the brief is done and the grep is empty. Typecheck shows only the stale `fluxiq/settings` errors. The structure audit has one remaining FAIL: an import cycle that existed before the move and that I cannot remove inside my owned paths. Vitest was not run, as instructed.

## What changed and why
`apps/web/src/features/programs/` no longer exists. All paths below are under `apps/web/src/features/` in the Core worktree `fxwork/t1191/!FluxIQ`.

- **UI components** moved into the panel kit as `panel-kit/controls` (merged with `LinkButton`), `data`, `feedback`, `layout` and `overlays`, each with its barrel and `tests/` folder.
  - `panel-kit/index.ts` now does `export *` from its own folders. This replaces the explicit list that came from `../programs/components`. The same names are exported, plus the rest of the components, so no kit importer changed.
- **Support code**:
  - `format/`, `selection/` and `technical-details/` moved into `panel-kit/` with the same names.
  - `overlay-environment.ts` is now `panel-kit/overlay-environment/` (with an `index.ts`).
  - `use-operation-lock.ts` is now `panel-kit/operation-lock/` (with an `index.ts`).
  - Both new folders are exported from the kit barrel.
  - The CSS-contract tests and `css-manifest-test-helper.ts` are now in `panel-kit/tests/`.
  - `component-contracts.test.tsx` now reads the five component folders instead of `../components/`.
- **Transport** is in `engine-requests/`, flat, with a barrel (marked `use client`) and a `tests/` folder:
  - `api.ts`, `auth-recovery.ts` and `request-coordinator.ts` (formerly `program-api.ts`, `program-auth-recovery.ts` and `program-request-coordinator.ts`).
  - I dropped the `program-` prefix because the audit's naming rule flags three files sharing a prefix.
  - `performance/` holds `ui-performance*.ts`, which the transport and automation-studio both use.
  - `current-user.ts` holds `CurrentUser`, formerly `programs/types.ts`.
  - The API routes, the `/api/programs/[programId]/[endpoint]` transport and the hook names (`useProgramApi`) are untouched.
- **Retired UI**:
  - Deleted `shared-ui.tsx` and `components/index.ts`.
  - Removed the six `/programs/*` redirects from `apps/web/next.config.ts` (and fixed the comment above them). No alias was added.
  - Changed one path in `apps/web/vitest.quality.config.ts`, because it pointed at the moved `component-contracts` test.
- **Importers**: 158 files had their import specifiers rewritten, with no logic changes.
  - Importers now use the `panel-kit` barrel or the `engine-requests` barrel.
  - Three groups go deeper because a barrel cannot serve them. Mocks of deep files (`Modal`, `notifyGlobalAlert`, `api`, `auth-recovery`, `ui-performance`) keep a deep path. Perf-only importers use `engine-requests/performance`, a directory barrel, to avoid a 57-module cycle. `new URL(...)` file reads keep the file path.
  - Two comments that mentioned `shared-ui` were reworded.
  - Tooling: a rewrite script in the scratchpad, `move-programs.mjs`, plus plain file moves. No git commands were run.
- **Outside `apps/web/src` (outside the brief, flagged)**:
  - `scripts/structure-audit/bounds-register.json`: renamed 9 old path keys to the new paths. No entries added.
  - `.structure-baseline.json`: renamed the moved files' keys, kept their counts. Deleted the two `naming` entries (`programs::program` and `shared-ui.tsx`), which the renames fixed. `pnpm structure:baseline --update` refused, because the moved violations have no entry at the new paths and `--update` never adds one.

## Commands run and observed results
- `grep -rn "features/programs\|programs/components\|shared-ui" apps/web/src` returned nothing.
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd .../t1191/!FluxIQ` reported `392 file(s) in 3 project(s), 6 error(s), 313.6 s`. All six are `fluxiq/settings` missing exports (`PANEL_SETTINGS_REGISTRY`, `serverPanelSettings`, `PANEL_PRESET_IDS`, `resolvePanelSettings`, `PanelSettings`), the stale Core build. There were no other errors. An earlier run also caught a bad `.join` in `component-contracts.test.tsx`, which I fixed.
- `node scripts/structure-audit.mjs` last run:
  - `FAIL [import-cycles] apps/web/src/features/engine-requests/index.ts: ... a module cycle of 54 module(s)`.
  - `structure-audit: 1 violation(s) across 1 rule(s).` Every other rule is clean.
  - The cycle is `engine-requests/api.ts` -> `automation-studio/data-request-policy.ts` -> `views/view-registry.ts` -> `canonical-view-definitions.tsx` -> `recordings/RecordingTimelineView.tsx` -> `recording-api.ts` -> `engine-requests`.
  - It already existed. The old baseline recorded it once, at `programs/program-api.ts`. With importers now going through the barrel, the audit reports it on both `api.ts` and `index.ts`, and the baseline can only hold the old single entry (kept at `api.ts`).
  - Fix, in files I do not own: move `blockedLegacyEndpoints` and `assertAutomationStudioBrowserEndpointAllowed` out of `automation-studio/data-request-policy.ts` into a small file with no view-registry import, and import that from `api.ts`. The cycle disappears and the baseline entry can then be deleted.

## Not verified
- Vitest and builds were not run, as instructed. Run these through the heavy gate:
  - Moved test folders: `panel-kit/controls/tests`, `data/tests`, `layout/tests`, `overlays/tests`, `overlay-environment/tests`, `operation-lock/tests`, `selection/tests`, `technical-details/tests`, `panel-kit/tests` (the contract tests and `panel-kit.test.tsx`), `engine-requests/tests` and `engine-requests/performance/tests`.
  - Rewritten importers to run with them, because they mock the kit or transport:
    - `app/tests/GlobalClientGatewayPairing.review.test.tsx`, `app/tests/AuthStatus.test.tsx`, `app/tests/client-pairing-approval.test.tsx`
    - `app/session-reauthentication/tests/SessionReauthentication.test.tsx`
    - `app/product/tests/layout.test.tsx`
    - `app/(panel)/settings/[tool]/tests/page.test.tsx`
    - `features/automation-studio/runtime/tests/diagnosis-authorization-interactions.test.tsx`
    - `features/automation-studio/authoring/tests/{blank-flow-authoring,improve-flow}.test.tsx`
    - `features/automation-studio/datasets/tests/RunDatasetsPanel.test.tsx`
    - `features/automation-studio/hierarchy/tests/AutomationHierarchyDialog-recovery.test.tsx`
    - `features/automation-studio/settings/tests` and `settings/humanness/tests`
    - `features/automation-studio/state/tests/StateExplorerView.test.tsx`
    - `features/chat-widget/tests/ChatDock.test.tsx`
    - `features/chats/tests/ChatsPage.test.tsx`
    - `features/flows/editor/tests/use-run.test.tsx`
    - `features/security/sign-in/tests` and `security/keys/manager/tests/secret-keys-recovery.test.tsx`
    - `features/security/keys/manager/scope-catalog/tests/useSecretScopeCatalog.test.tsx`
    - `features/settings-page/tools/database-manager/tests`, `deployment-sync/tests`, `production-runner/tests`, `runtime/tests`, `background-tasks/tests` and `tools/tests/operational-payload-recovery.test.tsx`
    - `features/settings-page/tools/operational/refresh/tests/useOperationalSnapshot.test.tsx`
    - `vitest.quality.config.ts`
- Mocked deep paths now resolve through barrels. `RuntimeLive.test.tsx` mocks the whole kit barrel, which now loads `home/data` through the kit. If a test fails at import time, check that first.

## Open questions or contradictions found
- `apps/web/e2e/panel-redirects.spec.ts` still asserts the removed `/programs/...` redirects. I may not touch `e2e`, so the lead needs to delete or rewrite it.
- Core docs still name old paths. They are outside my ownership:
  - `docs/architecture/automation-studio/workspace.md` lines 494 and 796 (`programs/overlay-environment.ts`, `programs/ui-performance-budgets.ts`).
  - `docs/architecture/program-layout.md` and `docs/architecture/panel-kit.md` (describe the old kit/programs split).
- `CurrentUser` now sits in `engine-requests/current-user.ts` because nothing in the brief named a better home. Move it if the lead prefers another feature.
- The comment in `app/(panel)/security/sign-in/page.tsx` still says "where /programs/identity-access used to be". It is harmless and I left it.
