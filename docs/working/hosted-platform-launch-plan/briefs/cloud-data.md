# Brief: cloud-data (sub-supervisor, Opus)

Goal (user, 2026-12-07): "have data stored in the cloud as well. Easy to data export or for user to connect
to their flow data database via API or possibly direct connection." Interface I-DATA in common.md.

Work:
0. Design first (worker-heavy, lead reviews before code): where each run's datasets live today for cloud
   runs and for extension runs against a hosted server; the data model a person sees (per Flow, per run,
   latest rows, history); the API resource shapes; the mirror's schema per workspace and how it stays in
   step (outbox from Core's store, idempotent, rebuildable); tenant isolation for each path.
1. Stored in the cloud: every run's result and datasets land in the workspace's server store and show on the
   Data page, linked from the run and the Flow; nothing a person needs stays only in a browser.
2. Export from the panel: one dataset or a Flow's whole history, CSV, JSON and NDJSON, streamed for large
   sets; the full captured rows, never a preview-limited view.
3. Data API: `GET /api/platform/v1/data/**` (datasets, rows with cursor pagination, filters on columns,
   since-timestamp for incremental pulls), API keys through the existing SDK key and proof-session system,
   IAM `data:Read` and `data:Export`; the same in `@fluxiq/sdk` as a data client; documented with examples.
4. Direct connection: a Postgres mirror in the cloud stack, one schema per workspace, one table per dataset
   (plus a runs table), a read-only login per workspace created, rotated and revoked from the panel's Data
   page ("Connect a tool": host, port, database, user, password shown once, TLS required). No login can see
   another workspace's schema; the mirror is derived and rebuilt from Core's store on demand.
5. Panel Data page with the shared page kit: datasets, preview, export, API access, Connect a tool.

Owns (Core): `apps/web/src/app/(panel)/data/**`; `apps/web/src/app/api/platform/v1/data/**` (new);
`packages/fluxiq/src/platform/data-access/**` and `platform/data-mirror/**` (new); `packages/sdk/src/data/**`
(new); a new compose fragment `deploy/compose/data-mirror*` and the data section of `packages/cloud` config
(cloud-ops wires the include); `docs/architecture/cloud-data.md` and a `docs/fluxnodes/` data guide.
Must not touch: the dataset capture and storage internals in `framework/persistence/**` and answer-first
(read through their public services; if one is missing, ask the lead); `platform/iam/**`
(identity-enterprise adds your names); other panel pages; the rest of `deploy/` and `packages/cloud`.

Read: `briefs/common.md`; the plan's "Data Ownership, Security And Governance" and the custom-app contract's
data paragraphs in `C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan.md`;
Core docs on datasets and run data.

Acceptance (local Docker `service` rehearsal, provider-free): a cloud run's rows appear on the Data page and
in the mirror; export of a 10,000-row dataset is complete and exact in all three formats; the API pages
through all rows with an API key and refuses another workspace's ids; a BI-style client (`psql`) connects
with the read-only login, reads its own tables, cannot write, cannot see another workspace's schema, and is
refused after revoke; dropping and rebuilding the mirror restores it exactly. Team: about 5 workers.
