# Brief: fleet / channel (worker-heavy)

Goal: a compute host joins with the copied command and holds an authenticated outbound channel to Core, which
can send it only the allow-listed calls. Design sections 3, 4 and 14 (H1, M4, M5, M6, M7, L1, L2, L4). Read
`_shared.md` first.
Owns:
- In `CORE/packages/fluxiq/src/platform/compute/`: `protocol/` (validators and framing; the types are fixed),
  `credentials/`, `channel/`, `host/` except `host/profile/`, `cli/` (the `fluxiq compute join` command).
- `CORE/packages/compute-host/**` (new package: the agent process without the socket, the executor process with the
  socket and no network, their Unix-socket link, the Dockerfile).
- `CORE/apps/web/src/server/compute/channel/**` (the listener on `server.compute.channel.port`, default 4780).
- In `CORE/apps/web/src/app/api/platform/v1/compute/`: `challenge/`, `agent-image/`, `enrol/`,
  `hosts/[hostId]/credential/`.
- The join command lines: additive lines in `CORE/packages/sdk/src/cli/{run-cli,cli-engine,delegated-engine,help-
  text,command-help}.ts`, a new `compute-usage.ts` there, and one line in `CORE/packages/fluxiq/src/server/cli/run-
  command.ts`.
Must not touch: `compute/{model,storage,driver,manager,profiles,reconciler,pools}/**`, `host/profile/**`,
`platform/environments/**`, `platform/machine-providers/**`, `platform/iam/**`, `packages/cloud/**`, `deploy/**`.
Build:
- Single-use and counted tokens, consumed atomically through the store port in model/ (an in-memory fake store for
  your tests).
- Stateless challenges.
- Ed25519 proofs whose signed text carries the install id and the dialled origin.
- 15-minute credentials with a counter that only goes up.
- The handshake; a second connection for the same host is refused and the host is marked suspect.
- Update-only mode for a mismatched protocol.
- Data-stream rendezvous with single-use stream ids bound to their host.
- Revocation that closes every connection at once.
- Reconnection with full-jitter backoff (1 s to 60 s, forever).
- An executor that accepts only the typed calls. It fixes the project and its networks at join, refuses `host`,
  `none`, `container:` and foreign networks, requires images whose signature verifies against the release key pinned
  at join, refuses Docker older than 25.0, and drives containers through the `docker` driver from `fluxiq/platform`.
- The join prompts for the token (echo off), or takes `--token -` or `--token-file`; never argv.
Tests: B1 to B6, B10, B12, plus the section 14 tests for H1, M4, M5, M6, M7, L1, L2 and L4. Use a fake
malicious agent and a fake compromised Core. A Docker-in-Docker smoke runs one host joining a local panel
listener; label it `fleet` and remove it afterwards.
Acceptance: the tests pass through the gate; typecheck-changed and the structure audit are clean; the report
quotes the output.
Fixed interfaces: `compute/model/host-registry.ts` (your store port), `compute/protocol/types.ts` and `constants.ts`, `compute/host/profile/types.ts` (inject a `HostProfileTransfer`; profiles implements it). Not merged yet, so code against the stated shapes with test doubles: remote-viewer's `fluxiq-runner viewer-relay` (stdin/stdout to the display) and per-environment networks; use the `docker` driver as it is today.
