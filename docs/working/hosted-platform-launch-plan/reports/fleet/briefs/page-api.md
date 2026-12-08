# Brief: fleet / page-api (worker)

Goal: Settings, Compute in the panel, and the management API behind it. Design section 10. Read `_shared.md`
first. Code against `CORE/packages/fluxiq/src/platform/compute/model/compute-service.ts` (the fixed interface)
with its fake until driver-manager lands.

Owns:
- `CORE/apps/web/src/app/(panel)/settings/compute/**`.
- `CORE/apps/web/src/app/api/platform/v1/compute/**` except `challenge/`, `agent-image/`, `enrol/` and
  `hosts/[hostId]/credential/` (channel's).
- Fleet's own rows in `CORE/apps/web/src/lib/app-route-iam/contracts.ts` and
  `CORE/packages/fluxiq/src/platform/iam/catalog/app-route-actions.ts` (additive; never others' rows or the
  generated mirrors).
- The Chromium e2e spec for the page.

Must not touch: `platform/compute/**` (use it); `platform/iam/**` beyond your rows; the panel navigation;
`features/panel-kit/**` (import it only from its barrel); `features/settings-page/**` (the legacy Compute
Control tool, which panel-product removes).

Build, on the page kit only (`PageLayout`, `DataTable`, `StatusChip`, `Modal`, `AlertDialog`, `InlineNotice`,
`ResourceView`, and the rest), using the words "cloud browser" and "compute host":
- Compute hosts table: search and a status filter (online, reconnecting, offline, suspect, draining, joining,
  needs update). Each host's detail shows its id, joined-from address, last seen and age, OS, arch, Docker
  version, CPUs and memory confirmed and in use, its cloud browsers, and its recent activity (operations and
  reconciler repairs, newest 50 then "show older"). Actions: Drain, Update and Remove.
- "Add a compute host": a pool choice, the command `fluxiq compute join <origin>` and the token shown
  separately once (the docker form too), and advanced uses and expiry.
- Pools: a table and an edit dialog; rows from the server file are read-only.
- The demand notice ("Add 2 more compute hosts to run everything without waiting").
- Cloud accounts: "Connect a cloud account" through cloud-ops' AWS template URL and verify; an access key
  pasted only on an install outside AWS, sealed and never shown again; "Use this account for compute". This is
  the second step, after cloud-ops' adapter port exists.

IAM: `compute:View` for reads, `compute:ManageHosts` for tokens, hosts and enrolled pools,
`compute:ManageCloudAccounts` for accounts and provisioned pools. Mutations carry idempotency keys.

Tests: route tests (refusals, idempotency, no secret field in any response) and the page's Chromium e2e spec
through the gate.

Acceptance: passing route tests and the e2e spec; typecheck-changed and the structure audit are clean.
