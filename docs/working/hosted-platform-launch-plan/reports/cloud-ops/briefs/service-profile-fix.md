# Brief: cloud-ops / service-profile-fix (worker-heavy, high priority)
Goal: service and self-hosted deployments start on the right profile and fail closed. Since Core's Settings E8
(6ec98dc4e) Core reads `server.*` only from its settings file (`FLUXIQ_SETTINGS_FILE`); the image and compose files
still set dead env names, so a service stack came up `local` with no provisioning listener (ux-acceptance UX-01:
`/signup` 404). `@fluxiq/cloud` already writes `env/fluxiq.settings.json` (real-server worker); finish the job.
Tree: Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1188/!FluxIQ` only; never git-mutate. All other workers are done.
Owns: `deploy/**` (not `deploy/cloud/release/**`), `packages/cloud/**` except billing files and the config `data`
section, `docs/architecture/cloud-platform.md` (not Prices), `docs/operations/{self-hosting,cloud-real-server}.md`.
Read: `C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/briefs/common.md`;
held notes `C:/Users/osrs_/FluxStuff/fxwork/.held/cloud-ops-real-server/core-image-profile-env-dead.md` and
`C:/Users/osrs_/FluxStuff/fxwork/.held/ux-acceptance/docker-cloud-settings-not-read.md` (never copy their security
detail under docs/); reports `reports/cloud-ops/real-server.md` and `backup-restore.md` beside this brief folder.
Do:
1. Image and compose fail closed: `deploy/docker/Dockerfile` ships a default settings file with
   `server.profile: "self-hosted"` and points `FLUXIQ_SETTINGS_FILE` at it; `deploy/compose/{service,self-hosted}.compose.yml`
   name a settings file carrying their `server.*` values; remove every dead env name (Dockerfile, compose,
   `deploy/env/*.example`, `deploy/docker/smoke.sh`). Find the real setting names in Core's settings schema.
2. Fix the image build: the backup worker's `deploy/docker/cli-check.mjs` fails it ("Cannot find package
   '@fluxiq/sdk'"). Trace the cause; the check must prove `fluxiq storage --help` and `fluxiq backup --help` run in the image.
3. `@fluxiq/cloud` accepts and validates `settings.server.profile` (must match what `mode` requires; a mismatch is
   refused with its path) instead of refusing it; the bundle's settings file carries `panel.preset` when the config sets
   it (`FLUXIQ_PANEL_PRESET` no longer exists). Keep edits in `parse-cloud-config.ts` additive (others edit it).
4. The HTTP-to-HTTPS redirect keeps a non-default host port (18443 must not redirect to 443): fix where the redirect is
   generated and add a test.
5. Smokes assert the profile: service smoke checks discovery says `service` and the provisioning listener answers;
   self-hosted smoke checks `self-hosted`.
Live acceptance (each docker step through the gate, project `cloud-ops`, local-docker driver, `up --build` once):
`up`, `status`, `smoke`, `down` twice in service (`examples/local.config.json` with project `cloud-ops`) and in
self-hosted; label filters empty afterwards. Then the local panel still starts: from
`C:/Users/osrs_/FluxStuff/fxwork/t1188/!FluxIQWebExtension` run `node scripts/run-fluxiq-web.mjs`, see it serve, stop it.
Checks: `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run cloud-ops-cloud -- pnpm --filter @fluxiq/cloud exec vitest run`;
`node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd <Core worktree>`; `node scripts/structure-audit.mjs`
(allow it several minutes). Check the queue with `heavy-slot.mjs status`; a ticket queued long before others is stale.
Update the held note's status line when fixed. Leave nothing of yours running.
Report: `C:/Users/osrs_/FluxStuff/fxwork/t1188/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/cloud-ops/service-profile-fix.md`,
then the return contract from common.md.
