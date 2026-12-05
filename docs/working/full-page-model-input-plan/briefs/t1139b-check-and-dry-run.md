# Brief (worker): t1139 round 2, check the real-site Lab attempt and prove it with a dry run

**Goal.** t1139's code is written but never checked (report:
`docs/working/full-page-model-input-plan/reports/t1139-real-site-lab.md`, read it first). Make it
compile, pass its tests and the audit, and run its dry run, fixing what fails at the cause. Tree:
`C:/Users/osrs_/FluxStuff/fxwork/t1139-real-site-lab` (downstream only; it builds against the shared
Core beside it, which is on Core's current `dev`). The lead committed the work (62ac34c64) and merged
`dev` (56 commits) into it; run `pnpm install` first if the lockfile moved.

**Steps, in order, each through the heavy gate:**
1. Runner typecheck (`packages/test-runner`); fix every error.
2. The runner tests beside the changed code (`attempt-lane/tests/attempt-series.test.ts`,
   `tests/network-guard.test.ts`, `tests/commands.test.ts`, the real-site-task and review tests) and
   `node --test "scripts/lab/**/tests/*.test.mjs"`.
3. `node scripts/structure-audit.mjs`. Do not edit `.structure-baseline.json`; report what it needs.
4. `pnpm lab real-attempt --task-file packages/test-runner/real-site-tasks/eldorado-osrs-mining.json
   --live-llm --llm-model claude-sonnet-5-5 --dry-run`. A dry run calls no model and opens no browser;
   if it would, stop and report.
5. Answer the report's open questions where the code decides them: whether the attempt still starts
   the idle fixture it does not need, and whether the guard should also refuse a public name that
   resolves to a private address (decide at the root; say what you chose).

**Owned:** `packages/test-runner/**`, `scripts/lab/**`, `docs/architecture/testing-facility.md`, your
report. **Must not touch:** anything in Core, `domain/`, `apps/extension/` (other teams' trees merge
there), `.structure-baseline.json`, versions.

**Rules.** Root cause, never a cap, wait, retry count or special case; no backward compatibility.
**Never start a live run**: no `--live-llm` without `--dry-run`, no model call, no paid provider, no
visible browser. Ports 4000, 3000 and 4777 stay free. Never commit, push or merge. No Fable.

**Heavy steps**, one at a time, each through `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs
run <label> --need-gb <n> -- <command>`; keep each step's whole output.

**Report:** rewrite the t1139 report to the present state, with each step's command and observed
result. End with the return contract.
