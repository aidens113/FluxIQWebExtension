# Brief W1 ledger (worker-heavy)

Goal: every run's datasets in a workspace are tracked in that workspace's data ledger, driven by the I1 "changed"
hook plus one full reconcile per workspace at server start, with no polling. The ledger feeds the API's `since`,
the mirror and storage metering (`getWorkspaceDataBytes`).

Read: `briefs/checks.md`; `reports/cloud-data/interfaces.md` (I1, I3, I5, I6 binding; "Lead rulings" override
design.md); design.md sections 2, 5 and 9 (ledger tables, fingerprint, strictly increasing changedAt, tombstones,
bytes) but NOT its polling: mtimes, 5 s passes and 60 s catch-up are dropped.

Owns (Core tree): `packages/fluxiq/src/platform/data-access/{ledger,reconcile,usage,fingerprint,source}/**` (new),
the additive export lines for them in `packages/fluxiq/src/platform/data-access/index.ts` and one line in
`packages/fluxiq/src/platform/index.ts`; `apps/web/src/server/data/**` (new); the two lines in
`apps/web/src/lib/fluxiq.ts` that start and stop data services.
Must not touch: `data-access/model/**` (the sub-supervisor's; ask if it is wrong), `data-access/{read,filter,cursor,export}`
(W2), `platform/data-mirror` (W3), `framework/**` (W0 adds the hook; until it lands, code against I1 with a fake),
`platform/iam/**`, any route.

Build:
- `createWorkspaceDataSource(instance)`: I3's `WorkspaceDataSource` over a workspace's FluxIQ instance, through
  public services only (`programs.automationStudio`, its `runDatasets`). `readRunTextAnswer` gives a run's text
  answer (a run result that is not a table): find where Core stores it and read it through a public service; if none
  exists, report the exact missing method and where.
- Ledger: one SQLite file per workspace under that workspace's data dir; tables and changedAt rule as design.md 5;
  cursor key generated once and kept there; export audit table; `onChanged` notifies after commit.
- Reconcile: on a hook event, refresh only the named copies (or a whole run or project on deletion) and tombstone
  what is gone; `reconcile()` is the full, single-flight pass used at start and by a `since` request.
- Bytes per copy as design.md 9; `getWorkspaceDataBytes` sums live copies.
- Server wiring I6, including how a workspace instance's hook is subscribed when the instance opens and released when
  it closes (find the workspace manager's open and close points; report if you need a new seam).

Tests (provider-free, Core and apps/web): a scripted run's rows reach the ledger through the hook; processing,
batch replace, dataset deletion, run deletion and project deletion are recorded; changedAt strictly increases under
concurrent events; tombstones survive; start reconcile finds changes made while the server was down; bytes equal the
canonical-JSON byte sum; two workspaces never see each other's entries.

Acceptance: those tests and `vitest related` on changed files pass through the heavy gate; typecheck-changed and the
structure audit pass in the Core tree. Report: `reports/cloud-data/w1-ledger.md`.
