# Brief: cloud-data design (worker-heavy, read-only on code)

Goal: write the cloud-data design (item 0) that the lead reviews before any code. User, 2026-12-07: "have data
stored in the cloud as well. Easy to data export or for user to connect to their flow data database via API or
possibly direct connection."

Read first: `docs/working/hosted-platform-launch-plan/briefs/cloud-data.md` (the workstream brief, owned paths,
acceptance), `briefs/common.md` (I-DATA, I-IAM names, rules), `reports/cloud-data/discovery.md` (what exists, with
paths). All under `C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/`. Code is in `C:/Users/osrs_/FluxStuff/!FluxIQ`
(Core, dev). Open source files only to settle a decision; do not re-survey what discovery.md already states.

Owned path (write only this): `C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/cloud-data/design.md`.
Must not touch: any code, any other document. No git, no Docker, no installs.

The design must decide, each with its reason and the Core files involved:
1. Data model a person sees: Flow -> dataset -> runs -> rows; "latest rows" vs history; collected vs processed answer
   (which is default, how the other is reached). Every run's result reachable from the run and the Flow.
2. How a workspace's projects, Flows and datasets are enumerated server-side for one workspace (multi tenancy:
   per-workspace roots), and how every path (panel, API key, mirror login) is pinned to the caller's workspace.
3. API resource shapes for `GET /api/platform/v1/data/**`: routes, JSON shapes, opaque cursor format, column filters
   (operators, typing from the stored schema), `since` for incremental pulls, errors (other workspace -> 404).
   API key auth through `KeySessionService` and IAM `data:Read`, `data:Export`, `data:ManageConnections`.
4. Export: one dataset or a Flow's whole history; CSV, JSON, NDJSON; streamed; full rows, never preview-limited.
   Whether the existing 10,000-row inline cap path is avoided entirely.
5. Change tracking: dataset writes do not append to the project `change_feed` and updated_at_ms misses processing.
   Choose between (a) a reconciliation sync from public services using a per-(run,dataset) fingerprint, and (b) a
   minimal hook in `framework/persistence/**` (not ours; would need the lead). State exactly what is requested of
   the lead if (b), as a stable interface. `since` and the mirror must use the same signal.
6. Postgres mirror: schema per workspace, table naming (safe identifiers from ids), column typing from the record
   schema, a runs table, idempotent upsert, drop-and-rebuild, where the sync runs (process, trigger, backoff), what
   happens when Postgres is down (never blocks a run).
7. Direct connection: per-workspace read-only role created/rotated/revoked from the panel; password shown once and
   stored only as needed (where, sealed how); TLS required; how the port is exposed in the `service` compose
   (new fragment `deploy/compose/data-mirror*`; cloud-ops wires the include); hba/grants that make cross-schema
   reads, writes and catalog snooping impossible; revoke ends live sessions.
8. Postgres client dependency: none exists. Check whether `pg` (or `postgres`) is available offline in the pnpm store
   (`pnpm store path`, look for it) and say which package to add and to which package.json.
9. `getWorkspaceDataBytes(workspaceId)` for commerce metering: what it counts and how, given no stored byte totals.
10. Owned-path gaps: the Data page body lives in `apps/web/src/features/data/**`, which the brief does not own; list
    every path outside the brief that the plan needs, so the lead can grant or refuse.
11. Worker partition: file-disjoint work packages (about 5 workers) with tier, owned paths, dependencies and the
    acceptance check each one proves, mapped to the brief's acceptance list.
Tenant isolation per path (panel, API, export, mirror, login) gets its own short section.

Keep it under about 300 lines. Use plain sentences. Return the contract with a five-line summary in Notes.
Report path: the design file itself.
