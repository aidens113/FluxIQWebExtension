# cloud-ops sub-supervisor report (t1188), paused 2026-12-08

Outcome: Partial. The work is paused at the lead's request, at a natural stopping point. Every worker
dispatched has finished and been checked. Nothing is committed. All changes are in the Core worktree
`C:/Users/osrs_/FluxStuff/fxwork/t1188/!FluxIQ`; the extension worktree holds only these reports and briefs.

## What is done

- **Real-server mode of `@fluxiq/cloud`.** A `remote` driver deploys over SSH (it replaces the old `vm`
  name; aws, gcp and azure still refuse). It checks host keys strictly and sends secrets only over ssh's
  standard input. It was rehearsed live on a local Docker-in-Docker host with sshd: `service` passed its
  smoke (9 checks, including a cloud browser), `self-hosted` passed its smoke with Caddy's certificate
  issued by a local Pebble ACME server, `down` ran twice in each mode, and nothing labelled was left.
  `up` runs the extension builds itself, so a cloud browser needs no manual step. Every Caddyfile keeps
  the viewer-socket block, and 4779 is never published. A compose-fragment seam is in place for the
  data mirror. The runbook `docs/operations/cloud-real-server.md` covers SMTP, Resend and the DNS records.
- **Service deployments started as `local`, now fixed at the cause (closes ux-acceptance UX-01).** Since
  Settings E8, Core reads `server.*` only from its settings file. The image, both compose files and the
  cloud bundle now ship a settings file. The image refuses to start without a profile or with `local`.
  The dead env names are removed. `@fluxiq/cloud` accepts `settings.server.profile` and refuses one that
  does not match the mode. `panel.preset` goes into the bundle's settings file (my tree had no
  `FLUXIQ_PANEL_PRESET` in deploy files). The HTTP-to-HTTPS redirect keeps a non-default port, with a
  test. The smokes now assert the profile: the service smoke checks `service` and the provisioning
  listener, the self-hosted smoke checks `self-hosted`. Live on the local-docker driver: service smoke
  passed 11 checks, self-hosted 6, `down` twice in each, label filters empty, and the local panel served
  `/api/health` 200.
- **Backup, restore, verify and account export** (`fluxiq backup create|restore|verify`, `fluxiq export
  account`). The archive is encrypted and authenticated under a backup key that is never stored in it.
  Restore checks the whole archive before writing, and refuses a non-empty root. `verify` proves
  credentials, decryption of every sealed key (counts only) and tenant ownership. The worker found and
  fixed a hang that stopped every backup from finishing. `fluxiq storage`, `backup` and `export` run
  inside the image: the cli-check passed in the live image build.
- **Monitoring.** `GET /api/monitoring` is token-protected and answers 404 unless
  `FLUXIQ_MONITORING_TOKEN_FILE` is set. Its alerts cover disk, owner heartbeat and backup failed or stale,
  all wired. Probes with no Core source yet answer "not configured": stuck environment transitions (the
  store does not expose update times), queue age, enrolled-client heartbeats and orphans.
  `lib/fluxiq.ts` needs no change.
- **Release manifest schema 2** (`deploy/cloud/release/compose-manifest.mjs`). Each artifact is pinned:
  images by digest, commits as 40 hex characters, artifacts by sha256, plus package versions, client
  compatibility, runtime identity and migration ids. Each unpinned kind is refused with a named error.
  A manifest was composed from the real checkouts with fixture digests.
- **VM driver** (`platform/environments/vm/`). It has a provider-neutral port, an AWS adapter over an
  injected EC2 interface (no SDK), a fake EC2 with fault injection, and tests for idempotency,
  partial-failure reconciliation and orphans.
  **Superseded by fleet ruling D2:** its parts move into `platform/machine-providers/`. That is not done
  yet (see Next).

## Per worker

| Worker | Tier | Outcome | What I verified myself |
| --- | --- | --- | --- |
| vm-driver | worker-heavy | Done (Partial on the audit, now cleared) | Audit; typecheck; gated environments tests passed |
| real-server | worker-heavy | Done | Typecheck; audit; gated cloud tests 97/97. The live runs are its claim, repeated by service-profile-fix. |
| backup-restore (phase A) | worker-heavy | Done | Typecheck; audit; gated backup, restore, export and cli tests passed |
| release-manifest | worker | Partial (its audit timed out) | Re-ran its tests: node 20/20 pass, python 12 OK, `bash -n` ok; fixed its packing violation |
| monitoring | worker | Partial (its tests never ran: the gate queue was stalled) | Gated web tests 63/63, including the route-IAM contract |
| service-profile-fix | worker-heavy | Done | Typecheck; audit; gated cloud tests 97/97. The live run is its claim. |

## Integration edits I made

- `deploy/cloud/release/tests/compose-manifest.test.mjs`: split a packed statement onto separate lines
  (structure audit).
- `scripts/structure-audit/bounds-register.json`: registered EC2's `MinCount`/`MaxCount` as wire bounds
  for `vm/aws/aws-vm-provider.ts`. This is a shared file outside my listed paths, and the entry moves when
  D2 folds the code into machine-providers.

