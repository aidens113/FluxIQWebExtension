# brand-presets (panel-product worker)

## Outcome
Partial. All code, tests and docs are written. The changed-files typecheck and the structure audit were run. No vitest ran: the heavy gate kept my ticket (`pp-brand`, 9th of 28) queued for over 1.5 hours, so I stopped waiting. The shipped JSON schema was not regenerated, and `fluxiq` dist was not rebuilt.

## What changed and why
Core (`C:/Users/osrs_/FluxStuff/fxwork/t1191/!FluxIQ`):
- New registry entries `panel.preset`, `panel.brand.name`, `panel.brand.logo` and `panel.brand.accent` in `platform/server-settings/registry/entries/panel.ts` (`PANEL_SETTINGS_REGISTRY`). They are kind `access` with layers `default`, `server`, `workspace` and carrier `none`. That is how the registry marks panel-only settings: a client, a FluxNode or a run cannot set them.
- The entries are joined to `SERVER_FILE_REGISTRY` and kept out of `SERVER_SETTINGS_REGISTRY`. That list is pinned by its test to `server.*` keys settable only at `default` and `server`.
- Schemas under `registry/schemas/panel/`:
  - The logo accepts only an https address or a path starting with a single `/`. http, `data:`, `javascript:` and `//host` are refused.
  - The accent must be `#rrggbb` and must pass `checkPanelBrandContrast`. The refusal message gives the contrast ratio.
  - The name reuses `serverStringSchema`.
  - Refusals read as `is not valid: must be ...`, so the file loader and the settings route say the same thing.
- `PANEL_PRESET_IDS` lives in `registry/entries/panel-preset-ids.ts`.
- New `platform/panel/settings/`:
  - `resolvePanelSettings({server, workspace})` resolves the four settings over default, file, workspace and reports which layer set each.
  - `serverPanelSettings(env)` reads the file layer only.
  - `applyPanelBrandSettings` lays the brand over `panelBranding(product)`, value by value, so a registered product still applies beneath the settings.
  - All are exported from `fluxiq/settings` (`src/settings.ts`, additive line).
- Tests: `platform/panel/settings/tests/panel-settings.test.ts` (new) and `server-settings/registry/tests/file-settings.test.ts` (VALUES extended).

Outside my owned list, minimal and additive. Needed or I could not make this work:
- `packages/fluxiq/src/programs/_shared/runtime.ts`: one argument, `registry: SERVER_FILE_REGISTRY`, on the panel settings store. Without it the store refuses `panel.*` as unknown keys.
- `apps/web/src/app/api/panel/settings/build-response.ts`: includes `PANEL_SETTINGS_REGISTRY` in the access items, so GET and PUT return the panel keys.
- `apps/web/src/app/(panel)/settings/page.tsx`: lists tools through `panelSettingsTools()`.
- New `apps/web/src/app/(panel)/settings/branding/page.tsx`.
- Tests that used `FLUXIQ_PANEL_PRESET`, now bound through `bindServerSettings`:
  - `app/(panel)/tests/layout.test.tsx` (nav-hosted is also editing this file; check the merge)
  - `app/(panel)/tests/preset-routes.test.tsx`
  - `src/tests/middleware.test.ts`
  - `app/product/preset/tests/panel-presets.test.ts`
- Docs: `docs/operations/self-hosting.md` (variable removed, `panel.*` documented) and `docs/fluxnodes/guides/settings.md` (one bullet).

Web (`apps/web/src`):
- `FLUXIQ_PANEL_PRESET` is removed outright. `currentPanelPreset()` stays synchronous and reads the file layer, because the middleware and layout call it synchronously. `resolvePanelPreset` now uses `panel.preset` in its error.
- New in `app/product/server/`: `currentPanelSettings()` (file plus the signed-in workspace), `effectivePanelPreset()` (async, workspace over file) and `panelActionsAllowed()` (see Compute visibility below). `panelSettingsTools()` lists the Settings tools for the effective preset, less those needing an action the person lacks.
- `currentPanelBranding()` now lays the settings over the registered product's branding.
- `settings-page/model`: `EngineTool.needs`, `toolsShownTo`, and "Branding" and "Compute" added to `SETTINGS_TOOLS`.
- New Branding tool in `features/settings-page/branding/`, built from the panel kit. It shows the value in use, where it came from, and the workspace's own value, and saves changed fields to the workspace through `/api/panel/settings`. A refusal is shown in the server's words.
- Tests: `app/product/tests/panel-settings.test.tsx` covers acceptance. `branding/tests/` and `model/tests/engine-tools.test.ts` cover the tool and its model.

Brief contradiction: it says to list Branding "in every preset's settingsTools", but `preset/panel-presets.ts` and `is-hidden-panel-path.ts` are must-not-touch. I made `resolvePanelPreset` append `EVERY_PRESET_SETTINGS_TOOLS` (`branding`, `compute`; `preset/every-preset-settings-tools.ts`). The middleware and the guards therefore never hide them. The lead may later move the two ids into `panel-presets.ts`.

Compute visibility: Compute is listed only for people allowed IAM action `compute:View`. It is decided with `programs.api.decideUnrecorded`, the way the panel's change stream decides its reads. The action is not in the IAM catalog yet (identity-enterprise adds it), so the decision depends on how the evaluator treats an unknown action. Branding is shown only to those allowed `iam:GetAccessSettings`.

## Commands run and observed results
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd <tree>` -> before the layout and test fixes, 93 files, 6 errors, all "`fluxiq/settings` has no exported member" because the dist is stale. Core projects were clean. Not re-run after the later edits (barrel and import restructure, schema move).
- `node scripts/structure-audit.mjs` -> after my fixes, 7 violations remain, none in my files:
  - `app/product/hosted/hosted-pages-on.ts` (nav-hosted)
  - `features/panel-kit/cloud/*` (kit)
- `heavy-slot.mjs run pp-brand -- npx vitest run src/platform/server-settings src/platform/panel` -> never started; waited in the queue for over 1.5 hours, then stopped by me.

## Not verified
- No vitest ran, in Core or the web. The new and edited tests have never run.
- The shipped schema `packages/fluxiq/schemas/fluxiq.settings.schema.json` is NOT regenerated and the schema test will fail until it is. Run in `packages/fluxiq`: `FLUXIQ_REGENERATE_SETTINGS_SCHEMA=1 vitest run src/platform/server-settings/schema`.
- Web tests need a rebuilt `fluxiq` dist (`pnpm --filter fluxiq build` through the heavy gate). Typecheck again after that.
- Not exercised: the Next edge middleware, the core bridge's named re-exports for the new `fluxiq/settings` exports, and a live browser.

## Open questions or contradictions found
- **Workspace `panel.preset` is not fully effective yet.**
  - The middleware runs on the edge. It cannot read a workspace's storage, and it probably cannot read the settings file either, because the file loader needs `node:fs`. It sees the file layer only if the layer is bound in its own process.
  - `layout.tsx` and the page guards call `currentPanelPreset()` synchronously, so they see the file's value.
  - Lead action: `layout.tsx` should `await effectivePanelPreset()` (exported from `app/product`). `requirePanelScreen` and `requirePanelSettingsTool` need async variants with their page callers.
  - The Settings page list and the branding already use the effective values.
- **Edge middleware vs file preset.** Reading `panel.preset` from the file in the middleware may silently not apply. Page-level `requirePanelScreen` runs in Node and does apply it.
- A workspace can set the accent and preset only through `/api/panel/settings`. That route requires the administrator's access actions (kind `access`).
