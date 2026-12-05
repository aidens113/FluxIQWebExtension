# t1153 report: fixed offered tool list for `repeatPolicy: "after_mutation"`

## Outcome

Done. Tools declaring `repeatPolicy: "after_mutation"` now stay in the fixed offered tool list across every decision (including decision 1 and wrap-up) so Anthropic's prompt-cache tool prefix remains byte-identical across decisions, and the wait-until-mutation rule is enforced at call admission without running the tool or mutating the tool offer.

## What changed and why

1. **Fixed offered tool list and admission-side enforcement (`packages/fluxiq/src/runtime/llm/evidence-loop.ts`):**
   - Split `fixedOffered` (`tools.filter((tool) => runFlow.offered(tool))` with host-only `actionInputKey` and `batchable` metadata stripped) from `eligibleNow()` (which still filters by `automationStudioLlmEvidenceLookNeedsAttempt` and `observationEpochs`).
   - Passed `fixedOffered` to `automationStudioLlmEvidenceLoopWrapUp` so `offered` and `decisionSchema` stay fixed from decision 1 through wrap-up while `eligibleToolIds` gates call admission.
   - Added `admitted.reobservation` alongside `admitted.withheld` before `automationStudioLlmEvidenceAnswerCheck` so calling an `after_mutation` tool before any mutating act has run is always refused cleanly at call admission via `core.request_check` without running `executeTool` (even when the prior observation reported `stateDigests`) and without mutating the tool offer.
2. **Comments updated to match (`packages/fluxiq/src/runtime/llm/repeat-policy.ts`, `packages/fluxiq/src/runtime/llm/harness-options/option.ts`):**
   - Documented on `automationStudioLlmEvidenceLookNeedsAttempt` that `after_mutation` tools stay in the fixed offer and are gated at admission.
   - Updated the `option.ts` metadata-stripping comment reference from `eligibleNow` to `fixedOffered`.
3. **Architecture documentation (`docs/architecture/automation-studio/evidence-window.md`):**
   - Recorded in "What the prompt cache reads" that tools declaring `repeatPolicy: "after_mutation"` (such as Core's built-in `core.state_snapshot` or a domain's mutation-gated observation) stay in the fixed offered tool list from decision 1 to the last decision and are enforced at call admission via `core.request_check`.
   - Removed the obsolete caveat saying `after_mutation` tools were still omitted from the offer until an act ran.
4. **Unit tests added and updated:**
   - Added `packages/fluxiq/src/runtime/llm/tests/evidence-loop/tests/after-mutation-fixed-offer.test.ts` covering:
     - `after_mutation` tool with `initialObservation`: stays in the offered tool list and `decisionSchema` from decision 1 onwards, refuses calls before any mutating act (even with `stateDigests`) with `core.request_check` (`llm_evidence_loop.already_observed`, explaining no action has run since iteration 0), and runs after a mutating act;
     - `after_mutation` tool without `initialObservation` (`core.state_snapshot` shape): stays in the fixed offer across observe -> refused repeat -> act -> observe;
     - Anthropic wire prefix test via `createAutomationStudioAnthropicProvider` + `packAutomationStudioLlmContext`: verifies identical Anthropic `tools` list from decision 1 onwards and byte-identical prefixes before every cache marker across decisions 1 -> 2 -> 3.
   - Updated `packages/fluxiq/src/runtime/llm/tests/evidence-loop.test.ts`, `packages/fluxiq/src/runtime/llm/tests/repair-exploration-tools.test.ts`, and `packages/fluxiq/src/runtime/llm/tests/repeat-policy.test.ts` where they previously asserted `after_mutation` tools vanishing from the offered list before a mutation.

## Commands run and observed results

All Core commands ran in `C:/Users/osrs_/FluxStuff/fxwork/t1153/!FluxIQ` (vitest gated through `C:/Users/osrs_/MeritClaude/tools/heavy-slot.mjs`).

1. **Red check before fix:**
   - `node C:/Users/osrs_/MeritClaude/tools/heavy-slot.mjs run t1153-red --need-gb 3 -- node ../../scripts/vitest-groups.mjs --groups=parallel src/runtime/llm/tests/after-mutation-fixed-offer.test.ts` (in `packages/fluxiq`)
   - Observed: exited 1, `Test Files 1 failed (1)`, `Tests 3 failed (3)`:
     - `expected [ 'page.act', …(2) ] to include 'page.inspect'`
     - `decision 2: expected [ 'page.act', …(2) ] to deeply equal [ 'core.state_snapshot', …(3) ]`
     - `expected [ 'complete', 'page_act', …(3) ] to include 'page_inspect'`