## Commands I ran and what I saw

- `node scripts/structure-audit.mjs` (Core worktree) -> `structure-audit: passed (478 warning(s), 1134 baselined)`.
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd <Core worktree>` -> `181 file(s) in 3 project(s), 0 error(s)`.
- `node --test deploy/cloud/release/tests/{release,compose-manifest}.test.mjs deploy/cloud/runtime/tests/host-config.test.mjs` -> 20 pass, 0 fail.
- `python -m unittest discover -s deploy/cloud/runtime/tests -p "test_*.py"` -> 12 tests OK. `bash -n deploy/cloud/release/launch.sh` -> ok.
- Gated test groups (cloud, fluxiq environments/backup/restore/export/cli, web readiness/monitoring/route-IAM): all passed.
  - `heavy-slot.mjs run cloud-ops-verify-cloud -- pnpm --filter @fluxiq/cloud exec vitest run` -> 17 files, 97 tests passed.
  - From `packages/fluxiq`: `heavy-slot.mjs run cloud-ops-verify-fluxiq -- node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/platform/environments src/platform/backup src/platform/restore src/platform/export src/server/cli` -> parallel 18 files, 129 tests; real-sql 13 files, 74 tests; "all groups passed".
  - From `apps/web`: `heavy-slot.mjs run cloud-ops-verify-web -- node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/server/readiness src/app/api/monitoring src/lib/app-route-iam` -> 15 files, 63 tests passed, route-IAM contract included; "all groups passed".
- `docker ps -a / volume ls / network ls / image ls --filter label=com.fluxiq.cloud.project=cloud-ops` -> 0 each.

## Needs the lead's attention

1. **Another lane's local panel may have been killed.** service-profile-fix stopped its local panel by
   killing every node process whose command line held `run-fluxiq-web.mjs`. That also ended a second
   process tree (root PID 17432), around 14:10 UTC, very likely another lane's panel. Restart it if a lane
   lost its panel.
2. **The release path still uses dead env names.** `deploy/cloud/runtime/write-config.py`,
   `release/launch.sh` and `build.mjs` still write them and supply no settings file. Since the image now
   refuses to start without a profile, that path fails closed until it writes one. This goes with the
   aws control-plane work, which merges the two deploy paths.
3. **The service stacks' profile (UX-01) is fixed.** The lead merged it into Core dev as 1a33ec601 on 2026-12-08.
   The release path in item 2 is still open.
4. **Files outside my paths need small follow-ups:**
   - `docs/architecture/dedicated-browser-environments.md`: its `vm` status row is stale.
   - `docs/README.md`: should link the new runbooks.
   - The SDK command table does not list `fluxiq backup` or `export`. They run from the engine's bin and
     the image.
   - The worker named small follow-ups in `SECURITY.md` and `apps/web/next.config.ts`.
5. **Self-hosted cloud browsers.** The config allows them now, but Core creates none without billing. That
   needs a Core change in `apps/**`, and D7 reshapes it anyway (a host agent beside Core, no Docker socket).

## Next (queued, not started; no new worker dispatched after the pause)

- D2: write `platform/machine-providers/port.ts` exactly as I-MACHINE-PROVIDER states, then the fake
  Docker-in-Docker adapter booting the pinned agent with its join token, then AWS, Google Cloud and Azure.
  This folds in and removes `platform/environments/vm/`, and adds `capacity()` (I-CAPACITY) and
  `verifyAttestation`.
- D7: `fluxiq-cloud up` runs one compute host agent beside Core, enrolled by a single-use bootstrap token
  (registered once, consumed once, file deleted after the join, never reused on a re-`up`; test all
  three). Remove Core's Docker socket. Add the `/api/platform/v1/compute/channel*` Caddy block (port 4780).
- Data mirror (G12): include `deploy/compose/data-mirror.compose.yml` in service and self-hosted, join the
  `data-mirror` network, generate the superuser and writer password secrets, a local self-signed TLS pair,
  and `data.mirror.publicPort` (bound to 127.0.0.1 locally).
- D13: sign the release manifest, add `images.computeHost`, and pin the signing key at join. Registry
  publishing, the aws, gcp and azure control-plane drivers, Terraform least-privilege rights, and the
  I-CLOUD-ACCOUNT AWS role template with external ID.
- Backup phase B: `fluxiq-cloud backup|restore` and the Docker wipe-and-restore drill; restore rebuilds the
  mirror. Monitoring: capacity alerts and wiring the "not configured" probes.

No compute host agent or enrolment work was started, so fleet needs no handover note.

## Not verified

- Anything against a real server, DNS, mail, Let's Encrypt or a cloud account (by design).
- The remote driver after service-profile-fix's changes.
- `panel.preset` being accepted by Core (needs t1191 merged).
- POSIX permission checks in the backup tests (they ran on Windows).
- ACME HTTP-01 behind the explicit http block.
