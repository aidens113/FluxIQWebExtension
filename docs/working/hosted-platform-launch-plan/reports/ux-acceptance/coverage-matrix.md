# ux-acceptance coverage matrix

Status words: `exists` (on `dev` 82a4225a4, baseline now), `building` (a workstream is building it; rerun on
its merge), `unowned` (none left: the lead assigned both on 2026-12-07).

## Axes

- Modes: L = local panel (`node scripts/run-fluxiq-web.mjs`, or the seeded fixture host for screens),
  SH = `self-hosted` and SV = `service`, both via `fluxiq-cloud up` under our own project
  `ux-acceptance` (own ports, subnet and domain so we never collide with another workstream's stack).
- Roles: O = owner, M = member, B = billing admin (B only in SV; M in SH and SV).
- Widths: 1440, 1280, 768, 390. Browsers: Chromium (headed) everywhere; Firefox for the viewer, sign-in and
  the extension popup.
- States per screen: populated, empty, loading (throttled API), error (API answers 500), offline
  (context offline after load), slow network (CDP 3G profile), long names (120-character project and Flow
  names), long lists (the fixture's `scale1k` project).
- Checks per state: screenshot reviewed by eye; axe (serious and critical = defect); keyboard only (every
  control reachable by Tab, visible focus ring, Escape closes dialogs); contrast (axe `color-contrast` plus
  eye); brand tokens I2 (ink #0c0d0f ground, panel #111214, amber #f5b83d accent, Geist, 2px amber focus
  ring at 4px offset, no gradients, glows or icon tiles); copy lint (no em dash, no internal code such as
  `environment.no_client` or `E_*`, no raw ids or stack text, vocabulary "cloud browser" never
  environment/runner/VM, "Run in cloud", "Data", "Export", "API access"); one page kit (same header, table,
  empty/loading/error, button and chip styles as the reference page).

## Panel screens

| Screen | Route | Modes | Roles | Status | Owner for defects |
| --- | --- | --- | --- | --- | --- |
| Setup and owner claim | `/setup` | L SH | O | exists | identity-enterprise |
| Sign-up | `/signup` | SV | O | exists | identity-enterprise |
| Welcome mail + set password | Mailpit, `/welcome` | SH SV | O M B | exists | identity-enterprise (mail text), cloud-ops (delivery) |
| Sign-in, sign-out, re-sign-in | sign-in page | L SH SV | O M B | exists | identity-enterprise |
| Reset password | `/reset` | SH SV | O M | exists | identity-enterprise |
| Overview | `/` | L SH SV | O M B | exists | panel-product |
| Navigation shell (I-NAV) | every page | all | all | building | panel-product |
| Projects | `/projects` | all | O M | exists | panel-product |
| Chats list, new, rename, delete, search | `/chats`, `/chats/[id]` | all | O M | exists | panel-product (page and shared chat) |
| Flows list and detail, graph | `/flows`, `/flows/[id]`, `/graph` | all | O M | exists | panel-product |
| "Run in cloud" on Flow row and detail | `/flows*` | SV | O M | building | panel-product |
| Runs list and detail, progress, result | `/runs`, `/runs/[id]` | all | O M | exists | panel-product (page), hosted-runs (waits, states) |
| Data, preview, export, API access, Connect a tool | `/data` | all (mirror SV) | O M | exists (old) / building | cloud-data |
| Security: keys, people, devices, activity, sign-in, advanced | `/security/*` | all | O M | exists | panel-product; members/invites identity-enterprise |
| SSO | `/security/sso` | SV SH | O | building | identity-enterprise |
| Settings: keys, humanness, branding presets, saved logins | `/settings*` | all | O | exists | panel-product |
| Connect a client | `/connect*` | all | O M | exists | hosted-sign-in |
| Plans and checkout (fake, stripe-mock) | `/plans` | SV (404 elsewhere) | O B | exists | commerce |
| Billing, invoices, portal, cancel | `/billing` | SV | O B | building | commerce |
| Usage | `/usage` | SV | O B | building | commerce |
| Cloud browsers (create, start, stop, delete) | `/cloud` | SV | O M | building | remote-viewer (page), hosted-runs (API) |
| Live viewer: watch, take control, hand back | `/cloud/browsers/[environmentId]` | SV | O M | building | remote-viewer |
| Run in cloud launcher (I-CLOUD-LINK) | `/cloud/run?project=&flow=` | SV | O M | building | remote-viewer |
| Account export and delete | Settings/Security | SV | O | building | cloud-ops (export), commerce (cancel) |

## Extension surfaces (Chrome side panel, Firefox popup)

| Surface | Status | Owner for defects |
| --- | --- | --- |
| Install, first open | exists | hosted-sign-in |
| Server choice: local, FluxIQ Cloud, self-hosted | building | hosted-sign-in |
| Sign in (PKCE tab), revoke, reconnect | building | hosted-sign-in |
| Chat, chats list, switch project, step cards | exists | panel-product (ui-components chat, extension chat adapter) |
| Start-of-Flow permission question | exists | handlers-add-ons |
| "Run in cloud" button (opens `/cloud/run?project=&flow=`) | building | hosted-sign-in (`apps/extension/src/panel/cloud-button/**`) |

## Click budget (user: "a few clicks"; target three or fewer)

Counted from (a) a Flow row in the panel and (b) the extension's button, to the live view showing the run
moving, for: a person with a plan and a cloud browser; with a plan and no cloud browser; with no plan.
Every click, form submit and confirmation counts; page loads do not.

## Kit and vocabulary checks (lead, 2026-12-07)

The kit is Core `apps/web/src/features/panel-kit/` (usage note `reports/panel-product/kit-design.md`). A page
whose empty, error, loading or status state is not the kit's (`EmptyState`, `ErrorState`, `LoadingState`,
`SkeletonRows`, `StatusChip`, `CloudBrowserBadge`), or that uses a colour outside the tokens, is a defect
against its owner. UI text saying environment, runner or VM is a vocabulary defect. The run page carries a
"Watch live" link (panel-product). Method: compare each page's DOM against the kit's class names and the
computed colours against the token list, plus the screenshots side by side.

## Compute hosts and fleet (I-FLEET, I-COMPUTE-HOST; the fleet workstream builds; rerun on its merge)

| Journey | Modes | Role | Status | Owner |
| --- | --- | --- | --- | --- |
| C1 Settings, Compute, "Add a compute host": copy the shown `fluxiq compute join` command, run it on a second machine (rehearsal: a Docker-in-Docker container labelled `ux-acceptance`), host comes online, run a Flow on it in the cloud, watch it live | SH, SV (bring your own compute) | admin | building | fleet |
| C2 Host goes offline mid-run: the person sees "Your compute host is offline"; the run carries on when it returns (I-RUN wait, never a failure) | SH, SV | O | building | fleet, hosted-runs (run wait) |
| C3 Drain, then revoke a host: plain wording, running work finishes, no new placement | SH, SV | admin | building | fleet |
| C4 A cloud browser on a stopped provisioned worker VM starts with "Starting your cloud browser" | SV (fake provider) | O | building | fleet |
| C5 Settings, Compute: connect a cloud account (fake provider), use it for compute, start enough cloud browsers that the panel creates machines, leave it quiet until it drains and stops one; no run interrupted | SV, SH | admin | building | fleet |
| C6 Self-hosted with only enrolled hosts and more demand than room: the plain "Add 2 more compute hosts" message | SH | admin | building | fleet |
