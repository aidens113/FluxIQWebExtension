# Brief: fleet (sub-supervisor, Opus; added 2026-12-07)

Goal: Core manages its own compute. User, 2026-12-07: "it needs to work for self hosted solutions as well!
some people/companies might wnat to use in house servers. It should be easy for people to run fluxiq in
compute client mode", "having it internally managed. EG calculate how many servers are currently needed,
distribute work accoridngly" and "that distribution would work same on self host envrionments as well, just
without the 3rd party cloud integraiton". Build I-COMPUTE-HOST, I-FLEET-MANAGER and the panel half of
I-CLOUD-ACCOUNT in `briefs/common.md`, exactly as stated there.

First, a design (`reports/fleet/design.md`, sent to the lead before building): the host agent and its
outbound channel (protocol, framing, reconnection, what a host may and may not be told to do), enrolment
tokens and the host credential bound to the host's own key, the compute environment driver (I-ENV including
`openViewerStream`, I-CAPACITY), placement, demand and scaling, drain, offline handling, profile save and
restore (encrypted with the workspace's key, removed from the host on stop) and its effect on start time,
the reconciler, pool settings, and how a single-machine install keeps working as today. Name each security
boundary and how it is tested. Then build in this order: agent, enrolment and an enrolled Docker-in-Docker
"in-house server" running an environment end to end; placement and profile moves across two such hosts;
the manager scaling a pool on cloud-ops' fake provider; Settings, Compute; cloud accounts.

Owns (Core): `packages/fluxiq/src/platform/compute/**` (new); a new agent package `packages/compute-host/**`
and its `fluxiq compute join` command (granted 2026-12-07: the additive lines in `packages/sdk/src/cli`, a new
`compute-usage.ts` there, and one line in `packages/fluxiq/src/server/cli/run-command.ts`);
`apps/web/src/server/compute/**`; the one `"vm"` to `"compute"` line in `environments/model` and the one compute
branch in `apps/web/src/server/environments/hosted`; the `compute` settings registry entries in
`packages/contracts/src/settings` and the `compute` section of the self-host file in `platform/server-settings`;
`apps/web/src/app/(panel)/settings/compute/**`; `apps/web/src/app/api/platform/v1/compute/**`; your own rows
in the route permission tables; operator and self-hoster docs for compute hosts.
Must not touch: `platform/machine-providers/**` (cloud-ops; import its port), `packages/cloud/**`, `deploy/**`,
`platform/environments/{docker,model,runtime,storage,enrolment}/**` beyond implementing the driver interface,
`platform/iam/**` (identity-enterprise adds your three names), the panel navigation (panel-product adds the
Settings entry), the extension.

Read: `briefs/common.md` (all of it); the plan's "Capacity, Availability And Service Operations" and
"Authentication Contract" in `C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan.md`;
Core `docs/architecture/cloud-platform.md` and `dedicated-browser-environments.md`;
`packages/fluxiq/src/platform/environments/docker/` for the driver interface and per-container limits.

Acceptance (all local, provider-free, Docker-in-Docker hosts): a host joins with the copied command and
appears online; an environment runs on it and its viewer streams through the host's outbound connection;
stopping it, then starting it, restores its saved logins on the other host; ten waiting starts on two
small hosts are placed and queued as the manager says; on the fake provider demand creates machines and a
quiet pool drains and stops one without interrupting a run; a revoked host is cut off at once; a reused,
expired or stolen token or credential is refused; self-hosted with only enrolled hosts shows the
"add hosts" message; the panel page has a passing Chromium e2e spec. Security findings go to
`fxwork/.held/fleet/`. Team: about 5 workers (worker-heavy for the channel, credentials, profile encryption
and the manager; worker for the page, docs and tests).
