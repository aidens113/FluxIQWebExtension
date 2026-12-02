# Brief: a lasting act's done mark lost across a Core restart, under load

**Goal.** Core `packages/fluxiq/src/framework/automation-service/service/fluxnode/tests/act-scope.test.ts`, the case "lands on four runs with other inputs, each replay using the predecessor's saved Flow at no model call", failed once in a larger `real-sql` run with the machine loaded, and passed four times alone.

The failing line (about line 71): after `lane.restartCore()`, the reopened answer-first task memory has an `actsByScope` record whose `data.acts[0].doneInAchieved` is `undefined`, not `true`. So a lasting act's "done" mark was not durable across the restart.

If a later run trusts that record, it could make the act again. The user's rule is that a lasting act whose earlier attempt landed is never repeated. Find the cause and fix it at its root.

**Trees.** Core `C:/Users/osrs_/FluxStuff/fxwork/t1124/!FluxIQ`, branch `task/t1124-build-state`. It holds t1114, plus t1124's build-state changes, which add `domainBuildState.close()` to the service's `close()` and `startBuild`/`endBuild` around each build in `service.ts`. Decide first whether t1124 caused this, for example through the service's close order. Use `git diff dev -- packages/fluxiq/src/framework/automation-service/service.ts` and run the test on the same code with t1124's `service.ts` lines removed, in a scratch copy.

**Do:**
1. **Reproduce.** Run the test file many times while other `real-sql` files run (`FLUXIQ_TEST_GROUP=real-sql vitest run src/framework/automation-service/service`), or force the timing (delay the write in a scratch copy), until you can show the lost mark.
2. **Find the write.** Find where `doneInAchieved` is written to the task memory, and whether that write is awaited before the run reports achieved. Then check that `close()` (which `restartCore` calls) waits for every pending write. Look for fire-and-forget persistence, an unawaited promise, or a queue not drained on close.
3. **Fix the cause.** A run never reports a lasting act done before its mark is kept. `close()` drains or awaits every pending task-memory write. Write a test that fails on today's code without relying on load, using a controllable store or clock.
4. **Other durable marks.** Check the same pattern in the other durable marks a restart relies on: attempts, `startedFrom`, the best attempt.

**Owned:** the answer-first task memory module, wherever `doneInAchieved` is persisted, the service's `close()`, and the tests beside them. You may edit `service.ts`.

**Must not touch:** the domain build-state store, git, working docs except your report. Write files with the file tools only; never touch mtimes.

**Acceptance** (quote each command and its output):
- the new test, failing before your fix and passing after;
- `act-scope.test.ts` passing 10 times while `FLUXIQ_TEST_GROUP=real-sql vitest run src/framework/automation-service/service` runs beside it;
- `FLUXIQ_TEST_GROUP=real-sql` and `parallel` runs over `src/framework/automation-service/service` and `src/runtime/flow-authoring/domain-build-state`;
- `pnpm --filter fluxiq check`;
- `node scripts/structure-audit.mjs`.

**Report** to `docs/working/full-page-model-input-plan/reports/t1124-done-mark-durability.md` (downstream tree). End with the return contract.
