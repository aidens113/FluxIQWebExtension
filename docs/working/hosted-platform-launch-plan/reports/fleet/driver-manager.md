# fleet / driver-manager report

## Outcome

**Partial.** The code is written. `typecheck-changed` is clean and the structure audit passes.

The vitest suites have **not run yet**. All four gated runs were still waiting behind about 14 earlier jobs at the heavy gate (`waiting for an earlier ticket`) when I had to hand back. The runs end when this run ends. No acceptance item has a test result.

The Docker-in-Docker rehearsal was not attempted. The reasons are under "Not verified".

## What changed and why

### Core (`CORE` = `fxwork/t1194/!FluxIQ`), `packages/fluxiq/src/platform/compute/`

**`storage/`**: `SQLiteComputeStore` implements both `ComputeHostRegistry` and `ComputeFleetStore` in one SQLite store.
- `advanceCredential` is a single `BEGIN IMMEDIATE` transaction.
- `enrolHost` spends a token use and links the operation's machine.
- Placements use compare-and-set (`swapPlacement`), and the epoch only goes up (`nextEpoch`).
- Stale copies survive `removeEnvironment`.
- Also stored: idempotent answers, and the install identity with its sealed tag secret.

**`pools/`**: `ComputePoolDirectory` combines three sources:
- the pools in the settings file (read-only);
- the panel's pools;
- the implicit pool "In-house servers" (`in-house`), which is never present on `service`.

It also forces install pools on `service` to one-workspace-per-host. `orderFor` lists install pools first and the workspace's own pools last (H2).

**`manager/`**:
- `chooseComputeHost`: best fit, with tenancy enforced by `hostTakesWorkspace` (B7).
- `ComputePlacementQueue`: first in, first out within a workspace, round-robin across workspaces.
- `ComputeFleetManager`:
  - Room methods: `waitForRoom`, `fits`, `environmentPlacement`, `hostState`.
  - Placement steps: `reserveNow`, `takeReservation` (bumps the epoch), `movePhase`, `finish`.
  - `hostConnected`: configures the host, then attests it (M2), then reschedules. It now calls `host.configure` with the signed runner image and the reach before anything is placed on a host, because nothing else in Core sent that call.
  - `checkOffline`: a host goes reconnecting, then offline after `offlineAfterMs`.
  - `placeable`: a host must be online, not draining, not suspect, configured, and attested if it is provisioned.
- `ComputeFleetScaler`:
  - When growing it undrains hosts first, then starts stopped machines, then creates machines within the pool's maximum and the provider's quota. Each operation is recorded before the provider call.
  - It drains only after the quiet period and stops or deletes only empty hosts.
  - It links a machine that joined before its create returned (`linkJoined`).
- `computePoolDemand`: the "add N hosts" messages.
- `ComputeManagement`: the `ComputeService` implementation. Every mutation is idempotent by `operationId`. A join token's operation is refused on repeat, because the token text is never stored.
- `parseComputeRelease`: reads the compute part of the release manifest.
- `fake-machine-provider.ts`: the provider double, in `manager/tests/`.

**`driver/`**: `ComputeEnvironmentDriver`.
- Start and stop follow the sequences in round 2. A failed start releases the host copy at that start's epoch.
- `inspect` never answers `partial`.
- Also: `openViewerStream`, `capacity`, `purgeWorkspace` (fence at a new epoch, release, unplace, then `profiles.purgeWorkspace`), and `hostRevoked` (marks placements lost and records stale copies).
- `computeChannelPlacements` and `ComputeStartTickets` also live here.

**`reconciler/`**: `ComputeReconciler` and `computeMachineTags` (an HMAC over install and operationId).
- `atStart` drops placements that are waiting or reserved.
- Inventory: releases stale copies without saving them and hands crashed environments to the controller.
- Machines: deletes only machines whose tag is valid and that have no record, and machines that never joined. It adopts machines that are created but not yet recorded, and replays recorded creates under the same operation id.

**`cloud-accounts/`**:
- `ComputeCloudAccounts`: the access key is sealed and never returned. An account in use is refused.
- `computeSealedSecrets`.
- `computeHostProtection`: uses the same host keyring as the secret-key store.

**Changes outside those folders**:
- The compute barrel exports the six folders.
- `environments/model/types.ts`: `"vm"` becomes `"compute"`.

### Settings

