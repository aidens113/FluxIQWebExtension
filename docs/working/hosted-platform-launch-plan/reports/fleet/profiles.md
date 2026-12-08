# fleet / profiles: worker report

## Outcome

Done. Profiles are encrypted in Core and saved under a compare-and-set commit. The host moves them with Docker only.
B8, B9, the oversize refusal, the purge and the compare-and-set cases pass through the gate against real SQLite and a
real Docker engine. typecheck-changed reports 0 errors. The structure audit reports nothing in my paths.

## What changed and why

Core, `packages/fluxiq/src/platform/compute/profiles/` (new):

- `archive-header.ts`: `FXPA1`, the format version, the workspace key version (u32), the wrap IV and tag, the
  wrapped data key and a 7-byte nonce prefix. The header is 77 bytes, and its SHA-256 is every chunk's AAD.
- `chunk-nonce.ts`: chunks of 1 MiB, with nonce `prefix||counter(4)||last(1)`.
- `encrypt-profile-archive.ts` and `decrypt-profile-archive.ts`: STREAM transforms.
  - An empty profile still writes a final chunk.
  - Plaintext above `maxBytes` fails with `ComputeRefusal("not-allowed")` and is never cut short.
  - The decryptor pushes a chunk only after its tag verifies.
- `wrap-data-key.ts`: each archive gets its own random data key. The workspace key wraps it with AES-256-GCM, using
  the canonical JSON `["fluxiq.compute.profile.v1", ws, env, generation]` as AAD.
- `profile-key-context.ts`: the keyring context, `{storeId, ownerUserId: ws, recordId: "profile-key:<ws>:<v>",
  sealDigest}`. `sealDigest` is the SHA-256 of `["fluxiq.compute.profile-key.v1", storeId, ws, version]`.
- `sqlite-profile-key-store.ts`: workspace keys are sealed with the host keyring (`SecretKeyHostProtection`, i.e.
  `AesGcmSecretKeyHostProtection`).
  - The store is separate from everything else and uses `secureDelete`. A test checks that, after a purge, the
    sealed key bytes appear in none of the store's files.
  - When two first saves race, both use the key that was inserted first.
- `sqlite-profile-pointer-store.ts`: the `ProfilePointerStore` port. `commit` is a compare-and-set inside one
  BEGIN IMMEDIATE transaction. It commits only if the stored generation equals `baseGeneration` (0 for none), the
  stored epoch is not newer, and the workspace matches.
- `filesystem-archive-store.ts`: writes `<root>/<ws>/<env>/<gen>-<random>.fxpa`.
  - It writes to `.<name>.partial` with `flush: true` (fsync before close), renames, then fsyncs the folder (not on
    Windows).
  - The random name keeps two racing saves from writing the same file.
- `encrypted-compute-profiles.ts` implements `ComputeProfiles`.
  - A save writes the whole archive, then runs the compare-and-set. A losing save deletes its own file. The previous
    generation is deleted only after the commit. A failed save leaves the previous generation intact.
  - A restore re-reads the pointer if a save replaced the file in the meantime, and honours the abort signal.
  - A purge deletes the key first, then the pointers, then the files.
- `create-compute-profiles.ts`: wires up `<data root>/platform/compute/{profile-keys,profiles}`.
- `index.ts`: the folder's barrel.

Core, `compute/host/profile/` (only `types.ts` and `index.ts` existed):

- `docker-profile-transfer.ts` (`HostProfileTransfer`):
  - Export with nothing to leave out runs `docker cp <c>:/profile/. -`.
  - Export with paths to leave out first runs `docker inspect` to get the image id and the project label. It then
    runs a throwaway: `run --rm --network none --volumes-from <c>:ro --read-only --cap-drop ALL
    --security-opt no-new-privileges:true --entrypoint tar <image-id> -C /profile -cf - --exclude=./<p> .`.
  - Both kinds of export are gzipped on the host. The tar byte count is checked against `maxBytes`. The stream ends
    cleanly only if docker exits 0.
  - Import gunzips with the same byte limit and runs `docker cp - <c>:/profile`. It fails if either the input or
    docker fails.
  - Exclude paths and container names are validated. A path with a leading `-` is anchored as `./-...`.
- `node-docker-stream-runner.ts` (`DockerStreamRunner`): kills docker when its reader goes away or its input fails.
- `byte-meter.ts`: counts the bytes that pass through it.
- `profile-exclude-label.ts`: `PROFILE_EXCLUDE_LABEL` and `parseProfileExcludeLabel`. The label holds a JSON list of
  paths; anything else is refused.
- Barrels: one line added to `compute/index.ts` (`./profiles/index.ts`). `host/profile/index.ts` was extended.

Tests:

- `profiles/tests/profile-archive-cipher.test.ts`: 12 tests.
- `profiles/tests/encrypted-compute-profiles.test.ts`: 22 tests, real-sql.
- `host/profile/tests/docker-profile-transfer.test.ts`: 16 tests, with a fake runner.
- `host/profile/tests/real-docker-profile-transfer.test.ts`: 2 tests, real-sql. They run only with
  `FLUXIQ_DOCKER_TESTS=1`, on the image `FLUXIQ_DOCKER_TEST_IMAGE` (default `node:22-trixie-slim`). All Docker
  resources carry the label `com.fluxiq.cloud.project=fleet` plus a label for the run.
