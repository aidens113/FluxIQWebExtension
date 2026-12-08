# Brief: cloud-ops / real-server (worker-heavy)
Goal: `@fluxiq/cloud` real-server mode: `fluxiq-cloud up|status|smoke|down` deploying to a remote Linux host over
SSH, rehearsed against a local Docker "remote" host; and `up` brings up everything a cloud browser needs with no
manual step (user, 2026-12-07). Nothing touches a real server, DNS or mail.
Tree: Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1188/!FluxIQ` (edit only there; never git-mutate).
Owns: `packages/cloud/**` EXCEPT billing files (`config/check/billing-rules.ts`, `plan/render/commerce-config*.ts`,
`smoke/check/{checkout-journey,webhook,webhook-poster}.ts`, `smoke/{sign-stripe-webhook,stripe-mock-fixture}.ts`,
their tests), EXCEPT the config's `data` section (cloud-data) and `src/backup/**` (reserved); new runbook
`docs/operations/cloud-real-server.md`; the non-Prices sections of `docs/architecture/cloud-platform.md`. Not `deploy/**`
(the runner Dockerfile is remote-viewer's), `apps/**`, `packages/fluxiq/**`.
Read: `C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/briefs/common.md` (incl. I-DATA, "The web client in the container"); Core `docs/architecture/cloud-platform.md`; `packages/cloud/src/{drivers,plan,smoke/run}/**`.
Build (design is yours; one deployment shape, only config values differ):
- A `remote` driver (replaces the unbuilt `vm` name, no alias; aws/gcp/azure keep refusing): config
  `remote: { host, port, user, identityFile, knownHostsFile, dir }`; system `ssh` via the existing `CommandRunner`;
  strict host keys against the configured known_hosts, never disabled.
- The remote runs the same bundle `render` writes; images reach it by `docker save | ssh docker load` (or a
  registry pull by digest), never rebuilt there. Secrets go over ssh stdin into the labelled secrets volume
  (as `sync-secrets-volume.ts`): never in argv, env, a remote file, a log or the state file.
- Cloud browsers, no manual step: with `environments`, `up` itself produces the runner image (today it needs the
  extension and browser host built by hand first); if the runner Dockerfile cannot build from source alone, run
  the extension's own build from `up` and report what remote-viewer's Dockerfile should change. Allow
  `environments` in `self-hosted` and in the remote rehearsal; report the security shape (Core holds the engine).
- A compose-fragment seam: the plan renders and passes extra `deploy/compose/*` fragments chosen from the config,
  so cloud-data's `deploy/compose/data-mirror*` can be included in service and self-hosted by one line later.
- ACME through Caddy: production keeps Let's Encrypt; the rehearsal proves issuance against a local Pebble server
  (labelled) via `acme_ca`/`acme_ca_root`, rehearsal profile only (else say why; use `tls internal`). Every Caddy config
  you write keeps common.md's "Viewer socket" block before the catch-all; 4779 stays internal, never published.
- Mail: production SMTP/Resend settings (`smtp.resend.com` or Core's Resend sender); runbook lists DNS records (A/AAAA, CAA, SPF, DKIM, DMARC, return-path) and ports.
- Rehearsal host `packages/cloud/rehearsal/remote-host/` (Docker-in-Docker plus sshd, labelled
  `com.fluxiq.cloud.project=cloud-ops`), keys in the state dir, SSH/HTTPS on free local ports (never 4000).
Acceptance: unit tests with an injected runner (ssh argv, strict host keys, no secret in argv, idempotent up/down,
`down` only labelled/recorded, config refusals). Live, each docker step through the gate, project `cloud-ops`:
remote `up`, `status`, `smoke` (with a cloud browser created in service), `down` twice, in `service` and
`self-hosted`; then `docker ps -a/volume ls/network ls/image ls --filter label=com.fluxiq.cloud.project=cloud-ops`
empty. Docker Desktop runs (4 GB); never restart it.
Checks: `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run cloud-ops-cloud -- pnpm --filter @fluxiq/cloud exec vitest run`
(`acquire`/`renew`/`release cloud-ops-cloud` around a stack that stays up); `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd <Core worktree>`;
`node scripts/structure-audit.mjs` in the Core worktree.
Report: `C:/Users/osrs_/FluxStuff/fxwork/t1188/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/cloud-ops/real-server.md`,
then the return contract from common.md. Leave nothing of yours running.