**Contracts**:
- New entries: `compute.pools` (a pointer), `enrolmentTokenMinutes` (60), `hostCredentialMinutes` (15), `offlineAfterSeconds` (30), `defaultHostReserve`, `defaultHeadroom` and `defaultQuietPeriodMinutes`.
- The files were renamed to `host-reserve.ts`, `headroom.ts` and `quiet-period-minutes.ts` because of the audit's prefix rule. The setting keys did not change.

**Server registry**:
- `server.compute.channel.port` (default 4780).
- `server.compute.pools`, with a hand-made schema.
- Three new keys for the standard environment size: `server.compute.environment.{memoryBytes,cpus,diskBytes}`. Placement and the profile's maximum size need these.
- `server.compute.release.manifestFile`. The signed images must come from somewhere, and no manifest exists yet.
- The driver enum now includes `compute`.

### apps/web, `apps/web/src/server/compute/` (not `channel/`)

- `compose-compute.ts` (`composeCompute`):
  - Builds the store at `<fluxiq root>/platform/compute` and the profiles in their own stores.
  - Creates the install identity once.
  - Calls `provideComputeChannelServices`, wiring:
    - placements, and tickets from `tickets.take`;
    - `onEvent`: inventory goes to the reconciler, and a capacity report updates the host's reported room and reschedules;
    - `onHostRevoked`: forgets and drains the host, marks its placements lost, and reconciles each environment.
- `runtime.ts` (`computeRuntime.start/stop/composition/purgeWorkspace/configured`):
  - Starts only when `server.environments.driver` is `compute`.
  - Starts the listener on `server.compute.channel.port`.
  - Runs a housekeeping timer every 5 s, with `unref`.
  - Calls `installComputeService`.
- `environment-driver.ts` (`computeEnvironmentDriver`): a lazy driver that reaches the composition on its first call.
- `index.ts`: the original export line is unchanged and the new exports are added.

### Hosted

- `environment-driver-from-env.ts`: adds `if (name === "compute") return computeEnvironmentDriver();`.
- The test file gets one compute case.

### Tests written (none have run yet)

