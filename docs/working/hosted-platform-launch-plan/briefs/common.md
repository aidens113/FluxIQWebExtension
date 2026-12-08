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
- Stop only processes you started, by the PID you recorded when you started them (and their own children). Never
  kill by matching a command line, an image name or a port: other lanes run the same commands (a cloud-ops worker
  killed another lane's panel that way, 2026-12-08).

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
  the VM driver. Revised 2026-12-07 for I-COMPUTE-HOST: the viewer proxy never dials an address itself; it
  calls the driver's `openViewerStream(environmentId, signal): Promise<Duplex | undefined>`. The docker driver
  implements it by connecting to its `viewerAddress`; a compute host's driver opens it over the host's outbound
  connection, so Core never needs to reach a host. remote-viewer adds the method and the docker and fake
  implementations; fleet implements it for compute hosts.
  - Final shape (lead, 2026-12-08): the `EnvironmentDriver` interface carries `openViewerStream` and
    `capacity()` (I-CAPACITY), and no `viewerAddress`. That stays a private method of the docker driver.
  - Everything that opens a viewer stream uses the controller's own driver instance. hosted-runs exports
    `getHostedEnvironmentDriver(): Promise<EnvironmentDriver | null>` from `apps/web/src/server/environments/hosted`.
    A second instance built from settings would not hold the compute hosts' channels.
  - The viewer listener's port is the setting `server.environments.viewer.port`, default 4779.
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
- **I-AUTH-PRECEDENCE, one credential decides a request (lead, 2026-12-07).** A request that carries an API key
  (`Authorization: Bearer fxs1.…`) is decided by that key alone. This holds on every route: the panel's
  `/api/platform/v1/**` routes, cloud-data's routes and the FluxNode mount alike.
  - A panel cookie on the same request is ignored. It is never merged with the key, and it is never a reason
    to refuse the request.
  - A key that is malformed, expired, revoked or scoped to another workspace is refused (401 or 403), even when
    a valid cookie is present. The request never falls back to the cookie.
  - A request with no key is decided by its cookie, as today.
  This matches the FluxNode mount, so a client running in a browser that also holds a panel session behaves
  the same everywhere. cloud-data's W4a key channel follows it. Any route that reads both a key and a cookie
  uses one shared resolver, never a check of its own.
  - (lead, 2026-12-08) The same holds for every bearer credential, a paired client's token included: a bearer
    decides alone and the cookie is ignored. cloud-data builds the shared resolver in
    `apps/web/src/lib/workspaces/routes/`; other workstreams call it once it merges.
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
  environment driver exposes `capacity(): Promise<{ total, reserved, free }>`. Each of the three is
  `{ memoryBytes, cpus, environments }` (lead, 2026-12-08; "browsers" is a web word and stays out of Core).
  remote-viewer adds it to the docker driver: host totals come from `docker info`, and reserved is the limits of
  every container it holds plus the operator reserve setting, so free shrinks by the reserve. cloud-ops adds it to the
  VM driver (provider quota and an operator ceiling). hosted-runs enforces it: a start that does not fit now waits
  with a plain message ("Your cloud browser will start as soon as there is room") and starts when room frees, never
  a failure; a create that can never fit is refused before acceptance with a plain message.
- **I-FLEET deploying anywhere and managing servers (lead, 2026-12-07; user: "deploy this entire fluxiq system
  on any ... compute system, have it automatically manage servers"; AWS first, Google Cloud and Azure next).**
  Two layers, one release. (1) Control plane: `fluxiq-cloud up` with driver `aws` (then `gcp`, `azure`) applies
  the existing `deploy/cloud/<provider>` Terraform and launches the pinned release bundle on that VM; the same
  bundle on every provider. (2) Worker fleet: compute hosts managed by the fleet manager (I-FLEET-MANAGER,
  revised 2026-12-07; it replaces the fixed "one worker VM per account" rule: on FluxIQ Cloud's own pools a host
  still serves one workspace at a time, so tenants never share a kernel, and the manager sizes each workspace's
  hosts to its demand). A start that needs a new or stopped machine waits with "Starting your cloud browser"
  (I-RUN). Each release publishes digest-pinned images (Core, runner, compute host agent) to a registry the operator
  names; hosts pull by digest. The control plane's cloud identity gains least-privilege rights to manage only
  tagged worker VMs in its own network. Provider code sits behind one port (AWS adapter first, Google Cloud and
  Azure adapters on the same port, I-MACHINE-PROVIDER). Rehearsal: a fake cloud whose "VMs" are Docker-in-Docker
  containers, so the whole lifecycle runs on this machine. cloud-ops owns the control plane, the provider
  adapters, machine boot, images and Terraform; fleet owns hosts and their management.
- **I-COMPUTE-HOST, in-house servers join as compute (lead, 2026-12-07; user: "it needs to work for self hosted
  solutions as well! some people/companies might wnat to use in house servers. It should be easy for people to
  run fluxiq in compute client mode or something liek that where it acts as one of the compute servers that
  engine can use and control").** A compute host is any machine running the FluxIQ compute host agent; the engine
  places and controls environments only on compute hosts. Every worker VM in I-FLEET is one. Hosts come in pools
  of two kinds: provisioned (Core creates, stops, starts and deletes the machines through a provider adapter) and
  enrolled (machines a person runs themselves: in-house servers, on-premises racks, any rented server; Core never
  creates or deletes them, it places environments on them, starts and stops their containers, drains them and
  marks them offline when they go quiet). The Core machine itself is the first host of a single-box install, so
  today's `local-docker` setup is the one-host case of the same model.
  Joining is one copied command: Settings, Compute, "Add a compute host" shows
  `fluxiq compute join <panel address> --token <enrolment token>` (also as `docker run <host agent image> join
  ...`). Any machine with Docker can join; Linux first-class. The token is single-use and expires within an hour
  by default; an admin may create one with a use count and expiry for automated rollouts, in the panel or through
  the API with a key holding `compute:ManageHosts`. The host makes its own key pair (the private key never leaves
  it), trades the token for a short-lived host credential bound to that key and renews it; revoking the host in
  the panel ends it at once. The host only ever connects out, so it works behind company firewalls and NAT with no
  open port; container commands, health, capacity (I-CAPACITY sums every host) and the viewer stream all travel
  over that one connection, for every kind of host.
  Self-hosted Core uses any mix: its own machine, enrolled in-house hosts, and a provisioned pool in the
  company's own AWS, Google Cloud or Azure account. FluxIQ Cloud uses provisioned pools, and a workspace may also
  enroll its own machines there (bring your own compute): those serve only that workspace, never another
  tenant, and carry no compute charge. Placement is I-FLEET-MANAGER's. A host that goes offline shows the
  environments running on it as "Your compute host is offline" and their runs wait (I-RUN), never fail; a stopped
  environment whose host is offline simply starts elsewhere. Core's compute code speaks of hosts and
  environments only, no web words. Owner: fleet (new workstream, 2026-12-07; moved from cloud-ops), including
  the agent, enrolment, host credentials, Core `packages/fluxiq/src/platform/compute/**` (new), the agent package
  and its `fluxiq compute join` command, the panel page `apps/web/src/app/(panel)/settings/compute/**` (on the
  page kit; panel-product reviews it and adds the Settings entry) and `apps/web/src/app/api/platform/v1/compute/**`.
  IAM names `compute:View`, `compute:ManageHosts` and `compute:ManageCloudAccounts` (identity-enterprise adds
  them).
- **I-FLEET-MANAGER, Core works out how many servers are needed and spreads the work (lead, 2026-12-07; user:
  "having it internally managed. EG calculate how many servers are currently needed, distribute work
  accoridngly" and "that distribution would work same on self host envrionments as well, just without the 3rd
  party cloud integraiton").** One manager in `platform/compute/`, the same on every install.
  Demand is the resources (the per-environment limits) of every environment running, starting or waiting, plus
  scheduled runs due within a machine's start-up time, plus a headroom setting. Supply is the free room every
  online host reports (I-CAPACITY). Placement: each start goes to a host with room in the workspace's pools, in
  the order an admin sets, packing onto hosts already running so others can empty; a pool's tenancy is "one
  workspace per host" (fixed for FluxIQ Cloud's own pools) or "shared by the install's workspaces" (self-hosted
  default). A start that fits nowhere waits with I-CAPACITY's message and starts the moment room appears.
  Scaling, for pools Core can create machines in (a connected cloud account, I-CLOUD-ACCOUNT, or the operator's
  pool): when demand exceeds supply it creates enough machines at once, within the pool's minimum, maximum and the
  provider's quota; when supply exceeds demand plus headroom for a quiet period, it drains the emptiest host (no
  new work, running work finishes, never interrupted), then stops or deletes it. Pools Core cannot create machines
  in (enrolled servers, so a self-hosted install with no cloud account) get the same demand calculation and
  placement, and Settings, Compute says plainly what would help ("Add 2 more compute hosts to run everything
  without waiting"). Profiles are not tied to a host: when an environment stops, its profile (saved logins) is
  stored encrypted with the workspace's key in the install's storage and removed from the host, and the next
  start restores it on whichever host placement picks; this is what lets work move and hosts empty. A single
  machine install behaves as today. A reconciler compares records, provider machines and agent reports, repairs
  partial failures and removes tagged machines it has no record of. Pool settings (provider, region, machine
  size, minimum, maximum, headroom, quiet period, tenancy, order) are set in the panel or the self-host file only,
  never by a client, FluxNode or run (infrastructure, like keys and servers). Owner: fleet.
- **Fleet design rulings (lead, 2026-12-07, accepting `reports/fleet/design.md` section 1).** D1: a start never
  waits inside `driver.start`; hosted-runs calls fleet's `waitForRoom(spec, { signal, onStatus })` before
  `controller.start`, aborting drops the reservation, and the create and start routes answer 202 and finish in
  the background. D2: driver kind `"vm"` becomes `"compute"` (fleet edits that one line and adds the one
  `FLUXIQ_ENVIRONMENT_DRIVER=compute` branch in the hosted composition); cloud-ops' one-VM-per-environment driver
  is dropped. D6: self-hosted installs admit a dedicated environment by IAM alone (unbilled, source `install`);
  hosted-runs builds it. D7: every host is an agent, the Core machine's own included (`fluxiq-cloud up` runs an
  agent container beside Core enrolled by a bootstrap token; Core never holds the Docker socket); the `docker`
  driver becomes the library the agent's executor runs and is retired as a controller driver when compute lands.
  D8: hosts reach a display only through `docker exec <runner> fluxiq-runner viewer-relay` (remote-viewer adds the
  command to the runner image) and each environment gets its own network. D9: hosted-runs exports
  `scheduledDemand(withinMs)`. D10: fleet exports `environmentPlacement(environmentId)` for commerce's metering.
  D11 and D14: identity-enterprise adds an install-level resource for install pools and `compute:UsePool`. D12:
  the per-workspace profile key lives in `platform/compute/profiles/`, sealed by the install keyring. D13:
  cloud-ops signs the release manifest; hosts pin the release-signing key at join and run only signed images; the
  provider port gains `verifyAttestation`. Fleet's channel listener is port 4780 behind one Caddy block
  `handle /api/platform/v1/compute/channel*` that cloud-ops keeps in every config it writes.
- **I-MACHINE-PROVIDER (cloud-ops writes the port file first, fleet codes against this text meanwhile).** Core
  `packages/fluxiq/src/platform/machine-providers/port.ts`: `MachineProvider { kind: "aws" | "gcp" | "azure" |
  "fake"; verifyAccount(account); machineTypes(account, region) -> { id, cpus, memoryBytes }[]; createMachine(account,
  { operationId, region, machineType, diskBytes, joinToken, agentImage, tags }) -> { machineId };
  startMachine / stopMachine / deleteMachine(account, machineId, operationId); listMachines(account, { tags }) ->
  { machineId, state, tags }[]; quota(account, region) -> { machinesLeft? }; verifyAttestation(account,
  machineId, evidence) -> boolean }`, every mutation idempotent by
  `operationId`. `account` is a reference to a connection the panel holds; adapters resolve its credentials only
  inside the call and never log them. A created machine boots the pinned host agent and joins with the given
  token, so provisioned and enrolled hosts are the same to the manager. Adapters: fake (Docker-in-Docker) and AWS
  first, then Google Cloud and Azure. Owner: cloud-ops (`platform/machine-providers/**`, replacing the
  `platform/environments/vm/**` plan).
- **I-CLOUD-ACCOUNT, connect a cloud account in a few clicks (lead, 2026-12-07; user: "so users will be able to
  launch compute servers by just adding aws credentials and clicking a button?").** Settings, Compute, "Connect a
  cloud account". AWS first: the panel opens AWS's console with a prefilled one-click template that creates a
  role limited to FluxIQ-tagged machines in one network, trusting this install with an external ID; the person
  clicks Create and the panel verifies it. No long-lived key to paste. An install running outside AWS, with no
  AWS identity to assume the role from, may instead paste an access key for a user limited to the same policy,
  stored encrypted like model keys and never shown again. Google Cloud and Azure follow with their own one-click
  equivalents. Then "Use this account for compute" makes a pool the fleet manager scales. Works on self-hosted
  installs and on FluxIQ Cloud (bring your own cloud: the provider bills them, no FluxIQ compute charge).
  Needs `compute:ManageCloudAccounts`, since it spends the account's money. Owners: cloud-ops (templates,
  verification and adapters), fleet (the page, the stored connection and pools).
- **Idle stop (hosted-runs).** A cloud browser with no run and no open viewer for the idle period (a setting,
  resolved through the standard settings order, operator default in the self-host file) is stopped, keeping its
  profile volume and logins; the next run or viewer starts it again (I-RUN). Billing is unchanged: a dedicated
  browser is paid while held, running or not. commerce meters running intervals for our cost reports.
- **The web client in the container (remote-viewer).** A cloud browser is one Docker container: Chromium with
  the FluxIQ web extension build loaded and paired to its own tenant, drawn on Xvfb with VNC on the internal
  network only, brought up by `fluxiq-cloud up` and the environments API with no manual step.
