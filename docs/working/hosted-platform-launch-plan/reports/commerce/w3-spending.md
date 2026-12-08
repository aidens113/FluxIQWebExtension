# W3 spending report

## Outcome
Done for build and code; see "Commands run" for what passed. Enforcement is not wired (lead's, below).

## What changed and why
Core tree `C = C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQ`. All new files.

**S4, `C/packages/fluxiq/src/platform/commerce/spending/`** (barrel `index.ts`, tests in `tests/spending.test.ts`)
- `SpendingStorage` (one SQLite file, table kind `platform.commerce.spending`; every `transaction` is BEGIN IMMEDIATE) shared by:
- `SQLiteSpendingLimitStore`: `createLimit`, `changeLimit`, `removeLimit`, `listLimits`, `listAudit`. One limit per (workspace, key, team or person) (`SpendingLimitError("duplicate")`, `"not-found"`). Each change writes an audit record (action, actor, time, before, after) in the same transaction.
- `SQLiteModelSpendAuthority`: `authorize({ workspaceId, keyId, userId, teamIds, estimatedUsd })` -> `{ allowed: true, reservationId } | { allowed: false, reason: "limit-reached", limitId }`; `record({ ..., actualUsd, reservationId?, runId?, projectId? })`; `release(workspaceId, reservationId)`; `summarizeByTeam(workspaceId, "YYYY-MM")`; `limitStatus(workspaceId, month)`.
  - Monthly UTC window. A team limit counts every member of the team, a person limit that person; the limit with the least allowance left decides (its id is returned). A limit is reached when used + estimate would pass it, or used already equals it.
  - Reservation inside the one write transaction: `authorize` checks and holds the estimate on the person and each team scope together, so two concurrent calls cannot both take the last allowance (test runs four authorizations across two connections to one file: exactly one passes). `record` settles the hold to the actual figure (an overestimate frees the difference; an overrun is counted in full). A call with no hold is recorded to the month it is recorded in.
  - A hold that is never settled (caller died) is given back after 30 minutes (`SPEND_RESERVATION_LIFETIME_MS`, option `reservationLifetimeMs`), swept at the next `authorize`; `release` gives one back at once.
  - Figures are kept in millionths of a dollar. `record` also keeps one line per settled call (key, person, teams, cost, run, project).
  - `summarizeByTeam` sums per team over the workspace's keys; people in no team are the `teamId: null` line; a person in several teams counts in each.
- Added since interface S4: `reservationId` in the allowed answer and in `record`, plus `release`, `limitStatus`. The limit is per company key (`keyId` required).

**Usage read model, `C/apps/web/src/server/commerce/usage/`** (barrel `index.ts`, tests in `tests/`)
- `readWorkspaceUsage(source, month)`: estimated model cost for a UTC month as total, per project, per Flow, per run, newest first. A run counts in the month it started (last update when no start). Source of cost: each run summary's `tokenUsage.estimatedCostUsd` (via `listFlowRunSummaries`), so every figure is named `estimated*` and the answer carries `estimated: true`; runs with no cost are counted in `runsWithoutCost`. Each Flow also shows `creationEstimatedCostUsd` (what building and repairing it has cost since creation, from `get-flow-spend`'s store; all-time, not limited to the month, not in the totals).
- `studioUsageSource(fluxiq.programs.automationStudio)` is the port over the workspace's own FluxIQ; typed answers for a page are in `types.ts` (`WorkspaceUsage`, `SpendingAnswer`, ...).
- `withUsageRoute`: workspace route context + revalidation, as `withCommerceRoute` but without needing a billing provider, so it works in every mode with a workspace (a local panel included). `getSpendingPort()`: one spending store per platform root at `<fluxiq root>/platform/spending`.
- Reading is a billing-admin view: it reads every project of the workspace directly from its studio service (not filtered by project ownership); the gate is the workspace-level `commerce:ViewInvoices`.

**Routes, `C/apps/web/src/app/api/platform/v1/commerce/{usage,spending}/route.ts`**
- `GET usage?month=YYYY-MM` (default this month).
- `GET spending?month=` -> `{ limits (with usedUsd), audit (newest first), byTeam }`.
- `PUT spending` body `{ limitId, monthlyLimitUsd }` changes; `{ keyId, scope: {kind:"team",teamId}|{kind:"person",userId}, monthlyLimitUsd }` creates (201). The actor is the signed-in person from the session.
- `DELETE spending?limitId=`. Refusals: 400 bad input/month, 404 unknown limit, 409 duplicate.
- Spending limits need no billing provider. No panel page (built later on the page kit).

