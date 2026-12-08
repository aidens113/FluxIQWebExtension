# W5 rehearsal: billing acceptance journey

Core tree `C = C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQ`. Worker: w5-commerce.

## Outcome

Partial. Part (a) is written: the check, its unit tests, the one wiring line and one commerce-path addition it needed. The
changed-files typecheck and the structure audit are clean. **No vitest run happened** (the heavy gate never gave a
slot), and **part (b), the live rehearsal, was not run**: `C/apps/web/src/features/panel-kit/index.ts` does not exist
(`ls` answered "No such file or directory"), so the panel image cannot build.

## What changed and why

1. **New check** `C/packages/cloud/src/smoke/check/billing-journey/` (barrel `index.ts`; one export per file):
   - `check-billing-journey.ts` `checkBillingJourney(https, plan, context, session, deleteAccount)`:
     checkout of the plan that sells dedicated browsers and seats (`team`), signed fake completion, reads `active` with
     the dedicated grant (2) and the seat limit (5); creates a cloud browser; two concurrent creates for the last slot
     must give exactly one 200 and one 402 `entitlement-exhausted`; reads metered running time (polls the billing
     overview), an invoice for the subscription and the portal URL; cancel at period end reads `cancel-at-period-end`;
     the first completion delivered again (an older event after a newer one) answers `duplicate` and the state is
     unchanged; a subscription claiming another `fluxiq_account_id` is refused 409 and the state is unchanged (then the
     claim is withdrawn); period end reads `ended`, a new cloud browser is refused 402 while both browsers still read
     `running`; the account is deleted and both browsers' containers and volumes must go (2 minute wait, as the purge check).
   - `billing-call.ts`, `fake-subscription-control.ts`, `wait-for-usage.ts` (helpers), tests in
     `tests/billing-journey.test.ts` (stateful stand-in Core over `fakeCore`; 1 pass case and 3 failure cases: browser beyond
     the plan admitted, forged claim accepted, older delivery applied again).
2. **Wiring, ONE line** in `smoke/run/service-smoke.ts`: the line right after the `pass("purge", ...)` line (inside
   `if (environments)`), `pass("billing", await (await import("../check/billing-journey/index.ts")).checkBillingJourney(https, plan, context, accounts[1]!.session, () => deleteAccount(plan, context, accounts[1]!)));`.
   It uses a dynamic import so no import line changes (cloud-ops can turn it into a static import). It runs after `purge`,
   which deletes account a, with account b (which bought nothing in the environment journey) as the payer.
   I also added `export * from "./billing-journey/index.ts";` to the barrel `smoke/check/index.ts` (my folder).
3. **Commerce-path addition the check needed** (`C/apps/web/src/server/commerce/fake/`): the fake provider had no way to
   change a subscription the way a portal action or the passing of time does, and the journey needs cancel at period end,
   period end and a forged claim "through the fake provider's state". Added a signed control event the deployment's webhook
   secret holder can send: `{ id, type: "fake.subscription.set", subscriptionId, set }`, `set` limited to
   `cancelAtPeriodEnd: boolean`, `periodEnded: true` (period end becomes now-1ms) and `accountId` (string to stand for forged
   metadata, null for none); anything else throws. Files: new `apply-fake-subscription-control.ts`, a branch in
   `plan-fake-payment-provider.ts` `verifyWebhook` (new private `control`), a test in `tests/plan-fake-payment-provider.test.ts`.
   Billing still fetches the state (the body sets nothing itself). Only `PlanFakePaymentProvider` (the `fake` provider,
   local origin only) has it; stripe is untouched.
4. `checkout-journey.ts` line 40 and `environment/journey.ts` line 42 (`lines` shape) kept as the sub-supervisor left them.

## Acceptance items

