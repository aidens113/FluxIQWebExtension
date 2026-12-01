# Brief: Core storage cost and the tests that fail only under load

**Goal.** Two root causes left by t1117's sweep, both in Core. Fix each one where it starts; do not raise a timeout or narrow a test.

1. **Readback reopens storage on every page.** Reading a capture back (`framework/persistence/automation/project/dataset-capture-readback/`, batched by t1117) reopens the project database for every page and writes `automation_schema_state` each time. Reading 10,002 records therefore pays an open and a write per page. A read must open the store once for the readback (or reuse the open one) and write nothing. Find where the per-page open and the schema-state write come from, change that, and measure `service/datasets/capture-readback/tests/readback.test.ts` ("reaches all 10002 source records") before and after on this machine.
2. **Tests that fail only in the full parallel run.**
   - A `browser-export` test takes about 1.5 s alone but timed out at 15 s in the sweep.
   - apps/web `environment-routes` and `web-workspaces` hit a locked SQLite file under full parallel load, but pass alone.

   Find out why each one degrades: a shared file or database path between test files, a missing close, real lock contention in the product, or a worker starved by something the test itself spawns. Fix that cause, in the test's own setup when tests share state, or in the product when the product holds the lock too long. Prove it by running each affected file in parallel with its neighbours (for example, its whole directory at the default worker count) several times, all passing.

**Trees.** Core `C:/Users/osrs_/FluxStuff/fxwork/t1121/!FluxIQ`; downstream `C:/Users/osrs_/FluxStuff/fxwork/t1121/!FluxIQWebExtension` (reports only); branch `task/t1121-core-storage` in both.

**Owned (Core):**
- `packages/fluxiq/src/framework/persistence/automation/project/**`, except `index.ts` (t1114 edits it);
- the `browser-export` test and its subject;
- `apps/web/src/lib/workspaces/**/tests/**`;
- apps/web environment route tests;
- whatever store opener the cause leads to, once you have named it in the report.

**Must not touch:**
- **t1114:** `runtime/conversations/**`, `framework/automation-service/service/fluxnode/**`, `server/fluxnode-api/**`, `programs/**`, `ui-components/src/chat/**`, `apps/web/src/lib/workspaces/create-tenant.ts`, `framework/persistence/automation/project/index.ts`, `.../candidate-verification/**`.
- **t1119:** `client-gateway/**`, `packages/client-gateway-websocket/**`, `packages/contracts/src/client-gateway/**`.
- **Also:** versions, baselines, working docs except reports, git.

**Acceptance** (quote each command and its output):
- the readback timing before and after;
- each load-only file passing several times in parallel with its directory;
- the tests in every changed directory;
- `pnpm --filter fluxiq check` (and `--filter @fluxiq/web check` if web changed);
- `node scripts/structure-audit.mjs`.

**Tier.** worker-heavy: the cause is unknown.

**Report** to `docs/working/fluxnode-only-plan/reports/t1121-core-storage.md` in the downstream tree. End with the return contract.
