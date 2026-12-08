# W2b metering from transitions, and missed checkouts bound: report

## Outcome
Partial. All code and tests are written; the typecheck and structure audit were run and are clean for my files. No vitest group and no build ran: the heavy gate kept my ticket (label `w2b-commerce`) queued behind about 12 others for the whole session (see "Gate"). I did not bypass it.

## What changed and why (Core = `C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQ`)

### 1. Metering from state transitions
Core `packages/fluxiq/src/platform/commerce/metering/`
- New port `running/` (barrel): `CommerceUsageRunningTransition` (`transitionId, environmentId, accountId, workspaceId, state: "running" | "stopped", atMs`), `CommerceUsageRunningTransitions` (`list({ afterCursor }) -> { cursor, transitions }`) and `CommerceUsageRunningPlacement` (exactly `(environmentId) => { poolId, poolOwner: "install" | "workspace" } | undefined`, the signature fleet's `environmentPlacement` will have). All exported from the metering barrel.
- `CommerceUsageEvent` gains `poolId: string | null`, `poolOwner: "install" | "workspace" | "unknown" | "none"`, `chargeable: boolean`; validated (chargeable only with poolOwner `install`). `CommerceUsageSummaryRow` gains `poolOwner` and `chargeable`, and the SQLite ledger groups by them, so `summarize` splits chargeable from recorded-only. No reader for old stored events (no backward compatibility).
- I added `none` to the pool owner union (your list had three values). It is for data stored, which has no pool. Data stored events are `poolOwner: "none"`, `chargeable: false`. Say so if you want storage charged by another rule.

Web `apps/web/src/server/commerce/metering/` (the sampler's `dedicated-environment` meter is gone)
- `create-usage-metering.ts`: same name and `sample()` / `ledger` / `close()` as before, so `createUsageMetering({ root })` in `compose-commerce.ts` still compiles. New optional options: `transitions`, `placement`, `deployment` (default `local`, so nothing is chargeable until wired), `stateDir`. New method `summarize(query)`: ledger rows plus every open interval up to now (not appended), split by pool owner and chargeable.
- `record-running-intervals.ts` (`createRunningRecorder`): an interval opens on a running change and closes on the next stopped one. Event id = the opening transition id; source `transitions`; interval is `[open atMs, stop atMs)`, quantity ms. A running change with an interval open, or whose id is already in the ledger, opens nothing; a stopped change with nothing open closes nothing; the ledger `append` is idempotent by id. So a retried change, a replayed page or a restart never bills twice. Placement is asked when the interval opens and again when it closes if it was unknown then. `chargeable = poolOwner === "install" && deployment === "service"`. `undefined` placement records poolOwner `unknown`, poolId null, not chargeable.
- `running-recorder-state.ts`: the durable cursor and open intervals, one JSON file (`running-recorder.json`) written through a temp file and rename, in the usage ledger's folder (`<root>/platform/commerce-usage`). The cursor moves only after every change in the page was taken in. One recorder per folder (a second process would need a lock; not built).
- `sample-data-stored.ts` (`createDataStoredSampler`): the old aligned-interval byte-ms logic for data stored, moved out unchanged in behaviour; it still uses only the injected `dataBytes` (cloud-data's `getWorkspaceDataBytes`). Text I wrote calls it "data stored".
- `store-running-transitions.ts` (`createStoreRunningTransitions`): the interim adapter.
- `merge-summary-rows.ts`, `index.ts` (adds the adapter export), `types.ts`.

**The environment record does NOT carry what a real transition needs.** `EnvironmentRecord` holds only the latest `observed` state and `operationId`, no timestamp and no history. The interim adapter therefore polls: it compares each read with the previous one and stamps a change with the time it was seen (inaccurate by up to one poll interval; a start and stop between two reads is missed). Ids are deterministic: `<environmentId>:<operationId>:running|stopped`. Known limits, all fixed by hosted-runs exposing the controller's real transitions:
- one operation that runs, crashes and runs again is told apart only within one process (`...:running:2`); after a restart the repeat is treated as already known;
- the change log is in memory (transitions are rare); a restarted adapter reports every environment's current state again, which the recorder ignores when known;
- a stop that happened while the server was down is stamped when first seen, so it overstates running time by the downtime.
The brief's ask for "the controller's real transitions" needs a timestamped event from `platform/environments/runtime` (not mine); hosted-runs should supply `RunningTransitions`.

Event attribution to a billing period uses the interval's start (as `summarize` already did), so an interval that spans a period end counts in the period it started in.

### 2. Missed checkouts bound (W1 open item 1)
Core `platform/commerce/billing/`
- `PaymentCheckoutExpiry` is now `{ outcome: "expired" } | { outcome: "completed"; subscriptionId: string | null }`. `null` is a provider that cannot say; such a checkout stays in `checkoutsAwaitingCompletion`.
- `reconcileDue`: a checkout the provider completed with a named subscription first reads that subscription (`getSubscription`; an outage or a missing subscription is reported in `checkoutsFailed` and leaves the checkout unsettled for the next pass), then binds it through `settleCheckout` (`ledger.completeCheckout`) and reconciles it. It is listed in the new report field `checkoutsBound`. `expireOpenCheckouts` (account close) uses `.outcome`.
- Core `FakePaymentProvider`: checkout records carry `subscriptionId`; `completeCheckout(checkoutId, subscriptionId?)`.
- Web `PlanFakePaymentProvider` (and its saved-state type in `fake/fake-provider-state.ts`): its completion names `fake_sub_<checkoutId>`. Stripe `StripePaymentProvider.expireCheckout`: a complete session answers `session.subscription` (string or expanded id, else null).
- Tests updated: billing `commerce-billing-service.test.ts`, `restriction-and-reconcile.test.ts` (new test for the bind, including the outage-first pass), stripe `checkout-request.test.ts`, `stripe-mock.test.ts`, web fake test (completed checkout answers its subscription).

Metering tests: Core `tests/sqlite-usage-ledger.test.ts` (pool fields, chargeable split, validation); web `tests/create-usage-metering.test.ts` (rewritten: interval from transitions, open interval reported not appended, repeated/retried change and restart never double bill, durable cursor and open interval across restart, chargeable split for install / workspace / unknown / non-service, placement asked again on close, data stored in byte-ms and a failed reading, none without a measurement) and `tests/store-running-transitions.test.ts` (new); `bucket-overlaps.test.ts` unchanged.

## Wiring lines for the commerce sub-supervisor (`compose-commerce.ts`, not mine)
```ts
const metering = createUsageMetering({
  root,
  deployment: <the server's CommerceDeploymentMode>,        // "service" on FluxIQ Cloud
  placement: environmentPlacement,                          // from fleet's platform/compute (D10)
  dataBytes: getWorkspaceDataBytes,                         // cloud-data
  // transitions: hostedRunsTransitions                      // when hosted-runs exposes the controller's; default is the interim store adapter
});
```
- The interim adapter polls only when `sample()` runs, so keep the existing 60 s timer (or shorter).
- Replace `metering.ledger.summarize` consumers that want the open interval with `metering.summarize` (the route port in `resolve-route-ports.ts` currently calls `composition.usage.summarize`, which returns closed intervals only; `usage: metering.ledger` is unchanged).
- Where the report is printed: `report.checkoutsAwaitingCompletion` stays; add `checkoutsBound` to the log line if wanted. `CommerceReconcileReport` has the new `checkoutsBound` field.

## Commands run and observed results
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd <t1187 Core>` -> "197 file(s) in 3 project(s), 18 error(s)". The two errors in my paths (`plan-fake-payment-provider.ts` lines 52 and 59, the new `subscriptionId` field) were fixed afterwards (also `fake-provider-state.ts`) and not re-typechecked. The other 16 are `panel-kit` missing-module and implicit-any errors in `(panel)/billing`, `(panel)/usage`, `plans` (another worker's pages). None are in my paths. I did not re-run it after the last fixes (each run takes about 80 seconds plus the shell timeout).
- `node scripts/structure-audit.mjs` (after moving `running-*` into `metering/running/` and unpacking two statement lines) -> "structure-audit: passed (478 warning(s), 1134 baselined)". An earlier run failed on the three `running-` prefix files and two packed lines in my tests; those are fixed.
- Gated Core vitest (`heavy-slot.mjs run w2b-commerce -- node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/platform/commerce`) -> never reached a slot; output only "waiting for an earlier ticket".
- Not run: the fluxiq build, the web `vitest run src/server/commerce`, stripe-mock cases.

## Gate
My ticket queued at about 1796714530 s (epoch) and was still waiting at 1796715346. `heavy-slot.mjs status` at that time showed holders `pp-chain3` (running since 1796711926991, about 55 minutes) and `ux-harness` (since 1796713924215), about 11 more tickets queued ahead of me (`hsi-sign-in`, `cloud-data-w0`, `hsi-core`, `fleet-profiles`, `ux-docker`, `identity-enterprise`, `sync-core`, `rv-image`, `cloud-ops-cloud`, `t1182-repair`, `sup-commerce-cloud`, `hr-wiring`), and about 1.1 GB physical memory free. The long-running holder `pp-chain3` and the free memory below every queued need (1.6 to 2.9 GB) are what hold the queue.

## Not verified
- Nothing in this report has executed under vitest. Risky spots to read first if a test fails: the new Core test's `getEntitlement` assertion (depends on the fixture subscription's validity at clock 4000), the in-memory recorder tests' restart cases, the stripe `checkout-request` test (a `subscription: "sub_paid"` body on the retrieved session).
- Web tests need a gated `fluxiq` build first, because `fluxiq/platform` resolves to `dist`.
- The typecheck after the final edits; web typecheck of the `metering/` files was part of the first run and showed no error there.
- Live behaviour with real controller transitions, and the extension-less stripe-mock cases.

## Open questions or contradictions
- The environment record has no timestamps or history, so the store adapter is approximate (above). A timestamped transition from the environment controller (hosted-runs) is the real fix.
- Storage events are neither charged nor assigned a pool (`none`). Confirm.
- Two recorders over one root would need a lock on `running-recorder.json`; not built, since the server runs one sampler.

```text
Outcome: Partial
Changed: see "What changed" (Core commerce metering and billing, web commerce metering, stripe and fake)
Validation: typecheck-changed -> only others' errors left; structure-audit -> passed; vitest and builds -> not run (gate queue)
Not verified: every test; the fluxiq build; the typecheck after the last edits
Report: C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/commerce/w2b-metering-transitions.md
Notes: gate ticket still queued behind about 11 others; the gated commands are in the brief and ready to run
```
