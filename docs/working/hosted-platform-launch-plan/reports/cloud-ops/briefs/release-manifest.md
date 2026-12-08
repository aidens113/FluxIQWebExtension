# Brief: cloud-ops / release-manifest (worker)

Goal: the release manifest of the plan's "Cohesive Release Strategy": one tested version set naming every artifact
by an immutable pin, generated from explicit inputs, and refused when any input is unpinned.
Tree: Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1188/!FluxIQ` (edit only there; never git-mutate).
Owns: `deploy/cloud/release/**`; `deploy/cloud/runtime/**` only where it reads the manifest; the "Prepare one public
release" section of `docs/operations/cloud-portability.md`.
Must not touch: `packages/**`, `apps/**`, `deploy/docker/**`, `deploy/compose/**`, the Terraform files.
Read first: `briefs/common.md` and the "Cohesive Release Strategy" section of
`C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan.md` (lines 432-446);
`deploy/cloud/README.md`, `deploy/cloud/release/*`, `deploy/cloud/runtime/extract-release.py`,
`docs/operations/cloud-portability.md` (Prepare one public release).
Build:
- Manifest schema 2 (no reader for schema 1; update every caller and test): release id and profile; platform;
  images by `@sha256:` digest: core, caddy, runner (the dedicated browser image); Core commit and the versions of
  `fluxiq`, `@fluxiq/sdk`, `@fluxiq/contracts`, `@fluxiq/cloud`; extension version, commit and artifact sha256;
  browser-host version; website commit and artifact sha256; client compatibility (discovery protocol and minimum
  client, as Core's discovery reports them); runtime bundle identity (`scripts/runtime-build-identity.mjs` output);
  migration revisions. Find the real sources of each value in the checkouts; name any you cannot find.
- `deploy/cloud/release/compose-manifest.mjs INPUTS OUT`: composes the manifest from an inputs file (digests,
  commits, artifact hashes, checkout paths for versions) and refuses, each with a named error: a mutable tag or
  missing/placeholder digest; a commit that is not 40 hex (a branch name, `HEAD`, a short sha); an artifact hash
  that is not sha256; a version with a local link (`link:`, `file:`, `workspace:`, an absolute or relative path)
  in a shipped package manifest; an extension built against a Core commit other than the manifest's; any secret-
  looking field. Secrets and runtime data are never in it.
- `build.mjs`, `validate-manifest.mjs`, `launch.sh` and `extract-release.py` follow schema 2.
Acceptance: a manifest is generated from a fixture inputs file plus the real checkouts' versions
(`C:/Users/osrs_/FluxStuff/fxwork/t1188/!FluxIQ` and `.../t1188/!FluxIQWebExtension`), and each unpinned kind fails.
Checks (from the Core worktree): `node --test deploy/cloud/release/tests/release.test.mjs deploy/cloud/runtime/tests/host-config.test.mjs`
plus any new test file; `python -m unittest discover -s deploy/cloud/runtime/tests -p "test_*.py" -v`;
`bash -n deploy/cloud/release/launch.sh`; `node scripts/structure-audit.mjs`. No Terraform, no network, no Docker.
Report: `C:/Users/osrs_/FluxStuff/fxwork/t1188/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/cloud-ops/release-manifest.md`,
then the return contract from common.md.
