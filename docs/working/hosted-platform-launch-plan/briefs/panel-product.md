# Brief: panel-product (sub-supervisor, Sonnet)

Goal: the MVP launch plan's W5 remainder, the Core web panel as a hosted product. Retire the legacy
`/programs/*` UI and its API routes if anything is left (P4); per-use-case panel configuration, meaning
branding (name, logo, accent) and feature presets, set from the self-host settings file and the panel
(P5; settings resolve through the standing order: Core default, self-hoster file, panel, client, FluxNode,
run); one end-to-end spec per panel screen (P6); and the app navigation the plan names: Overview, Runs,
Environments, Flows, Data, API and access, Usage and billing, Settings, with hosted-only entries hidden in
local and self-hosted modes unless their feature is on.

Owns (Core): `apps/web/src/app/(panel)/**` except the new `environments/`, `billing/`, `usage/` and
`security/sso/` subfolders other workstreams create; the panel navigation component and layout;
`apps/web/src/app/api/programs/**` and any `programs` UI; `apps/web/src/app/product/**`;
`packages/fluxiq/src/platform/panel/**`; the branding and preset part of `platform/server-settings/**`;
`apps/web/e2e/**`; panel docs.
Must not touch: `packages/ui-components/**` chat (shared with every client; only theme tokens if a preset
needs a token, and say so); environments, billing, SSO, connect, sign-in pages; `apps/web/src/lib/fluxiq.ts`.

Read: `briefs/common.md`; `C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/mvp-launch-plan.md`
"W5" and "I2. Brand tokens"; the plan's "Journeys And Product Surfaces" in
`hosted-platform-launch-plan.md`; Core `docs/architecture/` panel and settings docs.

Acceptance: no `/programs` route, page or component remains (grep proves it) and nothing calls one; a preset
in the self-host settings file changes the brand and hides a feature, and the panel shows it; every panel
screen has a passing Chromium e2e spec (run through the heavy gate); navigation hides hosted entries in
local mode. No live model call. Team: about 3 workers (worker).
