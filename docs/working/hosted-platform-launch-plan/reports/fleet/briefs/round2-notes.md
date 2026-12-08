# Fleet round 2: facts that changed since the briefs were written (read with your brief)

What exists now. Read the reports `reports/fleet/channel.md` and `reports/fleet/profiles.md` (what was built,
exported names, open items); read code only where you need it.

- Channel and credentials are built: `compute/{protocol,credentials,channel,host,cli}`, `packages/compute-host`,
  `apps/web/src/server/compute/channel/**` and the four agent routes.
- Profiles are built: `compute/profiles` (`createComputeProfiles`) and `compute/host/profile` (`DockerProfileTransfer`).
- Fixed ports changed by the sub-supervisor:
  - `ComputeHostRegistry.issueCredential` is replaced by `advanceCredential({ expectedCounter, credential })`.
    It stores the credential and moves the host's counter in one transaction, only while the counter is still
    `expectedCounter`. Your SQLite implementation must make that one `BEGIN IMMEDIATE` transaction.
  - `ComputeProfiles.fence(workspaceId, environmentId, epoch)` is new. Every start calls it with the new epoch
    before the environment runs or its profile is restored. After that, no save from an older epoch commits.
  - A data connection gets a `welcome` frame once its stream is claimed. That is recorded in `protocol/types.ts`.

L2 ruling (no store lease): Core's data-root owner claim (`packages/fluxiq/src/server/data-root-owner`) already
lets exactly one process serve a data root. The channel listener and the fleet manager start only in that
process, from `apps/web/src/server/compute/` (driver-manager). Nonces and revocation already go through the
store, so this ruling needs no store operation.

## driver-manager additionally

- Wire the channel:
  - call `provideComputeChannelServices` (see the channel report) from the compute composition;
  - start the listener on `server.compute.channel.port` (default 4780), and add that key to the settings
    registry with the other `compute` keys;
  - start only when `FLUXIQ_ENVIRONMENT_DRIVER=compute`.
- Profiles keep their own stores (`profiles/global.sqlite`, `profile-keys/global.sqlite`); keys stay apart for M9.
- The start sequence:
  1. Take the reservation, bump the epoch, call `profiles.fence(…)`.
  2. `environment.allocate`, then `profile.import` when there is a saved generation.
  3. `environment.start`.
  4. A failed import or start calls `environment.release` for that epoch (a partial import can leave bytes in
     the volume), then reports the failure.
- The stop sequence:
  1. `environment.stop`.
  2. `profile.export`, then `profiles.save` with the placement's own epoch.
  3. `environment.release`.
  4. Clear the placement.
- Purge: stop the workspace's environments before `profiles.purgeWorkspace`. A save still in flight when its
  workspace is purged could otherwise commit an unreadable archive.
- The epoch lives in the executor's own record, because the `docker` driver cannot add a container label.
  Inventory reports carry it, as `protocol/types.ts` says.
- Docker on this machine is slow or unresponsive at times (`docker version` has taken 36 s, and once did not
  answer at all). That is load, not a reason to skip: queue Docker-in-Docker runs through the heavy gate and
  rerun them. If Docker truly does not answer, report the exact command and its output.

## page-api additionally

- The kit is merged into the tree. Read `CORE/docs/architecture/panel-kit.md` and import only from
  `apps/web/src/features/panel-kit` (it re-exports `DataTable`, `Modal`, `AlertDialog`, `ClipboardButton`,
  `KeyValue`, `InlineNotice`, `StatusChip` and the rest). Never import `features/programs/components`.
- I-AUTH-PRECEDENCE (common.md): a request carrying an API key is decided by that key alone; a cookie on it
  is ignored, and the request never falls back to the cookie. Compute routes follow it.
- Add the four agent routes as fleet's rows to `PUBLIC_PROOF_ROUTES` in
  `apps/web/src/lib/app-route-iam/tests/contracts.test.ts`:
  - `GET /api/platform/v1/compute/challenge`
  - `GET /api/platform/v1/compute/agent-image`
  - `POST /api/platform/v1/compute/enrol`
  - `POST /api/platform/v1/compute/hosts/[hostId]/credential`

  Use the method and path as that test spells them. These routes authenticate by token or key proof, not by IAM.
- The legacy Compute Control tool is being removed by panel-product. Your page covers search and a status filter
  over hosts, a host's detail, its cloud browsers and its recent activity; nothing else from it.

## Shared seam between the two (fixed)

`apps/web/src/server/compute/index.ts` (driver-manager) exports `getComputeService(): ComputeService | null`.
It returns null when the server runs no compute (no `FLUXIQ_ENVIRONMENT_DRIVER=compute`), and the routes
answer 404 then. page-api's routes import only that function, and test against a fake `ComputeService`, never
a real store. driver-manager creates the file early, with that one export, so page-api can typecheck against it.
