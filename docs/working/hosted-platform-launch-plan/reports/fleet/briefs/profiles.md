# Brief: fleet / profiles (worker-heavy)

Goal: an environment's profile is saved encrypted in Core when it stops and restored on any host when it
starts. No key ever reaches a host, and every tampering attempt fails. Design section 6 and section 14 (M1
commit compare-and-set, M8, M9, L4 crypto details). Read `_shared.md` first.

Owns:
- In `CORE/packages/fluxiq/src/platform/compute/`: `profiles/` (the workspace profile key store
  `profile-keys.sqlite`, sealed with `AesGcmSecretKeyHostProtection`; the STREAM cipher; the archive store port
  and its filesystem implementation under `<data root>/platform/compute/profiles/`) and `host/profile/` (export
  and import calls for the executor: `docker cp` from a stopped container, and into a created, not started,
  one; exclusion in a throwaway container with the volume read-only and no network, using `tar --exclude` from
  the image label `com.fluxiq.environment.profile-exclude`).

Must not touch: everything else under `compute/`; `platform/custody/**` (import it only);
`platform/environments/**`.

Build:
- Header: `FXPA1`, version, workspace key version, wrapped data key with its IV and tag, a 7-byte nonce
  prefix.
- Chunks of 1 MiB with nonce `prefix||counter(4)||last(1)` and AAD = the header digest. An empty profile still
  has a final chunk. The wrap AAD is canonical JSON of `["fluxiq.compute.profile.v1", workspaceId,
  environmentId, generation]`.
- Writes go to a temporary name, then fsync, then rename. Commit is a compare-and-set on `(epoch,
  generation)`, and the previous generation is deleted only after the commit.
- Restore forwards only authenticated chunks. The import is final only on `stream.end ok`.
- An export larger than the environment's disk limit is refused. Archive bytes are counted per workspace
  (expose `getWorkspaceProfileBytes(workspaceId)`).
- Purge deletes the workspace key first, then the files.

Tests: B8 and B9; tamper, truncate, reorder, splice and cross-environment or cross-workspace swap; a wrong
key; a purge; an oversized export; a compare-and-set losing to a newer epoch. Docker-in-Docker: export from
one container and import into another, archives with `../` entries, absolute paths and outward symlinks, and
an exclusion label. Also record the measured profile size and the restore time for one Chromium-sized profile
fixture (generate a fixture of realistic size, no real logins), so the design's start-time section gets real
numbers.

Acceptance: the tests pass through the gate; typecheck-changed and the structure audit are clean; the report
holds the measurements.
Fixed interfaces you implement: `ComputeProfiles` in `compute/model/types.ts` (Core side) and `HostProfileTransfer` / `DockerStreamRunner` in `compute/host/profile/types.ts` (host side). Change them only by asking the sub-supervisor.
