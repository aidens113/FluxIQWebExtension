# Fleet design: compute hosts, enrolment, placement and the fleet manager

Sub-supervisor: fleet. Written 2026-12-07 against Core `dev` at `21c8ee214` (read-only). Builds
I-COMPUTE-HOST, I-FLEET-MANAGER and the panel half of I-CLOUD-ACCOUNT from `briefs/common.md`. Nothing is
built yet. The decisions I need from the lead are listed first; everything else is the design.

## 1. Decisions needed from the lead (my recommendation in each)

| # | Question | Recommendation |
| --- | --- | --- |
| D1 | A waiting start cannot wait inside `driver.start`. `EnvironmentController.command` records the intent inside its per-environment lock, so a stop sent while the start waits would queue behind it forever. | The fleet manager exposes `waitForRoom(spec, { signal, onStatus })` and `fits(spec)`. hosted-runs calls `waitForRoom` *before* `controller.start`. That call reserves a host (or a booting machine) and resolves when the reservation is placeable; `driver.start` then only uses the reservation. Aborting the signal (stop, idle stop, the person's Stop) drops the reservation. `capacity()` stays as I-CAPACITY says (sums across hosts), but a fit decision uses `fits`, because summed free room can be split across hosts. The create and start routes answer `202` after the intent is recorded and finish in the background, as the API contract already asks; today they block until enrolment. |
| D2 | `EnvironmentDriverKind` is `"fake" \| "local-process" \| "docker" \| "vm"` in `environments/model`, which I may not edit. | Replace `"vm"` with `"compute"` (one line). The one-VM-per-environment `vm` driver in cloud-ops' tree (t1188, `environments/vm/`) is superseded by compute hosts and I-MACHINE-PROVIDER; please confirm it is dropped. The hosted composition (`apps/web/src/server/environments/hosted`) builds the compute driver for `FLUXIQ_ENVIRONMENT_DRIVER=compute`: one added branch, mine or its owner's. |
| D3 | I need a server-side home in the panel for the channel listener, the manager singleton and the composition. My brief lists only the page and the API routes. | Add `apps/web/src/server/compute/**` to fleet's owned paths. |
| D4 | `fluxiq compute join` cannot be "one command file plus one registration line". The command table is the SDK's (`packages/sdk/src/cli`: `run-cli.ts`, `cli-engine.ts`, `delegated-engine.ts`, `help-text.ts`, `command-help.ts`). | Grant fleet those five additive lines and one new `compute-usage.ts`. The engine half is one file plus one line in `packages/fluxiq/src/server/cli/run-command.ts`. |
| D5 | Pool settings belong "in the panel or the self-host file only". The registry (`packages/contracts/src/settings`) and the file parser (`platform/server-settings`) are not mine. | Add one access-kind pointer entry `compute.pools` (layers default and server, like `models.keys`) and the scalar access keys in §9 to the registry, and let the file carry a `compute` section. Pools are records in the compute store. File-defined pools show read-only in the panel ("set by the server file"). I add the lines if the lead grants the paths; otherwise their owner does. |
| D6 | Self-hosted has no billing, so `getHostedEnvironmentController()` is null there and self-hosted installs have no environments. | The self-hosted composition admits a dedicated environment by IAM alone (an unbilled admission: `allocation: "dedicated"`, source `install`), and the controller accepts that source when the install bills nothing. This belongs to hosted-runs or commerce, not fleet; it is needed before an environment can run on a self-hosted install. |
| D7 | Every host should be an agent, the Core machine's own host included. | `fluxiq-cloud up` (cloud-ops) runs one agent container beside Core, enrolled with a bootstrap token: a random secret file that Core registers at start as a single-use token for the default pool. Core never holds the Docker socket, which today's rehearsal gives it and which the docs call "never the production shape". The `docker` driver stays as the library the agent executes. As a controller driver it is retired once compute lands (no backward compatibility). remote-viewer's acceptance can keep using it until then. |
| D8 | How a host's agent reaches a runner's display socket. Joining the runner networks would put the holder of the Docker socket beside tenants, and with inter-container traffic disabled it could not reach the display anyway (security review M3). | The agent joins no runner network. It opens the viewer over the standard input and output of `docker exec <runner> fluxiq-runner viewer-relay`, the way enrolment already works. That needs a `viewer-relay` command in the runner image (remote-viewer or the runner image's owner). Each environment gets its own network on the host. |
| D9 | Demand includes "scheduled runs due within a machine's start-up time". | hosted-runs provides a port `scheduledDemand(withinMs) -> { environmentId, workspaceId, dueAt }[]`. Until it exists, demand counts only running, starting and waiting environments. |
| D10 | Bring-your-own compute "carries no compute charge". | Fleet exports `environmentPlacement(environmentId) -> { poolId, poolOwner: "install" \| "workspace" } \| undefined` for commerce's metering. commerce decides how a BYO-only workspace is admitted (plan line). |
| D11 | Pool ownership needs an IAM resource beyond one workspace. | A pool is owned by `{ kind: "install" }` (operator: the server file, or install admins in the panel) or `{ kind: "workspace", workspaceId }` (bring your own). identity-enterprise names the install resource that `compute:*` applies to for install pools. |
| D12 | No workspace encryption key exists in Core today. The secret store wraps per-record data keys with the install's host keyring. | Fleet adds a per-workspace profile key in `platform/compute/profiles/`, sealed by the same host keyring (`AesGcmSecretKeyHostProtection`). If the lead wants it general, it moves to `platform/custody` later, with its owner. |

Things I need from cloud-ops (via the lead): the Caddy block for the channel (§3), the agent image in the
release manifest (`images.computeHost` by digest), the bootstrap token and agent service in `up` (D7), the self-hosted
config no longer refusing environments, the fake provider booting the agent image with the `joinToken` it is
given, and worker VMs with no cloud role and the metadata service closed to containers (§12, B14). There is no
`reports/cloud-ops/compute-host-handover.md` yet; I will check again before building.

## 2. Shape

```text
panel process (apps/web)                         compute host (any machine with Docker)
  API routes /api/platform/v1/compute/**           agent container (packages/compute-host)
  server/compute: channel listener, manager  <==   one outbound WSS control connection
  Settings, Compute page                     <==   per-stream outbound WSS data connections
Core platform/compute/** (neutral: hosts, environments)
```

Core `packages/fluxiq/src/platform/compute/` (new, neutral, one export per file, barrel per folder, tests
beside):

- `model/`: records (`ComputeHost`, `ComputePool`, `EnrolmentToken`, `Placement`, `MachineOperation`,
  `CloudAccountConnection`), the refusal codes and the store port.
- `storage/`: a SQLite compute store with the environment store's pattern (one JSON table, every method one
  `BEGIN IMMEDIATE` transaction) at `<data root>/platform/compute/compute.sqlite`.
- `protocol/`: the wire messages, their strict validators and the protocol version. The agent and the server
  share them.
- `credentials/`: token mint and consume, host key proofs, host credentials.
- `channel/`: the server side, with the connection registry, control calls and stream rendezvous.
- `host/`: the host-side executor (protocol call to `docker` driver call), container inventory and profile
  export/import. It runs inside the agent and imports the `docker` driver from `fluxiq/platform`.
- `driver/`: `ComputeEnvironmentDriver implements EnvironmentDriver`.
- `manager/`: demand, placement queue, reservations, scaling and drain.
- `profiles/`: workspace profile keys, the streaming archive cipher and the archive store port with a filesystem
  implementation.
- `reconciler/`, `pools/` (resolving file and panel pools), `cloud-accounts/` (the stored connection and its
  pool).

The agent package `packages/compute-host` holds the process `main`: its state volume, enrolment client, credential
renewal, the WebSocket channel client, reconnection and its Dockerfile. It depends on `fluxiq`, never the other
way. `fluxiq compute join` in Core's CLI imports nothing from it. It is a launcher that runs the agent image
(see §4), so the dependency direction stays one-way and the agent always runs in its own container.

## 3. The host agent and its outbound channel

**Transport.** WebSocket over TLS to the panel's public origin, so it passes company proxies and NAT with no
inbound port. The panel process gets its own listener, as the viewer socket does. It sets
`server.compute.channel.port`, default 4780 (never 4000), binds loopback in local mode and the internal network
in containers, and is reached in `service` and `self-hosted` through one Caddy block,
`handle /api/platform/v1/compute/channel*`, placed before the catch-all. `http://` and `ws://` are accepted only
for a loopback or `.localhost` origin. A company's own root is trusted with `--ca <file>` (public, never a
secret).