| Item | Status |
| --- | --- |
| signs up / signs in | existing smoke steps (sign-up, email, sign-in) cover it; not rerun |
| checkout, signed fake completion, `active` with grant | written; stand-in only |
| create + start an environment (admitted) | written; stand-in only |
| metered usage after one sampling interval; invoice; portal URL | written; stand-in only |
| cancel at period end -> `cancel-at-period-end`; period end -> `ended` | written; stand-in only |
| new start refused while the running one stays running | written; stand-in only |
| duplicate and older webhook, no change | written; stand-in only |
| forged `fluxiq_account_id` refused | written (409); stand-in only; web fake test also written |
| two keys of one workspace share one allowance | NOT driven over HTTP. Core `runtime/tests/shared-allowance.test.ts` (W1) covers it; enrolling two keys needs a key-session flow the smoke has no helper for |
| two concurrent creates for the last slot admit exactly one | written; stand-in only |
| account export | NOT done: no export route exists (`apps/web/src/app/api` has none; data export is cloud-data's `/api/platform/v1/data/**`). I did not build one |
| account delete | written, through the provisioning `deleteAccount` the service smoke already uses |
| stripe-mock journey still passes | not run (needs Docker and the panel image); its code only had line 40 changed by the sub-supervisor |
| self-hosted smoke and plain local panel show billing 404, no billing call | not run (part (b)) |

"Stand-in only" means exercised only against a stateful stub of Core's routes, never against the real routes.

## Commands run and observed results

- `ls C/apps/web/src/features/panel-kit/index.ts` -> `No such file or directory`. So no `fluxiq-cloud up|smoke|down`, no
  image build, nothing started in Docker by me.
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C` (run after the first version of the files)
  -> `typecheck-changed: 212 file(s) in 3 project(s), 0 error(s), 131.3 s`. Later edits (renaming `browsers` to `slots`,
  removing two `.slice` calls, splitting two test lines) were not typechecked again.
- `node scripts/structure-audit.mjs` in C: first run 4 FAILs in my files (two bounds-register `slice`s, statement packing in
  the test, the name `browsers`); after fixing them -> `structure-audit: passed (478 warning(s), 1134 baselined).`
- `node .../heavy-slot.mjs run w5-commerce -- pnpm exec vitest run src/smoke` (in `C/packages/cloud`): two attempts, the
  ticket waited more than 20 minutes in both ("waiting for an earlier ticket"). `heavy-slot.mjs status` showed holders
  `ux-harness` and `ux-docker`, about 14 tickets ahead of `w5-commerce`, physical memory 1.3 to 2.3 GB free. I stopped my
  queued process (PIDs 27032 and 12728) so nothing of mine waits. The web fake provider test
  (`pnpm --filter @fluxiq/web exec vitest run src/server/commerce/fake`) was never queued, for the same reason.
- Containers present when I finished (`docker ps --filter label=com.fluxiq.cloud.project`): `ux-acceptance-*`,
  `fluxiq-cloud-remote-host-cloud-ops`, `commerce-w2-stripe-mock`. None is mine; I started no container.

## Not verified

- Every new and changed test (the journey tests and the fake-provider control test) is unrun. The stand-in's behaviour and
  the real routes may differ.
- The journey's assumptions about the real routes are unproven: the billing overview carries `usage.rows` with `meter`
  `dedicated-environment` and an `environmentId` (the metering sampler is up to a minute apart; I allow 4 minutes), an
  environment create answers 402 with `reason` `entitlement-exhausted` for a full plan, and a create after the period ends
  answers 402 (any reason). A real run may need those adjusted.
- That concurrent creates are not both admitted by the real holdings (W1's durable claims) was only tested in W1's unit test, itself unrun.
- Part (b) entirely (live rehearsal, stripe-mock journey, self-hosted, plain local panel).

## Open questions or contradictions found

1. `panel-kit` is missing in C; the lead must merge Core dev in before the panel image builds.
2. The `service-smoke.ts` line uses `await import(...)` to stay at one line; a static import needs a second line (an edit to line 6).
3. The control event gives the fake provider a way to change subscription state for whoever holds the webhook signing secret.
   It exists only for the `fake` provider, which the composition refuses on non-local origins. Say so if the lead prefers
   the control to live in a test-only seam instead.
4. Account export has no route; `checkAccountPurge`-style deletion is all the journey can do for it.

Outcome: Partial
Changed: C/packages/cloud/src/smoke/check/billing-journey/** (new), C/packages/cloud/src/smoke/check/index.ts, C/packages/cloud/src/smoke/run/service-smoke.ts (1 line), C/apps/web/src/server/commerce/fake/{apply-fake-subscription-control.ts (new), plan-fake-payment-provider.ts, tests/plan-fake-payment-provider.test.ts}
Validation: `typecheck-changed.mjs --cwd C` -> 212 file(s), 0 error(s); `structure-audit.mjs` -> passed; gated vitest -> not run (ticket waited over 20 min behind ux-harness, ux-docker and about 14 tickets, then withdrawn)
Not verified: all new tests; the live rehearsal (panel-kit missing); stripe-mock, self-hosted and plain-panel checks
Report: C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/commerce/w5-rehearsal.md
Notes: Control event added to the fake provider (commerce path); two-keys and export not driven over HTTP.
