# Brief: e2e-specs (worker, Sonnet) - panel-product team

Goal (P6): every panel screen has a passing Chromium end-to-end spec, run with no model call, plus screenshots for
the supervisor. Screens: Overview `/`, Projects, Flows list, Flow editor, Runs list, Run detail, Data (cloud-data owns
the page: keep `panel-data.spec.ts` passing, do not change the page), Chats list and a chat, API and access
`/security` and its subpages (activity, advanced, devices, keys, people; not sign-in or SSO), Settings and each tool
it lists (Branding included; Compute only if its page exists), the navigation (labels, order, hosted items hidden on
the local fixture), and the root error/not-found pages.
Tree: Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1191/!FluxIQ`. Never run mutating git.
Owns: `apps/web/e2e/**` only. A product defect goes in the report with its cause, for the supervisor.
Context: `apps/web/e2e/README.md` ("Panel specs", "Every panel screen, in one command"), `support/panel-fixture.ts`,
`support/run-isolated.mjs`, `docs/architecture/settings.md` (the `panel.*` keys) and `docs/self-hosting.md` (the
settings file named by `FLUXIQ_SETTINGS_FILE`).
What the team changed, which specs must follow:
- Nav: Overview, Runs, Cloud, Flows, Data, API and access, Usage and billing, Settings. Cloud and Usage and billing
  are hidden on a local fixture. "Home" is now "Overview"; "Security" is now "API and access". Data links go to
  `/data?project=&flow=&run=`.
- Flow editor: the breadcrumb is gone; a back link "All Flows" stands above the `h1`, and the header carries Run in
  cloud (only when discovery says cloudEnvironments) and a "Data" link (`panel-flows.spec.ts` ~55,
  `panel-flows-list.spec.ts` ~62). Run detail: back link "All runs", "Data" link, "Watch live" only with a cloud
  browser.
- Projects page: kit header (`h1` "Projects"); a load failure shows "The projects could not be loaded" with one
  "Try again".
- Root pages: error title "This page could not be loaded", not-found button "Go to the overview", loading "Loading".
- The legacy programs UI is gone: `/programs/*` pages and their redirects no longer exist (delete the redirect tests in
  `panel-redirects.spec.ts`; delete the spec if nothing is left). `/api/programs/...` engine routes STAY; do not
  change specs that call them.
- Compute Control is removed entirely: drop its Settings entry, page and permission mentions from specs and the
  `compute.nodes` part of `support/seed-fixtures.mjs`.
- Presets come from the settings key `panel.preset` in a settings file, not `FLUXIQ_PANEL_PRESET` (removed). Move the
  preset rounds in `run-isolated.mjs` and `panel-presets.spec.ts` to write a temp settings file and pass
  `FLUXIQ_SETTINGS_FILE`; delete the temp file after.
Screenshots: each screen at desktop and 390px wide, full page, into
`apps/web/test-results/panel-screens/<screen>-<width>.png` (ignored output).
Run (from the tree root; it builds the panel through the build cache, seeds an isolated host, starts and stops its
server; no model key):
`node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run pp-e2e -- node apps/web/e2e/support/run-isolated.mjs`
Rerun one spec after a fix with `--skip-build --only e2e/<spec>`. Leave no server or browser running; check before
you finish (only processes you started). Do not run unit vitest, `pnpm check`, `tsc --noEmit`, or whole suites.
Port 4000 is never used.
Acceptance: the full run-isolated pass is green on desktop-chromium; the report names every screen with its spec,
lists the screenshot paths, and lists product defects with causes.
Report: `C:/Users/osrs_/FluxStuff/fxwork/t1191/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/panel-product/e2e-specs.md`.
End with the return contract.
