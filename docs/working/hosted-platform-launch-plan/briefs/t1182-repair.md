# Brief: t1182-repair (worker-heavy; 2026-12-07)

Goal: make every test in t1182's five Core directories pass, by fixing each failure at its cause. Core dev
(3c1682a58) already fails 35 tests in 18 files there, broken by the 2026-12-06 "live chrome fixes" waves
2 to 9 (t1167 to t1180): each wave ran only hand-picked test files, so consumer tests in the same
directories broke unseen. t1182 (wave 10, `dfe1d0b79`, unverified checkpoint) adds 2 more:
`attempt-store/tests/store.test.ts` ("t1131 finding 16 ...") and `tests/later-attempt.test.ts` ("where it
breaks at a step ...").

Tree: `C:/Users/osrs_/FluxStuff/fxwork/t1182/!FluxIQ`, branch `task/t1182-wave10-core-fixes` (holds dev).
Failing lists: `C:/Users/osrs_/AppData/Local/Temp/claude/s/151142623022/scratchpad/t1182-dirs.fails` (this
branch) and `.../scratchpad/t1182-baseline-dev.fails` (dev); full logs under
`packages/fluxiq/test-results/vitest-groups/` in this tree and in `C:/Users/osrs_/FluxStuff/!FluxIQ`.

For each failing test decide, from the commit that changed its behaviour (`git log -p` over waves 2-10),
whether the code regressed or the test asserts a behaviour a later user rule replaced. The rules are in
the extension's `AGENTS.md` ("Automated Testing Facility Boundary"); the ones most likely to matter:
- no look action (2026-11-28);
- a task ends only with its result or its budget (2026-11-03);
- loop detection steers, and no arbitrary count ends a round (2026-11-24);
- no model ladder (2026-11-20);
- the judge sees the whole run, then the final data.
Fix code that regressed. Update a test only where a user rule replaced what it asserts, and quote the
rule. Never weaken an assertion so a wrong behaviour passes, and never skip a test or cap a count.

Owns: `packages/fluxiq/src/framework/automation-service/service/answer-first/**`,
`src/framework/environments/evidence/**`, `src/runtime/llm/**`, `src/runtime/result-verification/**`,
`src/runtime/environment-nodes/**` and `src/engine/automation/**` in `packages/fluxiq`. If the cause lives
elsewhere, say where and stop. Must not touch: `platform/**`, `apps/**`, `packages/{contracts,sdk,cloud}`,
`deploy/**`. No paid or live run. No commits (the lead commits).

Checks, every vitest through the gate:
`node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1182-repair -- <cmd>`.
Iterate on single files: `pnpm --filter fluxiq exec vitest run <file>`. Then:
1. The five directories (this is the acceptance check): `pnpm --filter fluxiq exec node
   ../../scripts/vitest-groups.mjs --groups=parallel,real-sql
   src/framework/automation-service/service/answer-first src/runtime/environment-nodes/identity
   src/runtime/llm/repeat-guard src/runtime/result-verification/flow-less src/framework/environments/evidence`.
2. `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd .`.
3. `node scripts/structure-audit.mjs`.
No package typecheck or full suite.

Report: `docs/working/language-driven-flow-loop-plan/reports/t1182-wave10-core-fixes.md` in this tree.
Give a table: test, breaking commit, cause, and fix or test update with the rule quoted. Add the commands
with their observed output, then what was not verified. End with the return contract.
