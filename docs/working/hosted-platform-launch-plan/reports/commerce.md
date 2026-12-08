# commerce: sub-supervisor report (t1187, paused 2026-12-08 at the lead's request)

Core tree `C = C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQ`. Worker briefs and reports: `reports/commerce/`.

## Outcome

Partial. All seven brief items are written, and the code compiles: the changed-files typecheck gives 0 errors and the
structure audit passes. **No vitest has run on this tree.** The heavy gate never gave a slot to any commerce ticket
in about 10 hours: 7 tickets were queued, each waiting 20 to 110 minutes behind 12 to 20 others. At the pause I
withdrew my last two tickets so they would not take gate time from the critical path. The live Docker rehearsal has
not run either.

## What is built (by brief item)

1. **Billing admin and members.**
   - Routes now use `commerce:ViewInvoices`, `commerce:ManageBilling` and `commerce:SetSpendingLimit`. I added the
     rows to `lib/app-route-iam/contracts.ts`, to the IAM `app-route-actions.ts` catalog and to the contracts test.
   - The organisation entitlement comes from the seat grant: `organisationEntitled(accountId)` and
     `getSeatAllowance(accountId)` in `server/commerce/seats/`.
   - Not yet wired: provisioning still uses a static `false`. That is identity-enterprise's line; see the lead
     actions below.
2. **Model cost and spending limits.**
   - Estimated model cost per run, Flow, project and workspace, and by team: `server/commerce/usage/` and
     `GET /commerce/usage`.
   - Limits per company key, per team or per person, each month: `platform/commerce/spending/` and
     `/commerce/spending` (GET, PUT, DELETE).
   - The authority reserves and settles inside one write transaction, and every limit change is audited.
   - Not enforced yet: no model call asks the authority (see the lead actions).
3. **Seats.**
   - The cloud config takes plan `lines` (browser plus seat). The `local-environments` example now has a `team`
     plan: 2 browsers and 5 seats.
   - A seat line must carry the seat grant (capability `iam.organisation`).
   - `getSeatAllowance` returns `{ limit, used }`.
4. **Durable holdings and `/plans`.**
   - `SQLiteCommerceHoldings` (`platform/commerce/holdings/`) claims inside one `BEGIN IMMEDIATE` transaction and
     keeps unsettled claims across a restart.
   - Not switched on yet: the panel still uses `server/environments/holdings`, which is hosted-runs' file.
   - `/plans` calls `notFound()` when billing is off. Whether the HTTP status is 404 (and not 200) is unverified.
5. **State machine.**
   - New: an operator restriction for security or abuse. It is durable and audited, makes the state `restricted`,
     and refuses new admissions at once (`account-restricted`).
   - `reconcileDue` now settles checkouts left open past their expiry.
   - `expireCheckout` now names the subscription, so a missed completion is bound.
   - Duplicate and out-of-order events are handled by version and reconciled against the provider.
   - Tests cover restart replay, two keys sharing one allowance, a two-process last-slot race, and forged metadata.