- `host/profile/tests/tar-archive.ts`: a minimal ustar writer used by the tests.

## Commands run and observed results

- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd <CORE>` printed
  `typecheck-changed: 147 file(s) in 4 project(s), 0 error(s)`. The count includes the channel worker's files.
- `node scripts/structure-audit.mjs` printed `3 violation(s) across 1 rule(s)`. None of them is in my paths:
  - `protocol/constants.ts`: `COMPUTE_MAX_CONTROL_FRAME_BYTES` and `COMPUTE_MIN_DOCKER_MAJOR` are not in the
    bounds register.
  - `packages/compute-host/src/main.ts:5`: a `slice(2)` bound.
- `heavy-slot run fleet-profiles -- pnpm --filter fluxiq exec vitest run .../profile-archive-cipher.test.ts
  .../docker-profile-transfer.test.ts` printed `Test Files 2 passed (2) Tests 28 passed (28)`.
- `FLUXIQ_DOCKER_TESTS=1 heavy-slot run fleet-profiles -- pnpm --filter fluxiq exec vitest run
  .../encrypted-compute-profiles.test.ts .../real-docker-profile-transfer.test.ts` printed
  `Test Files 2 passed (2) Tests 24 passed (24)`, with no file-handle warnings. The two groups ran separately
  because the gate refuses to mix them.
- Afterwards, `docker ps -a` and `docker volume ls` filtered on `fleet-profile-` showed nothing left over.
- An earlier run of the real-sql files failed: every save hung. The cause was that
  `FileHandle.createWriteStream({autoClose:false})` holds a reference, so `FileHandle.close()` never resolves. I
  fixed it with `fs.createWriteStream(..., {flush: true})`. That same run also failed the pointer test, because
  `commit` threw synchronously; the store's methods are now `async`.

**Measurements** (B9 and start time). The fixture holds:

- 200 x 100 KiB of cache, which the image leaves out;
- 24 x 1 MiB base64 tables;
- 12 x 1 MiB random stores;
- 1,500 small JSON files;
- 2 symlinks, owned by 1000:1000.

| Measure | Value |
| --- | --- |
| Full export, gzip, cache included | 52,420,859 B |
| Kept tar | 39,649,280 B |
| Kept gzip | 31,914,417 B |
| Archive | 31,914,990 B (overhead: 77 B header + 31 x 16 B tags) |
| Export plus save | 41.8 s |
| Restore plus import | 22.9 s |

These times are upper bounds, not LAN numbers. The machine was heavily loaded: `docker version` alone took 36 s, and
each docker CLI call took from seconds to minutes. Repeat the measurement on an idle host before quoting start
time.

**B9 observed with Docker 29.9.3:**

| Archive | Result |
| --- | --- |
| `../x` | Refused: `invalid entry name`. Entries before it had already been written. |
| A relative link out followed by a file through it | Refused: `path escapes from parent` |
| Absolute name | Lands at `/profile/absolute-marker` |
| Link to `/`, then a file through it | Docker scopes the link to the volume; the file lands at `/profile/root-escaped-marker` |
| Link to `/etc`, then a file through it | The file lands at `/profile/etc/...` |

After all of them, `docker diff` on the container showed only `A /profile`: nothing was written outside the volume.

## Not verified

- B8's "the host never receives key material (protocol recording)" belongs to the channel, and "after stop the host
  has no volume" belongs to driver-manager.
- The whole path over the real data connection was not run.
- No measurement was taken on an idle machine or across a real network.
- The real runner image was not used. The throwaway export runs the environment's own image with
  `--entrypoint tar`, so that image must contain tar. GNU tar was tested.
- Linux directory fsync was not exercised, because this host runs Windows.

## Open questions or contradictions found

1. **Fencing gap.** The compare-and-set refuses only a save whose epoch is older than the stored pointer's. A stale
   host can still commit in one case: its save arrives after a newer start was placed, but before that start saved
   anything. Then the stored pointer still carries the older epoch, so the stale save commits. Closing this needs one
   of two things: driver-manager calls `save` only while the placement's current epoch equals the save's epoch, or
   the interface gains a `fence(environmentId, epoch)` that is recorded at start. That is the sub-supervisor's call,
   since the interface is fixed.
2. **Brief versus interface, three differences:**
   - The interface's `workspaceBytes` is implemented; `getWorkspaceProfileBytes` was not added.
   - `SQLiteRepository` always names its file `global.sqlite`, so the key store is
     `platform/compute/profile-keys/global.sqlite`, not `profile-keys.sqlite`.
   - Pointers live in `platform/compute/profiles/global.sqlite`, behind the `ProfilePointerStore` port. They are
     backed up with the archives, and driver-manager can move them into `compute.sqlite`.
3. **Refusal codes.** `ComputeRefusalCode` has no code for "too large" or "stale save", so both use `not-allowed`. An
   erased key uses `not-found`.
4. **Purge during a save.** A save already in flight when the workspace is purged can commit a pointer afterwards.
   That archive is encrypted under the erased key, so it is unreadable, but its bytes would be counted. The
   workspace's environments should be stopped before a purge.
5. **Failed import.** A failed import can leave a partial profile in the volume, so the executor must remove that
   container and its volume. This is documented on `DockerProfileTransfer`.
