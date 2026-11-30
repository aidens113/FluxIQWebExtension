Status: Assigned 2026-11-30 by the lead (Claude) to one `worker`.
Goal: run t1110's remaining acceptance gates on its frozen sources and report exactly what each printed. Fix only a failure caused by t1110's own uncommitted files; report anything else.
Trees: downstream `C:/Users/osrs_/FluxStuff/fxwork/t1110/!FluxIQWebExtension`, Core `C:/Users/osrs_/FluxStuff/fxwork/t1110/!FluxIQ` (task/t1110-pure-result-graph).
Read first: this plan's `reports/phase5-canonical-execution.md` (sections from "Post-sync normal contracts refresh" to the end) and `briefs/phase5-canonical-execution-next.md` (what t1110 owns).
Owned for fixes: only the files `git -C <Core tree> status --short` lists today, and their direct tests. Must not touch: any other source, package versions, working documents (Current State, ledger, README), baselines, git state.
Gates, in order, from Core `packages/fluxiq` unless named:
1. Core root: `node scripts/build-cache/cli.mjs contracts:build fluxiq:build sdk:build client-gateway-websocket:build ui-components:build` -> each stamp and exit code.
2. `pnpm.cmd exec vitest run src/engine/automation/data-graph src/engine/automation/source-capture src/flows/executable/result-data-graph/tests src/engine/automation/node-execution/tests/execution-policy.test.ts src/engine/automation/node-execution/tests/result-path-outputs.test.ts src/engine/automation/tests/dataset-capture-source.test.ts src/engine/automation/tests/effect-check/tests/required-outcome.test.ts --maxWorkers 2 --minWorkers 1` -> expect 68/68.
3. Core `packages/contracts`: `pnpm.cmd exec vitest run src/record-sets/selection/tests src/record-sets/json/tests --maxWorkers 2 --minWorkers 1` -> expect 12/12.
4. Emitted public smoke: `node node_modules/.cache/t1110/public-smoke.mjs` (read it first; it must require complete undeclared text in private nested output, never a widened schema).
5. Core root: `pnpm.cmd --filter @fluxiq/contracts check` and `pnpm.cmd --filter fluxiq check`.
6. `node scripts/structure-audit.mjs` in the Core tree and in the downstream tree. A stale working-document index is the lead's to regenerate: report it, do not edit it.
No full suites, Lab, browser, panel, provider or paid runs. No commits.
Report: `reports/t1110-final-gates.md` in this plan (downstream t1110 tree), each gate's exact command, observed result and duration.
Return the contract: Outcome / Changed / Validation / Not verified / Report / Notes (at most three lines).
