# Brief: cloud-ops / backup-restore (worker-heavy), phase A

Goal: HC11 encrypted backup and restore of a FluxIQ root, account export, and the `fluxiq` command inside the
Docker image. Phase B (a later message to you): `fluxiq-cloud backup|restore` and a Docker wipe-and-restore drill.
Tree: Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1188/!FluxIQ` (edit only there; never git-mutate).
Owns: `packages/fluxiq/src/platform/{backup,restore,export}/**` (new); `packages/fluxiq/src/server/cli/backup/**`
(new) plus its one line in `server/cli/run-command.ts` and barrel lines in `server/cli/index.ts` and
`platform/index.ts`; `apps/web/next.config.ts`; `deploy/docker/Dockerfile` and a new `deploy/docker/` image check;
new runbook `docs/operations/backup-and-restore.md`; the Backups and Restore sections of `docs/operations/self-hosting.md`.
Must not touch: `packages/cloud/**` (another worker now), `platform/environments/**`, commerce, iam, `apps/web/src/**`.
Read first: `briefs/common.md` in `C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/`;
Core `docs/operations/data-and-state.md` (Root Paths, Layout v3, Secret Key State), `docs/operations/self-hosting.md`
(Backups, Restore), `platform/custody/keyring/**`, `server/cli/storage/**`, `server/data-root-owner/**`.
Build (design is yours; data integrity is the point):
- `fluxiq backup create --root <dir> --keyring <file> --key <backup-key-file> --out <file>`: a consistent
  snapshot of the whole root (platform identity, commerce ledger, workspaces, Flows, datasets, runner profiles,
  environment records; NOT cloud-data's derived Postgres mirror, which restore rebuilds) taken with the server stopped or through SQLite's own backup, never a raw copy of a live
  database; plus the host keyring; one archive encrypted and authenticated under the backup key (Node crypto,
  no new dependency); a content manifest with hashes inside. The backup key is never in the archive.
- `fluxiq backup restore --archive --key --root <empty dir> --keyring-out <file>`: refuses a non-empty root,
  verifies the whole archive before writing anything, writes owner-only files.
- `fluxiq backup verify --root --keyring`: proves the restore: accounts can sign in (credential records intact),
  every sealed key decrypts with the restored keyring (counts only, never a value), every workspace has its owning
  account and every record belongs to its tenant. Exit non-zero on any failure, with a machine code.
- Every create writes `<root>/platform/backup/status.json`, shape fixed (monitoring reads it):
  `{ "schema": 1, "lastAttemptAt": ISO, "lastSuccessAt": ISO|null, "lastFailure": { "at": ISO, "code": string }|null }`.
- `fluxiq export account --root --account <id> --out <file>`: that account's own data (profile, workspaces it owns,
  Flows, datasets, key names, never key values, password hashes or sessions).
- `fluxiq storage` and `fluxiq backup` run inside the image (`next.config.ts` trace include; the Dockerfile copies
  the CLI; a check script fails the build when `fluxiq storage --help` or `fluxiq backup --help` does not run).
- Tests in each folder's `tests/`: round trip on a temp root built through Core's own stores; tampered, truncated,
  wrong-key and non-empty-root refusals; a key sealed before backup decrypts after restore; export excludes secrets.
Checks: `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run cloud-ops-backup -- pnpm --filter fluxiq exec vitest run src/platform/backup src/platform/restore src/platform/export src/server/cli`;
`node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd <Core worktree>`; `node scripts/structure-audit.mjs`.
Do not build the Docker image in phase A (phase B does, once the other worker's Docker work is done).
Report: `C:/Users/osrs_/FluxStuff/fxwork/t1188/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/cloud-ops/backup-restore.md`,
then the return contract from common.md.
