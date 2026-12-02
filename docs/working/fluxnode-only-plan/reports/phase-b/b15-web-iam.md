# B15: web IAM covers flows/export; the panel typechecks without the retired run session API (t1114 phase B)

## Outcome
Done for the brief's work. `pnpm --filter @fluxiq/web check` still exits 2, but only from two errors in another lane's `packages/fluxiq/src/runtime/llm/` (in flight); none is in a file I own.

## What changed and why
- New action `studio:ExportFluxNodeFlowById`, for `POST flows/export` (endpoint `flowExport`), permission `flows.write` (the by-name export's permission).
  - `apps/web/src/lib/app-route-iam/contracts.ts`: one new row, `fluxNode("POST", "flowExport", ...)`.
  - `platform/iam/catalog/app-route-actions.ts`: the catalog action, with variant `flowExport`.
  - `platform/iam/predefined/user-access.ts`: added to `OWN_FLUXNODE_RUNS`, so members get it on the workspace FRN like the by-name export. The service's export checks the home project.
  - `packages/contracts/src/iam/actions.generated.ts`, `read-only-actions.generated.ts`: regenerated with `FLUXIQ_REGENERATE_IAM_CATALOG=1` (never hand-edited). The generated diff against HEAD also contains other lanes' changes (retired endpoints removed, dataset-capture reads added). `assistant-tools.generated.json` was last written at 04:41, not by my run.
- Tests: `user-access.test.ts` RUN_ACTIONS and `fluxnode-member-runs.test.ts` `actionOf` include the new action and endpoint.
- `apps/web/.../capabilities/tests/core-contract-world.ts`: `service.startRuntimeSession` (retired) replaced by `AutomationStudioServiceTrialCollaboratorRegistry.of(service).openRunSession({..., runId: "run.contract"})`, the path Core's own tests use. The seed still gets a real run id; no assertion changed.
- `docs/fluxnodes/guides/authenticating.md`: row `POST flows/export` added to the permission table. The member-policy text ("every action above except Import") stays true.

## Commands run and observed results
- `FLUXIQ_REGENERATE_IAM_CATALOG=1 npx vitest run src/platform/iam/catalog` -> 3 files, 14 tests passed.
- `npx vitest run src/platform/iam src/tests/fluxnode-member-runs.test.ts --pool=forks --poolOptions.forks.singleFork` (packages/fluxiq) -> `Test Files 30 passed (30) / Tests 292 passed (292)`.
- `tsc --noEmit` in packages/contracts -> exit 0, no output.
- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc --noEmit -p tsconfig.json` in packages/fluxiq -> exit 0. (The first run without the flag died with a V8 out-of-memory crash.)
- `node scripts/structure-audit.mjs` -> `2 violation(s) across 2 rule(s)`, both in other lanes' files: `service/fluxnode/tests/` has 26 files, and `fluxnode/outputs/stored-rows.ts` imports `trial-ports/collaborator-registry.ts` directly. None on my paths.
- Web vitest via a scratch source-alias config (`.../scratchpad/b15-web-vitest.config.mjs`; the shared Core `dist` is stale, which the stock config refuses) on `src/lib/app-route-iam` and `src/features/automation-studio/conversation/capabilities/tests` -> `Test Files 7 passed (7) / Tests 118 passed (118)`. That includes `core-contract.test.ts` (50) and `contracts.test.ts`.
- `pnpm --filter @fluxiq/web check` -> exit 2. A direct `tsc --noEmit` in apps/web listed errors only in `packages/fluxiq/src/runtime/llm/evidence-loop.ts` and `runtime/llm/prior-nodes/admission.ts` (missing `deadline` / `deadlineExpired` / `candidate`). That is another lane's in-progress edit: the package's own tsc passed minutes earlier, then failed once they changed it. No error mentions `startRuntimeSession`, `core-contract-world.ts` or app-route-iam.

## Not verified
- A clean 0-error `web check`, which waits on the runtime/llm lane finishing.
- `fluxnode-member-runs.test.ts` does not call `flows/export` as a member over a real run. It proves only that IAM allows the action (via `actionOf`), not an end-to-end export.
- The policy editor and the simulator.

## Open questions or contradictions found
- Action name `studio:ExportFluxNodeFlowById` is my choice; rename if the lead prefers another.
- Members export by Flow id on the workspace FRN, as for by-name. The service must check the caller owns the home project. I did not check that.