- `storage/tests/sqlite-compute-store.test.ts`
- `manager/tests/tenancy.property.test.ts` (B7: 200 seeds × 60 steps)
- `manager/tests/placement-queue.test.ts`
- `manager/tests/fleet-manager.test.ts` (H2, offline handling, drain)
- `manager/tests/fleet-scaler.test.ts` (scaling on the provider double, M2)
- `manager/tests/management.test.ts` (add-hosts demand, tokens, idempotency, scope isolation)
- `driver/tests/fleet-acceptance.test.ts` (ten waiting starts, stop then start restoring the profile on the other host, a failed start's release, a revoked host, B11 fencing in two cases)
- `reconciler/tests/compute-reconciler.test.ts` (B15, L3)
- `apps/web/src/server/compute/tests/compose-compute.test.ts`

Support files:
- `driver/tests/fleet-world.ts`: a real store, real profiles, a real channel, real agents in memory, and a test clock.
- `driver/tests/stateful-executor.ts`.

## Commands run and observed results

- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1194/!FluxIQ`
  - First run: 5 errors, all in apps/web: `ServerComputePool` is not exported from `fluxiq`, `viewerAddress` is not on the type, and two `exactOptionalPropertyTypes` errors. I fixed all five.
  - Final run: `typecheck-changed: 293 file(s) in 5 project(s), 0 error(s), 164.9 s`.
- `node scripts/structure-audit.mjs` (in CORE)
  - First run: 13 violations: `as-never` in test files, a length bound, two failure-as-empty, five file-prefix groups, and the name "selector". I fixed all 13. `selector` was renamed to `installTags`.
  - Final run: `structure-audit: passed (480 warning(s), 1134 baselined).`
- Gated vitest: the logs are in my session scratchpad, which is temporary.
  - `node .../heavy-slot.mjs run fleet-driver-manager -- pnpm --filter fluxiq exec vitest run src/platform/compute/manager src/platform/compute/driver src/platform/compute/reconciler src/platform/compute/storage`: still at `[heavy-slot] fleet-driver-manager waiting: waiting for an earlier ticket` at handback. No result.
  - An earlier copy of the same run was killed by my own `timeout 900` while it was still queued. It printed only the waiting lines.
  - Queued behind it, also not run:
    - `FLUXIQ_REGENERATE_SETTINGS_SCHEMA=1 ... vitest run src/platform/server-settings`, which regenerates `schemas/fluxiq.settings.schema.json`. The shipped schema JSON is therefore **not regenerated yet**.
    - `--filter @fluxiq/contracts exec vitest run src/settings`
    - `--filter @fluxiq/web exec vitest run src/server/compute src/server/environments/hosted`

## Acceptance items

None has a test result yet, because no test ran.

| Item | Test that covers it | Result |
| --- | --- | --- |
| Two small hosts take ten waiting starts | `driver/tests/fleet-acceptance.test.ts`, "two small hosts and ten waiting starts" | Not run |
| Stop then start restores the profile on the other host | same file, "moving between hosts" | Not run |
| A revoked host is cut off at once | same file, "a revoked host" | Not run |
| On the fake provider, demand creates machines; a quiet pool drains and stops a machine without interrupting a run | `manager/tests/fleet-scaler.test.ts`, first case | Not run |
| Self-hosted with only enrolled hosts shows the add-hosts demand | `manager/tests/management.test.ts`, first case | Not run |

All five run in process with real code. The executor is a double, not Docker-in-Docker.

## Not verified

- **No vitest result at all.** Run the four gated commands above. Expect some fixes, especially in timing-sensitive cases: restarting a stopped agent with `run()` after `stop()`, and whether a host error's message reaches the driver unchanged.
- **The shipped settings schema JSON** is not regenerated, so `file-schema.test.ts` will fail until the regenerate run completes.
- **The Docker-in-Docker rehearsal was not attempted.** The reasons:
  - Docker answers (server 29.9.3), but no `docker:dind`, `registry`, compute-host agent or runner image exists locally.
  - Building the agent image means a full package build, which the shared rules forbid outside the build cache.
  - There is no signed release manifest, and `COMPUTE_RELEASE_KEYS` is empty.
  - There is no hosted controller without commerce admission (see the open questions).
  - The heavy gate queue was about 14 jobs deep.
  - No Docker resource was created.
- **The fake provider is my double**, not cloud-ops' Docker-in-Docker provider, which is not merged.

## Open questions or contradictions found

1. **Startup hook.** `apps/web/src/lib/fluxiq.ts` (not mine) needs one line after `startSharedProvisioningListener` in `initializeFluxIQWebRuntime`:

   ```ts
   await (await import("../server/compute")).computeRuntime.start();
   ```

   Until that line is added, compute starts only when the hosted controller is first used. `getComputeService()` returns null before that, so the Settings, Compute routes answer 404.
2. **Self-hosted compute has no environment controller.** `getHostedEnvironmentController` returns null without commerce admission. Self-hosted installs can enrol hosts and see demand, but cannot start environments through the hosted path. The lead or hosted-runs needs to decide this.
3. **Release manifest.** I added `server.compute.release.manifestFile`, read with `parseComputeRelease`, in the shape `{ imageRepository, agentVersion, images: { computeHost, runner } }`. Each image is a signed digest. Without the file, hosts join but nothing is placed on them, and the reason is recorded on each host's row. cloud-ops must produce the manifest.
4. **Standard size settings.** I added `server.compute.environment.{memoryBytes,cpus,diskBytes}`. They are not in design section 9. `cpus` is a whole number.
5. **L3 deviation.** The MAC covers install and operationId, not machineId, because the machine id is known only after the tags are set. Deletion also requires that the operation record names no other machine. A provider call that adds tags after create, or a machine name chosen by the caller, would allow the machineId to be bound in.
6. **M2 is partial.** The enrol request carries no attestation evidence. The composition passes `{hostId, publicKey, joinedFrom}` to `verifyAttestation`. A provisioned host fails closed: it is marked suspect.
7. **H2.** The composition denies every grant until identity-enterprise adds `compute:UsePool`, so pools owned by a workspace take nothing.
8. **Revoked host.**
   - `onHostRevoked` can revoke gateway trust only when `revokeEnvironmentTrust` is composed, and the controller's enrolment port is not reachable from here.
   - The old runner loses trust when the next start takes a new ticket, or when `host.revoked` clears the host.
9. **Port clash.** The `server.provisioning.listen` example uses 4780, the same as the channel default.
10. **Providers.** `providers` is `() => null` until cloud-ops composes its providers, so no pool can grow.

No weakness was found that needed `.held/fleet/`.