6. **Metering, invoices and portal.**
   - Usage events are append-only, idempotent and unique by id (`platform/commerce/metering/`).
   - Cloud-browser running intervals come from state transitions. Each event records `poolId`, `poolOwner` and
     `chargeable` (only the install's own pools on `service`).
   - Data stored is metered through injected `dataBytes`.
   - Invoices: `CommerceInvoiceService`, with `listInvoices` on Stripe and both fakes. Paid and void invoices are
     kept immutable.
   - Routes: `/commerce/billing`, `/commerce/invoices`, `/commerce/portal`. I composed all of these in
     `compose-commerce.ts`.
   - Pages on the panel kit: `(panel)/billing`, `(panel)/usage`, and `PlanChoice({ returnTo })`, which allows a
     same-origin `returnTo` only.
7. **Docs.**
   - Core `docs/architecture/cloud-platform.md`: the Prices section is rewritten.
   - New `docs/architecture/billing.md`, which includes a "Still being wired" list.
   - Smoke: a new billing journey check (`smoke/check/billing-journey/`), wired with one line in `service-smoke.ts`.
     W5 added a signed `fake.subscription.set` control event to the web fake (local origins only) to drive cancel at
     period end, period end and a forged account.

## Workers

| Worker | Tier | Outcome | What I verified |
| --- | --- | --- | --- |
| W1 state machine, holdings, seats | worker-heavy | Partial (gate) | Read its patches and wired its composition lines; typecheck and audit (below) |
| W2 metering, invoices | worker | Partial (gate) | Composed it; typecheck |
| W3 spending, usage | worker | Done (its gated tests ran: spending 10, web usage and commerce routes 7 + 15) | Barrel export and contract rows; typecheck |
| W4a routes, plan-choice logic, cloud config | worker | Partial (gate) | Contract and catalog rows; typecheck |
| W2b transitions, pool owner, missed checkout | worker | Partial (gate) | Composition wiring; typecheck |
| W4b pages on the kit | worker | Partial (kit, then gate) | Typecheck after the kit merge: 0 errors |
| W5 billing journey smoke | worker | Partial (gate; no live run) | Typecheck |

No escalations: every Partial was caused by the gate or the missing kit, not by model capability.

## My integration edits

- `platform/commerce/index.ts`: the spending export.
- `server/commerce/{compose-commerce,compositions,index}.ts`:
  - invoices, metering (`deployment: "service"`) and the usage summary;
  - a 60 s metering timer and closing of every store;
  - logs for failed and unbound checkouts;
  - the `composedCommerce` export.
- `lib/app-route-iam/contracts.ts`, its test, and `platform/iam/catalog/app-route-actions.ts`: our 9 route rows.
  The generated mirror `packages/contracts/src/iam/actions.generated.ts` is not hand-edited; the lead regenerates it.
- Smoke callers updated to the `lines` plan shape: `smoke/check/checkout-journey.ts`, and
  `smoke/check/environment/journey.ts` (cloud-ops' file; one line, a forced caller change).
- Docs: as in item 7.
- Removed W2's leftover `commerce-w2-stripe-mock` container (label `com.fluxiq.cloud.project=commerce-w2`).
- Stopped a stale `w4b-commerce` gate waiter (pid 27188).

## Commands run and observed results

- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C`, after the kit merge (1eb585987) ->
  `212 file(s) in 3 project(s), 0 error(s), 126.1 s`.
- `node scripts/structure-audit.mjs` in C -> `structure-audit: passed (478 warning(s), 1134 baselined).`
- Gated tests (`sup-commerce-cloud`, `sup-commerce-chain`) -> never admitted, withdrawn at the pause. The chain to run
  on resume is `reports/commerce/verify-chain.sh`, run as
  `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run sup-commerce-chain -- bash <that file>`.
  It runs:
  - the Core commerce and iam/catalog tests;
  - the fluxiq build;
  - the web commerce, app-route-iam, plans, billing and usage tests.
  Plus `pnpm exec vitest run src/config src/plan src/smoke` in `packages/cloud`.

## Not verified

- Every test except W3's: commerce Core, holdings race, restriction, invoices, metering, fakes, stripe-mock cases,
  routes, contracts, cloud config, smoke and pages.
- The live `service` rehearsal and every acceptance journey item.
- `/plans` HTTP status.
- Page render in a browser.

## Next (on resume)

1. Run the chain and the cloud tests, then fix failures.
2. Run W5 part (b): the live service rehearsal on `fake`, the stripe-mock journey, the self-hosted smoke, and the
   plain local panel.
3. Get the panel-product consistency review of `/billing`, `/usage` and `PlanChoice`.

## Lead actions needed (outside my paths)

- **hosted-runs:**
  - The holdings switch-over: the exact replacement for `get-environment-holdings.ts` and the awaited `settle` edits
    are in `reports/commerce/w1-state-machine.md`, item 3.
  - `platform/environments/runtime/tests/fixtures.ts:108` needs `listRestrictions: async () => []` (admission now
    reads restrictions).
  - Expose timestamped controller transitions as `CommerceUsageRunningTransitions`. Until then an interim adapter
    stamps the changes it polls with the time it saw them.
- **identity-enterprise:**
  - Add `commerce:*` to `FluxIQAdministratorAccess`'s workspace statement, or administrators lose billing, which was
    `iam:*` before. Owners keep it.
  - Add the `BillingAdmin` policy.
  - Wire provisioning's `entitlements.organisation` to `organisationEntitled`, set `ownerUserId` on organisation
    workspaces, and enforce seats at invite. The exact lines are in W1's report, items 5 and 6.
- **Spending enforcement:** the `authorize`/`record`/`release` calls around `runtime/llm/build-purse/call-admission.ts`
  need the key id, the acting person and their team ids. The exact wiring is in `reports/commerce/w3-spending.md`.
- **Composition, when they land:**
  - `placement: environmentPlacement` (fleet D10);
  - `dataBytes: getWorkspaceDataBytes` (cloud-data), in `createUsageMetering({ root, deployment: "service", ... })` in
    `compose-commerce.ts`.
- **Navigation:** `{ href: "/billing", label: "Billing" }` and `{ href: "/usage", label: "Usage" }`.
- **`/plans` 404:** if the status turns out to be 200, the middleware change is in `w4a-billing-surface.md`, section 3.
- **I-AUTH-PRECEDENCE:** the billing routes are panel-session routes through `workspaceRouteContext`; the precedence
  is decided there (not mine).

## Open questions

- Storage events are recorded with pool owner `none` and are never charged (W2b). Please confirm.
- The plan name on `/billing` is inferred from grant keys, because the entitlement carries no plan id. Should it?
- The interim transition adapter is approximate, because environment records carry no timestamps.
- The fake control event `fake.subscription.set` is a new test seam. Is it acceptable?
