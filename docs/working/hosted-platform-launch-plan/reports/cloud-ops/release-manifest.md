# cloud-ops / release-manifest report

## Outcome
Done, except the structure audit (see Not verified).

## What changed and why (Core worktree t1188, `deploy/cloud/release/**`, `deploy/cloud/runtime/**`, docs section)
- Manifest schema 2 (no schema 1 reader): release/profile/platform; `images.{core,caddy,runner}` by digest; `core.commit` + versions of fluxiq, @fluxiq/sdk, @fluxiq/contracts, @fluxiq/cloud; extension version/commit/artifactSha256/builtAgainstCoreCommit; browserHost version; website commit/artifactSha256; `compatibility` (discoveryVersion, clientGatewayProtocols, minimumClient); `runtime` (identity from `packages/fluxiq/dist/runtime-build-identity.json`); `migrations` (count, digest, ids).
- New: `release-error.mjs` (named errors), `pins.mjs` (validators, secret scan), `read-sources.mjs` (reads real sources), `compose-manifest.mjs INPUTS OUT` (CLI + `composeManifest`), `inputs.example.json` (replaces `manifest.example.json`, removed).
- Rewritten `validate-manifest.mjs` for schema 2; `build.mjs` uses `images.core/caddy`; `launch.sh` asserts schema 2; `runtime/extract-release.py` requires schema 2 and three pinned images.
- Tests: `release.test.mjs`, `compose.test.mjs`, `test_extract_release.py` moved to schema 2; new `tests/compose-manifest.test.mjs` and fixture `tests/manifest-fixture.mjs`.
- Docs: "Prepare one public release" in `docs/operations/cloud-portability.md` rewritten.
- Named errors: image-not-pinned, image-digest-missing, image-digest-placeholder, commit-not-full-sha, artifact-hash-not-sha256, version-local-link, extension-core-mismatch, secret-field, secret-value.

## Sources found, and gaps
- Versions: package.json of each package. Compat: parsed from `FLUXIQ_DISCOVERY_VERSION` (contracts discovery-document.ts), `CLIENT_GATEWAY_PROTOCOL_VERSIONS` (protocol-versions.ts), `minimumClient` literal in `apps/web/.../build-discovery-document.ts` (regex; fails with `compatibility-source-unreadable` if moved).
- Migrations: Core has NO single registry; ids are per-store literals. I scan `id: "NNNN_name"` in non-test `packages/fluxiq/src`. Found 60. Heuristic, not a registry.
- Local-link rule: Core packages legitimately use `workspace:*` (fluxiq, sdk, ui-components) and the extension uses `link:` to Core, so refusing them everywhere would fail every real checkout. The refusal applies to recorded versions always and to dependencies of manifests listed in inputs `shippedManifests` (empty in the example). Decision for the supervisor: which manifests count as shipped.
- Runner image: pinned and recorded, but no compose service uses it (compose files are not mine); the VM driver must read `images.runner`.
- `briefs/common.md` does not exist in the tree; I worked from the brief alone.
- Website and extension artifact hashes and commits are inputs (no checkout of the website is available).

## Commands run and observed
- Acceptance: CLI against real checkouts (Core + extension worktrees) with fixture digests/hashes -> "Composed acceptance-1 (schema 2)", Core 0.89.9, sdk 0.12.0, contracts 0.46.0, cloud 0.1.0, 60 migrations, ~31 s (slow filesystem scan).
- `node --test release.test.mjs compose-manifest.test.mjs host-config.test.mjs` -> 20 pass, 0 fail (includes one real-checkout test and each unpinned kind refused).
- `python -m unittest discover -s deploy/cloud/runtime/tests -p "test_*.py"` -> 12 OK.
- `bash -n deploy/cloud/release/launch.sh` -> ok.
- `compose.test.mjs` updated to schema 2; its Compose-CLI case skips without FLUXIQ_COMPOSE_TEST_BINARY (not run).

## Not verified
- `node scripts/structure-audit.mjs`: two attempts exceeded 120 s with no output (machine slow); see inline result if the supervisor reruns it.
- Compose merge test (needs a Compose binary); `launch.sh`/`install.sh` on a real VM; install.sh was only checked to read `.profile`, unchanged.

## Open questions
- Which package manifests are "shipped" (see above).
- Whether migration ids should come from a real Core registry instead of a source scan (Core change, outside my paths).
