# W4a billing-surface: report

Core tree: `C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQ`. Paths below are relative to it.

## Outcome

Partial. All four goals are written. Neither vitest group ran: the heavy gate kept my `w4-commerce` ticket (sequence 3321) waiting for about 70 minutes behind other teams ("waiting for an earlier ticket"). The holder, `t1182-verify-related2` (3311), did not change in that time. I stopped my queued job and left nothing running. The /plans 404 probe was refused by the permission system (it would start the panel), so it is unverified.

## What changed and why

### 1. Routes, `apps/web/src/app/api/platform/v1/commerce/`
- `billing/route.ts` GET: calls `billingOverview`. Answers state, `plan` {id, name} (read back from the grants in force by `matchPlan`, null if none or ambiguous), `grants` [{key, allocation, quantity}], `graceEndsAt?`, `retentionEndsAt?`, `seats` {limit, used} (S1), `usage` {fromMs (start of the UTC month), toMs, rows} (S3 `summarize`). A workspace with no paying account answers `account: null`.
- `invoices/route.ts` GET: calls `listInvoices`. S2 invoices for the payer, newest period first. A workspace with no payer answers `[]`.
- `portal/route.ts` POST: calls `createPortal`, which calls `billing.createPortal`. The return URL is `BILLING_PAGE` = `/plans`, one constant in `server/create-portal.ts`; change it when panel-product's billing page exists. Refusals: 409 `commerce.no_billing_account`, 409 `commerce.no_customer`, 503 `commerce.provider_unavailable`.
- `checkout/route.ts` is unchanged. It already goes through `appRouteIamContract`, so the move to the new actions is only the contract lines below.
- `server/`: new files `billing-overview.ts`, `list-invoices.ts`, `create-portal.ts`, `match-plan.ts`, `resolve-route-ports.ts`. `types.ts` now has `CommerceRoutePorts` (the seats, invoices and usage ports), and typed bodies a page can render: `BillingOverviewBody`, `InvoicesBody`, `PortalBody`, `CheckoutBody`, `CommerceRefusal`, plus local mirrors of S2/S3 shapes (`BillingInvoice`, `BillingUsageRow`, `BillingSeats`). `CommerceRouteDeps` gains `ports` and `billing` gains `createPortal`. `with-commerce-route.ts` fills `ports` via `resolveRoutePorts()`. `start-checkout.ts` takes `returnTo`. `index.ts` is updated.
- Tests: `server/tests/checkout-routes.test.ts` gains tests for the overview, invoices, portal and returnTo handling. The ports are fakes over the real billing service and fake provider.

