# Brief W1 state-machine (worker-heavy): entitlement machine complete, durable holdings, seats
Core tree `C = C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQ`. Shared rules: `C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/briefs/common.md` (read first).
Team interfaces: `C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/commerce/interfaces.md` (S1, S5). Never commit or run mutating git.
Goal:
1. Audit `C/packages/fluxiq/src/platform/commerce/**` against the plan table "Billing And Entitlement State Machine"
   (in `C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan.md`, lines 304-323).
   Close the gaps. Known: `restricted` today comes only from a provider `paused`/trial; add a durable operator
   restriction (security/abuse) per account in the ledger, audited (who, why, when; lift too), that makes
   `getEntitlement` answer `restricted` and refuses new admission at once, never stopping running work.
   Prove: verified, duplicate and out-of-order webhooks reconcile against provider state; replay after restart;
   periodic reconciliation (`reconcileDue`) also settles checkouts left open past `expiresAtMs`.
2. Durable holdings: today `apps/web/src/server/environments/holdings/environment-holdings.ts` keeps pending claims
   in process memory and serializes per process. Build `C/packages/fluxiq/src/platform/commerce/holdings/` : a SQLite
   implementation of `CommerceHoldings` (`runtime/types.ts`) plus `settle(accountId, targetId)`, constructed with a
   `listHeld(accountId): Promise<string[]>` source and a root dir; claim is atomic across processes (one write
   transaction, `BEGIN IMMEDIATE`, re-reading the source inside it). Test: two ledgers on one file racing for the
   last slot admit exactly one; restart keeps unsettled claims. Do NOT edit `server/environments/**` (hosted-runs
   owns it): write in your report the exact replacement for `get-environment-holdings.ts`.
3. Seats (S1): pure Core helper `seatLimit(entitlement)` in `platform/commerce/seats/`; web
   `C/apps/web/src/server/commerce/seats/` with `getSeatAllowance` and `organisationEntitled`. Count members
   read-only through the provisioning store (`listMembershipsOfWorkspace`; find how workspaces map to accounts);
   do not edit provisioning. Report the exact line identity-enterprise needs where
   `createProvisioningContext` gets `entitlements.organisation` (today a static boolean, never wired) so it asks
   `organisationEntitled(accountId)` per call.
4. Tests for "two keys share one allowance" (two principals of one workspace count against one account's grant)
   and "forged account metadata refused" (exists: keep it passing).
Owns: `C/packages/fluxiq/src/platform/commerce/{model,billing,runtime,storage,holdings,seats}/**` (holdings, seats
new), `commerce/index.ts` barrel, `C/apps/web/src/server/commerce/seats/**` (new).
Must not touch: `platform/commerce/{invoices,metering,spending}/**` and `billing/fake/**` (W2, W3); `apps/web/src/server/commerce/*.ts`
top-level files, `stripe/**`, `fake/**`; `platform/iam/**`; provisioning; `server/environments/**`.
Checks (all yours to run, results quoted in report):
- `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run w1-commerce -- pnpm --filter fluxiq exec vitest run src/platform/commerce`
- web: same gate, `pnpm --filter @fluxiq/web exec vitest run src/server/commerce` (needs the fluxiq build first:
  `pnpm --filter fluxiq build` through the gate; it uses the build cache).
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C`; `node scripts/structure-audit.mjs` in C.
Report: `C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/commerce/w1-state-machine.md`, ending with the return contract from common.md.
