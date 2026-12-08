# fleet / channel: worker report

Brief: `briefs/channel.md`. CORE is `C:/Users/osrs_/FluxStuff/fxwork/t1194/!FluxIQ`, and every path below is
relative to it unless it says otherwise. No git command was run.

## Outcome

Partial. The channel, credentials, executor, agent, link, join and CLI are built. Through the gate, 69 of 69
tests in 11 files pass, covering B1 to B6, B10, B12, H1, M4 to M7, L1 and L4. Typecheck-changed reports no
errors.

Three gaps keep this Partial:
- The structure audit still fails on three `bounds-register` entries that only the owner of
  `scripts/structure-audit/bounds-register.json` can add. Two of them are the sub-supervisor's
  `protocol/constants.ts`.
- The Docker-in-Docker smoke did not run, because the Docker daemon on this machine does not answer.
- L2's listener lease cannot be built on the current store port.

## What changed and why

All of it is new code under the brief's owned paths, plus additive lines in the shared barrels and the SDK CLI.

**protocol/** (validators and framing; the fixed types are unchanged)
- `frame-fields.ts`: strict readers. An unknown field, a missing field, a wrong type or a negative number
  refuses the whole value with `invalid-request`, and nothing is coerced. `frame-codec.ts` decodes and encodes
  every `ComputeFrame` envelope and refuses anything over `COMPUTE_MAX_CONTROL_FRAME_BYTES`.
- `host-call-args.ts`, `core-call-args.ts`, `call-results.ts`, `host-event.ts` and `environment-report.ts`
  read each call's arguments, each result and each event in its exact shape. A `host.configure` exclude entry
  must be an absolute path with no `..`.
- `image-reference.ts` takes images by digest only. `signed-image.ts` reads signed images.
- `signed-text.ts` builds the signed bytes: UTF-8 JSON of `[purpose, ...fields]`.

**credentials/**
- `enrolment-tokens.ts` makes `fxct1_` plus 43 base64url characters. Only `secret-digest.ts`'s sha256 is
  stored.
- `challenges.ts` holds stateless challenges: 16 random bytes, an 8-byte expiry and an HMAC-SHA256, valid for 2
  minutes. A nonce is recorded only when a valid signature spends it, through `registry.consumeNonce` (L4).
- `host-key.ts` and `verify-signature.ts` handle Ed25519, with the public key as canonical base64url SPKI.
- `enrol-host.ts` follows design section 4. It checks the token shape, then the challenge, then a signature
  over `[installId, origin, sha256(token), publicKey, nonce]`, then spends the nonce. It then calls
  `registry.enrolHost`, whose atomic decrement makes single-use and counted tokens safe under concurrency.
- `issue-credential.ts` issues a credential that lasts 15 minutes. Its signature covers
  `[installId, origin, hostId, nonce, counter]`. The counter goes up by one with each issue, and a counter other
  than the current one marks the host suspect (M6). Only the credential's digest is stored.
- `authenticate-host.ts`: a connection needs the newest credential, unexpired and unrevoked, and a signature
  that covers the credential's digest, the install, the origin and a fresh nonce. A data connection's
  signature also covers the stream id.
- `verify-signed-image.ts` (H1): the image must be named by digest and sit in the pinned repository or below
  it. Its signature must come from a release key pinned at join.
- `host-routes.ts` holds the four host routes without HTTP: `challenge`, `agentImage`, `enrol` and
  `credential`, plus a map from refusal code to HTTP status. `agentImage` checks the token as a bearer and does
  not spend it.

**channel/**
- `websocket/` implements RFC 6455 for both ends. Node's built-in WebSocket client cannot send an
  `Authorization` header or add a company CA, so the implementation is our own.
  - Nothing is read until `listen`.
  - A frame larger than 1 MiB closes the connection with 1009 before its payload is buffered.
  - A fragmented frame closes it with 1003.
  - `sendBinary` respects backpressure.
  - `origin-target.ts` (L4) dials `https` with an optional CA added to the public roots. It dials plain
    `http` only to a name whose every address is loopback, and then connects to that resolved address.
- `compute-channel.ts` and `control-session.ts` handle the handshake:
  - Core sends a challenge, the host answers with `hello`, and Core answers with `welcome`.
  - A second control connection for an online host closes both connections and marks the host suspect (M6).
  - A host on another protocol version is admitted in update-only mode, where only `agent.update` may be
    called.
  - Calls in both directions are allow-listed and read strictly. A host may call only `enrolment.ticket`, for
    environments placed on it, and `credential.renew`.
  - An inventory entry for an environment not placed on the host is ignored and logged (B4).
  - Core pings, and two missed pongs end the connection (close 4008).
  - At two thirds of the credential's life Core sends a fresh challenge, and the host renews in-band. An
    unrenewed credential closes the connection at expiry.
- `stream-rendezvous.ts` and `stream-pipes.ts` carry data streams (B10):
  - A stream id is single-use and bound to one host.
  - Binary chunks are 256 KiB.
  - `maxBytes`, the byte count and sha256 are checked at the end of each stream.
- `revokeHost` (B6, M1) runs in this order:
  1. It calls `onHostRevoked`, which ends gateway trust.
  2. It revokes the host in the registry.
  3. It sends `host.revoked` as a courtesy call.
  4. It closes the control connection and every data connection with 4010. A reconnect is refused.
- `serve-compute-channel.ts`: the listener refuses a request without `Authorization: FluxIQ-Host` with 401,
  refuses a request off its paths with 404, and answers plain HTTP with 426.

**host/** (everything except `host/profile/`)
- `executor/compute-host-executor.ts` (M4, M5, B5, L4):
  - It reads every call again for itself.
  - The project and `<project>-net-<environmentId>` networks are fixed at join. It refuses `host`, `none`,
    `container:` and any network it did not create.
  - Images must pass H1 verification before a pull.
  - It refuses Docker older than 25.0.
  - It drives containers through `DockerEnvironmentDriver`.
  - Epoch fencing lives in its own record file (see open questions).
  - On `host.revoked` it removes everything that carries the project label.
  - `agent.update` is verified and is refused when updates are `manual`.
  - Exports and imports run only while the environment is stopped, through the profiles worker's
    `DockerProfileTransfer`.
  - The viewer runs `docker exec --interactive <container> fluxiq-runner viewer-relay`.
- `link/` (M5) is the agent-to-executor link: a Unix socket, one operation per connection, framed as a
  type byte, a 4-byte length and a payload.
- `agent/` is the network-facing agent:
  - It gets a credential over HTTPS and refuses a challenge that names another install or origin (L1).
  - It answers only the allow-listed calls (only `agent.update` in update-only mode), each read strictly.
  - It fetches a runner ticket just before a start and passes it to the executor.
  - It renews on Core's challenge and persists the counter.
  - It reconnects forever with full-jitter backoff (a random 0 to min(60 s, 1 s x 2^attempt)).
  - On revocation it removes its environments and deletes its key. When the host is suspect it stops for good.
- `join/`: `joinComputeHost` is the one-shot enrolment, with a new key on every join. The project is
  `fxc-` plus the first 12 hex characters of sha256(installId), fixed at join (M4).
  - `host-containers.ts` builds the `docker run` arguments:
    - The agent gets no Docker socket.
    - The executor gets `--network none` and the socket.
    - The two share only the link volume.
    - Both containers are read-only, with every capability dropped and `no-new-privileges`.
  - The join container takes the token on standard input only (M7).
- `host/tests/fake-executor.ts` is test support.

**cli/** (`fluxiq compute join`, M7)
- It prompts for the token in raw mode with echo off, or reads `--token -` or `--token-file`. `--token <value>`
  is a usage error (exit 2) that never echoes the value.
- It calls `GET agent-image` with the token as a bearer, which spends nothing. It verifies the image against
  the pinned release keys, built in or given with `--release-key`. It then runs the join container with an
  envelope on its standard input. The token is never in the arguments.
- `COMPUTE_RELEASE_KEYS` is empty until cloud-ops signs a release manifest, so for now a join needs
  `--release-key`.

**packages/compute-host/** is a new private package with the image entry point (`join`, `agent`, `executor`,
`replace`), its process wiring and a multi-stage `Dockerfile` that adds the docker CLI.

**apps/web**
- `src/server/compute/channel/` holds a globalThis services singleton and the listener start-up, which uses
  `server.compute.channel.port` (default 4780), refuses 4000 and binds 127.0.0.1 by default. It also holds a
  thin route wrapper.
- `src/app/api/platform/v1/compute/{challenge,agent-image,enrol,hosts/[hostId]/credential}/route.ts` call
  `computeHostRoutes`. The logic lives in Core, so it is tested there without the fluxiq dist.

**SDK CLI** (additive only)
- `cli-engine.ts` gains an optional `compute`.
- `delegated-engine.ts` delegates it.
- `run-cli.ts` gains a `case "compute"`.
- `help-text.ts` and `command-help.ts` gain help entries.
- `compute-usage.ts` is new and must match `COMPUTE_USAGE_TEXT`; a test checks it.
- In fluxiq, `server/cli/run-command.ts` gains one line, the engine's `compute`.

**Barrels.** Export lines were added to `compute/index.ts` (credentials, channel, cli), `compute/host/index.ts`
(executor, link, agent, join) and `compute/protocol/index.ts`. No other line was removed.

**Fixes made during verification**
- **Data lost at a stream's start (root cause of an agent test timeout).** The host sent its first bytes right
  after its `stream` proof. Core was still checking that proof (store I/O), so those frames, `stream.end`
  included, reached the handshake listener and were dropped, and the export hung. Two changes fix it:
  - Core now sends `welcome` (mode `full`) on a data connection once the stream is claimed, and the host sends
    nothing before it. `welcome` was documented only for control connections; this reuses the fixed type, and
    the comment in `protocol/types.ts` should say so (the sub-supervisor owns that file).
  - In the other direction, Core's welcome and its first data can arrive in one TCP read. `ComputeWebSocket.pause`
    now holds frames that were already read instead of only pausing the socket, and `openComputeDataStream`
    hands the connection over paused. The reader resumes it (`read()`), and `send` resumes it so a close is
    still heard.
- **Revocation sent the wrong close code to data connections.** On real sockets the control close ended the
  session synchronously, which closed the data connections with 1001 before revocation could close them with
  4010. `revokeHost` now closes the data connections first.
- **A destroyed viewer left the executor's relay running.** In `executor-link-client.ts`, destroying the
  viewer's duplex never closed its link socket, so `docker exec ... viewer-relay` kept running. It is closed
  now.
- `agent-connection.ts`: a refused in-band renewal is now logged. Before, it was an unhandled rejection that
  would have ended the agent process.
- `executor-link-client.ts`: a link socket error is handled. Before, an unhandled `error` event would have
  thrown.
- `compute-host-agent.ts`: a failure to read the host's facts is logged before the connection closes.
- `websocket-frames.ts`: the RFC length-form constants were renamed to what they are.

## Commands run and observed results

- `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run fleet-channel -- pnpm --filter fluxiq exec vitest run src/platform/compute/credentials src/platform/compute/channel src/platform/compute/host/executor src/platform/compute/host/agent src/platform/compute/host/link src/platform/compute/host/join src/platform/compute/cli src/platform/compute/protocol/tests`
  - The first full run, before this round's fixes, gave `Test Files 3 failed | 8 passed (11)`,
    `Tests 4 failed | 65 passed (69)` and `Errors 2 errors`:
    - the agent end-to-end test timed out (the lost stream start, fixed in the code);
    - the loopback revocation got close code 1001 instead of 4010 (fixed in the code);
    - a tag was refused as `image-not-signed`, so the test's expectation was corrected;
    - the agent allow-list test assumed an unknown call is answered, but the agent closes the connection
      (1008), so the test was corrected;
    - one unhandled rejection came from a test that attached its handler late;
    - one uncaught AbortError came from a destroyed viewer, which also exposed the link-socket leak (fixed in
      the code).
  - The final run gave:
    ```
     ✓ src/platform/compute/credentials/tests/enrol-host.test.ts (7 tests) 74ms
     ✓ src/platform/compute/credentials/tests/issue-credential.test.ts (4 tests) 81ms
     ✓ src/platform/compute/host/executor/tests/compute-host-executor.test.ts (9 tests) 101ms
     ✓ src/platform/compute/channel/websocket/tests/web-socket-loopback.test.ts (7 tests) 312ms
     ✓ src/platform/compute/channel/tests/compute-channel.test.ts (11 tests) 374ms
     ✓ src/platform/compute/protocol/tests/frame-codec.test.ts (5 tests) 18ms
     ✓ src/platform/compute/host/agent/tests/compute-host-agent.test.ts (10 tests) 1289ms
     ✓ src/platform/compute/host/join/tests/host-containers.test.ts (2 tests) 11ms
     ✓ src/platform/compute/host/link/tests/executor-link.test.ts (4 tests) 404ms
     ✓ src/platform/compute/credentials/tests/verify-signed-image.test.ts (2 tests) 13ms
     ✓ src/platform/compute/cli/tests/compute-command.test.ts (8 tests) 52ms
     Test Files  11 passed (11)
          Tests  69 passed (69)
    ```
    There were no unhandled errors. Each run waited 1 to 2 hours in the gate's queue.
- Where each test ID is covered:
  - B1, B2: `credentials/tests/enrol-host.test.ts`, plus the join in `cli/tests`.
  - B3, M6: `credentials/tests/issue-credential.test.ts`, plus the second-connection test in
    `channel/tests`.
  - H1: `credentials/tests/verify-signed-image.test.ts`, the executor tests and the CLI tests.
  - B4, B10, B6: `channel/tests/compute-channel.test.ts`, plus the real-WebSocket loopback test.
  - B5, M4, L4 (Docker 25): `host/executor/tests`.
  - M5: `host/link/tests` and `host/join/tests`.
  - M7: `cli/tests` and `host/join/tests`.
  - L1: `host/agent/tests` (a fake compromised Core) and the credentials tests.
  - L4 (plaintext only to loopback, stateless challenges): `channel/websocket/tests` and the enrolment
    tests.
  - B12: the agent's end-to-end log capture holds no token, credential or ticket; the CLI token tests check
    the same.

- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd CORE`, run after the last edit
  -> `typecheck-changed: 147 file(s) in 4 project(s), 0 error(s), 146.8 s`.
- `node scripts/structure-audit.mjs` in CORE, after the last edit -> `structure-audit: 3 violation(s) across
  1 rule(s)`. All three are `bounds-register` entries that need a line in
  `scripts/structure-audit/bounds-register.json`, which I do not own:
  - `packages/compute-host/src/main.ts:5` `<module>:slice:from:2` (`process.argv.slice(2)`).
  - `packages/fluxiq/src/platform/compute/protocol/constants.ts:4` `COMPUTE_MAX_CONTROL_FRAME_BYTES`.
  - `packages/fluxiq/src/platform/compute/protocol/constants.ts:10` `COMPUTE_MIN_DOCKER_MAJOR`.

  The earlier audit run also flagged a packed statement in a test and a dropped failure in
  `compute-host-agent.ts`. Both were fixed, and the second run no longer reports them. Suggested entries:
  ```json
  "packages/compute-host/src/main.ts": { "<module>:slice:from:2": { "class": "numeric", "reason": "argv offset: skips node and the script name, not a limit" } },
  "packages/fluxiq/src/platform/compute/protocol/constants.ts": {
    "COMPUTE_MAX_CONTROL_FRAME_BYTES": { "class": "wire", "reason": "the largest control frame either side reads; refused before buffering so a peer cannot exhaust memory. Data streams are chunked and carry no such limit" },
    "COMPUTE_MIN_DOCKER_MAJOR": { "class": "rule", "reason": "the oldest Docker Engine major the executor runs on (design L4)" }
  }
  ```
- `timeout 20 docker version` -> no answer within 20 s (exit 124). Docker does not answer on this machine, so
  the Docker-in-Docker smoke was not run, and no Docker resource was created.

## Not verified

- **Docker-in-Docker smoke.** Not run, because the Docker daemon does not answer. This leaves unverified:
  - a real join against a local listener;
  - `docker inspect` of the hardening on the created containers (B5, B16);
  - that the token is absent from container config (B1's DinD part);
  - B6's runner-trust revocation on a real host;
  - the Dockerfile build;
  - the `compute-host` process wiring (`packages/compute-host/src/process/*`), which has no unit tests.
- **The apps/web routes and listener start-up.** These are untested. They are thin wrappers over
  `computeHostRoutes` and `serveComputeChannel`, which are tested in Core, but nothing starts the listener yet
  (see open questions).
- **The terminal prompt.** It is tested with a fake TTY, not a real terminal. A Unix-socket link on Linux was
  not tested; the link test uses a named pipe on Windows and a socket path elsewhere.
- **Placeholders.** `packages/compute-host` is a new workspace package, and `pnpm install` was not run, so
  `pnpm-lock.yaml` does not list it yet.

## Open questions

1. **L2 is not done.** The channel listener takes no exclusive store lease, because the port has no lease
   operation. Nonces and revocation do go through the store, and every data connection and renewal
   re-reads the host.
2. **Epoch fencing.** The executor keeps each environment's epoch in its own record file. The `docker` driver
   cannot add a `com.fluxiq.compute.epoch` label, and `platform/environments/` is not mine. If containers
   should carry the epoch, the driver needs a labels option.
4. **Wiring that is not mine and is not done yet.**
   - `installId`, the `ComputeHostRegistry` and `agentImage`: `provideComputeChannelServices` is never called.
   - `server.compute.channel.port` is not in the settings registry.
   - Nothing starts the listener.
   - `apps/web/src/lib/app-route-iam/tests/contracts.test.ts` needs the four new routes in
     `PUBLIC_PROOF_ROUTES`, because they authenticate by proof rather than by session.
   These belong to driver-manager or cloud-ops composition and to the IAM contract owner.
5. **No attestation.** M2, attested provisioned joins, is not built. It needs cloud-ops's
   `verifyAttestation`.
6. **No disk limit.** Disk is not enforced as a size on the host (M8/E2). It needs D15 and a driver change.
7. **Orphan containers.** Containers carrying the project label that are in no executor record are not
   reported in the inventory. Today they are only removed by `host.revoked`.
8. **A stream can lose a race with a renewal.** A data connection authenticates with the newest credential
   only. A stream dialled in the moment between an in-band renewal and the agent seeing the new credential
   would be refused, and the manager's call fails and is retried. A short grace for the previous credential
   would remove that race, but it widens what a stolen credential can do, so it is left as a decision for the
   sub-supervisor.
9. **A protocol addition.** Core's `welcome` on a data connection is a protocol addition built on a fixed
   type (see the first fix above). Record it in `protocol/types.ts`, or rule otherwise.
10. **Read "control-side" as the data connection.** Design section 3 says a stream is ended "control-side". I
   send `stream.end` as a text frame on the stream's own data connection, so the end is ordered after its last
   chunk.
