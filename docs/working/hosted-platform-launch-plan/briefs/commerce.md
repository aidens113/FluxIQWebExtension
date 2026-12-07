# Brief: commerce (sub-supervisor, Opus)

Goal: billing complete for a test-mode launch, built and proven on stripe-mock and the `fake` provider, and
ready for the user's real Stripe test keys (never committed; they come later). User decisions: Stripe;
company FluxIQ; pricing per dedicated browser plus seats for teams; customers keep their own model keys;
non-payment refuses new admissions and never stops a running task.

Work (the open items from the hosted-cloud lane, then the plan's billing state machine):
1. Billing-admin role (I-IAM `BillingAdmin`) and organisation members in the service rehearsal (an invite
   answered `not_found` because organisations need a plan).
2. Billed model cost shown per run, project and workspace, and spending limits on a company model key per
   team or person (hc-spending-limits).
3. Seats: a combined browser-plus-seat plan in the cloud config; export `getSeatAllowance(accountId)`
   returning `{ limit, used }` for identity-enterprise to enforce at invite.
4. Holdings counted durably, not per process; `/plans` a real 404 when billing is off.
5. Entitlement state machine complete: checkout-pending, active, past-due grace, suspended,
   cancel-at-period-end, ended, restricted; verified, deduplicated and out-of-order webhooks reconcile
   against the provider; periodic reconciliation.
6. Metering: append-only usage events (dedicated environment intervals, storage), invoices, customer portal.
7. Docs: Core `docs/architecture/cloud-platform.md` Prices section and a billing doc.

Owns (Core): `packages/fluxiq/src/platform/commerce/**`; `apps/web/src/server/commerce/**`;
`apps/web/src/app/api/platform/v1/commerce/**`; `apps/web/src/app/plans/**`;
`apps/web/src/app/(panel)/billing/**` and `(panel)/usage/**` (new); the billing section files of
`packages/cloud`; the billing docs.
Must not touch: `platform/iam/**` (identity-enterprise adds your names); invites and identity code; the
environment controller (hosted-runs); the rest of `packages/cloud` (cloud-ops); other panel pages.

Read: `briefs/common.md`; plan sections "Billing And Entitlement State Machine", "Paid-User Admission And
Placement" and the pricing paragraph in Current State, in
`C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan.md`;
`C:/Users/osrs_/FluxStuff/fxwork/.held/hosted-cloud/hosted-cloud.md` "I2", t942 and t948.

Acceptance (local Docker `service` rehearsal, provider `fake` and stripe-mock): sign up, checkout, grant,
create and admit an environment, usage metered, invoice, cancel at period end, ended (new admission refused,
a running task still finishes), export, delete; duplicate and out-of-order webhooks reconcile; two keys share
one allowance; a last-slot race admits one; forged account metadata is refused; self-hosted and local modes
make no billing call. Team: about 4 workers (worker-heavy for the state machine and races).
