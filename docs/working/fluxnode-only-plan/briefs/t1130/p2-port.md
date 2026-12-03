# Brief p2-port (worker): port the other 15 unported Core tests, and restore the two lost guards

**Read first:** `_rules.md`, then `p1-port.md` (its Goal and Porting rules bind you; the harness is now `service/fluxnode/tests/harness/fluxnode-harness.ts` beside `library-lane.ts`). Examples already ported with it: `tests/refuted-result/tests/*.test.ts`, `service/datasets/tests/service-wiring.test.ts`. Core paths below are under `packages/fluxiq/src/framework/automation-service/` unless they start with `runtime/` (then `packages/fluxiq/src/runtime/`).

**Your 15 files:** `tests/run-session-humanness.test.ts`; `tests/service-adaptation/tests/{adaptive-retry-resume,context-history-reads,durable-patches,failed-start,llm-run-caller,modes,recovery-trace,run-consequence-permission,subflow}.test.ts`; `tests/service-flows/tests/{cancel-parked-run,canonical-persistence,representation,runs}.test.ts`; `tests/session-recovery/tests/service-wiring.test.ts`. Read each with `git show 7e7466ed6^:packages/fluxiq/src/<path>`.

**Two guards** (`reports/t1125/i-test-audit-b.md`, rows for `request-prefix.test.ts` and `service-wiring.test.ts`).
- `runtime/llm/evidence-loop/tests/request-prefix.test.ts` checked that every provider request of a build is a byte prefix of the next, through the real provider adapter. Write a new test that drives a FluxNode run through the real provider adapter (a stubbed transport, no network) and checks the same property.
- `runtime/llm/prior-nodes/tests/service-wiring.test.ts` checked the authoring loop's wiring with its real permission scope. Write a new test on the FluxNode path.
- If no FluxNode path reaches a guarded property (prove it: name the code that would reach it and show it is unreachable), remove the guard and the dead code it protects instead; list what you removed, and report any file you do not own.

**A red.** Leave no test red. A red that is a product defect goes in the report with its output, its cause and the source file and line; stop on that case (the supervisor decides). Never weaken an assertion.

**Owned (Core):** the 15 files at their placement; the two guard tests (and dead guard source under `runtime/llm/prior-nodes/**` only if removal is proven); a new local helper beside your tests.

**Must not touch:** `_rules.md`'s list; any other source file; `service/fluxnode/tests/**` (worker p1b owns the harness; import it, and if you need a move it lacks, write it in your own helper).

**Acceptance (quote each command and output):** `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql <every directory you added a test to>` in `packages/fluxiq`, all pass; Core typecheck (8 GB), no error in your files; `node scripts/structure-audit.mjs`, no violation in your files (one statement per line, no `as never`, no one-file test group); a table, one row per old file: new path, cases kept / dropped (why) / covered elsewhere (file:line), result.

**Report:** `docs/working/fluxnode-only-plan/reports/t1130/p2-port.md`.