## Lines the lead needs outside my paths
1. `C/packages/fluxiq/src/platform/commerce/index.ts`: `export * from "./spending/index.ts";` (until then `get-spending-port.ts` fails to typecheck: `fluxiq/platform` has no `SpendingStorage`, `SQLiteSpendingLimitStore`, `SQLiteModelSpendAuthority`).
2. `C/apps/web/src/lib/app-route-iam/contracts.ts`, next to the other commerce lines (`workspace` resource as there):
```ts
  { path: "/api/platform/v1/commerce/usage", method: "GET", action: "commerce:ViewInvoices", callers: { panel: "none" }, resource: workspace },
  { path: "/api/platform/v1/commerce/spending", method: "GET", action: "commerce:SetSpendingLimit", callers: { panel: "none" }, resource: workspace },
  { path: "/api/platform/v1/commerce/spending", method: "PUT", action: "commerce:SetSpendingLimit", callers: { panel: "none" }, resource: workspace },
  { path: "/api/platform/v1/commerce/spending", method: "DELETE", action: "commerce:SetSpendingLimit", callers: { panel: "none" }, resource: workspace },
```
   The route files call `appRouteIamContract(...)` at import, so they throw until these exist.
3. **Enforcement wiring (not done, outside my paths).** Around every model call that spends a company key's money, in Core where a call is admitted and settled (`runtime/llm/build-purse/call-admission.ts`, `AutomationStudioLlmCallAdmission.admit()`, is the one pre-call refusal point; `chooseAutomationStudioCallerModelKey` in `runtime/models/secrets/caller-key-choice.ts` picks the key):
   - before the call: `const d = await authority.authorize({ workspaceId, keyId, userId, teamIds, estimatedUsd })`; on `allowed: false` refuse the call as a spending-limit refusal that names the limit (a person-needed ask or a plain stop, not a retry loop), on true keep `d.reservationId`;
   - after the call: `await authority.record({ workspaceId, keyId, userId, teamIds, actualUsd, reservationId, runId, projectId })`; if the call never happens, `authority.release(workspaceId, reservationId)`.
   - The key id comes from `chooseAutomationStudioCallerModelKey`'s choice. No cost record carries the key id or the acting person today; the person is the session's `binding.userId` (route) or the run's starting person, and `teamIds` are that person's IAM groups. Both must be put on the admission request. The authority must be built over the same file the panel reads: `new SpendingStorage({ rootDir: <fluxiq root>/platform/spending })`, as `getSpendingPort()` does; a runtime inside a workspace instance needs it injected, since the file is platform-scope.
   - `estimatedUsd` needs a per-call estimate from the admission; with none, pass the purse's per-call figure.

## Commands run and observed results
- Gate `w3-commerce`, build of contracts, fluxiq and ui-components: the first attempt caught a wrong import in `spending/assert/scope.ts`; fixed, second build Done.
- Gate, `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/server/commerce/usage src/app/api/platform/v1/commerce` in apps/web (plain `vitest run` is refused: the folder mixes both groups) -> parallel: 2 files, 7 tests passed; real-sql: 2 files, 15 tests passed (the existing checkout and webhook route tests).
- Gate, `pnpm exec vitest run src/platform/commerce/spending` in packages/fluxiq -> 1 file, 10 tests passed (limits and audit, duplicate refusal, team and person limits with the tightest deciding, concurrent last allowance, settle-to-actual, month rollover, release and expiry, summarizeByTeam).
- `node scripts/structure-audit.mjs` in C -> "structure-audit: passed (478 warning(s), 1134 baselined)". An earlier run flagged my naming, imports, bounds and statement packing; fixed.
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C` (before the final renames; 134 files) -> 4 errors: 3 in `usage/get-spending-port.ts` (missing `fluxiq/platform` exports, resolved by export line 1 above) and 1 in another worker's `commerce/server/resolve-route-ports.ts`. Not re-run after the renames; the fluxiq build (tsc) afterwards compiled the spending folder clean.
- No web term appears in `platform/commerce/spending`; the no-web-words check was not run as a separate script.

## Not verified
- No live run; no enforcement exists yet, so nothing refuses a call. Limits are not shown on any page.
- Usage figures were exercised only against scripted sources, not a real workspace's run summaries.

## Open questions or contradictions found
- Run cost is per run summary estimate; a build's own spend is only available all-time per Flow (`creationEstimatedCostUsd`), so a month view cannot split building by month.
- The brief's S4 `authorize` has no reservation id; I added one (needed for settling a hold).
