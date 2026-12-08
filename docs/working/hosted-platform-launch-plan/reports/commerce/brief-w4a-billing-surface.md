# Brief W4a billing-surface (worker): billing routes, inline plan choice, seat-plan config, /plans 404
Core tree `C = C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQ`. Shared rules: `C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/briefs/common.md` (read first).
Team interfaces: `C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/commerce/interfaces.md` (S1-S3, S5). S1-S3 are being built in parallel by
W1-W3: import them only from the paths named there, mock them in tests; report which were absent when you typechecked. Never commit or run mutating git.
Goal:
1. Routes under `C/apps/web/src/app/api/platform/v1/commerce/`, built on `server/with-commerce-route.ts`:
   - `billing/` GET (`commerce:ViewInvoices`): state, plan, grants, grace/retention dates, seats
     (`getSeatAllowance`), environment usage this period (S3 `summarize`).
   - `invoices/` GET (`commerce:ViewInvoices`): S2 `listInvoices` for the workspace's payer.
   - `portal/` POST (`commerce:ManageBilling`): `service.createPortal`, return URL the billing page.
   - Move the existing checkout GET/POST from `iam:GetBillingStatus` / `iam:StartCheckout` to `commerce:ViewInvoices`
     / `commerce:ManageBilling` (S5). Write every contract line for `lib/app-route-iam/contracts.ts` in your report;
     do not edit that file or `platform/iam/**`.
2. Plan choice inline (user: "as easy as a few clicks to run their flows in the cloud"): another page (usually
   `/cloud/run?...`) embeds the plan choice when the person has no plan, and checkout success and cancel bring the
   person back to `returnTo`. Build only its logic now in `C/apps/web/src/app/plans/client/plan-choice/`: a
   `safeReturnTo(value)` (same-origin path only, else `/plans`; tests for `//evil`, `https:`, `javascript:`, `/\`),
   the checkout start carrying `returnTo` to the route, and the route building success/cancel URLs from it, plus a
   `usePlanChoice({ returnTo })` hook. The visual component waits for the panel page kit (a later brief): no new
   markup or CSS now. UI words: "cloud browser", never environment, runner or VM. Give each route a typed answer
   shape in `api/platform/v1/commerce/server/types.ts` a page can render.
3. `/plans` must answer HTTP 404 (status, not only body) when billing is off. Check whether `app/plans/page.tsx`'s
   `notFound()` already gives a 404 status (a request against `next start` or the dev server on a port other than
   4000; stop it after). If it needs middleware, do not edit `middleware.ts`: write the exact change in your report.
4. Combined browser-plus-seat plan in the cloud config: the `billing.plans.<id>` entry gains `lines`
   (`[{ priceId, unit, quantity, grants }]`), matching what Core's `server/commerce/config.ts` already parses; a plan
   either uses the inline single line or `lines`. Update ONLY the billing parts of
   `C/packages/cloud/src/config/{cloud-config-schema.ts,types.ts,parse-cloud-config.ts}`, plus
   `config/check/billing-rules.ts`, `plan/render/commerce-config.ts` and their tests, the billing part of
   `C/packages/cloud/fluxiq-cloud.schema.json` (regenerate it if a script does), and the billing sections of
   `C/packages/cloud/examples/*.config.json` (give `local-environments` a browser-plus-seat plan). A seat line's grant is S1's seat grant. Rule: each priceId once across all lines of all plans.
Owns: `C/apps/web/src/app/api/platform/v1/commerce/{billing,invoices,portal,checkout,server}/**`,
`C/apps/web/src/app/plans/**`, the billing parts of the cloud files above.
Must not touch: `commerce/{usage,spending}/**` routes, any `(panel)/**` page, `platform/**` in fluxiq, the rest of
`packages/cloud`, `server/commerce/**` (report lines you need there), navigation, `middleware.ts`.
Checks, gate label `w4-commerce`, one at a time:
`node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run w4-commerce -- pnpm --filter @fluxiq/web exec vitest run src/app/api/platform/v1/commerce src/app/plans`;
same gate, `pnpm --filter @fluxiq/cloud exec vitest run src/config src/plan`.
`node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C`; `node scripts/structure-audit.mjs` in C.
Report: `C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/commerce/w4a-billing-surface.md`, ending with the return contract from common.md.
