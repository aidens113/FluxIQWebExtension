# Common rules for the 2026-12-07 MVP and cloud execution

Every brief in this folder points here. These rules bind every sub-supervisor and worker.

## Where you work

- Your workstream has its own task branch and worktree in both repositories, opened by the lead:
  `C:/Users/osrs_/FluxStuff/fxwork/t<NNNN>/!FluxIQWebExtension` and its nested Core
  `C:/Users/osrs_/FluxStuff/fxwork/t<NNNN>/!FluxIQ`. The lead gives you the id. Edit only there, never in
  the main checkouts (`C:/Users/osrs_/FluxStuff/!FluxIQ`, `!FluxIQWebExtension`) or another workstream's tree.
- Edit only the paths your brief owns. A path you need that another workstream owns: stop and say so in
  your report; the lead moves it. New files go in a new subfolder of your own.
- Never run mutating git (commit, merge, push, branch, stash, reset, checkout). The lead commits.
- Do not bump any package version. The lead bumps versions when it merges.
- Follow Core's own `AGENTS.md` and `docs/architecture/code-structure.md` when editing Core: one exported
  thing per file, a barrel in every directory, tests in a `tests/` folder beside their subject.

## Checks (user rules; do not exceed them)

- Typecheck only changed code: `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd <tree>`
  (once per repository tree you changed). Never `tsc --noEmit` on a package, `pnpm check`, `*:check`, a full
  package build, `pnpm test` or a whole vitest run. Those are the lead's twice-daily sweep.
- Structure audit, run directly: `node scripts/structure-audit.mjs` in each changed tree.
- Run every vitest group and every build through the heavy gate, one at a time per team:
  `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run <label> -- <command>`.
  Test the files you changed and the tests beside them, selected with `vitest related` where it fits.
- Build a library only when a run cannot start without it, through the build cache.
- Core's no-web-words check must stay green: no web term (page, site, browser, DOM, selector, click, tab,
  address) in Core's logical parts. The panel (`apps/web`) and HTTP API may use them.

## Never

- No paid model calls, no live Lab runs, no `--live-llm`. Model work uses scripted models or fakes.
- No deployment, DNS, Hostinger, real VM, real payment keys, Web Store or website publishing. Cloud work is
  rehearsed locally in Docker; payments go through `stripe-mock` or the `fake` provider.
- Port 4000 (NoMachine). Never use or publish it.
- Docker: remove only images, containers, networks and volumes your workstream created (label them
  `com.fluxiq.cloud.project=<your-label>`); never a global prune.
- No backward compatibility: no converter, alias or old-data reader. Change callers and data together.
- No capping a symptom (lower timeouts, retry or call caps, hidden errors). Fix the cause.
- Never print or commit a secret, key, token, cookie or recorded page data.
- Leave no background process running when you finish.

## Security findings

Both repositories are public. A report or note that describes an unfixed security weakness goes to
`C:/Users/osrs_/FluxStuff/fxwork/.held/<your-label>/`, never under `docs/`. Once fixed and merged it may be
documented normally.

## Reports

- Sub-supervisor: `docs/working/hosted-platform-launch-plan/reports/<your-label>.md` in your Core-paired
  extension worktree; your workers write `reports/<your-label>/<worker-label>.md`. Keep it short: what was
  built, the exact check commands and their observed output, what was not verified.
- Update the architecture docs your change makes stale (yours to own if your brief lists them).
- End with the return contract:

```text
Outcome: Done | Partial | Blocked
Changed: <files>
Validation: `<command>` -> <observed result, or "not run" and why>
Not verified: <what was not checked>
Report: <path>
Notes: <at most three lines>
```

## Stable interfaces (a change needs the lead)

- **I-ENV driver viewer address.** The environment driver interface in Core
  `packages/fluxiq/src/platform/environments/` gains `viewerAddress(environmentId)` returning the internal
  network address `{ host, port }` of that environment's display socket, or `undefined`. Never a published
  port. remote-viewer adds it to the interface and the docker and fake drivers; cloud-ops implements it in
  the VM driver.