2. **Typecheck changed (final):**
   - `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1153/!FluxIQ`
   - Observed: exited 0, `typecheck-changed: 7 file(s) in 1 project(s), 0 error(s), 15.0 s`.
3. **Structure audit (final):**
   - `node scripts/structure-audit.mjs` (in `C:/Users/osrs_/FluxStuff/fxwork/t1153/!FluxIQ`)
   - Observed: exited 0, `structure-audit: passed (477 warning(s), 1138 baselined).` (0 violations).
4. **Narrow vitest (`parallel,real-sql`, final, gated):**
   - `node C:/Users/osrs_/MeritClaude/tools/heavy-slot.mjs run t1153-verify --need-gb 3 -- node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/runtime/llm/tests src/runtime/llm/harness-options src/runtime/llm/evidence-loop src/runtime/llm/unknown-tool src/runtime/llm/anthropic/tests/environment-run-cache-prefix.test.ts` (in `packages/fluxiq`)
   - Observed: exited 0:
     - `parallel`: `Test Files 96 passed (96)`, `Tests 1119 passed (1119)` (including `after-mutation-fixed-offer.test.ts` 3/3, `evidence-loop.test.ts` 37/37, `repair-exploration-tools.test.ts` 4/4, `repeat-policy.test.ts` 12/12, `opening-look-offer.test.ts` 1/1, `evidence-loop-unknown-tool.test.ts` 5/5).
     - `real-sql`: `Test Files 2 passed (2)`, `Tests 2 passed (2)` (`request-prefix.test.ts` and `environment-run-cache-prefix.test.ts`).
     - `[vitest-groups] all groups passed: parallel, real-sql`.

## Not verified

- No full-repo vitest run or package build was executed (narrow checks only, per brief).
- No live model or browser run was executed (offline provider wire verification only, per brief).
- `decision-handlers/tests/**` was not run directly; `decision-handlers/tool-admission.ts` was untouched and its callers in `evidence-loop.ts` were covered by the 96 parallel + 2 real-sql test files above.

## Open questions or contradictions found

- None. Note: when an `after_mutation` tool with `initialObservation: { input: {} }` is re-invoked with the exact opening input `{}` before a mutation, `decision-handlers/tool-admission.ts` (outside owned paths) returns `llm_evidence_loop.already_answered` rather than `llm_evidence_loop.already_observed`, whereas any other input returns `llm_evidence_loop.already_observed`; both refuse at admission without running `executeTool` or changing the offer.

```text
Outcome: Done
Changed: packages/fluxiq/src/runtime/llm/evidence-loop.ts, packages/fluxiq/src/runtime/llm/repeat-policy.ts, packages/fluxiq/src/runtime/llm/harness-options/option.ts, docs/architecture/automation-studio/evidence-window.md, packages/fluxiq/src/runtime/llm/tests/evidence-loop.test.ts, packages/fluxiq/src/runtime/llm/tests/repair-exploration-tools.test.ts, packages/fluxiq/src/runtime/llm/tests/repeat-policy.test.ts, packages/fluxiq/src/runtime/llm/tests/evidence-loop/tests/after-mutation-fixed-offer.test.ts, C:/Users/osrs_/FluxStuff/fxwork/t1153/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/t1153-fixed-tool-offer.md
Validation: `typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1153/!FluxIQ` -> 7 file(s) in 1 project(s), 0 error(s), 15.0 s; `heavy-slot.mjs run t1153-verify --need-gb 3 -- node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/runtime/llm/tests src/runtime/llm/harness-options src/runtime/llm/evidence-loop src/runtime/llm/unknown-tool src/runtime/llm/anthropic/tests/environment-run-cache-prefix.test.ts` -> parallel 96 passed (1119 tests), real-sql 2 passed (2 tests), all groups passed; `node scripts/structure-audit.mjs` -> passed (0 violations, 477 warning(s), 1138 baselined)
Not verified: Full-repo vitest/build, live model/browser runs, and `decision-handlers/tests/**` directly
Report: C:/Users/osrs_/FluxStuff/fxwork/t1153/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/t1153-fixed-tool-offer.md
Notes: Fixed offered tool list (`fixedOffered`) keeps `after_mutation` tools offered from decision 1 through wrap-up while `eligibleToolIds` + `admitted.reobservation` enforce wait-until-mutation at admission (even when prior observations carry `stateDigests`). New test file failed 3/3 before the fix and passes 3/3 after.
```
