# Brief W3 mirror (worker-heavy)

Goal: the derived Postgres mirror and the per-workspace read-only login ("Connect a tool"): one database per
workspace, one table per dataset plus `_tables`, `_runs` (with `text_answer`) and `_sync`, kept in step from the
workspace ledger, dropped and rebuilt exactly on demand; logins created, rotated and revoked; TLS required.

Read: `briefs/checks.md`; `reports/cloud-data/interfaces.md` (I3, I5 binding; "Lead rulings" override design.md);
design.md sections 6, 7 and 8 (naming, typing, upsert, rebuild, roles, grants, pg_hba, SCRAM verifier, revoke).

Owns: Core `packages/fluxiq/src/platform/data-mirror/**` (new) and one additive export line in
`packages/fluxiq/src/platform/index.ts`; `packages/fluxiq/package.json` (add `postgres` pinned to one exact 3.4.x
version: run `pnpm --filter fluxiq add postgres@<exact>` online in the Core tree; the lead resolves the lockfile at
merge); Core `deploy/compose/data-mirror.compose.yml` and any `deploy/compose/data-mirror/` config files (postgres
conf, pg_hba, init); the data section of `packages/cloud` config only: `src/config/cloud-config-schema.ts` (a `data`
property), `src/config/types.ts` (its type), a new `src/config/check/data-rules.ts` wired into the existing checks,
and the regenerated `packages/cloud/fluxiq-cloud.schema.json`.
Must not touch: `platform/data-access/**` (W1, W2), `framework/**`, `apps/**`, other compose files, the cloud
driver, Caddy. cloud-ops includes your fragment, joins `fluxiq` to its network and generates secrets and the local
self-signed pair: document exactly what it must provide (volume, network, secret files, env names of I5, cert paths).

Rules: `postgres` is imported only by dynamic `import()` inside data-mirror. All identifiers through one quoting
function; all values bound. Passwords are 32 random bytes, turned into a SCRAM-SHA-256 verifier in Node before Postgres
sees them, returned once and never stored or logged. Sync reads each copy with the source's snapshot (answer view),
idempotent by fingerprint, one transaction per copy; Postgres errors back off 1 s doubling to 60 s with jitter,
without end, and never reach a run. Port config refuses 4000.

Tests: unit tests for naming, typing (monotone), the verifier (check it against a known RFC 7677 vector) and the
backoff with a fake clock. Integration through the heavy gate against a real `postgres:17` container you start with
label `com.fluxiq.cloud.project=cloud-data`, bound to 127.0.0.1 on a free port, with your fragment's conf and a
throwaway self-signed cert; remove it after. Prove, with `psql` inside the container or the `postgres` client over
TLS: the mirror equals a fake ledger's copies; drop and rebuild gives identical rows (compare a full ordered dump);
a reader reads its own tables, cannot write (INSERT, CREATE, temp tables), cannot connect to another workspace's
database or list its tables, is refused without TLS, and is refused (and its session ended) after revoke; rotate ends
old sessions; Postgres stopped mid-sync recovers without loss.

Acceptance: those tests pass; typecheck-changed and the structure audit in the Core tree; the cloud config schema test
(`packages/cloud/src/config/tests/cloud-config-schema.test.ts`) passes. Report: `reports/cloud-data/w3-mirror.md`.
