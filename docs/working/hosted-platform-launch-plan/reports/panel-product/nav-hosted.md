# nav-hosted report

## Outcome
Partial. Code and tests are written and typecheck is clean. The vitest group never ran: the heavy-slot gate held it
behind about 25 queued tickets for over 90 minutes (ticket "pp-nav", sequence 3365). The structure audit did not finish
in 100 s on the loaded machine, so it is also unread.

## What changed and why (all under Core `fxwork/t1191/!FluxIQ/apps/web/src`)
- `features/panel-shell/nav/items/panel-nav-items.ts`: new order and labels (Overview, Projects, Flows, Runs, Cloud,
  Data, Chats, API and access, Usage and billing, Settings). Items gain `hosted?: true` and `alsoOn` (billing is also
  current on `/usage/**`). Cloud is current on `/cloud/**`.
- `features/panel-shell/context/types.ts`: `PanelPage` gains "cloud" and "billing" (in `PANEL_PAGES` order).
- `features/panel-shell/nav/PanelRail.tsx`: the Data link uses `dataHref({ projectId })` from `panel-kit/data-link`
  (imports the data-link folder, not the whole client kit) with the open project from `usePanelContext`.
- `features/panel-shell/panel-shell.css`: phone rail stays 4 per row (10 items = 3 rows); labels wrap to 2 lines
  instead of an ellipsis, so "Usage and billing" and "API and access" read at 390px and 320px.
- New `app/product/hosted/` (`hosted-pages-on.ts`, `visible-panel-pages.ts`, `index.ts`, `tests/`):
  `hostedPagesOn(env)` returns "cloud" when the discovery document has `cloudEnvironments === true` (absent, non-true
  or a failed build means off) and "billing" when the deployment profile is "service" (an unreadable setting means off).
  `visiblePanelPages(presetPages, env)` filters the preset's pages with it.
- `app/(panel)/layout.tsx`: passes `visiblePanelPages(preset.pages, process.env)` to `PanelShell`.
- `app/product/preset/panel-presets.ts`: "cloud" and "billing" added to every preset (task-automation has no Data, as before).
- Tests updated or added: `panel-nav-items.test.ts`, `panel-presets.test.ts`, `(panel)/tests/layout.test.tsx`
  (hosted on and off), `panel-shell/tests/panel-shell-css.test.ts` (phone grid and two-line labels),
  `hosted/tests/hosted-pages-on.test.ts` (off for local and absent field, on when set, service profile, bad settings).

## Commands run and observed results
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd .../t1191/!FluxIQ` ->
  `typecheck-changed: 43 file(s) in 1 project(s), 0 error(s), 506.3 s` (includes other workers' changed files).
- `node scripts/structure-audit.mjs` -> no output within 100 s (timed out, exit 124); result unknown.
- `heavy-slot.mjs run pp-nav -- pnpm --filter @fluxiq/web exec vitest run src/features/panel-shell src/app/product "src/app/(panel)/tests" src/tests/middleware.test.ts`
  -> only `[heavy-slot] pp-nav waiting: waiting for an earlier ticket`; killed when I ended. Queue at
  `fxwork/.heavy-slots/v2/tickets` had about 26 tickets and no holders.

## Not verified
- Every test in the group above (never executed), including the unchanged middleware test.
- Structure audit (new `hosted` folder has a barrel, one export per file, tests in `tests/`, by inspection only).
- Visual check of the phone rail at 390px and 320px (CSS change plus a regex test only).
- I did not touch `isHiddenPanelPath`; a hosted page that is off is hidden from the nav, but its route is not
  refused by the middleware (no cloud or billing pages exist yet in this tree; their owners should call
  `requirePanelScreen`, and the lead may want hosted-off to 404 them).
- Discovery's zod schema may strip `cloudEnvironments` until hosted-runs adds it; the tests mock the discovery builder.

## Open questions
- Should a hosted-off page's route 404? That needs `is-hidden-panel-path` to know the on-set (middleware reads only the preset).
