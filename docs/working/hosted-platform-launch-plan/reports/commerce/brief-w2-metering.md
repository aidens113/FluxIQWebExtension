# Brief W2 metering (worker): usage events, invoices, customer portal at the providers
Core tree `C = C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQ`. Shared rules: `C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/briefs/common.md` (read first).
Team interfaces: `C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/commerce/interfaces.md` (S2, S3). Never commit or run mutating git.
Context: plan paragraph "Separate subscriptions/reservations, usage and credits" (lines 319-323 of
`C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan.md`). Pricing is per dedicated
browser (subscription quantity) plus seats; customers keep their own model keys, so model cost is never billed here.
Existing: `C/packages/fluxiq/src/platform/commerce/billing/types.ts` (`PaymentProvider`, read only for you),
`C/apps/web/src/server/commerce/stripe/payment-provider.ts` (official `stripe` SDK, already has `createPortal`),
`C/apps/web/src/server/commerce/fake/plan-fake-payment-provider.ts` and the Core fake in `billing/fake/`.
Goal:
1. S3: `C/packages/fluxiq/src/platform/commerce/metering/`: append-only SQLite usage ledger at a root dir (no update,
   no delete; a corrected figure is a new adjustment event), idempotent by `eventId` (same event again = duplicate,
   a changed event under the same id = conflict error). Event: `eventId, accountId, workspaceId, environmentId |
   null, runId | null, meter, unit, quantity, intervalStartMs, intervalEndMs, priceVersion, source`. `summarize`.
2. An interval recorder in `C/apps/web/src/server/commerce/metering/`: reads the environment store read-only
   (`getEnvironmentStore(root)` from `server/environments`; do not edit that folder) and appends one
   `dedicated-environment` event per closed interval an environment was observed running, with a deterministic
   event id (environment + interval start) so retries and restarts never bill a duplicate interval. A `sample()`
   method the composition calls on a timer; storage sampling (`storage`, byte-ms) the same way, reading bytes ONLY through an
   injected `dataBytes(workspaceId): Promise<number>` option (cloud-data will export `getWorkspaceDataBytes(workspaceId)`;
   the sub-supervisor wires it; never measure folders yourself).
   Export a `createUsageMetering({ root, now })` factory; the sub-supervisor wires it into the composition.
3. S2: `C/packages/fluxiq/src/platform/commerce/invoices/` types, `CommerceInvoiceSource`, and
   `CommerceInvoiceService` (account -> its provider customers via the ledger's `listSubscriptions`, read only;
   finalized invoices kept immutable in a small SQLite reference table). Implement `listInvoices` on the stripe
   provider (stripe-mock serves `/v1/invoices`) and on both fakes (the web fake keeps state on disk; give it a
   deterministic invoice per subscription period).
4. Customer portal: confirm `createPortal` works on stripe-mock and the web fake (test it); fix only if broken.
Owns: `C/packages/fluxiq/src/platform/commerce/{metering,invoices}/**` (new), `commerce/billing/fake/**`,
`C/apps/web/src/server/commerce/{stripe,fake,metering}/**`.
Must not touch: other `platform/commerce/**` folders (W1), `commerce/index.ts` barrel (W1: put your export lines in
your report), `apps/web/src/server/commerce/*.ts` top-level files, `server/environments/**`, any route or page.
Checks:
- `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run w2-commerce -- pnpm --filter fluxiq exec vitest run src/platform/commerce/metering src/platform/commerce/invoices src/platform/commerce/billing/fake`
- same gate: `pnpm --filter @fluxiq/web exec vitest run src/server/commerce/stripe src/server/commerce/fake src/server/commerce/metering`
  (fluxiq build first through the gate if the web tests cannot import your Core code). stripe-mock tests run only
  with `FLUXIQ_STRIPE_MOCK_URL`; you may start `stripe/stripe-mock` in Docker labelled
  `com.fluxiq.cloud.project=commerce-w2` on a port other than 4000, and remove it after.
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C`; `node scripts/structure-audit.mjs` in C.
Report: `C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/commerce/w2-metering.md`, ending with the return contract from common.md.