### 2. Inline plan choice, `apps/web/src/app/plans/client/plan-choice/` (logic only, no markup or CSS)
- `return-to/`: `safeReturnTo` (same-origin path only, else `/plans`; refuses `//x`, `https:`, `javascript:`, `/\`, any backslash, control characters, over 2048 chars) and `checkoutReturnUrls(origin, returnTo)`, which sets `checkout=success|cancel` and replaces any existing `checkout` param. It is a pure folder so the route imports it without pulling in the hook. Tests are in `return-to/tests/safe-return-to.test.ts`.
- `start-checkout-request.ts`: POSTs `{ planId, returnTo }` to the checkout route.
- `use-plan-choice.ts`: `usePlanChoice({ returnTo })` returns `{ status, needsPlan, busyPlanId, failure, choose }`.
- `plans/client/index.ts` exports these.
- The route (`start-checkout.ts`) builds the success and cancel URLs from the body's `returnTo`.

### 3. /plans 404
Not verified. `app/plans/page.tsx` calls `notFound()` when `commerceConfig() === null`. There is a root `app/loading.tsx` (a Suspense boundary), and a `notFound()` under one can answer 200 with a not-found body once streaming has started. Starting `next dev` to check was refused, so I do not know the status. If a request returns 200 with the not-found body, the fix is in `middleware.ts` (not mine): when `commerceConfig() === null`, answer `new NextResponse(null, { status: 404 })` for `/plans` and `/plans/:path*`. If the unbilled case must also not need Node APIs (middleware runs on the edge), check `process.env.FLUXIQ_COMMERCE_CONFIG_FILE` directly instead of calling `commerceConfig()`. Please run the probe on a non-4000 port, e.g. `curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:<port>/plans` with the variable unset.

### 4. Cloud config (`packages/cloud`)
- A plan is now inline (`priceId`, `unit`, `quantity`, `grants`) or `lines: [{ priceId, unit, quantity, grants }]`, never both. Resolved `CloudBillingPlan` is `{ name, lines }` always, so an inline plan becomes one line. Files: `config/types.ts` (adds `CloudBillingLine`, `CloudBillingLineFile`, `CloudBillingPlanFile`, `CloudBillingGrantFile`), `cloud-config-schema.ts` (a shared `PLAN_LINE_PROPERTIES`), `parse-cloud-config.ts` (`linesOf`), `check/billing-rules.ts`, `check/environment-rules.ts`, `plan/render/commerce-config.ts`. A one-line plan renders inline and a multi-line plan renders `lines`, the shape Core's `server/commerce/config.ts` already parses.
- New rules: each priceId is used once across every line of every plan (the message names the first user). A plan cannot be both inline and `lines`. An inline plan needs `priceId` and `grants` (the schema no longer requires them, since a `lines` plan has neither). A `seat` line must include the S1 seat grant (control allocation, capability `iam.organisation`).
- `fluxiq-cloud.schema.json` regenerated from the schema (CRLF kept; only the billing part differs).
- Examples: `local-environments.config.json` gains a `team` plan (2 browsers on `price_team_browser_monthly` + 5 seats on `price_team_seat_monthly`). The `seat` plans in `local.config.json` and `production.config.json` now carry the seat grant `{ key: "seats", allocation: "control", capabilities: ["iam.organisation"] }`.
- Tests: `config/tests/parse-cloud-config.test.ts` updated plus a new lines test; `plan/tests/build-cloud-plan.test.ts` seat grant updated; new `plan/render/tests/commerce-config.test.ts`.

## Lines for the lead

`apps/web/src/lib/app-route-iam/contracts.ts` (replace the two checkout lines and add three):
```ts
{ path: "/api/platform/v1/commerce/checkout", method: "GET", action: "commerce:ViewInvoices", callers: { panel: "none" }, resource: workspace },
{ path: "/api/platform/v1/commerce/checkout", method: "POST", action: "commerce:ManageBilling", callers: { panel: "none" }, resource: workspace },
{ path: "/api/platform/v1/commerce/billing", method: "GET", action: "commerce:ViewInvoices", callers: { panel: "none" }, resource: workspace },
{ path: "/api/platform/v1/commerce/invoices", method: "GET", action: "commerce:ViewInvoices", callers: { panel: "none" }, resource: workspace },
{ path: "/api/platform/v1/commerce/portal", method: "POST", action: "commerce:ManageBilling", callers: { panel: "none" }, resource: workspace },
```
Also update the comment at line 34 that names `iam:GetBillingStatus` / `iam:StartCheckout`, and make sure the new actions are in the IAM catalog (identity-enterprise).

`apps/web/src/server/commerce/`:
- `index.ts`: export `composedCommerce` from `./compose-commerce` (`resolve-route-ports.ts` imports it from the barrel, as the structure audit requires). Also make sure `seats/index.ts` exports `getSeatAllowance`.
- `types.ts`/`compose-commerce.ts`: `CommerceComposition` needs `invoices: { listInvoices(accountId): Promise<BillingInvoice[]> }` (S2 `CommerceInvoiceService`) and `usage: { summarize({ accountId, fromMs, toMs }): Promise<BillingUsageRow[]> }` (S3 `CommerceUsageLedger`). `resolve-route-ports.ts` reads `composition.invoices` and `composition.usage` and is the only consumer; adapt that file if the composition's names differ. The usage query takes `accountId`, so S3's `summarize` needs that account scope (interfaces.md lists it).

`packages/cloud` consumers outside my paths that read the old plan shape (each needs the `lines` form):
- `src/smoke/check/checkout-journey.ts` line 40: `entry.grants.some(...)` becomes `entry.lines.some((line) => line.grants.some(...))`.
- `src/smoke/check/environment/journey.ts` line 42: `entry.unit === "dedicated-browser"` becomes `entry.lines.some((line) => line.unit === "dedicated-browser")`; line 81 `sold.quantity` becomes `sold.lines.find((line) => line.unit === "dedicated-browser")!.quantity`.

Existing `PlansClient.tsx` and `startPlanCheckout` are untouched; the old call returns to `/plans`, which is the default.

## Commands run and observed results

- `node scripts/structure-audit.mjs` (before the last fixes): 13 violations, of which mine were: `resolve-route-ports.ts` and `start-checkout.ts` and `commerce-config.test.ts` reaching past a barrel, and `checkout-routes.test.ts` line 108 packing two statements. I fixed all four afterwards (barrel imports, a `plan-choice/return-to/` directory, a split line). The rest are `commerce/spending/`, `commerce/invoices/` and `fake-payment-provider.ts` (other workers). Not re-run.
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd <tree>` (98 files, 3 projects, 8 errors): 3 errors in `resolve-route-ports.ts` (S1 `server/commerce/seats` absent; `invoices` and `usage` not on `CommerceComposition`: absent as expected, lead lines above); 3 in `server/commerce/usage/get-spending-port.ts` (W3's); 2 in `packages/cloud` (`exactOptionalPropertyTypes` on the optional `unit` and `quantity` of `CloudBillingLineFile`). I fixed the last two (made them `| undefined`) afterwards and did not re-run the typecheck.
- `node .../heavy-slot.mjs run w4-commerce -- pnpm --filter @fluxiq/web exec vitest run src/app/api/platform/v1/commerce src/app/plans`: not run (see Outcome).
- `node .../heavy-slot.mjs run w4-commerce -- pnpm --filter @fluxiq/cloud exec vitest run src/config src/plan`: queued about 70 minutes, never started, stopped. Output was only "waiting for an earlier ticket".

## Not verified

- Neither vitest group has run, so every new and edited test is untested. In particular the expected message strings in `parse-cloud-config.test.ts`, the generated schema JSON equality test, and the billing-overview plan matching have never been run.
- The typecheck after my last edits (the two cloud type fixes, the barrel/directory moves).
- The structure audit after my fixes.
- /plans 404 status (see section 3).
- `resolve-route-ports.ts` compiles only once S1 and the composition fields exist.
- S1 to S3 were absent when I typechecked. S2 (`packages/fluxiq/src/platform/commerce/invoices/`) and S3 (`metering/`) directories had appeared by the end, but their exports were not checked against my local mirror types. S1 (`apps/web/src/server/commerce/seats`) was still absent.

## Open questions

- The gate holder `t1182-verify-related2` was running for over an hour when I stopped waiting; the queue in front of me held `hsi-servers`, `rv-pages` and `w3-commerce`. Re-queue my two checks when the gate frees up.
- Plan name on the billing page is inferred from grant keys because the entitlement does not carry the plan id. Two plans with the same grant keys give `plan: null`. If the page needs the exact plan, the entitlement must carry it (a change in `platform/commerce`, not mine).

```text
Outcome: Partial
Changed: apps/web/src/app/api/platform/v1/commerce/{billing,invoices,portal}/route.ts; apps/web/src/app/api/platform/v1/commerce/server/{types,index,start-checkout,with-commerce-route,billing-overview,list-invoices,create-portal,match-plan,resolve-route-ports}.ts and server/tests/checkout-routes.test.ts; apps/web/src/app/plans/client/{index.ts,plan-choice/**}; packages/cloud/src/config/{types,cloud-config-schema,parse-cloud-config}.ts, config/check/{billing-rules,environment-rules}.ts, plan/render/commerce-config.ts, their tests, packages/cloud/fluxiq-cloud.schema.json, packages/cloud/examples/{local,production,local-environments}.config.json
Validation: both gated vitest groups -> not run (ticket waited ~70 min, never started, stopped); typecheck-changed -> 8 errors, 2 of mine fixed after, rest are absent S1/composition fields and W3's files; structure audit -> my 4 findings fixed after, not re-run
Not verified: all new tests, schema-equality test, /plans 404 status (dev-server probe refused), compile after final edits
Report: C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/commerce/w4a-billing-surface.md
Notes: Lead must add contract lines, `composedCommerce` export, `invoices`/`usage` on the composition, and the 3 smoke-file edits listed in the report.
