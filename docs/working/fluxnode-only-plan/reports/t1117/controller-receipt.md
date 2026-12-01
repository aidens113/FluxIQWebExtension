# t1117 controller-receipt

## Outcome

Done. `command-execution/tests/controller.test.ts` passes (12/12). The product was wrong and is fixed in the product. The assertion is unchanged.

## Cause

- **Introducing commit:** e5b289429, "Execute pure result data graphs on the canonical engine with complete sources" (t1110, worker action_batches, 2026-11-30).
- **What it changed:** in `engine/automation/node-execution/attempt.ts` (`dispatchAutomationStudioEffects`), the line `if (issued && (persist_failed || unhandled status)) throw executor.required_result_unhandled` used to run before `commandRun.consume`. The commit moved it below the consume and below the new `publishAutomationStudioSourceCaptured`, so the source-capture event would be published first.
- **Effect:** when a required (receipted) act's records fail to save, the receipt is now durably consumed in SQLite (`consumeForRun`) before the throw. A consumed receipt clears `available()` in `command-run/controller.ts`. So the ledger says the act's result was handled when its required rows were lost, and the run is no longer latched. The code even consumes and then throws an error named "result unhandled".
- **Was the new contract deliberate?** Partly. t1110 added `source-capture/tests/command-failure.test.ts`, whose first case asserted `consume` is called once on a storage failure. That was done so the failed capture event could still be published, because `publish.ts` said "called only after receipt/consumption". The doc it wrote (`result-data-graphs.md`) only asks that "a verified capture may remain available when ... typed storage fails". It does not ask for the receipt to be consumed. Consuming is not equally safe: it unlatches the run and hides lost records. **Verdict:** product regression. The rules behind it are data integrity and "fix the root cause".

## Fix

- **`packages/fluxiq/src/engine/automation/node-execution/attempt.ts`:** works out `unhandled` (a persist failure or an unhandled status on an issued command) before the consume. When `unhandled` is true, it skips the handling witness and `consume`. The prepared failed capture event, which keeps its verified read as the t1110 doc intends, is still published. Then it throws `executor.required_result_unhandled`. The receipt stays open and the run stays latched (`checkpoint()` rejects). Successful and failed-but-handled dispatches are unchanged: they consume, then publish.
- **`packages/fluxiq/src/engine/automation/source-capture/tests/command-failure.test.ts`:** the first case had asserted the regression. It now asserts `consume` is never called, both inside the collector and afterwards. The other assertions are kept: one failed event retained, its capture id, the private read still reachable, and nothing private in the trace or events. The test was renamed to "retains a failed typed-storage capture event without consuming the receipted command".
- **`packages/fluxiq/src/engine/automation/source-capture/publish.ts`:** docstring updated to say it may also be called for a receipted act left unconsumed because its records failed to save.
- **`docs/architecture/automation-studio/result-data-graphs.md`:** one sentence added stating this contract.

## Commands run and observed results

All run from `packages/fluxiq` in the t1117 Core worktree.

- **Before the fix:** `pnpm exec vitest run src/framework/automation-service/service/command-execution/tests/controller.test.ts -t "configured record persistence"` printed `Tests 1 failed | 11 skipped (12)` with "expected "consume" to not be called at all, but actually been called 1 times".
- **After the fix:** `pnpm exec vitest run src/framework/automation-service/service/command-execution/tests/controller.test.ts` printed `Test Files 1 passed (1)` and `Tests 12 passed (12)`.
- **Changed directories:** `pnpm exec vitest run src/engine/automation/source-capture src/engine/automation/node-execution src/engine/automation/tests/node-execution.test.ts` printed `Test Files 15 passed (15)` and `Tests 172 passed (172)`. This covers command-failure (2), dispatch (8) and identity (3), plus node-execution.test.ts (47), which includes its persist_failed cases.

## Not verified

- **Typecheck:** not run. Under the twice-a-day rule a full tsc is out, and the edit only adds a boolean `const` and a condition.
- **Structure audit:** not run.
- **Other suites:** the other suites that mention persist_failed (`datasets/tests/service-wiring`, `runtime-session/tests/ending`, `refuted-result/.../failed-step-store-read`) were not re-run. They do not go through an issued command run, so they never reach the changed branch, but I did not confirm that by running them.

## Open questions or contradictions found

- The t1110 test (`command-failure.test.ts`, case 1) directly contradicted `controller.test.ts`. I resolved it in favour of the latched receipt and changed the t1110 test to match. The lead may want to confirm this with whoever owns t1110.
