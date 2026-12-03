# Brief p1b-port (worker): finish p1's 16 ported files, then port the 11 program-level files

**Read first:** `_rules.md`, then `p1-port.md` (its Goal and Porting rules bind you). Worker p1 was cut off by a login expiry after writing all 16 files and the harness, with no report. The supervisor has since moved the harness to `service/fluxnode/tests/harness/fluxnode-harness.ts`, and `activity-control-hook.test.ts` and `person-humanness-run-session.test.ts` up into `framework/automation-service/tests/` (imports fixed). Core `tsc` was clean before that move.

**Part 1, the 16.** Read each ported file against its original (`git show 7e7466ed6^:packages/fluxiq/src/<old path>`) and confirm it keeps the behavioral claim. Several are much shorter: `datasets/service-wiring` 4 of 8 cases, `pinned-flows` 4 of 6, `person-humanness-run-session` 3 of 5, `repair-replay-chain` 57 of 387 lines. For every dropped case say what subject is gone, or name the existing test and line that covers it, or port it. Fix the 7 structure-audit violations in these files (statement packing: one statement per line; the `as never` in `tests/importer-record-capture.test.ts`: a typed stub). Run them all.

**Part 2, the next 11** (under `packages/fluxiq/src/`): `programs/_shared/tests/late-action-result-wiring.test.ts`; `programs/automation-studio/api/handlers/tests/{assistant/tests/run-control-assistant,cancel-runtime-session,dataset-evidence-routes,llm-permission,run-control,runs}.test.ts`; `programs/automation-studio/api/handlers/tests/trace/tests/run-control.test.ts`; `programs/automation-studio/api/tests/instruction-led-service.test.ts`; `programs/automation-studio/tests/conversation-parking.test.ts`; `tests/model-provider-disabled-run.test.ts`. A route that no longer exists is a dropped subject: say so, with the file that shows it.

**A red.** Leave no test red. A red that is a product defect goes in the report with its output, its cause and the source file and line; stop on that case (the supervisor decides). Never weaken an assertion.

**Owned (Core):** `service/fluxnode/tests/harness/**`, `service/fluxnode/tests/library-lane.ts` (additive only), the 16 files, the 11 files at their placement.

**Must not touch:** `_rules.md`'s list; any source file; worker p2's `framework/automation-service/tests/{service-adaptation,service-flows,session-recovery}/**`, `tests/run-session-humanness.test.ts`, `runtime/llm/**`. Worker p2 imports the harness at the same time: change it additively and keep existing signatures.

**Acceptance (quote each command and output):** `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql <every changed directory>` in `packages/fluxiq`, all pass; Core typecheck (8 GB), no error in your files; `node scripts/structure-audit.mjs`, no violation in your files; a table, one row per old file of all 27: new path, cases kept / dropped (why) / covered elsewhere (file:line), result.

**Report:** `docs/working/fluxnode-only-plan/reports/t1130/p1-port.md`.
