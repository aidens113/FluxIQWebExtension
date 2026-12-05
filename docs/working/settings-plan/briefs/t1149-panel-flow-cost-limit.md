# Brief (worker): t1149, the panel offers no cost setting that does nothing

**Goal.** Since t1146 (2026-12-04) a run's money has one source, its purse: its budget (`FLUXNODE_DEFAULT_BUDGET_USD`,
$0.25 per task, the user's "THE NEW LIMIT IS $0.25 per task"), lowered only by a Flow limit a person chose and the Lab's
test ceiling. The panel's Flow settings still offer a per-call cost, `llmExecutionSettings.maxEstimatedCostUsd`
(`apps/web/src/features/automation-studio/settings/flow-settings-model.ts`: `llmMaxCostUsd`, lines ~393, ~418, ~561;
`FLOW_LLM_DIAGNOSIS_MAX_COST_USD`), validated by Core's
`packages/fluxiq/src/framework/automation-service/service/flow-settings-requests/llm-execution-settings.ts` (line ~42) and
stored on each Flow. t1146's report (`docs/working/settings-plan/reports/t1146-one-purse.md` in the downstream tree, line
152) says no code that holds money reads the stored value. A setting a person can change that changes nothing misleads
them. Prove that no run reads it, then remove it end to end. No backward compatibility (user, 2026-12-02): no reader is
kept for Flows that already store it; change the callers, tests and data shape in the same unit.

**First, prove it.** Trace the stored `llmExecutionSettings.maxEstimatedCostUsd` from a saved Flow to any run path
(start from `grep -rn "llmExecutionSettings" packages/fluxiq/src apps/web/src`). If anything that runs a model reads it
(for example `framework/automation-service/service/instruction-authority.ts` into `runtime/llm/harness/run.ts`), stop
and report the path with file and line. Do not remove it then. Apply the same proof to each other field of
`llmExecutionSettings` the form edits. Remove any field with no runtime reader the same way, and list each one in the
report. The harness's own per-request reservation (`runtime/llm/harness/**`, `provider-task/**`) is not this setting.
Leave it.

**Owned.** Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1149/!FluxIQ` (branch `task/t1149-panel-flow-cost-limit`):
`apps/web/src/features/automation-studio/settings/**`, the panel components that render those fields,
`packages/fluxiq/src/framework/automation-service/service/flow-settings-requests/**`,
`packages/fluxiq/src/framework/automation-service/service/flow-settings/**`, `packages/fluxiq/src/flows/authoring/model/flows.ts`
(a new Flow's stored defaults), and the tests beside each. Plus the Core docs that describe these settings (`docs/**`,
not `docs/fluxnodes/`). Downstream tree `.../fxwork/t1149/!FluxIQWebExtension`: only your report.
**Must not touch:** `packages/fluxiq/src/flows/authoring/model/run-cost-ceiling/**` (t1148; leave its exports even if the
panel stops importing them), `runtime/llm/**`, `runtime/answer-first/**`, `scripts/any-environment/**` (other teams),
`.structure-baseline.json`, versions (say which bumps are needed). If the fix needs one of these, stop and say which file
and why.

**Rules.** Root cause; one exported thing per file; tests in `tests/` beside their source; each removal has a test
showing the field is gone from the form, the save payload and a new Flow, and that the request check refuses it as
unknown, if the request schema is strict. No live model, no paid call, no browser; ports 4000, 3000, 4777 stay free. Do
not start the panel. Never commit, push or merge. No Fable.

**Checks.** `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd <Core tree>`, run directly (no
package `tsc`, no full build). Tests through `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run
t1149-<step> --need-gb 3 -- <command>` (wait however long it queues): in `packages/fluxiq`, `node ../../scripts/vitest-groups.mjs
--groups=parallel,real-sql <changed dirs>`; in `apps/web`, the settings tests you changed. If the web vitest refuses
because Core's library build is older than its source, build only `fluxiq` through `node scripts/build-cache/cli.mjs
fluxiq:build` (through the gate), once. Then `node scripts/structure-audit.mjs` in the Core tree.

**Report:** `docs/working/settings-plan/reports/t1149-panel-flow-cost-limit.md` in the downstream tree, each command and
its observed result. End with the return contract.