**Connections.** There is one long-lived **control** connection per host. Each byte stream (a viewer stream,
a profile export or import) gets its own **data** connection, which the host dials when Core asks for it. That
gives every stream TCP's own backpressure, so a profile transfer never blocks control frames or a viewer, and no
multiplexer has to be written and secured.

**Framing.** Control frames are JSON text messages, schema-validated in both directions, at most 1 MiB each
(an oversized or unknown frame closes the connection with a reason):

- Core to host, call: `{ v: 1, id, call, args }`. The host answers `{ v: 1, id, ok: true, result }` or
  `{ v: 1, id, ok: false, error: { code, message } }`.
- Host to Core, event: `{ v: 1, event, data }`. The events are `inventory` (a full list on connect, then
  changes), `capacity`, `environment.state` and `health`.
- Data connections carry binary frames only, the raw bytes of one stream, and end with a control-side
  `stream.end { streamId, ok, bytes, sha256 }`. A receiver acts on a stream only after `ok`.

**Handshake.** The host connects with `Authorization: FluxIQ-Host <credential>`. The first frame Core sends is
`challenge { nonce, installId }`. The host answers `hello { protocol, agentVersion, hostId, sig }`, where
`sig` is an Ed25519 signature over `("fluxiq.compute.channel.v1", installId, hostId, sha256(credential), nonce)`.
Core checks the credential, the host's state and the signature against the host's registered key. A host
whose protocol differs is admitted in **update-only** mode, where the one call allowed is `agent.update`. That
tiny surface stays stable so hosts can be moved forward without keeping old protocols.

