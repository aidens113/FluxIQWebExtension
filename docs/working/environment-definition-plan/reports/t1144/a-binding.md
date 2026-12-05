# t1144 a-binding report

## Outcome
Partial. WD-1 and WE-4 fixed at their roots with tests. WD-3 and WD-4 NOT fixed: no provenance exists to bind from, and every fix I could build from existing data is a guess of the kind the brief forbids. Design needed (below).

## WD-1 (fixed)
Root cause: `flow-run/input-bound-steps.ts` `boundValue` walked into a node parameter's saved identity record (`{attributes:{...}}`, Core-written, `environmentSavedNode`) and rewrote any shown attribute equal to an input ("heat" in `choices`/`value`), so `plan-parameters.ts` could no longer match the target (`environment.target_unsaved`).
Fix: `boundValue` returns an identity record untouched (`environmentSavedNode(value) !== undefined`). A typed text beside it is still bound.
Test: `flow-run/tests/input-bound-steps.test.ts` "never rewrites a node parameter's saved identity record...". Mutation: removing the check fails it.

## WE-4 (fixed)
Root cause: `engine/automation/node-execution/recorded-effect.ts` judged `core.step.effect_not_seen` against a recorded effect captured with the value the Flow was learned with, even when the run's binding resolved to another value.
Fix: new `node-execution/bound-values-differ.ts` (`automationStudioBoundValuesDiffer(authored, resolved)`: a `$state` binding with a fallback whose resolved value is not deep-equal to the fallback). `attempt.ts` computes it once from `authoredParameters`/`resolvedParameters.values` and threads it through `finishAttempt` (4 call sites) to `automationStudioAttemptWithRecordedEffect`, which returns the attempt as its act answered. Bindings without a fallback (row, step output) say nothing and behave as before; a run with the learned value is still held to the effect.
Tests: `node-execution/tests/recorded-effect.test.ts`, new describe: learned value (and no input) still fails not_seen; another value ("Leeds") succeeds, host not asked. Mutation: removing the early return fails the second test.

## WD-3 and WD-4 (not fixed): what I found
- A step in the draft keeps no provenance for a literal: `step.ts` has `input`, `ranWith`, `words`, none say where a value came from. Earlier steps' answers are not kept on steps either (only read rows in the result ledger; judge trail is screened and truncated).
- The model never sees input names (it sees the goal with values filled by `fillFluxNodeGoal`), so it cannot write `$input`; run-now calls refuse any binding (`evidence-loop-decision.ts` `readNodeCall`). The equality pass is therefore the only thing that ever binds an input, and it cannot tell "the person's 45" from "a 45 the model read off a node" (WD-3: both are 45 and both are in the view text). Any rule from the data at hand (value shown in view, key name equals input name, earlier row field equals it) is itself equality by chance, or leaves the person's real input unbound.
- WD-4: `$step` exists (`binding-forms.ts`, `bind` amendment) but resolves only a record output's field, never a list index, and live exploration keeps no step outputs (only the build's test does, `automationStudioFlowDraftStepOutputsState`). A copied value from a lookup's rows can only be general through a repeat with `$row`, which the model must write. Detect-and-refuse in assembly would loop forever when a literal legitimately equals a row field (no way for the model to confirm).
Needed (supervisor decision, crosses runtime/llm and environment host): (1) capture provenance at the live call: the host says which parameter values appear in the view the model was shown, and a live store of each step's answer so a later literal equal to a field of it is marked `from: {step, field}`; (2) tell the model its input names and let a run-now call carry `$input`/`$step` (resolved to the test value or the live answer before the call, kept as the binding on the step); (3) then the equality pass only binds a literal with no other source, and marks ambiguous ones for the model's `bind`.

## Files changed
- packages/fluxiq/src/framework/automation-service/service/answer-first/flow-run/input-bound-steps.ts (+ tests/input-bound-steps.test.ts)
- packages/fluxiq/src/engine/automation/node-execution/recorded-effect.ts, tests/recorded-effect.test.ts
- unowned, listed: engine/automation/node-execution/attempt.ts (thread the flag), node-execution/index.ts (barrel), new node-execution/bound-values-differ.ts
- imports `environmentSavedNode` from framework/environments/targets into the answer-first service (new import direction; the structure audit was not run).

## Commands
- vitest-groups parallel,real-sql on node-execution + flow-run dirs: 1 failure (my assertion on `asked` length, fixed), then recorded-effect.test.ts 8/8 pass; earlier run showed flow-run 16 files/101 tests pass.
- Mutation run (both fixes removed): 2 failed, 19 passed (exactly the two new tests).
- tsc --noEmit: one error, not mine: `service/fluxnode/run-context/attempt-request.ts(28,70) automationStudioFlowBootstrapInstructionAsk` missing from bootstrap barrel (another worker's in-flight change).

## Not verified
Harness runs; structure audit; full node-execution/flow-run suites after the final edit (only recorded-effect.test.ts and input-bound-steps.test.ts re-run).
