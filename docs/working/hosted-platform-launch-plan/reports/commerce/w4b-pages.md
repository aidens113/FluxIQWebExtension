# W4b pages: report

Core tree `C = C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQ`. Paths are relative to `C/apps/web/src/app/`.

## Outcome
Partial. All four goals are written. No vitest group ran: the heavy gate ticket `w4b-commerce` (sequence 3460) was queued 12 deep and had waited about 8 minutes when I finished (holders then: `pp-chain3` 46 min, `ux-harness` 12 min; 12 tickets ahead of mine). I stopped waiting and left nothing running that I started (the queued job dies with this session). The typecheck shows only the kit-missing errors. The structure audit has no finding in my paths.

## What changed and why
1. **Billing page `(panel)/billing/`** (`page.tsx`: `notFound()` when `commerceConfig() === null`, else `BillingPage`). `client/`: `BillingPage` (one `PageLayout`, `useResource` over the billing and invoices routes, "Manage payment" opens the portal via POST and redirects), `BillingAction` (primary action: "Manage payment"; "Choose a plan" link to `/plans` when state is none or ended; nothing while checkout-pending), `BillingView` (Plan section with `StatusChip` and one sentence per state, plan name, "N of M used" seats, cloud browsers held; "This month" with cloud browser time and data stored (average bytes over the month so far); invoices `DataTable` with a View or PDF link), `describe-billing-state.ts` (the sentence for checkout-pending, active, past-due with grace end date, suspended, cancel-at-period-end with end date, ended with retention date, restricted), `describe-invoice-status.ts`, `summarize-month-usage.ts` (meters `dedicated-environment` ms and `storage` byte-ms), `cloud-browsers-held.ts` (sum of `allocation: "dedicated"` grants), `format/` (bytes, date, duration, money), `read-billing-page.ts`, `open-portal.ts`, `types.ts`, barrels.
2. **Usage page `(panel)/usage/`** (`page.tsx`, no billing needed, no `notFound`). `client/`: `UsagePage` (month picker in the header, usage and spending read per month), `UsageMonthPicker`, `UsageView` (estimated total, runs, a notice for runs with no recorded cost, tables by project, Flow with its all-time "Building it so far", and run; every cost says "estimated"), `SpendingSection` (limits table with Change and Remove, "Add a limit", "Usage by team" table), `SpendingLimitDialog` (Modal form), AlertDialog to confirm removal, `parse-limit-form.ts`, `change-spending-limit.ts` (PUT and DELETE), `read-spending.ts` (returns null on 401 or 403 so the section is simply left out for people the route refuses), `flatten-runs.ts`, `describe-run-status.ts`, `describe-scope.ts`, `format/` (usd, month, date), `current-month-key.ts`.
3. **`PlanChoice({ returnTo })`** in `plans/client/plan-choice/`: `PlanChoice` (hook plus `useCheckoutReturn` plus view), `PlanChoiceView` (kit pieces only: SkeletonRows, ErrorState, InlineNotice, Button, LinkButton), `plan-state-sentence.ts`, `use-checkout-return.ts`, a small `plan-choice.css` (layout only, tokens only). Exported from `plans/client/index.ts`; the hook's state type is now exported as `PlanChoiceState` (the component took the name `PlanChoice`). `plans/page.tsx` renders `<PlanChoice returnTo="/plans" />` inside the existing `AccountLinkFrame`. Deleted the old `PlansClient.tsx`, `start-plan-checkout.ts` and `plans.css` (no other user; no back-compat per project rule).
4. **`create-portal.ts`**: `BILLING_PAGE = "/billing"`. The one assertion on the portal return URL in `api/platform/v1/commerce/server/tests/checkout-routes.test.ts` (line 147) was changed from `/plans` to `/billing`; that file is W4a's, I touched that one token only.

## Lines for the lead
- Nav (panel shell, not mine), two lines: `{ href: "/billing", label: "Billing" }` and `{ href: "/usage", label: "Usage" }`. Billing should show only where `commerceConfig()` is non-null; its route is `notFound()` otherwise. Neither has a `PanelPage` id, so I did not call `requirePanelScreen`; add ids to the presets if wanted.
- `remote-viewer` can embed `import { PlanChoice } from "../../plans/client"` with `returnTo="/cloud/run?..."`.