**Liveness and reconnection.** Core pings every 15 s. Two missed pongs end the connection (liveness
detection, not a limit on work). The agent reconnects forever with exponential backoff and full jitter, from
1 s up to 60 s between attempts. While disconnected it leaves every environment container running as it is.
On reconnect it sends a full `inventory`, and Core reconciles it (§8).

**What Core may tell a host to do (the allow-list; the agent refuses everything else):**

| Call | What the agent does |
| --- | --- |
| `host.configure` | Receives the runner image digest, project, network names, reach (public origin, gateway URL, authority) and per-environment limits. The agent checks that the image is in the repository pinned at join and that the limits fit the host's totals. |
| `environment.allocate` / `start` / `stop` / `release` / `inspect` | Calls the `docker` driver for exactly that environment id, with the driver's fixed hardening (no published port, no host mount, every capability dropped, read-only root, `no-new-privileges`, limits). Every container also carries `com.fluxiq.compute.epoch=<n>`. |
| `environment.enrol` | Relays the runner's enrolment ticket on the `docker exec` standard input, as the driver does. The ticket arrives only inside this control frame and is never logged or stored. |
| `profile.export` / `profile.import` | Streams `docker cp <container>:/profile -` (gzip) to a data connection, or a data connection into `docker cp - <container>:/profile` of a created, not started, container. |
| `viewer.open` | Opens the `docker` driver's `openViewerStream` for that environment and pipes it to a data connection. |
| `host.drain`, `host.revoked`, `agent.update` | Marks the host draining. On revocation, removes every FluxIQ container and volume, deletes its key and exits (a courtesy: security never depends on it). On update, pulls the given digest from the pinned repository and replaces its own container (same state volume), leaving environment containers alone. |

**Refused by construction:** arbitrary `exec` or command lines, images outside the pinned repository, any image
named by tag, mounts, privileged or capability flags, published ports, network changes outside its own
networks, and any container or volume without this install's project label. Containers keep running across
agent restarts.

## 4. Enrolment tokens and the host credential

**Token.** `fxct1_<43 base64url chars>` (32 random bytes). Only its SHA-256 is stored, with `poolId`, the
owning workspace (bring your own) or none, `usesLeft` (default 1), `expiresAt` (default one hour,
`compute.enrolmentTokenMinutes`), `createdBy` and `revokedAt`. An admin may set a use count and an expiry
(automated rollouts) in the panel or the API with a key holding `compute:ManageHosts`. A token is shown once.

**Join.** The panel shows two equivalent copied commands:

```text
fluxiq compute join https://app.example.org --token fxct1_...
docker run --rm -it -v /var/run/docker.sock:/var/run/docker.sock <registry>/fluxiq-compute-host@sha256:... join https://app.example.org --token fxct1_...
```

`fluxiq compute join` asks the server which agent image to run (`GET /api/platform/v1/compute/agent-image`,
with the token as a non-consuming bearer). It then runs the one-shot join container with the token on its
**standard input** (never argv or env). `--token -` reads the token from standard input in both forms, for
automated rollouts. The one-shot container:

1. generates an Ed25519 key pair in the state volume `fluxiq-compute-host` (`host.key`, 0600; the private key
   never leaves it);
