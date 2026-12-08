# Brief W2b metering-transitions (worker): meter from state transitions, by pool owner; bind missed checkouts
Core tree `C = C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQ`. Rules: `C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/briefs/common.md`
(read first, including "Idle stop", "I-CAPACITY", "I-COMPUTE-HOST", "I-CLOUD-ACCOUNT"). Earlier work: `REPORTS/w2-metering.md`, `REPORTS/w1-state-machine.md`
(open item 1). REPORTS = `C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/commerce`. Never commit or run mutating git.
Lead rulings: cloud browsers stop when idle and start on demand; billing stays per dedicated browser held, running or not
(the subscription), so metered running time is for cost reports. Meter running intervals from the environment
controller's state transitions as append-only events with unique ids, so a retried start or stop never double-counts.
Fleet (D10) will export from `platform/compute`: `environmentPlacement(environmentId) -> { poolId, poolOwner: "install" |
"workspace" } | undefined`. poolOwner "install" on FluxIQ Cloud is FluxIQ's own compute (charged); "workspace" is the
customer's enrolled hosts or own cloud account (recorded, never charged). Self-hosted installs bill no compute at all.
Goal:
1. Replace the sampler's `dedicated-environment` meter in `C/apps/web/src/server/commerce/metering/` with a transition
   recorder over an injected port `RunningTransitions` you define in `C/packages/fluxiq/src/platform/commerce/metering/`
   (`list({ afterCursor }) -> { cursor, transitions: { transitionId, environmentId, accountId, workspaceId, state:
   "running" | "stopped", atMs }[] }`). An interval opens on a running transition and closes on the next stopped one;
   its event id is the opening transition id, so a repeated or retried transition, or a restart, never bills twice; an
   open interval is reported up to now without being appended. The cursor is durable (in the usage ledger's folder).
   Provide the interim adapter from the environment store (`EnvironmentStore`, read only) that derives transitions from
   each record's observed-state changes with deterministic ids, if the record carries what that needs; say plainly in
   your report if it does not. hosted-runs will expose the controller's real transitions; keep the port small.
2. Every event records `poolId`, `poolOwner` and `chargeable` (true only for poolOwner "install" on a `service`
   deployment), from an injected `placement(environmentId)` with that exact signature; a fake in tests; `undefined`
   placement records poolOwner "unknown" and not chargeable, and the report says so. `summarize` splits chargeable.
   Storage (`storage`, byte-ms, via injected `dataBytes` = cloud-data's `getWorkspaceDataBytes`) is labelled
   "data stored" in any text you write.
3. W1's open item 1: `PaymentProvider.expireCheckout` answers which subscription a checkout completed with, so
   `reconcileDue` binds a missed completion through `completeCheckout` instead of listing it. Change the port in
   `C/packages/fluxiq/src/platform/commerce/billing/types.ts`, `commerce-billing-service.ts`, the Core fake, the web fake
   and the stripe provider, and their tests; keep `checkoutsAwaitingCompletion` only for a provider that does not answer.
Owns: `C/packages/fluxiq/src/platform/commerce/{metering,billing}/**`, `C/apps/web/src/server/commerce/{metering,stripe,fake}/**`.
Must not touch: `compose-commerce.ts` and other `server/commerce/*.ts` files (write the wiring lines in your report),
`server/environments/**`, `platform/environments/**`, routes, pages, `platform/iam/**`.
Checks (the heavy gate now sizes commands sensibly; one at a time, label `w2b-commerce`):
`node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run w2b-commerce -- node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/platform/commerce`
run from `C/packages/fluxiq`; then the fluxiq build through the gate (`pnpm --filter fluxiq build` from C); then
`pnpm --filter @fluxiq/web exec vitest run src/server/commerce` through the gate.
`node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C`; `node scripts/structure-audit.mjs` in C.
Report: `REPORTS/w2b-metering-transitions.md`, ending with the return contract from common.md.