## Commands run and observed results
- `node scripts/structure-audit.mjs` in C: after my fixes, 3 violations, none mine (`platform/commerce/metering/` `running-` prefix, and statement packing in two `server/commerce/metering/tests` files: the commerce metering worker's). Earlier runs flagged my `format-` prefix files (moved into `format/` dirs), a test reaching past a barrel, a swallowed catch (now rethrows non-network errors) and a fixed numeric bound (`RUNS_SHOWN`, removed: the run table shows every run of the month).
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C` -> 200 files, 16 errors, all in my paths and all from the kit being absent: 11 `TS2307 Cannot find module '../../../../features/panel-kit'` (BillingAction, BillingPage, BillingView, describe-billing-state, SpendingLimitDialog, SpendingSection, UsageMonthPicker, UsagePage, UsageView, describe-run-status, PlanChoiceView) and 5 `TS7006` implicit-any parameters that follow from `useResource` and `ResourceView` being unresolved (BillingPage line 32, UsagePage lines 17, 18, 22, 25). No other errors in the changed set.
- `heavy-slot.mjs run w4b-commerce -- pnpm --filter @fluxiq/web exec vitest run src/app/plans "src/app/(panel)/billing" "src/app/(panel)/usage"`: not run, ticket 3460 still "waiting for an earlier ticket" after ~8 min with 12 ahead.

## Not verified
- None of the tests ran. Written: `billing/client/tests/{billing-logic.test.ts,BillingView.test.tsx}`, `usage/client/tests/{usage-logic.test.ts,UsageView.test.tsx}`, `plans/client/tests/PlanChoiceView.test.tsx`. The `.tsx` ones import the kit and cannot resolve it until the lead merges dev in; the two `-logic` tests import no kit runtime and should run now. Expected strings in the tests were never run against output.
- No page was rendered in a browser; layout, `type="month"` and `select` styling inside the kit's `Field` are unseen. No test of the real routes' answers against the typed shapes.
- `/plans` still 404-vs-200 when unbilled (W4a's open item) is untouched.

## Open questions or contradictions found
- The cancel-at-period-end date is not in the billing overview (it has only `graceEndsAt` and `retentionEndsAt`). The page uses the newest invoice's `periodEndMs`; if there is no invoice it says "ends at the end of this billing period". Adding the period end to the entitlement or overview is the clean fix (platform/commerce or W4a's route).
- The spending form takes a model key ID and a team or person ID as text; no route lists keys or teams, and the kit has no picker for them. A listing route would let it use `Combobox`.
- Removing a limit that the server refuses fails silently (the list just refreshes); `AlertDialog` has no error slot.
- `usage/client/format/date.ts` duplicates `billing/client/format/date.ts` (two pages, no shared place that either owns).
- The usage run table shows every run of the month, with no paging; a kit `Pagination` exists if volumes need it.
- Spending "allowed" is judged by the GET succeeding (the GET and PUT share `commerce:SetSpendingLimit`); a person with a read-only role would see nothing.

```text
Outcome: Partial
Changed: apps/web/src/app/(panel)/billing/**, apps/web/src/app/(panel)/usage/**, apps/web/src/app/plans/{page.tsx,client/index.ts,client/plan-choice/**,client/tests/PlanChoiceView.test.tsx} (PlansClient.tsx, start-plan-checkout.ts, plans.css deleted), apps/web/src/app/api/platform/v1/commerce/server/create-portal.ts, one assertion in server/tests/checkout-routes.test.ts
Validation: vitest via heavy gate -> not run (ticket 3460 queued 12 deep, ~8 min, never started); typecheck-changed -> 16 errors, all kit-missing (11 TS2307 plus 5 TS7006 caused by them); structure-audit -> 3 violations, none in my paths (metering worker's)
Not verified: all tests (the .tsx ones also need the kit merged), any browser render, the cancel date source
Report: C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/commerce/w4b-pages.md
Notes: Lead adds nav lines /billing and /usage. Re-run the vitest command after merging dev in (kit) and when the gate frees.
```