2. `GET /api/platform/v1/compute/challenge`, a single-use nonce that lives 2 minutes;
3. `POST /api/platform/v1/compute/enrol { token, publicKey, facts, nonce, sig }`, signed over
   `("fluxiq.compute.enrol.v1", installId, sha256(token), publicKey, nonce)`. `facts` are the name, OS, arch,
   Docker version, CPUs and memory. In one transaction the server checks the token (unknown, used up, expired
   or revoked all answer "This join token is not valid any more. Create a new one in Settings, Compute.") and
   consumes one use. It creates the host record (`hostId`, pool, public key, facts, joined-from address, the
   token's id) and answers `{ hostId, installId, imageRepository }`;
4. starts the long-running agent container `fluxiq-compute-host` (`--restart unless-stopped`, socket and
   state volume mounted, no token anywhere) and exits. The token is never in argv (§14, M7).

**Credential.** The agent gets a short-lived credential bound to its key with
`POST /api/platform/v1/compute/hosts/<hostId>/credential { nonce, sig }`, signed over
`("fluxiq.compute.credential.v1", installId, hostId, nonce)` with a fresh challenge. It is 32 random bytes and
lives 15 minutes (`compute.hostCredentialMinutes`). Only its digest is stored. It is held in the agent's memory
only and renewed in-band at two thirds of its life. Every use (the channel handshake, each data connection)
also needs a signature over a fresh server nonce, so a stolen credential without the key is useless. The
`installId` in every signed text means a credential or proof for one install never works at another, whatever
hostname it is sent to. Core closes the control connection if its credential expires unrenewed.

**Revocation.** Revoking a host (panel or API) does this in one step in the single serving process: it marks
the host revoked, invalidates its credentials, closes its control and data connections at once, and revokes the
gateway trust of every environment placed on it (`EnvironmentEnrolment.revoke`), so a runner left behind cannot
act. It then marks those placements lost (§5). A reconnect is refused with "This compute host was removed. Join
it again with a new token." Revoking a token stops further joins, not hosts already joined.

## 5. The compute environment driver (I-ENV, I-CAPACITY)

`ComputeEnvironmentDriver` (`kind: "compute"`) keeps no handle. It finds its state from `environmentId` in the
compute store: a `Placement { environmentId, workspaceId, hostId | null, epoch, limits, phase }` and the
profile pointer `{ generation, archiveId | null }`.

| Call | Compute behaviour |
| --- | --- |
| `inspect` | No compute record: `absent`. No host: `stopped` (the profile is in the store, or empty). On a connected host: the host's container state (`running`, or `crashed` for a container that exited without a stop). On a disconnected, not revoked host: the last known state, so a running environment stays `running` and is never started twice (§7). On a revoked or deleted host: the placement is lost and it is `stopped`, so a desired `running` restarts elsewhere from the last saved profile. A half-made allocation on a host: `partial`. |
| `allocate` | Writes the compute record and an empty profile pointer. No host resources. |
| `start` | Takes the reservation from `waitForRoom` (D1); none is a refusal ("no room reserved"), never a wait. Increments the epoch, then `environment.allocate` on the host, restores the profile (§6) into the created container, `start`, then relays the enrolment ticket. A failure releases the host's container and volume and leaves the profile in the store untouched. |
| `stop` | Needs the host online; otherwise it throws "Your compute host is offline", and the controller's reconcile finishes it later, so the profile is never lost. The controller has already revoked trust. The agent stops the container gracefully, the profile is exported, encrypted and committed as the next generation, then the container and volume are removed and the placement cleared. |
| `release` | Removes host resources if placed, deletes every archive of the environment and its record. |
| `openViewerStream(id, signal)` | Placement on a connected host: mints a one-time stream id, sends `viewer.open`, and resolves with the data connection the host dials as a `Duplex`. Otherwise `undefined`. The abort signal closes both ends. Core never dials a host. |
| `viewerAddress` | Always `undefined`: a compute host is never dialled. |
| `capacity()` | Sums every online, non-draining host: `total` (reported totals less the host reserve), `reserved` (the limits of every placement and reservation), and `free` in memory bytes, CPUs and environments, where environments counts real per-host fits of the standard limits. |

**Fencing.** Every placement carries an epoch that increases on each start and is written on its container's
label. When a host reconnects with a container whose epoch is not its environment's current placement (it was
moved while the host was cut off), Core tells it to release that container and volume without saving. The profile commit is also a compare-and-set on epoch and generation, and a new start's `EnvironmentEnrolment.open` ends the old runner's gateway trust. A stale copy therefore cannot act, whatever the host does (§14, M1).

## 6. Profiles: save, restore, encryption, start time

**Keys.** Each workspace has a 32-byte profile key, created at its first save. It is sealed by the install's host
keyring with `AesGcmSecretKeyHostProtection`, with context `{ storeId: <compute store id>, ownerUserId:
<workspaceId>, recordId: "profile-key:<workspaceId>:<version>", sealDigest }`, so it is stored encrypted exactly
as model keys are. Each archive gets its own random 32-byte data key, wrapped by the workspace key with
AES-256-GCM, with AAD `fluxiq.compute.profile.v1|workspaceId|environmentId|generation`.

**Archive format.** The header is `FXPA1`, the version, the wrapped data key and a random 7-byte nonce prefix.
The body is AES-256-GCM in 1 MiB chunks (the STREAM construction): each chunk's nonce is
`prefix || counter(4) || last(1)` and its AAD is the header's digest. Truncation, reordering, splicing and
swapping an archive between environments or workspaces all fail authentication.

**Where encryption happens.** In Core, never on the host. The host streams the plaintext gzip tar over its TLS
data connection, and Core encrypts it as it arrives and writes `<data root>/platform/compute/profiles/<workspaceId>/<environmentId>/<generation>.fxpa`
(write to a temporary name, fsync, rename). The store then switches the pointer to the new generation in one
transaction and deletes the previous file. A failed save keeps the previous generation intact, and the
environment stays stopped on its host until the save succeeds. On restore, Core decrypts chunk by chunk and
forwards only authenticated plaintext. The host imports into a created, not started, container and starts it
only after `stream.end ok`, so a truncated archive never starts. No key ever reaches a host. A host only sees
the plaintext of the environment it runs, which it has anyway.

