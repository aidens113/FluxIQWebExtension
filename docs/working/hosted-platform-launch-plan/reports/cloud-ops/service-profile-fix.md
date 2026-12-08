# Report: service-profile-fix (t1188, cloud-ops)

## Outcome

Done. All five brief items are built and verified live in the Core worktree
`C:/Users/osrs_/FluxStuff/fxwork/t1188/!FluxIQ`. Nothing is committed.

One incident to act on: the step that stopped the local panel killed every `node.exe` whose command
line contained `run-fluxiq-web.mjs`. That was two process trees. One was mine. The other was very
likely a local panel another agent was running at the same moment (14:06 to 14:10 UTC), because my
panel logged `EADDRINUSE 127.0.0.1:4777` while something else held the gateway port. The other tree's
root was PID 17432, whose parent was PID 10820; both are gone now. If a lane's panel died around 14:10
UTC, this is why. It should be restarted.

## What changed and why

1. **The image and compose files fail closed.**
   - `deploy/docker/Dockerfile` drops the dead env names (`FLUXIQ_PROFILE`,
     `FLUXIQ_CLIENT_GATEWAY_HOST/PORT`).
   - The image ships `deploy/docker/fluxiq.settings.json` (`server.profile: "self-hosted"`, gateway
     0.0.0.0:4777) and sets `FLUXIQ_SETTINGS_FILE` to it.
   - The new `deploy/docker/require-profile.mjs` runs first in the CMD. It refuses to start when the
     settings file is missing, is not JSON, sets no `server.profile`, or sets any profile other than
     `self-hosted` or `service`. Core treats an unset profile as `local`, which a networked container
     must never run.
   - `deploy/compose/{self-hosted,service}.compose.yml` mount a `fluxiq_settings` secret, which defaults
     to `deploy/env/<mode>.settings.json`. They set `FLUXIQ_SETTINGS_FILE`, drop every dead env name,
     and pass `FLUXIQ_HTTPS_PORT` to Caddy.
   - The service compose keeps `FLUXIQ_PROVISIONING_LISTEN` and `FLUXIQ_PROVISIONING_TOKEN_FILE`, with a
     comment. Only the operator's `fluxiq accounts` CLI reads them; it is a client of the listener and
     still reads env.
   - New `deploy/env/{self-hosted,service}.settings.example.json`. Both `.env.example` files are
     rewritten to hold only names Core still reads. `deploy/env/.gitignore` now admits the
     `*.example.json` files.
   - `deploy/docker/smoke.sh` writes settings files, mounts them, and first checks that the image refuses
     a `local` and an unset profile.
2. **The image build is fixed.** cli-check failed with "Cannot find package '@fluxiq/sdk'". The cause:
   Next's standalone trace follows only route imports, and no route imports the CLI, so the
   `@fluxiq/sdk` workspace link was never copied. The new `deploy/docker/trace-cli.mjs` traces the two
   CLI entries with Next's own compiled `@vercel/nft`. It copies any missing files into the standalone
   tree and recreates symlinks, the same way Next's `copyTracedFiles` does. The Dockerfile runs it after
   `pnpm build`.
3. **`@fluxiq/cloud` validates `settings.server.profile`.**
   - `config/check/settings-rules.ts` reads the settings in either spelling, nested or dotted, through
     the new `config/check/written-settings.ts`.
   - A profile that differs from `mode` is refused at the path `settings.server.profile`.
   - `plan/render/settings-file.ts` nests `server.*` and `panel.*` values whichever way they were
     written, so `panel.preset` reaches the bundle's settings file.
   - `plan/render/override.ts` now resets the base compose's secrets in both modes.
   - `parse-cloud-config.ts` is untouched.
4. **The redirect keeps a non-default port.** Caddy's automatic HTTP-to-HTTPS redirect always targets
   443. `deploy/caddy/Caddyfile.example` adds an explicit block:
   `http://{$FLUXIQ_SITE_ADDRESS} { redir https://{$FLUXIQ_SITE_ADDRESS}:{$FLUXIQ_HTTPS_PORT:443}{uri} 308 }`.
   The new `smoke/check/https-redirect.ts` checks it and has a unit test. Both smokes run it.
5. **The smokes assert the profile.** The service smoke checks that discovery names `service` and the
   wss gateway, and that the provisioning listener answers. The self-hosted smoke checks for
   `self-hosted` and the redirect.

Tests:
- `deploy/docker/tests/require-profile.test.mjs`
- `deploy/tests/server-settings.test.mjs`: no retired env names, compose mounts the settings, examples
  match, Caddy redirect
- additions to `config/tests/settings-block.test.ts` and `plan/tests/build-cloud-plan.test.ts`
- the new `smoke/check/tests/https-redirect.test.ts`

