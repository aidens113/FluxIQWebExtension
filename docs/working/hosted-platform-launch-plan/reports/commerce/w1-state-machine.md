# W1 state-machine: entitlement machine complete, durable holdings, seats

Worker: worker-heavy (w1-commerce). Core tree `C = C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQ`.

## Outcome

Partial. All four goals are written, with tests. The changed-files typecheck and the structure audit are
clean for every file I own. **No vitest run happened.** My ticket (`w1-commerce`) waited in the heavy gate
queue for more than 1.5 hours and never got a slot. The gate admits nothing while free physical memory is
under its 1 GB floor. The last samples showed 0.16 to 0.9 GB free, 25 tickets queued, no holders, 33 node
processes, and vmmem at 4 GB private. When I finished I withdrew the ticket by stopping its process, so no
process of mine is left running. For the same reason the fluxiq build and the web seats test did not run
either. Rerun with:
`node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run w1-commerce -- pnpm --filter fluxiq exec vitest run src/platform/commerce`,
then the build and the web seats vitest from the brief.

## What changed and why

Audit against the plan's "Billing And Entitlement State Machine" table. These were already in place:
none/checkout-pending/active/past-due (grace)/suspended/cancel-at-period-end/ended, webhooks as triggers that
fetch provider state, compare-and-set versions, dedupe by event id, forged-metadata refusal. I found and
closed these gaps:

1. **Operator security/abuse restriction (durable, audited).**
   - `model/types.ts`: `CommerceRestriction{,Request,Lift,Category}`. Each record holds who, why and when
     (`restrictedBy`, `reason`, `restrictedAtMs`) and the same for its `lift`. `CommerceLedger` gains
     `restrictAccount`, `liftRestriction` and `listRestrictions`. Records are never deleted, and they are
     idempotent by `restrictionId` (the operator's request id). A reused id with different content raises
     the new conflict `restriction-reused`.
   - New `model/restriction-in-force.ts`. New `model/validate/` (the three `validate-*` files moved there
     because the naming rule asked for it) adds `validateCommerceRestriction`.
   - `storage/sqlite-commerce-ledger.ts` implements them under the keys `restriction/<account>/<id>`.
   - `billing/derive-entitlement.ts`: a restriction in force outranks every subscription. The account reads
     `state: "restricted"` with `grants: []` and `restriction: { category, restrictedAtMs }` (the reason and
     operator stay in the ledger). Restrictions are part of the revision.
   - `CommerceBillingService` gains `restrictAccount`, `liftRestriction` and `listRestrictions`, all stamped
     with the service clock, so a restriction takes effect at once. `getEntitlement` reads the restrictions.
   - `runtime/cloud-admission-service.ts`: the ledger it reads is now
     `Pick<CommerceLedger, "listSubscriptions" | "listRestrictions">`. A new denial, `account-restricted`,
     refuses every commerce admission while a restriction is in force, including a start of a target the
     account already holds. Nothing that is running gets stopped: admission only gates new work.
2. **Periodic settlement of checkouts left open past `expiresAtMs`.**
   - The ledger keeps an `unsettled-checkout/<provider>/<id>` index. `recordCheckout` writes it, and
     complete/expire remove it. It is read through the new `CommerceLedger.listUnsettledCheckouts(providerId)`.
   - For each overdue checkout, `reconcileDue()` asks the provider through the existing `expireCheckout`.
     - When the provider says `expired`, the expiry is recorded (`checkoutsExpired`).
     - When it says `completed`, the checkout is listed in `checkoutsAwaitingCompletion`, because the port
       does not return the subscription id. See Open questions 1.
     - When the provider is down, the error goes in `checkoutsFailed`.
3. **Durable holdings** in new `holdings/`. `SQLiteCommerceHoldings implements CommerceHoldings`:
   - It is built from `{ rootDir, listHeld(accountId), now?, connections? }` and offers `claim`, `settle`,
     `listClaims` and `close`.
   - A claim is one `repository.transaction` (`begin immediate`): it reads the account's unsettled claims,
     then `listHeld`, and puts the claim before committing. `settle` deletes the claim under the same lock,
     so the hand-off from claim to engine record has no gap.
   - Claims live under `holding/<account>/<target>` in the commerce table, so they can share the ledger's
     root.
   - `listHeld` must read another file than `rootDir` (it runs inside the lock).
   - `storage/records.ts` gains `listIds` and `delete`. The storage barrel now exports `CommerceRecords` and
     `commerceRecordKey`, and `commerce/index.ts` exports only `SQLiteCommerceLedger` from storage, so the
     records helper does not become public API.
4. **Seats (S1).**
   - Core `seats/`: `ORGANISATION_CAPABILITY = "iam.organisation"` and
     `seatLimit(entitlement) = Σ quantity` of grants carrying that capability. A grant with no quantity
     counts 0, and a lapsed, ended or restricted account has no grants, so its limit is 0.
   - Web `apps/web/src/server/commerce/seats/`:
     - `seatAllowance(deps, accountId)` (pure, tested), `getSeatAllowance(accountId)` and
       `organisationEntitled(accountId)` (`limit > 0`), plus the types and a barrel.
     - `used` = the distinct people whose membership is not `removed` (active or suspended, since a
       suspended member can resume) in the account's organisation workspaces.
     - The platform store is loaded with `import()` to avoid the composition cycle that
       `platformWorkspaces` already avoids.
     - A server that bills nothing has a limit of 0, which matches today's default of `organisation: false`.
5. **Tests.**
   - `runtime/tests/shared-allowance.test.ts` ("two keys share one allowance"): two principals of one
     workspace on a real ledger plus durable holdings exhaust one account's counted grant, race for the last
     unit, and settle.
   - "forged account metadata refused" in `billing/tests/checkout-account.test.ts` is untouched.
   - New: `holdings/tests/sqlite-commerce-holdings.test.ts`. The race test uses two holdings on one file
     reached by two paths (a junction), so the in-process queue cannot serialize them and only SQLite's
     write lock does. It also covers restart and source outage.
   - New: `storage/tests/restrictions-and-unsettled.test.ts`, `billing/tests/restriction-and-reconcile.test.ts`
     (restriction lifecycle through the service and a restart; overdue checkouts expired, awaiting
     completion, and provider outage; out-of-order webhooks across a restart replayed as duplicates) and
     `seats/tests/seat-limit.test.ts`.
   - Updated: `derive-entitlement.test.ts`, `cloud-admission-service.test.ts`, `counted-admission.test.ts`
     and `commerce-billing-service.test.ts` (the report shape).

## Commands run and observed results

- `node .../heavy-slot.mjs run w1-commerce -- pnpm --filter fluxiq exec vitest run src/platform/commerce`:
  still waiting when I reported. The log held only `[heavy-slot] w1-commerce waiting: waiting for an earlier
  ticket`. `heavy-slot.mjs status` showed `physicalAvailableBytes` 158154752, no holders, and w1-commerce 6th
  of 25 in the queue.
- fluxiq build and `pnpm --filter @fluxiq/web exec vitest run src/server/commerce`: not run, for the same gate
  stall.
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C` →
  `136 file(s) in 3 project(s), 5 error(s)`. None of the errors is in a file I own:
  - `resolve-route-ports.ts` cannot find `composedCommerce`;
  - `usage/get-spending-port.ts` cannot find `SQLiteModelSpendAuthority`, `SQLiteSpendingLimitStore` and
    `SpendingStorage` in `fluxiq/platform`;
  - `spending/assert/scope.ts` cannot find `./types.ts`.
- `node scripts/structure-audit.mjs` in C → `structure-audit: 1 violation(s) across 1 rule(s)`: a bounds
  rule in `apps/web/src/server/commerce/usage/studio-usage-source.ts`, which is not mine. My own earlier
  violations are fixed (an `as never` cast, a `limit` name, and the `validate-` prefix).

## Not verified

- No test of mine has executed. Every new and changed test, including the SQLite race test through a
  junction on Windows, is unrun.
- The web seats test and its runtime resolution of `seatLimit` through the fluxiq build are also unrun. The
  typecheck resolved it.
- The other areas' callers below have not run against the changed admission ledger type.

## Open questions or contradictions found

1. **A missed checkout completion cannot be bound by reconciliation.** `PaymentProvider.expireCheckout`
   answers `"completed"` without the subscription id. This needs a port change in files I do not own
   (`billing/types.ts` is mine; `billing/fake/**`, `server/commerce/stripe/**` and `server/commerce/fake/**`
   are not). Change `PaymentCheckoutExpiry` to
   `{ outcome: "expired" } | { outcome: "completed"; subscriptionId: string }`:
   - in stripe, return `session.subscription` (its id) when `session.status === "complete"`;
   - the fakes record the subscription at `completeCheckout(checkoutId, subscriptionId)`;
   - `reconcileDue` then calls `ledger.completeCheckout` and `reconcile(subscriptionId)`.
   Until then such checkouts appear in `checkoutsAwaitingCompletion` on every pass.
2. **Callers I may not edit must add `listRestrictions` to the ledger they pass to `CloudAdmissionService`.**
   Without it they throw at run time.
   - `packages/fluxiq/src/platform/environments/runtime/tests/fixtures.ts:108`: add
     `listRestrictions: async () => []` beside `listSubscriptions`.
   - The web tests and the composition pass a real `SQLiteCommerceLedger`, so they need nothing.
3. **Replacement for `apps/web/src/server/environments/holdings/get-environment-holdings.ts`** (hosted-runs).
   Claims sit beside the ledger, in a different file from the environment store (`platform/environments`):
   ```ts
   import path from "node:path";
   import { SQLiteCommerceHoldings } from "fluxiq/platform";
   import { getEnvironmentStore } from "../environment-store";

   const state = globalThis as typeof globalThis & { __fluxiqEnvironmentHoldings?: Map<string, SQLiteCommerceHoldings> };
   const registry = state.__fluxiqEnvironmentHoldings ??= new Map<string, SQLiteCommerceHoldings>();

   /** Durable holdings of the dedicated environments under one FluxIQ root: claims in `<root>/platform/commerce`, counted with the environment store's records not being deleted. */
   export function getEnvironmentHoldings(platformRoot: string): SQLiteCommerceHoldings {
     const root = path.resolve(platformRoot);
     let holdings = registry.get(root);
     if (!holdings) {
       const store = getEnvironmentStore(root);
       holdings = new SQLiteCommerceHoldings({
         rootDir: path.join(root, "platform", "commerce"),
         listHeld: async (accountId) => (await store.listByAccount(accountId))
           .filter((record) => record.accountId === accountId && record.desired !== "deleted")
           .map((record) => record.environmentId)
       });
       registry.set(root, holdings);
     }
     return holdings;
   }
   ```
   Changes that go with it, all in the same unit:
   - delete `environment-holdings.ts` and drop `EnvironmentHoldings` from `holdings/index.ts`;
   - `holding-store.ts` takes `Pick<SQLiteCommerceHoldings, "settle">` and its `finally` becomes
     `await holdings.settle(intent.accountId, intent.environmentId);`, because settle is now async;
   - `close-environment-store.ts` types the registry as `Map<string, SQLiteCommerceHoldings>` and runs
     `await state.__fluxiqEnvironmentHoldings?.get(root)?.close()` before deleting it;
   - `environment-routes.test.ts:51` and `hosted-admission.test.ts:50` build
     `new SQLiteCommerceHoldings({ rootDir: <tmp>/commerce, listHeld: ... })` instead of
     `new EnvironmentHoldings(store)`.
4. **Orphaned claims.** A claim from a process that crashed between admission and `recordIntent` survives
   the restart, as the brief asks. Retrying the same environment id admits it and settles it. A different id
   stays blocked until an operator settles the claim (`listClaims` shows it, with `claimedAtMs`). Should the
   environment reconciler settle claims that have no intent? That decision belongs to hosted-runs or the lead.
5. **How a workspace maps to an account.** Only `PlatformWorkspaceRecord.ownerUserId` names a payer
   (`payerOf` and `hostedCloudAuthorizer` both use it).
   - Organisation workspaces have `ownerUserId: null`, and nothing creates one today. Seats therefore treat
     an account's organisation workspaces as `kind === "organisation" && ownerUserId === accountId`.
   - identity-enterprise must set `ownerUserId` to the paying account when it creates an organisation
     workspace, and update the store type comment. Once it does, `payerOf` and `hostedCloudAuthorizer` bill
     those workspaces as well.
   - `seatAllowance` scans `listWorkspaces()` on every call, which is O(all workspaces). A store index by
     owner (provisioning/store, not mine) would remove that cost.
6. **Line for identity-enterprise in provisioning.**
   - `PlatformProvisioningDeps.entitlements` becomes `{ organisation?: (accountId: string) => Promise<boolean> }`.
   - `ProvisioningContext.organisationEntitled` becomes `(accountId: string) => Promise<boolean>`, and
     `create-provisioning-context.ts:42` becomes
     `organisationEntitled: deps.entitlements?.organisation ?? (async () => false),`.
   - `add-member.ts:23` and `resolve-account-workspace.ts:24` become
     `if (!await context.organisationEntitled(workspace.ownerUserId ?? "")) throw ...`, after the workspace
     is read. A seat check (`used < limit` for a person not already counted) belongs beside it.
   - In web `server/provisioning-listener/platform-services.ts`, `createPlatformServices({...})` gains
     `entitlements: { organisation: async (accountId) => (await import("../commerce/seats")).organisationEntitled(accountId) },`.
7. **Composition lines for the commerce sub-supervisor.**
   - In `compose-commerce.ts`, after the `report.failed` loop:
     `for (const failure of report.checkoutsFailed) console.error(\`[commerce] settling checkout ${failure.checkoutId} failed: ${failure.error}\`);`
     and
     `for (const checkoutId of report.checkoutsAwaitingCompletion) console.warn(\`[commerce] checkout ${checkoutId} was paid but its completion has not arrived\`);`
   - Wire `getEnvironmentHoldings` as in item 3.
8. **Other workers' barrels.**
   - `commerce/index.ts` (mine) does not export `./spending/index.ts`, which is why
     `usage/get-spending-port.ts` fails to typecheck. I left it for W3 or the sub-supervisor to add, so two
     workers do not write the same line at once.
   - W3's `spending/*` imported `../storage/records.ts` directly. They can now import
     `CommerceRecords, commerceRecordKey` from `../storage/index.ts`.
9. **Docs not updated.** No architecture doc was in my owned paths. The commerce architecture
   documentation needs the restriction, the `account-restricted` denial, durable holdings and seats added.

Outcome: Partial
Changed: C/packages/fluxiq/src/platform/commerce/{index.ts, model/**, storage/**, billing/{types,index,commerce-billing-service,derive-entitlement}.ts, billing/tests/{commerce-billing-service,derive-entitlement,restriction-and-reconcile}.test.ts, runtime/{types,cloud-admission-service}.ts, runtime/tests/{cloud-admission-service,counted-admission,shared-allowance}.test.ts, holdings/** (new), seats/** (new)}; C/apps/web/src/server/commerce/seats/** (new)
Validation: `typecheck-changed.mjs --cwd C` -> 5 errors, none in my files; `structure-audit.mjs` -> 1 violation, not mine; heavy-gated Core vitest -> not run, still queued at report time (physical memory under the gate floor)
Not verified: every new and changed test (Core commerce and web seats); fluxiq build; the environments fixture with the new admission ledger type
Report: C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/commerce/w1-state-machine.md
Notes: The provider port must return the subscription id so a missed checkout completion can bind (item 1). environments/runtime/tests/fixtures.ts needs `listRestrictions` (item 2). The holdings replacement is in item 3.
