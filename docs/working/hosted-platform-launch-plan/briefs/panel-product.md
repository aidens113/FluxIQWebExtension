# Brief: panel-product (sub-supervisor, Opus; upgraded 2026-12-07)

**First, before anything else (user, 2026-12-07: "the cloud platform should be very unified UI/UX wise. It
should be as easy as a few clicks to run their flows in the cloud"):** you own the panel's single design.
1. Within your first unit, publish the panel's shared page kit (layout, page header, tables, empty, loading
   and error states, buttons, status chips, forms, dialogs, the cloud-browser status badge), built from the
   existing panel components and the brand tokens, documented in one short usage note, and tell the lead it
   is ready so every other workstream builds its pages on it.
2. Add "Run in cloud" to each Flow row and the Flow detail page, linking to `/cloud/run?project=&flow=`
   (I-CLOUD-LINK), shown when discovery's `cloudEnvironments` is true.
3. Review every new page another workstream builds (environments, viewer, `/cloud/run`, billing, usage,
   data, SSO) for consistency with the kit and the shared vocabulary in common.md; the lead sends you each
   one before merging. Your review lists exact changes; the owning workstream makes them.
The Data page `(panel)/data/**` now belongs to cloud-data.
4. You also own the shared chat (lead, 2026-12-07, after ux-acceptance found it had no owner): Core
   `packages/ui-components/src/chat/**` and `src/theme/**`, and the extension's chat adapter
   `apps/extension/src/panel/chat/**` (except hosted-sign-in's one cloud-button mount line), for
   ux-acceptance's chat defects (chats list, step cards, project switch) and kit consistency. The chat is
   shared by every client: no web terms in ui-components, and its ports stay client-neutral. This replaces
   the "must not touch ui-components chat" line below.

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
