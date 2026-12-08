# Brief: brand-presets (worker, Sonnet) - panel-product team
Goal (P5): per-use-case panel configuration, set from the self-host settings file and the panel. Branding is
the product name, logo and accent colour; a preset is the named selection of screens and Settings tools
(`apps/web/src/app/product/preset/panel-presets.ts`: full, data-collection, task-automation), today chosen only
by the FLUXIQ_PANEL_PRESET environment variable. Make both real settings that resolve through the standing
order, lowest first: Core default, the self-hoster's settings file (`fluxiq.settings.json`), the panel
(workspace). Clients, FluxNodes and runs do not override these (they change what the panel shows, not behaviour
of a run): mark them panel-scope only the way the registry marks such settings. No backward compatibility:
replace the FLUXIQ_PANEL_PRESET variable outright and update its callers, tests and docs.
Tree: Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1191/!FluxIQ` (edit only there). Never run mutating git.
Read first: `docs/architecture/settings.md` (resolution, the file, the registry), `packages/fluxiq/src/platform/server-settings/**`
registry entries, `packages/fluxiq/src/platform/panel/brand/**`, `apps/web/src/app/product/**`.
Build: (1) registry entries `panel.preset` (one of the preset ids), `panel.brand.name`, `panel.brand.logo`
(an https or same-origin path; refuse anything else), `panel.brand.accent` (a hex colour; refuse one that fails
the existing contrast check, `check-panel-brand-contrast.ts`); regenerate the shipped JSON schema with the env
var named in `schema/file-schema.ts`. (2) The panel resolves preset and branding from these settings
(`current-panel-preset.ts`, `resolve-panel-preset.ts`, `app/product/server/**`), a registered product module's
branding still applies beneath the settings. (3) A Settings tool "Branding" (new folder
`apps/web/src/features/settings-page/branding/**`) where an administrator sees the effective values and where
each came from, and sets the workspace values; build it from the panel kit
(`apps/web/src/features/panel-kit`: PageSection, Field, Button, InlineNotice), never from features/programs.
List it in Settings and in every preset's settingsTools. Respect IAM like the other Settings tools. Also list
"Compute" (`/settings/compute`, "Compute hosts, cloud accounts and pools"; the fleet workstream builds that page) in
Settings beside "Saved logins", shown only to holders of IAM action `compute:View` (find how the panel reads the
person's allowed actions; do not invent a second way).
Owns: `packages/fluxiq/src/platform/server-settings/**` (panel entries only), `packages/fluxiq/src/platform/panel/**`,
`packages/fluxiq/schemas/fluxiq.settings.schema.json`, `apps/web/src/app/product/preset/{current-panel-preset,resolve-panel-preset}.ts`,
`apps/web/src/app/product/server/**`, `apps/web/src/app/product/tests/**` except `layout.test.tsx`,
`apps/web/src/features/settings-page/branding/**`, `features/settings-page/model/**`, `docs/architecture/settings.md`.
Must not touch: `features/panel-shell/**`, `app/(panel)/layout.tsx`, `preset/panel-presets.ts`,
`preset/is-hidden-panel-path.ts`, `features/settings-page/tools/**`, `features/programs/**`, `apps/web/e2e/**`. Stop and say what if you need one.
Checks: changed-files typecheck `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd <tree>`;
`node scripts/structure-audit.mjs`; vitest of the changed folders only, each through
`node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run pp-brand -- <command>`. If web tests refuse a
stale fluxiq dist, build it through the cache: heavy gate + `pnpm --filter fluxiq build`. Core's no-web-words check
stays green. Never `pnpm check`, `tsc --noEmit`, full builds or whole suites. Typecheck: `--cwd C:/Users/osrs_/FluxStuff/fxwork/t1191/!FluxIQ`.
Acceptance: a test where a settings file sets `panel.preset` and `panel.brand.*` and the panel's resolved preset
hides a screen and the branding shows the name and accent; a workspace value overrides the file; bad logo or
low-contrast accent refused with a plain message. Tree root for every command: the Core worktree above.
Report: `C:/Users/osrs_/FluxStuff/fxwork/t1191/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/panel-product/brand-presets.md`. End with the return contract.
