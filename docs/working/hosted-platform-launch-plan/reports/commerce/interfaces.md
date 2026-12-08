# commerce team: stable interfaces (a change needs the commerce sub-supervisor)

Core = `C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQ`. Paths below are relative to it.

**S1 Seats (W1 builds; W4 and identity-enterprise consume).**
- A plan's seat line grants `{ key: "seats", allocation: "control", capabilities: ["iam.organisation"], regions: [] }`;
  the line's provider item quantity becomes the grant's `quantity` (already how `server/commerce/stripe/subscription-state.ts`
  maps counted lines). The seat limit of an account = sum of `quantity` of its in-force entitlement grants carrying
  capability `iam.organisation` (0 when its state admits nothing).
- `getSeatAllowance(accountId: string): Promise<{ limit: number; used: number }>` exported from
  `apps/web/src/server/commerce/seats/index.ts`. `used` = distinct people holding an active (not removed) membership
  in the account's organisation workspaces. `organisationEntitled(accountId): Promise<boolean>` = `limit > 0`, same folder.

**S2 Invoices (W2 builds; W4 consumes).** `packages/fluxiq/src/platform/commerce/invoices/`:
`CommerceInvoice = { invoiceId, customerId, subscriptionId: string | null, status: "draft" | "open" | "paid" |
"uncollectible" | "void", currency, amountDueMinor: number, amountPaidMinor: number, periodStartMs: number,
periodEndMs: number, finalizedAtMs: number | null, hostedUrl: string | null, pdfUrl: string | null }`;
`CommerceInvoiceSource { listInvoices(customerId: string): Promise<CommerceInvoice[]> }` (the stripe and fake
providers implement it); `CommerceInvoiceService.listInvoices(accountId): Promise<CommerceInvoice[]>`.

**S3 Usage events (W2 builds; W4 consumes).** `packages/fluxiq/src/platform/commerce/metering/`: an append-only
SQLite usage ledger, idempotent by `eventId`; `CommerceUsageLedger.summarize({ accountId, fromMs, toMs })` returns
`{ meter, unit, quantity, workspaceId, environmentId | null }[]`. Meters: `dedicated-environment` (unit `ms`) and
`storage` (unit `byte-ms`).

**S4 Spending (W3 builds; lead wires enforcement).** `packages/fluxiq/src/platform/commerce/spending/`: a
`ModelSpendAuthority` with `authorize({ workspaceId, keyId, userId, teamIds, estimatedUsd })` ->
`{ allowed: true } | { allowed: false, reason: "limit-reached", limitId }` and `record({ ... actualUsd, runId?,
projectId? })`. Limits per company key, scoped to a team (IAM group) or a person, per calendar month (UTC).

**S5 IAM action names (identity-enterprise adds them to the catalog; we code against them now):**
`commerce:ManageBilling`, `commerce:ViewInvoices`, `commerce:SetSpendingLimit`; predefined policy `BillingAdmin`.

**Composition.** Only the commerce sub-supervisor edits `apps/web/src/server/commerce/{compose-commerce,compositions,
index,service,types,config}.ts` and `apps/web/src/lib/app-route-iam/contracts.ts`. Put the exact lines you need there
in your report.
