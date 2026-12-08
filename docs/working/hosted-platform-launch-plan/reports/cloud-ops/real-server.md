# Worker report: real-server (cloud-ops, t1188)

## Outcome

Done.

- `@fluxiq/cloud` has a `remote` driver. It replaces `vm`, with no alias, and `fluxiq-cloud up|status|smoke|down`
  deploys over SSH with strict host keys.
- Both acceptance runs passed live against the local Docker-in-Docker and sshd rehearsal host, project
  `cloud-ops`:
  - **Service:** up, status, a second idempotent up, smoke 9/9 (a cloud browser created and enrolled on the remote
    host), then down twice.
  - **Self-hosted:** the same steps, with smoke 5/5 and Caddy's certificate from Pebble through `acme_ca`.
- Afterwards all four `--filter label=com.fluxiq.cloud.project=cloud-ops` listings were empty.
- Getting there needed one root-cause fix inside the package: Core's server settings now go in the settings file.
  A related finding in `deploy/**`, which I do not own, is held outside docs/ (Open questions, item 1).

## What changed and why

All edits are in the Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1188/!FluxIQ`, inside the owned paths:
`packages/cloud/**` (billing files, the config's `data` section and `src/backup/**` untouched),
`docs/architecture/cloud-platform.md` (Prices section untouched) and the new
`docs/operations/cloud-real-server.md`.

### The remote driver (`driver: "remote"`, replaces `vm`, no alias)

- Config: `remote: { host, port (default 22), user, identityFile, knownHostsFile, dir }`
  (`src/config/cloud-config-schema.ts`, `types.ts`, `parse-cloud-config.ts`). The schema patterns refuse a host,
  account or folder that a shell or ssh could misread: a host must start with an alphanumeric, so
  `-oProxyCommand=...` is refused; the user follows the POSIX account pattern; the folder is absolute with no `.`
  or `..` segment. `src/config/check/remote-rules.ts` requires the section with driver `remote` and refuses it
  with any other driver. `aws`, `gcp` and `azure` still refuse every command except `render`.
  `fluxiq-cloud.schema.json` was regenerated from `CLOUD_CONFIG_SCHEMA`.
- `src/drivers/remote/`:
  - `ssh-arguments.ts`: `-T -i <key> -p <port> -l <user>`, plus `BatchMode=yes`, `IdentitiesOnly=yes`,
    `IdentityAgent=none`, `StrictHostKeyChecking=yes`, `UserKnownHostsFile` and `GlobalKnownHostsFile` set to
    the configured file only, `UpdateHostKeys=no`, every forwarding off and `LogLevel=ERROR`. Host keys are never
    disabled or learned.
  - `shell-quote.ts` and `shell-command.ts`: every word is single-quoted for the remote shell.
  - `tar-archive.ts`: an in-memory ustar archive of the bundle.
  - `remote-host.ts`:
    - each `docker` command is one ssh call;
    - stdin (secrets, image archives) is carried by ssh's stdin;
    - the bundle goes to `<dir>/deploy` with `tar -x`;
    - images are delivered by `docker image save` here and `docker image load` there, only when the image ids
      differ, and the loaded id is verified.
  - `remote-driver.ts`.
- `src/drivers/compose/`: one Compose deployment (`up`, `down`, `status`) shared by both hosts through the new
  `DeploymentHost` port (`src/drivers/types.ts`). `local-docker` is now `localHost` plus this shared deployment.
  - Images are always built on this machine, and Compose runs `up --no-build` on the host.
  - State records `composeDir`, `buildPulledImages` and `sentImages`.
  - With the remote driver, `down` on this machine removes only the images it sent (recorded, and still carrying
    the project label) and the base images its builds pulled. It removes nothing else that carries the label, such
    as the rehearsal host's own image.
- Secrets: the one-shot secrets-volume sync runs on the remote engine with the JSON on ssh stdin. No secret is in
  argv, env, a remote file, a log or the state file. A unit test checks all four.
- `CommandRequest` gains `input` (bytes or text) and `inputFile` (streamed into stdin). `nodeCommandRunner` pipes
  both.
- Smoke:
  - its Docker commands run on `driver.engine`;
  - HTTPS connects to `remote.host` with the deployment's name and pinned root (`pinned-https.ts` `connectHost`);
  - Mailpit is read on the host's engine with a one-shot fetch (`smoke/engine-inbox.ts`), because Mailpit listens
    on the host's loopback only.
- `status` prints which engine it is on, and when the engine is unreachable, says why.

### `up` produces the runner image

- `environments.runner.prepare` holds commands that `up` runs in the extension checkout before `docker build`,
  each as program plus words. On Windows they run through `cmd.exe /d /c`, so words are restricted to
  `[A-Za-z0-9@+=:,./_-]`.
- A failing command stops `up`, names the command, and builds no image.
- The examples run `pnpm --filter @fluxiq-web-extension/extension build` and
  `pnpm --filter @fluxiq-web-extension/browser-host build`.
- `environments` is now allowed on self-hosted, on either profile. On a service it stays local-profile only and
  needs a plan that sells a dedicated browser.

### ACME through Caddy, rehearsed against Pebble

- `sinks.acme` (local profile only, and refused on production) adds Pebble to the sinks file:
  - pinned by digest: `ghcr.io/letsencrypt/pebble@sha256:0c81f05d...` (version 2, built 2026-11-11);
  - `-dnsserver 127.0.0.11:53`;
  - never published;
  - a labelled `pebble-certs` volume, filled from the image's `/test/certs` and mounted read-only into Caddy;
  - Caddy gets the site's name as an alias on the edge network.
- Inserted into the copied Caddyfile, after `email {$ACME_EMAIL}`: `acme_ca {$FLUXIQ_ACME_CA}` and
  `acme_ca_root {$FLUXIQ_ACME_CA_ROOT}`. Their values are set in the env file.
- The domain must end in `.test`, because Caddy never asks ACME for a `.localhost` name.
- Production keeps Let's Encrypt (`tls acme`, no `acme_ca`).
- `up` waits until Caddy serves a certificate that verifies against Pebble's issuing root, using a one-shot probe on
  the edge network. It then exports that root for pinning and for `runner_authority`. Pebble makes a new root on
  every start, so earlier roots are kept in a union.
- Inspected in the pulled image:
  - the layout is `/test/certs/pebble.minica.pem` and `/test/certs/localhost/{cert,key}.pem`;
  - its TLS certificate's names are `DNS:localhost, DNS:pebble, IP:127.0.0.1`;
  - the entrypoint is `/app`.

### Viewer socket and fragment seam

- `src/plan/viewer-socket-insertion.ts` goes into every Caddyfile the package writes:
  - the block `handle /api/platform/v1/environments/*/viewer/socket` → `fluxiq:4779` sits before the catch-all
    `handle {`;
  - it is skipped once `deploy/caddy/Caddyfile.example` carries the block itself.
- 4779 is never published.
- The fragment seam is `src/plan/compose-fragments.ts`: a `COMPOSE_FRAGMENTS` table of `{ file, when(config) }`.
  - Each chosen `deploy/compose/<file>` is copied and passed after the override.
  - cloud-data's data mirror is one line here.
  - A test covers it with a stand-in fragment.

### Mail

- Production takes exactly one of `email.smtp` (STARTTLS or TLS required) and `email.resendApiKeyFile` (Core's
  Resend sender: `server.email.sender: "resend"` and `server.email.apiKeyFile` from the secrets volume, in the
  settings file).
- The local profile refuses Resend.

### Core's server settings go in the settings file (found live, fixed in the package)

Core commit `6ec98dc4e` (Settings E8, 2026-12-05) made Core read every server setting only from its settings
file (`FLUXIQ_SETTINGS_FILE`), and deleted the env reads. The package still wrote them as env, and the compose
files and Dockerfile still set them. So every deployment ran Core as profile `local`, with no provisioning
listener and the gateway on 127.0.0.1. The first live runs showed it: the service smoke's provisioning call was
refused, and self-hosted discovery said `"local"`.

- New `src/plan/render/server-settings.ts` derives the `server` block from the config:
  - `profile`, `publicOrigin`, `trustProxy`, `setupCodeFile`;
  - `gateway.host` `0.0.0.0`, `gateway.port` 4777 and `gateway.allowedOrigins`;
  - on a service, `signup` and `provisioning.{tokenFile,listen,allowedCidrs}`;
  - `email.*`;
  - `environments.*`.
- `settings-file.ts` now always renders `env/fluxiq.settings.json`, merging that block section by section with the
  config's own `settings`.
- `service-env.ts` keeps only what Core still reads from env (`FLUXIQ_SETTINGS_FILE`, instance id and name,
  sign-up URL, commerce file) and Caddy's values.
- `config/check/settings-rules.ts` refuses a config `settings.server.*` value the package derives.
- Tests and docs were updated (`docs/architecture/cloud-platform.md`, "Core's Settings").
- Live after the fix: Core logged `Settings file: /run/secrets/fluxiq_settings (23 values)` and
  `Provisioning listener on 172.31.250.10:4780`.

### Which remote example rehearses what

- `examples/remote-rehearsal.config.json` (service) now uses `app.fluxiq.localhost` with `tls internal`.
  - Its smoke creates a dedicated browser only with the `fake` payment provider.
  - Core refuses `fake` on any origin but this machine's: `compose-commerce.ts`, "only an origin on this machine
    may use it". With `app.fluxiq.test` the checkout answered 503 `commerce.unavailable`.
- `examples/remote-self-hosted-rehearsal.config.json` keeps the ACME path: `.test`, `tls acme`, Pebble.
- The docs and README say which example covers what.

### Rehearsal host (`packages/cloud/rehearsal/remote-host/`)

- `Dockerfile`: `docker:29-dind`, plus openssh-server and tar, and a `fluxiq` account in group docker.
- `sshd_config`: keys only, one user, no forwarding.
- `entrypoint.sh`: makes a host key, installs the one public key, then hands over to `dockerd-entrypoint.sh`.
- `remote-host.ts` (`pnpm --filter @fluxiq/cloud rehearsal:remote-host up|down --config <example> --project <name>`):
  - builds the labelled image;
  - generates the key pair with `ssh-keygen` in `<config dir>/.fluxiq/remote-host/<project>/`, which git ignores;
  - runs the container `--privileged`, labelled, with a labelled engine volume, and with SSH, HTTP and HTTPS on
    free 127.0.0.1 ports (never 4000);
  - waits for sshd and the engine, and fails if the container stops;
  - writes `known_hosts` with exactly the host's key;
  - writes the config to deploy with.
- `down` removes only its own named and labelled container, volume and image, and its folder.

### Docs and examples

- `examples/remote-rehearsal.config.json` (service), `remote-self-hosted-rehearsal.config.json`,
  `remote-production.config.json` (Resend), and `prepare` in `local-environments.config.json`.
- README section.
- `docs/architecture/cloud-platform.md`: driver row, profiles, `up` and `down` steps, dedicated browsers with the
  security shape, smoke on remote, a new "The Remote Driver" section, "On A Real Server", "The Viewer Socket",
  and Limits.
- `docs/operations/cloud-real-server.md`: server, key and host key, DNS records (A/AAAA, CAA, SPF, DKIM, DMARC,
  return path), ports, mail, deploy, rehearse.

## Commands run and observed results

Logs are in `C:/Users/osrs_/AppData/Local/Temp/claude/s/151142623022/scratchpad/`.

### Unit tests, typecheck and structure audit

- `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run cloud-ops-cloud -- pnpm --filter @fluxiq/cloud exec vitest run`.
  The final run was the first step of the last gated run (`vitest4.log`): `Test Files 16 passed (16)`,
  `Tests 90 passed (90)`. Earlier runs:
  - Run 1: 6 failures. Two were real bugs found by the new tests and fixed: `shellQuote` lost its backslash, and
    the tar checksum overflowed into the type flag.
  - Run 2: 89 passed.
  - Run 3: 2 failures, both expected file and secret lists missing the new `fluxiq_settings`; fixed.
  - One attempt never ran: my own `timeout 3000` killed it while it was still queued (exit 124).
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1188/!FluxIQ`:
  `175 file(s) in 3 project(s), 0 error(s)`, run after the last code edits.
- `node scripts/structure-audit.mjs` (Core worktree): `3 violation(s) across 2 rule(s)`, none in my paths.
  - Two are `bounds-register` in `packages/fluxiq/src/platform/environments/vm/aws/aws-vm-provider.ts` (MinCount
    and MaxCount).
  - One is `statement-packing` in `deploy/cloud/release/tests/compose-manifest.test.mjs:81`.
  - My earlier failures (barrel imports, and the `mailpit-` prefix) are fixed.

### Live runs (gated, label `cloud-ops-cloud`)

Each live run ran inside one `heavy-slot.mjs run` ticket. Core's image was built from the committed
`deploy/docker/Dockerfile` (`git show HEAD:`), because the working tree's copy has the backup worker's in-flight
`cli-check.mjs`. That check failed the build with `ERR_MODULE_NOT_FOUND: Cannot find package '@fluxiq/sdk'`.

1. **Run 2, before the settings fix** (`live-all-run2.log`):
   - Service: up exited 0. Pebble ACME worked ("TLS: Caddy serves the site's certificate, issued by ACME from the
     Pebble sink."). Status and the second up were fine.
   - The service smoke failed at the provisioning one-shot (`fetch failed`).
   - The self-hosted smoke failed with `Discovery names the profile "local", not "self-hosted"`.
   - Down exited 0 twice in both modes, and the label checks were empty.
2. **Run 3, after the fix** (`live-all-run3.log`):
   - Self-hosted passed with `smoke passed: 5 checks (tls, discovery, no-billing, restart, teardown)`. ACME came
     from Pebble on `company.fluxiq.test`.
   - Down 1 and down 2 both printed "Removed 0 ...".
   - Host down removed 1 container, 1 volume and 1 image. The label checks were empty.
   - The service smoke on `app.fluxiq.test` passed tls, sign-up, email, isolation and payments.
   - It then failed at checkout: `503 commerce.unavailable`. Core logged that the fake provider is refused on
     `app.fluxiq.test`.
3. **Last run, service on the `.localhost` example** (`live-svc.log`):
   - Rehearsal host up, then up, status, second up: all exit 0.
   - Smoke: `smoke passed: 9 checks (tls, sign-up, email, isolation, payments, environments, restart, purge, teardown)`.
     - **environments:** the first account paid for a browser through the fake provider's signed completion. Its
       runner ran on `cloud-ops_runners` and enrolled at its workspace's gateway, labelled for the project and the
       environment, with no ticket in `docker inspect`. A repeated create returned the same browser; the next was
       refused (`entitlement-exhausted`); the second account was refused (`subscription-required`).
     - **purge:** deleting the account removed the browser's container and volume.
   - Down 1 and down 2 exited 0 ("Removed 0 ...", because the smoke's own final down had already removed
     everything). Host down exited 0.
   - Label checks: `docker ps -a`, `volume ls`, `network ls` and `image ls` with the project filter all printed
     headers only.

### Cleanup

- I removed `ghcr.io/letsencrypt/pebble:latest`, which I pulled to inspect its layout.
- I removed the empty `packages/cloud/examples/.fluxiq/`.
- No process or gate ticket of mine is left: `heavy-slot status` shows no `cloud-ops-cloud`, and I stopped the
  expired monitor's `tail`.

## Not verified

- **A real server, DNS, mail or Let's Encrypt.** None were touched, by design. The runbook's DNS records and
  ports are written, not exercised.
- **Remote production config.** `examples/remote-production.config.json` (Resend) is only checked by unit tests.
- **ACME together with a dedicated browser.** There is no single live run of both: Core's fake-provider rule
  forces them into separate examples.
- **Other environments.** `ssh` was tested only from Windows' OpenSSH client, against the Alpine DinD host.
- **`--keep-data`.** It was exercised only inside the smoke's restart step, not as a separate `down`.
- **Local images.** Unlabelled images that already existed locally (`caddy:2.10-alpine`, `axllent/mailpit`,
  `stripe/stripe-mock`, a dangling `node:<none>`) were left. I cannot tell whether a run of mine pulled them.
  `fluxiq-cloud/runner:rv-test` is another worker's.

## Open questions or contradictions found

1. **Held, security-relevant finding in `deploy/**`**, from the same Settings E8 root cause. It is not in my
   paths. It is recorded only at
   `C:/Users/osrs_/FluxStuff/fxwork/.held/cloud-ops-real-server/core-image-profile-env-dead.md`, for the lead and
   the owner of `deploy/**`. Deployments made with `fluxiq-cloud` are not affected after this change.
2. **Self-hosted dedicated browsers.** Core admits a dedicated browser only through cloud admission, which needs
   billing (`get-hosted-environment-controller.ts`).
   - So on self-hosted the settings, socket and runner image are in place, but Core creates none.
   - The self-hosted smoke does not try one.
   - Opening them needs a Core change in `apps/**`.
3. **Core refuses `fake` billing off this machine** (`compose-commerce.ts`). That keeps a `.test` ACME rehearsal
   from also creating a dedicated browser. If one run should prove both, Core would need to allow `fake` on a
   local-profile rehearsal origin. That is Core's choice, not the package's.
4. **Runner image (remote-viewer's `deploy/runner/Dockerfile`).** It needs no change for `up`.
   - It copies prebuilt `apps/extension/dist/chrome` and `packages/browser-host/dist`, and `up` now runs the
     config's `environments.runner.prepare` commands first. Those are the two `pnpm --filter ... build` commands.
   - The extension build requires a fresh Core library build. `scripts/check/core-build.mjs` names the command,
     and the rehearsal ran it first.
   - A from-source multi-stage Dockerfile would need Core in its build context, because the domain links Core by a
     relative path. That is why the prepare step exists.
5. **The heavy gate's queue ran 30 to 60 minutes** per ticket today, with one ticket per label at a time. The
   live runs therefore bundled vitest and the rehearsal under one ticket.