**Removed from the host on stop.** After the commit Core sends `environment.release`. If the host goes away
first, the stale copy is fenced (§5) and removed on reconnect. Purging a workspace erases its profile key first
then the files. Archives are unreadable once the profile-key store's backups that still hold the key have expired (§14, M9). Backups must hold the keyring and
`profiles/` together (cloud-ops' restore drill).

**Import confinement.** An archive is data from a tenant's own container. It is only ever extracted by Docker's
scoped `docker cp` into that same environment's next container, never by the agent onto the host's filesystem.
Tests cover `../` entries, absolute paths and symlinks pointing outside.

**Effect on start time.** A start is placement (milliseconds) + [machine boot, only when scaling] + container
create (about 1 s) + profile restore (transfer + decrypt + gunzip + `docker cp`; about the profile's size over
the slower of the link and disk, so expect 1 to 5 s for 20 to 100 MB on a LAN) + start + enrolment (unchanged).
A stop gains the export and upload. The first start has nothing to restore. Step 2 measures the real profile
size and restore time on the Docker-in-Docker rehearsal and records them. If caches dominate the size, the
runner image declares paths to leave out (label `com.fluxiq.environment.profile-exclude`) and the agent filters
the export. Core stays neutral and the image owner names the paths. There is no periodic checkpoint: if a host
is lost for good while an environment runs, logins made since that environment's last start are lost, and the
panel says so plainly.

## 7. Placement, demand, scaling, drain, offline

**Pools.** A pool has `{ poolId, owner, kind: "enrolled" | "provisioned", provider?, cloudAccountId?, region?,
machineType?, min, max, headroom, quietPeriodMinutes, tenancy: "one-workspace-per-host" | "shared",
whenUnneeded: "stop" | "delete", hostReserve }`. A workspace's pool order is an admin setting. By default the
workspace's own pools come first, then the install's. FluxIQ Cloud's own pools are fixed to
`one-workspace-per-host`. The self-hosted default is `shared`. A self-hosted install with nothing configured
gets one implicit enrolled install pool, "In-house servers".

**Placement** (`waitForRoom`). Candidates are online, non-draining hosts in the workspace's pools, in the pool
order, that honour tenancy (the host is unassigned or already serves this workspace) and whose free room
(totals less reserve less reservations) fits the environment's limits. Within a pool it picks best fit: the
host with the least free memory that still fits, so busy hosts fill and others can empty. The reservation is
written to the store at once, so concurrent placements never overbook before a host reports. With no fit the
request joins a queue ordered first in, first out, round-robin across workspaces in shared pools, and gets
status `waiting-for-room` ("Your cloud browser will start as soon as there is room"). Whenever room appears
(a stop, a new host, a host back online) the queue is placed again. A reservation on a booting machine reports
`starting-machine` ("Starting your cloud browser").

**Demand and supply.** For each pool, demand is the limits of every environment running, starting, reserved or
waiting that the pool would serve (a waiting environment counts toward the first pool in its order that can
grow), plus scheduled runs due within the pool's measured start-up time (D9), plus headroom. Supply is the
reported totals less reserve of online and booting hosts.

**Scaling** (pools Core can create machines in). When demand exceeds supply, the manager simulates placing the
waiting environments onto existing free room, then onto new machines of the pool's type. It starts stopped
machines first, then creates as many new ones as the simulation needs, all at once, within the pool's `max` and
the provider's `quota`. Each create records a `MachineOperation` (the intent) first, then calls
`createMachine({ operationId, joinToken, agentImage, tags })` with a fresh single-use token for that pool and
operation, so a crash replays the same operation. A pool at its maximum says so in the panel. Its waiting starts
keep waiting with the plain message. When supply exceeds demand plus headroom by at least one host's room for
the whole quiet period, and the pool is above `min`, the manager drains the emptiest host and, once it is
empty, stops or deletes it (`whenUnneeded`). If demand returns while a host drains, it is undrained first, which
is cheaper than a new machine.

**Drain.** A draining host takes no new placements. Running environments are never interrupted: they leave
when they stop (the person, a Flow's end, or hosted-runs' idle stop), and their profiles move with them. The
panel shows "Waiting for 2 cloud browsers to stop".

**Pools Core cannot grow** (enrolled). Placement and demand are the same. Settings, Compute shows what would help,
worked out by the same simulation: "Add 2 more compute hosts to run everything without waiting." A self-hosted
install with only enrolled hosts and none online shows "Add a compute host to run cloud browsers" with the join
button.

**Offline.** A host is `online` while its control connection is up. When the connection drops it is
`reconnecting`, and after `compute.offlineAfterSeconds` (default 30, absorbing brief network blips) it is
`offline`. Its running environments show "Your compute host is offline". Their runs wait under I-RUN and never
fail, and they are not started elsewhere (that would run two copies). A stopped environment whose profile is in
the store starts on another host as usual. A stopped environment whose save had not finished waits for its host
(its newest logins are only there), shown the same way. An offline host's room leaves supply, so a scalable pool
grows to cover the waiting starts.

## 8. The reconciler

The reconciler runs at start, on every host connect, and on a timer (pacing, not a limit). It compares three
sources:

1. compute records (hosts, placements, reservations, machine operations);
2. provider machines from `listMachines({ tags: { "fluxiq:install": installId, "fluxiq:managed-by": "fluxiq-compute" } })`;
3. each connected agent's inventory.

It repairs what it finds:

- A machine operation with no machine is created again with the same `operationId`.
- A tagged machine with no record is deleted. Records are written before every create, so a tagged machine with
  no record is truly orphaned. Machines without this install's tags are never touched.
- A machine running whose join token has expired without the host joining is deleted and replaced, and the
  panel shows the agent's last error if one ever connected. Otherwise it shows "machine did not join: check its
  network".
- A container with a stale epoch is released without saving.
- A placement whose host reports no container is reported `crashed` to the controller. Its own reconcile
  restarts it on the same host if the volume is there, and otherwise from the store.
- A reservation whose environment no longer desires `running` is dropped.
- A host draining and empty is stopped or deleted.

Every repair is recorded and shown on the host's row.

## 9. Settings

These are access-kind settings at layers default and server (the panel holds pools as records; D5). They are
never set by a client, FluxNode or run:

- `compute.pools`: a pointer to pool records.
- `compute.enrolmentTokenMinutes`: 60.
- `compute.hostCredentialMinutes`: 15.
- `compute.offlineAfterSeconds`: 30.
- `compute.defaultHostReserve`: memory 1 GiB and CPUs 0.5.
- `compute.defaultHeadroom`: one environment.
- `compute.defaultQuietPeriodMinutes`: 15.
- `server.compute.channel.port`: 4780.

## 10. Panel and API

**Settings, Compute** (`(panel)/settings/compute`). It is built on the page kit and uses the word "cloud
browser" for environments. Its sections:

- **Compute hosts**: a `DataTable` with name, pool, status chip (online, reconnecting, offline, draining,
  joining, needs update), cloud browsers, CPU and memory in use, and last seen, with Drain, Update and Remove
  (an `AlertDialog`).
- **Add a compute host**: a `Modal` that picks the pool, shows both copied commands, and has advanced uses and
  expiry.
- **Pools**: a table plus an edit dialog. Rows from the server file are read-only.
- **Demand summary**: an `InlineNotice` carrying the "add N hosts" message.
- **Cloud accounts**: "Connect a cloud account" opens the AWS one-click template, with the external ID filled
  in (cloud-ops provides the template URL builder and `verifyAccount`). The panel polls verify. For an install
  outside AWS it can instead "paste an access key", sealed by the host keyring and never shown again. "Use this
  account for compute" creates a provisioned pool (region and machine type from `machineTypes`). Removing an
  account with a pool is refused until the pool is drained and its machines are gone.

**API** (`/api/platform/v1/compute/**`). Agent routes are authenticated by token or key, not by a person.
Management routes are decided by IAM, with idempotency keys on mutations:

- Agent routes: `GET challenge`, `GET agent-image`, `POST enrol`, `POST hosts/{hostId}/credential`.
- `compute:View`: `GET hosts`, `GET pools`, `GET demand`, `GET cloud-accounts`.
- `compute:ManageHosts`: `POST|GET|DELETE enrolment-tokens`, `POST hosts/{id}/drain|undrain|update`,
  `DELETE hosts/{id}`, and pools of kind enrolled.
- `compute:ManageCloudAccounts`: `POST cloud-accounts`, `POST cloud-accounts/{id}/verify`,
  `DELETE cloud-accounts/{id}`, and provisioned pools.

Rows go in the two route permission tables (fleet's own rows only). The channel is on its own listener (§3).

## 11. A single-machine install keeps working

A single-box install is the one-host case: Core plus one agent container on the same machine, enrolled by the
bootstrap token (D7). Placement always picks that host. The profile save and restore adds the stop and start
cost in §6. `capacity()` equals that host's room, as the `docker` driver reports today. The local panel without
cloud modules is unchanged: no compute composition, no listener.

## 12. Security boundaries and how each is tested

| # | Boundary | Test (provider-free; Docker-in-Docker where marked) |
| --- | --- | --- |
| B1 | Enrolment token: single use or counted uses, expiry, revocation, digest-only storage | Reuse, expired, revoked and unknown tokens are each refused with the same message. Two concurrent enrols with a one-use token admit exactly one. The token never appears in logs, records or the agent's container config (inspected) [DinD]. |
| B2 | Proof of possession at enrolment | Bad signature, a replayed challenge, a challenge from another install, and a public key swapped after signing are all refused. |
| B3 | Host credential bound to the key, per install | Credential without signature refused; stolen credential plus attacker key refused; expired refused; renewed works; credential or proof from install A refused at B. |
| B4 | Channel input from a host is untrusted | A fake malicious agent sends unknown calls, oversized frames, inventory claiming another host's environment, and events about environments not placed on it. None changes another host's or workspace's state; each is refused or ignored and recorded. |
| B5 | Agent obeys only the allow-list | A fake compromised Core sends an unpinned image, a tag, extra mounts, privileges, exec and foreign containers. The agent refuses each, and the created container's `docker inspect` shows the fixed hardening [DinD]. |
| B6 | Revocation is immediate | Revoke while a viewer stream and a profile export are open: both close, the reconnect is refused, and the environment's runner trust is revoked [DinD]. |
| B7 | Tenancy | Property tests over random placement sequences: no host in a one-workspace pool ever holds two workspaces, and a BYO host only ever holds its workspace. |
| B8 | Profile encryption | Tamper, truncate, reorder, splice and cross-environment or cross-workspace swap are all refused. A wrong workspace key is refused. After a workspace purge nothing decrypts. The host never receives key material (protocol recording). After stop the host has no volume (inventory) [DinD]. |
| B9 | Profile import confinement | Archives with `../`, absolute paths and outward symlinks cannot write outside the container's profile [DinD]. |
| B10 | Data stream binding | A stream id is single-use and bound to its host. Another host dialling it is refused. `viewer.open` happens only after the viewer route's own IAM (remote-viewer). |
| B11 | Fencing | A partition is simulated, the environment is moved, the old host reconnects: its copy is released unsaved and never started; the profile is the new host's [DinD]. |
| B12 | Secrets in transit and logs | Runner enrolment tickets, tokens, credentials and cloud keys are absent from all logs and traces (log capture). The join token is passed on standard input. |
| B13 | Cloud account connection | Stored sealed. `GET` never returns secret fields. The external ID is random per connection. Only `compute:ManageCloudAccounts` can act. |
| B14 | Worker VMs (cloud-ops) | No cloud role on the VM; the metadata service is closed to containers. Asserted on the fake provider's create arguments. |
| B15 | Machine deletion scope | The reconciler never deletes a machine without this install's tags (fake provider with foreign machines). |
| B16 | Docker socket is root on a host | Documented for operators ("dedicate the machine to compute"). Environment containers never get the socket (inspected) [DinD]. |

Security findings about existing code go to `C:/Users/osrs_/FluxStuff/fxwork/.held/fleet/`. There are none so far.

## 13. Build plan (after the go-ahead and the worktree)

I write `model/` types and the `protocol/` message types myself first, as the team's fixed interface.

1. **channel** (worker-heavy): `protocol/`, `credentials/`, `channel/`, `host/` (except profile transfer),
   `packages/compute-host`, the four agent routes, the join command (D4), and tests B1 to B6, B10 and B12. In
   parallel, **profiles** (worker-heavy): `profiles/`, `host/profile-*`, B8 and B9.
2. **driver-manager** (worker-heavy): `storage/`, `driver/`, `manager/`, `reconciler/`, `pools/`, and B7, B11
   and B15. It also covers the two-host Docker-in-Docker rehearsal (a local registry labelled
   `com.fluxiq.cloud.project=fleet` on a port that is not 4000) and the start-time measurement.
3. Scaling on cloud-ops' fake provider (the same worker, continued).
4. **page-api** (worker): the management routes, permission rows, Settings, Compute, and its Chromium e2e spec.
   In parallel, **docs** (worker): operator and self-hoster docs for compute hosts, and Core
   `dedicated-browser-environments.md` and `cloud-platform.md` sections.
5. Cloud accounts (page-api, continued, against cloud-ops' adapter port).

I run every acceptance check in the brief myself before reporting.

## 14. Changes adopted from the security review

An independent adversarial review (worker-heavy) of this design was checked against the code; it is kept
outside the public repositories. These changes supersede the text above where they differ. Each one adds its test to §12.

- **H1, signed images.** The agent pins a release-signing public key at join (built into the CLI and the join
  image; a self-hoster who builds its own images passes `--release-key`). Before it pulls or runs any agent or
  runner digest, it checks a signature over that digest. The signature comes from the release manifest, which
  is signed offline and never by a running Core. `--updates manual` makes agent updates wait for a local
  operator. *Needs cloud-ops:* a signed release manifest.
- **H2, placement discloses profiles.** Workspace-owned (bring your own) pools are never first by default. An
  environment is placed on one only if that environment's owner grants it. This needs a new IAM name,
  `compute:UsePool` on the pool, which identity-enterprise would add. The environment's page shows which host it
  runs on and who owns that host. `compute:ManageHosts` on install pools gives as much reach as keyring custody,
  and identity-enterprise should rank it that way.
- **M1, fencing where trust and data are decided.** The profile commit is a compare-and-set on
  `(epoch, generation)` in the store transaction. Trust at the gateway is already fenced by existing code: a
  start's `EnvironmentEnrolment.open` ends any trust the client held, and `revoke` ends pending tickets. Host
  revocation therefore calls `revoke` for each of the host's environments before anything else.
- **M2, attested provisioned joins.** In a provisioned pool a token alone admits nothing. The agent also sends
  the provider's signed instance identity, and Core checks it through `MachineProvider.verifyAttestation`
  against the `machineId` recorded for the operation. *Needs cloud-ops* (port addition; fake attestations on
  the fake provider).
- **M3, tenant network isolation.** Each environment gets its own bridge network that the agent creates. Runners
  never share a network. At join, the executor installs an egress rule set
  in `DOCKER-USER` that refuses the host, link-local and private ranges for those networks. It does this through
  a one-shot helper with `NET_ADMIN` and host networking, on Linux. A pool setting `allowPrivateRanges` (a list,
  empty by default) allows intranet automation on purpose. The viewer goes over the exec relay (D8). Every
  environment, on every host, has its own network with no route to the host.
- **M4.** The project label and network naming are fixed at join and stored in the state volume.
  `host.configure` carries no network or project field. The executor refuses `host`, `none`, `container:` and
  any network it did not create.
- **M5, privilege separation.** The host runs two containers.
  - The network-facing **agent** holds no Docker socket. It handles TLS, the protocol and the streams.
  - The **executor** holds the socket and has no network. It is reached over a Unix socket in a shared volume,
    and it accepts only the typed allow-listed operations.

  Profile exclusion runs in a throwaway container: volume mounted read-only, no network, `tar --exclude` from
  the image label. Neither process parses tenant archives.
- **M6, copied keys.** A second control connection for a host that is already online is refused, and the host
  is marked `suspect` and needs a fresh join. Credential responses carry a counter that only goes up, and the
  agent returns it on renewal. A stale counter marks the host suspect. Provisioned images never contain the
  state volume.
- **M7, token never in argv.** The panel shows `fluxiq compute join https://app.example.org`, which prompts for
  the token with echo off. The token is copied separately. For automation, `--token -` reads standard input, or
  `--token-file` names a file. Counted multi-use tokens are refused in any other form.
- **M8, disk is a limit.** Disk joins memory and CPUs in each environment's limits, in `capacity()` and in
  placement. Volume size is enforced on the host.
  Core refuses an export larger than the environment's disk limit and counts archive bytes to the workspace's
  storage.
- **M9, erasure horizon.** Workspace profile keys live in their own store (`profile-keys.sqlite`), backed up
  apart from the rest on its own short retention. Purge deletes the key. The docs state that archives become
  unreadable once that store's backups expire. The design no longer claims erasure "backups included".
- **L1.** At join the agent stores the install id and the origin it dialled. Every signed text carries both.
  The agent refuses a challenge naming another install. A re-join with an existing state volume makes a new
  key.
- **L2.** Nonces and revocation go through store transactions. Each data connection and each renewal re-reads
  the host's state. The channel listener takes an exclusive lease in the store and will not serve without it.
- **L3.** Machines carry `fluxiq:operation` and `fluxiq:mac = HMAC(installSecret, operationId|machineId)`. The
  reconciler deletes only machines whose MAC verifies.
- **L4.**
  - Challenges are stateless (a MAC over a random value and an expiry). A nonce is recorded only when a valid
    signature consumes it.
  - Plaintext is allowed only to an address that resolves to loopback.
  - The agent beside Core (D7) joins with a bootstrap token that Core registers once and that is consumed
    once. `up` removes the token file after the join, so it is never a standing secret.
  - Crypto details:
    - The wrap AAD is canonical JSON, as `secretKeyProtectionContext` builds it.
    - `sealDigest` is defined.
    - The header carries the workspace key version and the wrap IV and tag.
    - An empty profile still has one final chunk.
  - Provisioned host totals come from `machineTypes`. An admin confirms an enrolled host's totals at join. A
    host may report less than that, never more.
  - The agent refuses a Docker Engine older than 25.0.
- **L5.** It is written down and tested that a runner's gateway trust gives nothing beyond what that
  workspace's own client has, and that metering never relies on runner reports. Runner images hold no secrets.
  Bring-your-own hosts pull with public or per-workspace read-only registry access.

`reach.readAuthority()` is the rehearsal's public root, documented as "Public, never a secret". It is therefore
safe to send to hosts.

These changes add to the decisions in §1:

- D13: cloud-ops signs the release manifest and adds `verifyAttestation` to the provider port.
- D14: identity-enterprise adds `compute:UsePool`.
- D15: the runner and `docker` driver work gives each environment its own network with no route to the host
  and an enforced volume size (remote-viewer); the executor relies on both for compute hosts.
- D16: the runner image gains `fluxiq-runner viewer-relay`.