Docs: `docs/architecture/cloud-platform.md` (Core's Settings, smoke steps, limits; Prices untouched),
`docs/operations/self-hosting.md` (profile, files, build, run, a settings reference table),
`docs/operations/cloud-real-server.md` (Deploy).

I also updated the status line of the held note
`C:/Users/osrs_/FluxStuff/fxwork/.held/cloud-ops-real-server/core-image-profile-env-dead.md`. It says
the fix is in the worktree, uncommitted, and that the release path is still open.

## Commands run and observed results

- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd <Core worktree>` →
  `typecheck-changed: 14 file(s) in 1 project(s), 0 error(s)`.
- `node scripts/structure-audit.mjs` (in the Core worktree) → `3 violation(s) across 2 rule(s)`, exit 1.
  None are in my files, and the same three were there before my work:
  - `bounds-register` MinCount and MaxCount in `aws-vm-provider.ts`
  - `statement-packing` at `deploy/cloud/release/tests/compose-manifest.test.mjs:81`
- `node --test deploy/docker/tests/require-profile.test.mjs deploy/tests/server-settings.test.mjs` →
  8 pass, 0 fail.
- One gated ticket ran everything below (`heavy-slot.mjs run cloud-ops-cloud -- bash live.sh all`) and
  ended `gate exit 0`:
  - **Package tests.** `pnpm exec vitest run` in `packages/cloud` → `Test Files 17 passed (17)`,
    `Tests 97 passed (97)`.
  - **Service, `up --build`.**
    - The image built.
    - trace-cli: `6479 file(s) traced ...; 44 added to apps/web/.next/standalone`.
    - cli-check: `fluxiq storage --help runs.`, `fluxiq backup --help runs.`, `fluxiq export --help runs.`
    - `cloud-ops is up`, and `status` showed every service healthy.
    - `FLUXIQ_SETTINGS_FILE=/run/secrets/fluxiq_settings` was set inside the container, and no dead env
      names were present (count 0).
  - **Image smoke (`deploy/docker/smoke.sh`), self-hosted** →
    - refused `server.profile` local and unset
    - health 200, ready 200
    - `Discovery: self-hosted`
    - non-root, read-only root filesystem
    - foreign Origin 403
    - clean SIGTERM
    - `PASS`
  - **Image smoke, service** → the same checks, plus `Discovery: service` and
    `Provisioning round trip: createAccount, getAccount`. Ended `PASS`.
  - **`fluxiq-cloud smoke`, service** → `smoke passed: 11 checks` (tls, discovery, redirect, sign-up,
    email, isolation, payments, webhook, checkout, restart, teardown). The redirect check:
    `http://app.fluxiq.localhost:28080/api/health answered 308 to https://app.fluxiq.localhost:28443/api/health`.
  - **Service teardown.** `down` twice gave `Removed 0 ...` both times. The label check was empty for
    containers, volumes, networks and images.
  - **Self-hosted.** `up`, then `status` (healthy), then `smoke passed: 6 checks` (tls, discovery naming
    self-hosted, redirect 308 to `:28443`, no-billing, restart, teardown). `down` twice, and the label
    check was empty.
  - **Local panel.** I ran `node scripts/run-fluxiq-web.mjs` from the extension worktree. It prepared the
    workspace, built `@fluxiq/web`, and logged `Ready in 3.4s` on `http://127.0.0.1:3000`. It answered
    `/api/health 200` after about 124 s and `/ 200`. I then stopped it: `port 3000 after stop: 0`. See
    Outcome for the extra process tree that was killed.
- After the run, the `com.fluxiq.cloud.project=cloud-ops` label filters were all empty
  (`ps:0 vol:0 net:0 img:0`). None of my background tasks or monitors are still running.

## Not verified

- ACME HTTP-01 behind the explicit `http://` site block. The rehearsal uses Caddy's internal CA. Caddy
  documents that it answers challenges before site routes, but I did not test it live.
- The remote driver and its rehearsal server were not run with these changes.
- `panel.preset` is carried into the settings file and unit-tested, but this worktree's Core (base
  21c8ee214) predates t1191, so Core here would still refuse `panel.preset` at start. It becomes valid
  once dev is merged.
- `docker run` of the image with an operator's own settings file outside smoke.sh, beyond what
  smoke.sh does.

## Open questions or contradictions found

- **The release path is broken until fixed (not my paths).**
  - `deploy/cloud/runtime/write-config.py` writes dead env names.
  - `deploy/cloud/release/launch.sh` must supply `FLUXIQ_SETTINGS_HOST_FILE`, or place
    `deploy/env/<mode>.settings.json`.
  - `deploy/cloud/release/build.mjs` sets the dead `FLUXIQ_EMAIL_API_KEY_FILE`.
  - Compose up on that path now fails closed because the settings file is missing. That is correct
    behaviour, but it is a break until the release path writes a settings file.
- `SECURITY.md` (not owned) still documents `FLUXIQ_PROFILE` and `FLUXIQ_PROVISIONING_LISTEN`.
- `apps/web/next.config.ts` trace includes added by the backup worker are now redundant with
  trace-cli. Not owned; worth removing.
- `scripts/run-fluxiq-web.mjs` in the extension still sets `FLUXIQ_CLIENT_GATEWAY_ENABLED` and
  `FLUXIQ_PUBLIC_CLIENT_WS_URL`. Neither appears among the env names Core still reads, so they are
  probably dead. Not owned.
- The provisioning CLI still reads `FLUXIQ_PROVISIONING_LISTEN` and `..._TOKEN_FILE` from env. Moving it
  to the settings file would be a Core change in `packages/fluxiq`.
- On the default port the redirect target includes an explicit `:443`. Browsers and the smoke treat
  that as equal to no port.
- `/signup` returning 404 through the edge middleware is fixed on dev by t1191. t1188 gets the fix when
  dev is merged in.
- The web build prints two pre-existing Turbopack warnings: `apps/web/src/instrumentation.ts` uses
  `node:fs` and `process.exit`, which the Edge runtime does not support. Not mine.
- **Process-stop incident (see Outcome).** A future stop step should kill only the PID it started, not
  match by command line.