- **I-IAM actions.** The IAM catalog and predefined policies (`packages/fluxiq/src/platform/iam/**`) belong to
  identity-enterprise, which adds these first: `environments:View`, `environments:TakeControl` (remote-viewer),
  `commerce:ManageBilling`, `commerce:ViewInvoices`, `commerce:SetSpendingLimit` and the predefined policy
  `BillingAdmin` (commerce). Others code against these names meanwhile.
- **I-PARK person-needed.** A takeover or any wait for a person parks the run through the existing
  person-needed ask in Core `runtime/parking` / `runtime/automation-parking`, never as a failure. Those folders
  belong to handlers-add-ons; others call them and do not edit them.
- **I-NAV.** The panel's navigation structure belongs to panel-product. Another workstream may add one entry
  line for a page it builds; the lead resolves the merge.
- **I-RUN.** A hosted run with no client or a stopped environment waits plainly for the person ("connect your
  browser" or "starting your browser"), never a loop or a failure. Only the result, the budget or the
  person's Stop ends a task.

Added 2026-12-07 (user: "a web client with vnc viewer dockerized ... where a user can easily launch flows in
the cloud from the platform"; the extension gets "just a button that leads to the core panel"):

- **I-CLOUD-RUN (hosted-runs).** `POST /api/platform/v1/environments/[environmentId]/runs` with
  `{ projectId, flowId, inputs? }` starts that saved Flow on that cloud browser, starting the environment
  first if it is stopped, and answers `202 { runId }` after durable acceptance. `GET` on the same path lists
  that environment's runs. IAM and tenant checks as every environment route; idempotency key honoured.
- **I-CLOUD-LINK (remote-viewer builds the page).** The panel page `/cloud/run?project=<projectId>&flow=<flowId>`
  (both optional) is the one place a person launches a Flow in the cloud: pick the project and Flow (or the
  ones in the link), pick or create a cloud browser, press Run, and land on the live view with the run's
  progress beside it. Every other entry (the extension's button, the panel's Flow pages) links here.
- **I-CLOUD-CAP (hosted-runs).** The server's discovery answer carries `cloudEnvironments: boolean`, true when
  this server can run Flows on cloud browsers for the signed-in person. Clients show cloud entry points only
  when it is true.
- **Few clicks (user, 2026-12-07: "It should be as easy as a few clicks to run their flows in the cloud").**
  From a Flow in the panel or the extension's button, a person with a plan is watching their Flow run in the
  cloud within three clicks. With no cloud browser yet, `/cloud/run` creates one for them instead of sending
  them elsewhere first; with no plan it shows the plan choice inline and comes back.
- **One unified UI (user: "the cloud platform should be very unified UI/UX wise").** Every panel page uses
  the panel's shared page kit (layout, page header, tables, empty, loading and error states, buttons, status
  chips, forms, dialogs), which panel-product owns and publishes first. No workstream styles its own
  variant; if the kit lacks something, ask panel-product through the lead. One vocabulary everywhere,
  panel and extension: "cloud browser" (never environment, runner or VM in the UI), "Run in cloud", "Data",
  "Export", "API access". panel-product reviews every new page for consistency before the lead merges it.
- **The page kit (panel-product, names fixed 2026-12-07).** Core `apps/web/src/features/panel-kit/`, imported
  only from its barrel: `PageLayout`, `PageSection`, `ResourceView` (every async section), `EmptyState`,
  `ErrorState`, `LoadingState`, `SkeletonRows`, `InlineNotice`, `DataTable`, `StatusChip`, `CloudBrowserBadge`,
  `Button`/`LinkButton`, `Field`, `Modal`, `AlertDialog`, `RunInCloudLink`, `cloudRunHref()`,
  `useCloudBrowsersAvailable()`. Usage note: `reports/panel-product/kit-design.md`. Colours from tokens only;
  no page-specific empty, error or status styles; never import `features/programs/components`.
- **Cloud page addresses (lead, 2026-12-07).** Every cloud page lives under `/cloud`, using the words people
  see: `/cloud` lists the person's cloud browsers, `/cloud/browsers/<environmentId>` is one cloud browser with
  its live view (watch by default, take control), `/cloud/run` launches (I-CLOUD-LINK). remote-viewer owns
  `apps/web/src/app/(panel)/cloud/**` (this replaces `(panel)/environments/**`). API paths stay under
  `/api/platform/v1/environments`.
- **I-DATA (cloud-data).** Every run's data is stored in the workspace on the server, cloud runs and
  extension runs alike, and is reachable three ways: export from the panel (CSV, JSON, NDJSON), a read API
  with API keys (`/api/platform/v1/data/**`, paginated, typed, also in `@fluxiq/sdk`), and a direct
  read-only database connection (a per-workspace read-only SQL login to a derived Postgres mirror, never
  the source of truth and rebuildable from it). cloud-data owns the panel's `(panel)/data/**` page. It
  exports `getWorkspaceDataBytes(workspaceId)` for commerce's storage metering.
- **Route permission tables (lead, 2026-12-07).** Each workstream adds only the rows for its own new routes to
  `apps/web/src/lib/app-route-iam/contracts.ts` and `packages/fluxiq/src/platform/iam/catalog/app-route-actions.ts`,
  and never edits another's rows or the generated mirrors by hand; the lead regenerates the generated files at
  merge. identity-enterprise owns the files' structure. Same for barrels such as `fluxiq/platform/index.ts`:
  additive export lines only.
- **Data page address (cloud-data).** `/data?project=<id>&flow=<id>&run=<id>` (all optional). panel-product
  adds a "Data" link on the run page and the Flow page; cloud-data owns `apps/web/src/features/data/**` and
  `(panel)/data/**`.
- **I-IAM, added names:** `data:Read`, `data:Export`, `data:ManageConnections` (cloud-data).
- **I-HOLD takeover (remote-viewer builds, hosted-runs wires; lead accepted 2026-12-07).** Core
  `packages/fluxiq/src/platform/environments/control/`, exported from `fluxiq/platform`:
  `environmentControlHolds(): { current(environmentId): EnvironmentControlHold | undefined; take({ environmentId,
  workspaceId, holderUserId }): EnvironmentControlHold; handBack(environmentId, holdId): boolean;
  whenFree(environmentId, signal?): Promise<void> }`. Before dispatching each action to a dedicated
  environment, hosted-runs checks `current`; if held, an in-flight action finishes, then the run parks through
  I-PARK as a person-needed ask ("You have control of your cloud browser. Hand it back to continue."), never a
  failure, and resumes on `whenFree`, reading the environment afresh as the new state. A run record carries
  its `environmentId` so the run page can link to the live view (panel-product adds the link).
- **Viewer socket (remote-viewer).** Its own listener in the panel process, setting
  `server.environments.viewer.port`, default 4779 (never 4000). It authenticates the panel session and checks
  `Origin` exactly on upgrade (no cross-site socket), binds loopback in local mode and the internal network
  in containers, and is reached in `service` and `self-hosted` through one Caddy block
  `handle /api/platform/v1/environments/*/viewer/socket` placed before the catch-all; remote-viewer adds that
  block in its tree and cloud-ops keeps it in every Caddy config it writes.
- **I-CAPACITY compute room (lead, 2026-12-07, after the user asked how compute management works).** Every
  environment driver exposes `capacity(): Promise<{ total, reserved, free }>` in the driver's resource units
  (memory bytes, CPUs, browsers). remote-viewer adds it to the docker driver (host totals from `docker info`,
  reserved = the limits of every container it holds, less an operator reserve setting); cloud-ops adds it to the
  VM driver (provider quota and an operator ceiling). hosted-runs enforces it: a start that does not fit now waits
  with a plain message ("Your cloud browser will start as soon as there is room") and starts when room frees, never
  a failure; a create that can never fit is refused before acceptance with a plain message.
- **Idle stop (hosted-runs).** A cloud browser with no run and no open viewer for the idle period (a setting,
  resolved through the standard settings order, operator default in the self-host file) is stopped, keeping its
  profile volume and logins; the next run or viewer starts it again (I-RUN). Billing is unchanged: a dedicated
  browser is paid while held, running or not. commerce meters running intervals for our cost reports.
- **The web client in the container (remote-viewer).** A cloud browser is one Docker container: Chromium with
  the FluxIQ web extension build loaded and paired to its own tenant, drawn on Xvfb with VNC on the internal
  network only, brought up by `fluxiq-cloud up` and the environments API with no manual step.
