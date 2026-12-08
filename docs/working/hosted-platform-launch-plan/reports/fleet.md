# Fleet (sub-supervisor) report: paused 2026-12-08

**Outcome: Partial, paused at the lead's request.**
- Channel and profiles are built. Their typecheck and structure audit pass. My gated re-run of their tests, with my integration edits, has not run (see the commands below).
- Driver-manager and page-api are built but not verified. I dispatched them before the pause reached me; both
  have now finished. Their tests have not run through the gate, and page-api's browser spec has not passed.
- Docs and the Docker-in-Docker rehearsal have not started.

The design is `reports/fleet/design.md`. The security review is held outside the public repositories
(`fxwork/.held/fleet/`).

## Per worker

| Worker | Tier | Outcome | What I verified |
| --- | --- | --- | --- |
| channel | worker-heavy | Partial | Typecheck and structure audit clean. My gated test re-run is still to do. Two of its gaps are fixed: the credential renewal is now atomic at the store port, and the extra `welcome` frame on data connections is recorded in the protocol. The Docker-in-Docker smoke was not run (Docker did not answer then). |
| profiles | worker-heavy | Done | Typecheck clean; my gated re-run is still to do. I closed its open epoch gap by adding a `fence` step and a test for it. Its timings (31.9 MB archive, 41.8 s save, 22.9 s restore) were taken on a heavily loaded machine and are upper bounds. |
| driver-manager | worker-heavy | Partial | Typecheck and structure audit only. None of its tests ran: all four gated runs were still queued when it stopped. |
| page-api | worker | Partial | Typecheck and structure audit only; my own gated run of its tests has not happened yet. It reports 22/22 route tests, 15/15 contract tests and 5/5 model tests. Its Chromium spec never passed: the shared end-to-end harness fails before the page loads (its notes are held). |

## Integration changes I made

- `compute/model/` and `compute/protocol/` types, `compute/host/profile/types.ts`, the barrels, and one export
  line in `platform/index.ts`. These are the fixed interfaces.
- `ComputeHostRegistry.issueCredential` is replaced by `advanceCredential({ expectedCounter, credential })`,
  which checks and writes in one transaction. I updated `credentials/issue-credential.ts` and the fake registry
  to match, and added a test where two concurrent renewals from one counter produce exactly one credential.
- `ComputeProfiles.fence(workspaceId, environmentId, epoch)`:
  - the SQLite pointer store keeps a fence row per environment;
  - a commit from an epoch below the fence is refused;
  - removing an environment or a workspace removes its fence;
  - a new test covers it.
- Protocol: a data connection gets `welcome` once its stream is claimed. This is recorded in `protocol/types.ts`.
- `scripts/structure-audit/bounds-register.json`: rows for fleet's own constants (`COMPUTE_MAX_CONTROL_FRAME_BYTES`,
  `COMPUTE_MIN_DOCKER_MAJOR`) and the agent's `argv` offset. page-api added three more rows for its files.
- The seam between the routes and the server: `apps/web/src/server/compute/{index,compute-service-holder}.ts`
  export `getComputeService` and `installComputeService`.
- Listener lease (review item L2): no new store operation. The listener and the manager start only in the
  process that holds Core's existing data-root owner claim. This is recorded in `briefs/round2-notes.md`.

## Commands run and observed results

- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd <CORE>`, run over every changed
  file at once:
  - Result: "296 file(s) in 5 project(s), 6 error(s)". All six are "Cannot find module 'node:…'" in
    `packages/sdk/src/cli/delegated-engine.ts`.
  - The same check on the six changed SDK files alone: "6 file(s) in 1 project(s), 0 error(s)".
  - The same check on the other 290 files: "290 file(s) in 4 project(s), 0 error(s)".
  - So the errors come from how the script orders projects when the whole set is checked in one run, not from
    our code. Node's types are installed in the SDK.
- `node scripts/structure-audit.mjs` (CORE): "structure-audit: passed (480 warning(s), 1134 baselined)".
- Gated vitest over `compute/{credentials,channel,host,cli,protocol,profiles}` (label `fleet-verify`): not run. It was about seventh in the heavy-gate queue when the pause came, and I stopped it so nothing was left running. The workers' own runs before my edits passed: channel 69/69, profiles 28 + 24. My edits since (the counter compare-and-set, `fence`, two new tests) are typecheck-clean but not yet run. This run is the first step on resume.

## Next, on resume, in order

1. Run the `fleet-verify` gated run above.
2. Run driver-manager's four gated commands (listed in `reports/fleet/driver-manager.md`, including the settings
   schema regeneration) and page-api's tests, then fix what they show.
3. Add the startup line in `apps/web/src/lib/fluxiq.ts` (not in fleet's paths; the lead decides who adds it)
   that starts compute. Without it, compute starts only when the hosted controller is first used.
4. Run the Docker-in-Docker rehearsal: a local registry, the agent and runner images, two hosts, and the
   brief's acceptance items. It needs a signed release manifest, or a rehearsal key, until cloud-ops' manifest
   lands.
5. Fix page-api's browser spec once the shared end-to-end harness works, then the docs worker.

## Not verified

- Every driver-manager test.
- page-api's Chromium spec.
- The Docker-in-Docker acceptance.
- The real `ComputeService` behind the routes.
- cloud-ops' provider port, attestation and signed manifest, and remote-viewer's `viewer-relay`, which have not
  landed.

## Open for the lead

- **Self-hosted installs:** they can enrol hosts but cannot start environments until hosted-runs' unbilled
  admission (D6) exists.
- **IAM actions:** the IAM service list has no `compute` service, so page-api used `platform:*Compute*` actions,
  each tied to its `compute:*` group in its description. identity-enterprise should move them under `compute:*`.
- **API-key callers:** the compute routes accept no API key yet, so for now only the panel can call them.
- **Lockfile:** `pnpm install` has not been run for the new `packages/compute-host`, so the lockfile does not
  list it yet.
- **Settings keys:** driver-manager added four beyond design section 9: `server.compute.release.manifestFile`
  and `server.compute.environment.{memoryBytes,cpus,diskBytes}`.
- **Port clash:** port 4780 clashes with the `server.provisioning.listen` example (details in driver-manager's
  report).
