# Brief: cloud-ops (sub-supervisor, Opus)

Goal: everything needed to run FluxIQ Cloud on a real server the moment the user provides one, proven
locally (user: all cloud testing local in Docker now; it WILL run on a real server with a domain; local
mirrors production and only config values differ). Nothing here calls a real cloud provider, DNS or mail.

Work:
1. VM driver (HC7): `platform/environments/vm/` implementing the environment driver behind a
   provider-portable port (AWS adapter first, Google Cloud and Azure possible later), idempotent
   create/status/start/stop/resize/delete by operation id, partial-failure reconciliation, orphan detection
   by tags; implements I-ENV `viewerAddress`. Tested against a fake provider API only.
2. `@fluxiq/cloud` real-server mode: `fluxiq-cloud up|status|smoke|down` against a remote Linux host
   (generated config, ACME TLS through Caddy, secrets delivery, SMTP/Resend settings and its DNS records
   documented), rehearsed against a local Docker "remote" host.
3. Backup and restore (HC11): platform identity, commerce, workspaces, Flows, datasets, encrypted keys
   (keyring) and runner profiles together; a restore drill on a fresh volume proves sign-in, key decryption
   and tenant ownership. Account export. `fluxiq storage` inside the Docker image (`next.config.ts` trace
   include and a Dockerfile check).
4. Monitoring: readiness beyond health; alerts for stuck durable transitions, queue age, missing
   heartbeats, disk and backup failure, orphaned paid resources.
5. Release manifest (plan "Cohesive Release Strategy"): pinned Core, extension, browser-host, runner image
   and website versions; refuse unpinned artifacts.

Owns (Core): `packages/cloud/**` except the billing section files (commerce); `deploy/**`;
`packages/fluxiq/src/platform/environments/vm/**` (new); new backup, restore and export folders under
`packages/fluxiq/src/platform/`; `apps/web/next.config.ts` and the web Dockerfile; monitoring under
`apps/web/src/server/readiness/**`; `docs/architecture/cloud-platform.md` (commerce edits only its Prices
section) and new operator runbooks.
Must not touch: `platform/environments/{docker,model,runtime,storage,enrolment}/**` beyond implementing the
interface; commerce; iam; panel pages; the extension (the runner image is remote-viewer's).

Read: `briefs/common.md`; plan sections "Capacity, Availability And Service Operations", "Cohesive Release
Strategy", Phase 3 in `C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan.md`;
`C:/Users/osrs_/FluxStuff/fxwork/.held/hosted-cloud/hosted-cloud.md` HC3, "I5" and t953; Core
`docs/architecture/cloud-platform.md`.

Acceptance: `fluxiq-cloud up`, `smoke`, `down` pass in `service` and `self-hosted`, and the normal local panel
(`node scripts/run-fluxiq-web.mjs`) still starts; a backup, wipe and restore drill passes on Docker; the VM
driver passes idempotency and partial-failure tests on the fake provider; the release manifest is generated
and an unpinned input fails it. Team: about 4 workers (worker-heavy for restore integrity and the driver).
