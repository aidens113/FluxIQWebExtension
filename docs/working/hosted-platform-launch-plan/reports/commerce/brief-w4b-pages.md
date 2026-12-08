# Brief W4b pages (worker): billing and usage pages and the inline plan choice, on the panel page kit
Core tree `C = C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQ`. Rules: `C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/briefs/common.md`
(read first: "Few clicks", "One unified UI"). REPORTS = `C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/commerce`.
Read: `REPORTS/w4a-billing-surface.md` (routes, typed answers, `usePlanChoice`), `REPORTS/w3-spending.md` (usage and
spending routes, `server/commerce/usage/types.ts`). Never commit or run mutating git.
The panel page kit: Core `apps/web/src/features/panel-kit/`, documented in `docs/architecture/panel-kit.md`. It is on
Core dev but NOT yet in this tree (the lead merges dev in); read it from the main checkout
`C:/Users/osrs_/FluxStuff/!FluxIQ/apps/web/src/features/panel-kit/` and `.../docs/architecture/panel-kit.md`, and import
it in this tree only through the `features/panel-kit` barrel exactly as it will resolve after the merge. Do not copy kit
files into this tree. Use: PageLayout, PageSection, ResourceView, EmptyState, ErrorState, LoadingState, SkeletonRows,
InlineNotice, DataTable, StatusChip, Button/LinkButton, Field, Modal, AlertDialog. Colours from tokens only; no
page-specific empty, error or status styles; layout-only CSS of your own content is fine.
Goal:
1. `C/apps/web/src/app/(panel)/billing/**` (new): one PageLayout. Status chip and one plain sentence per state
   (checkout-pending, active, past-due with grace end date, suspended, cancel-at-period-end with end date, ended with
   data kept until, restricted); plan; seats "N of M used"; cloud browsers held; "data stored" and cloud browser time this
   month; invoices table with links; "Manage payment" (portal) as the primary action; "Choose a plan" when none.
   `notFound()` when the server bills nothing.
2. `C/apps/web/src/app/(panel)/usage/**` (new): month picker; estimated model cost total, per project, per Flow, per
   run; usage by team; spending limits list with add, change and remove (Modal / AlertDialog) shown only to people the
   spending route allows. Works on a local panel too (no billing needed). Say "estimated" where it is.
3. Visual `PlanChoice({ returnTo })` in `C/apps/web/src/app/plans/client/plan-choice/` on top of `usePlanChoice`, kit
   pieces only, exported from `plans/client/index.ts`, embeddable by remote-viewer's `/cloud/run` (`returnTo` usually
   `/cloud/run?...`); `/plans` renders it too. Words: "cloud browser", never environment, runner or VM. Sentence
   case, no em dashes, written for the person.
4. Point the portal's return page (`BILLING_PAGE` in `api/platform/v1/commerce/server/create-portal.ts`) at `/billing`.
Owns: `C/apps/web/src/app/(panel)/{billing,usage}/**`, `C/apps/web/src/app/plans/**`, `create-portal.ts`.
Must not touch: navigation (write the two nav lines in your report), the kit, routes other than `create-portal.ts`,
`server/**`, `platform/**`.
Checks, label `w4b-commerce`, through `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run w4b-commerce -- <cmd>`:
`pnpm --filter @fluxiq/web exec vitest run src/app/plans "src/app/(panel)/billing" "src/app/(panel)/usage"` (add small
render or logic tests beside the pages). `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C`
(kit imports are expected to fail until the merge; report exactly which errors are only those);
`node scripts/structure-audit.mjs` in C.
Report: `REPORTS/w4b-pages.md`, ending with the return contract from common.md.
