# Brief: fleet / driver-manager (worker-heavy)

Goal: environments run on compute hosts. Placement, waiting starts, moves between hosts, drain, offline
handling and the reconciler work across two Docker-in-Docker hosts, and then the manager scales a pool on
cloud-ops' fake provider. Design sections 5, 7, 8, 9 and 11, and section 14 (H2, M1, M2, L3). Starts after
`channel` and `profiles` report. Read `_shared.md` first.
Owns:
- In `CORE/packages/fluxiq/src/platform/compute/`: `storage/` (SQLite, the environment store's pattern), `driver/`
  (`ComputeEnvironmentDriver`, kind `"compute"`, `openViewerStream`, `capacity()`), `manager/` (`waitForRoom`, `fits`,
  `environmentPlacement`, the placement queue, demand, scaling, drain), `reconciler/`, `pools/`, `cloud-accounts/`
  (the stored connection).
- The one `"vm"` to `"compute"` line in `CORE/packages/fluxiq/src/platform/environments/model/types.ts`.
- The one compute branch in `CORE/apps/web/src/server/environments/hosted/`.
- `CORE/apps/web/src/server/compute/**` except `channel/`.
- The `compute` entries in `CORE/packages/contracts/src/settings`, and the `compute` section of the self-host file in
  `CORE/packages/fluxiq/src/platform/server-settings`. The keys are listed in design section 9.
Must not touch: `compute/{protocol,credentials,channel,host,profiles,cli}/**` (use them);
`platform/machine-providers/**` (import cloud-ops' port and fake provider); the rest of
`platform/environments/**`; `platform/iam/**`.
Build:
- Placement is best-fit with immediate reservations. Waiting starts are first in, first out, round-robin across
  workspaces in shared pools.
- Tenancy rules apply, and an environment goes on a workspace-owned pool only with `compute:UsePool` granted by its
  owner (H2).
- Epoch fencing.
- A host is offline after `compute.offlineAfterSeconds`; its running environments never start twice.
- The reconciler covers the three sources, with machine deletion only on a valid `HMAC(installSecret,
  operationId|machineId)` tag (L3).
- Provisioned joins need `verifyAttestation` (M2).
- Scaling within min, max and quota. Starting stopped machines comes first; scale-down drains only after the quiet
  period and never interrupts.
- The "add N hosts" demand message.
Tests: B7 (property test), B11, B15, H2 and L3. Plus the brief's acceptance on Docker-in-Docker:
- two small hosts take ten waiting starts, placed and queued as the manager says;
- stop then start restores the profile on the other host;
- a revoked host is cut off at once;
- on the fake provider, demand creates machines and a quiet pool drains and stops one without interrupting a run;
- self-hosted with only enrolled hosts shows the add-hosts demand.
Hosts pull from a local registry labelled `fleet` on a port that is not 4000.
Acceptance: as above, through the gate; typecheck-changed and the structure audit are clean.
