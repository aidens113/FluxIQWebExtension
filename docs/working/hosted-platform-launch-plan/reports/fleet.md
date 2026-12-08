# Fleet (sub-supervisor) report: interim, design phase

Outcome so far: the design was accepted by the lead on 2026-12-07 with every recommendation in section 1 and
the section 14 fixes. The worker briefs are written. Nothing is built yet; I am waiting for the t1194 worktree.

## Done

- Design: `reports/fleet/design.md`. A worker-heavy reviewed it adversarially, and I checked the review's
  claims against Core's code. The review is held outside the public repositories (`fxwork/.held/fleet/`).
- Worker briefs in `reports/fleet/briefs/`:
  - `_shared.md`: the lines every worker reads;
  - `channel.md` and `profiles.md`: worker-heavy, run in parallel;
  - `driver-manager.md`: worker-heavy, after those two;
  - `page-api.md`: worker, in parallel with driver-manager, against the fixed service interface;
  - `docs.md`: worker, last.

  Before dispatch I write the fixed interfaces myself (`compute/model/`, including `compute-service.ts`, and
  `compute/protocol/` types).

## The legacy Compute Control tool (asked by the lead for panel-product)

`/settings/compute-control` (`apps/web/src/features/settings-page/tools/compute-control/`) sits on a separate
preview program, `packages/fluxiq/src/programs/compute-control`. It is its own registry of "compute nodes"
(heartbeats, capabilities, domain ids, free-form metadata), a command queue (`start_flow`, `stop_flow`,
`pause`, `resume`, `custom`) and leases. Nothing in the SDK uses it.

The new Compute page covers everything still useful:
- search and a status filter over hosts;
- a host's detail: id, address, reported status, last seen and age, and the facts the host reports at join
  (OS, arch, Docker version, CPUs and memory);
- each host's cloud browsers, which replace its leases;
- each host's recent activity (operations and reconciler repairs, newest 50, then "show older");
- the degraded notice, shown as the reconnecting, offline and suspect statuses.

Not carried over:
- **Command dispatch.** Runs start through I-CLOUD-RUN, and fleet's calls are fixed and typed.
- **Domain ids.** These are web concepts in Core.
- **Free-form metadata.**

Recommendation: remove the whole `programs/compute-control` program with its page (its API handlers, store and
IAM catalog entries in `platform/iam/catalog/operator-programs.ts`), so Core has one compute system (no backward
compatibility). That is outside fleet's paths; panel-product or the lead's choice of owner.

## Commands run

The design phase used reads only. Nothing was typechecked or tested, because no code changed.

## Not verified

- remote-viewer's `viewer-relay` command and network work, which the end-to-end viewer acceptance depends on.
- cloud-ops' provider port, fake provider and signed manifest: not written yet. There is no
  `compute-host-handover.md` yet.

## Open for the lead

The D7 ruling keeps a bootstrap token for the agent beside Core. The design now reads: registered once,
consumed once, and the file is removed after the join, so it is never a standing secret. Please make sure
cloud-ops' `up` does that.
