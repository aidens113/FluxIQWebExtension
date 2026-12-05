# g-declare-in-complete (t1144)

## Outcome
Done. A completion now carries the task's processing declaration, applied before the completion check. Both live defects are closed: an action-only exploration declares on its one completion, and a run in the wrap-up can finish undeclared.

## Design as built
- Schema (`runtime/llm/evidence-loop-decision.ts`): `buildAutomationStudioLlmEvidenceLoopDecisionSchema(..., processing?: "required" | "optional")`. The complete variant gains `processing {process: object|null, why}` (`COMPLETION_PROCESSING_SCHEMA`). It is in `required` when `"required"`, present but optional when `"optional"`, absent when undefined. The parser reads it (`exactKeys` plus object check) into `decision.processing`. A non-object `processing` makes the decision unreadable.
- Loop input `completionProcessing?: () => "required" | "optional"` (`loop-configuration.ts`), read each decision in `evidence-loop.ts`. `checkCompletion`'s context gains `processing`. It is threaded through `completion-attempt.ts` and `decision-handlers/completion.ts`; the observer, progress-trace and route-check wrappers already forward the context.
- Answer-first (`answer-first/result-processing/completion.ts`, new, exported from the barrel): `automationStudioAnswerFirstCompletionProcessing(run)` returns `"required"` while the task's declaration exists with `task.process === undefined`, otherwise `"optional"`. `automationStudioAnswerFirstApplyCompletionProcessing` applies the member with the same call the tool is answered with (`automationStudioAnswerFirstResultProcessingCall`): same validation, same trail entry, same amend path. If the tool would refuse it (`result_processing.invalid` or `.missing`), it returns a completion refusal carrying the tool's evidence plus "The processing in this completion was not set. <tool reason> Complete again with a corrected processing."
- `attempt/round.ts`: sets `completionProcessing`, and `checked(run, result, processing)` applies the declaration before `run.completion.check`. A valid declaration is therefore checked on that same completion. Refusals are not softened: `process: null` with a data output still gives `processing_data_required`.
- `core.set_result_processing` is kept for mid-run declaring or correcting.
- `harness/provider-result.ts`: the complete decision's allowed keys now include `processing`. Without this the harness refused every such reply and the round never reached the model.
- Words the model sees:
  - Schema member description: "How the task's result is processed, declared with this completion so no other call is needed. process: null when the task asks for acts only and no data; otherwise the whole data declaration over the source fields you captured (conditions, order, columns; {} when there are no extra criteria). why: ... Required until a declaration is held; once one is held, give it again only to correct it."
  - Explorer `explorer.role.completion` (guidance version `answer-first.5` to `answer-first.6`): "Your completion carries processing, how the result is processed: process null when the person asked for acts only and no data, otherwise the data declaration over the fields you captured, with why. It is required until one is held, and it is applied before the check."
  - The evidence decision instruction gains one sentence saying a completion carries the declaration and the tool stays for mid-run use.
  - `processing_declaration_missing` now says "Complete again with processing {process, why}: ..." (it no longer names the tool).
  - I did not touch the tool's own description: it is capped at 2,000 characters (`configuration-issue/issue.ts`), and an extra sentence there made every round fail with `invalid_configuration`. I found and reverted that.
- All words are generic: no web words, nothing mirroring a task (the schema test greps for page/site/browser/click/url).

## Tests
- `runtime/llm/tests/completion-processing.test.ts` (new): (c) the complete variant requires `processing` when "required", has it optional when "optional", and has none when undefined. It also checks the wording and that the parser reads the member.
- `framework/automation-service/service/fluxnode/tests/declare-in-complete.test.ts` (new, real-sql, lending-library lane):
  - (a) An action-only exploration is `achieved` on its single completion: 2 model decisions, no refusal shown.
  - (b) A purse of $0.004 puts decision 3 in the wrap-up (the test asserts the wrap-up text "no tool runs now" was shown). The completion with a declaration there is accepted.
  - (d) A declaration over rows that were never retained is refused with the tool's reason ("The processing in this completion was not set"). The corrected completion on the next decision is accepted.
- Mutation proof: I made `automationStudioAnswerFirstApplyCompletionProcessing` return early (a declaration is never applied) and ran the file. (a), (b) and (d) all failed (`g-run-mut2`: 3 failed). I then restored it (confirmed 0 `MUTATION` markers). An earlier version of (b) passed under mutation because it never reached the wrap-up; I rewrote it with the budget and the wrap-up assertion.
- Updated expectations:
  - `guidance.test.ts` version string to `answer-first.6+web-12`.
  - `system-prompt-pins.json` regenerated with `FLUXIQ_UPDATE_SYSTEM_PROMPT_PINS=1`, plus a history line in `system-prompt.test.ts`. Only `evidence_tool_decision` contains my sentence. Four other pins moved too (`flow_bootstrap_recordings`, `runtime_patch_proposal_explored`, `loop_verification`, `loop_verification_build_test`). The update rewrites every pin from the current source, so they reflect other uncommitted prose already in this tree, not my change. Please eyeball that diff.
  - `default-wording.test.ts` snapshots updated with `-u` after reading the diff: only my one added explorer sentence differed, in both snapshots.

## Files
New: `packages/fluxiq/src/framework/automation-service/service/answer-first/result-processing/completion.ts`, `.../fluxnode/tests/declare-in-complete.test.ts`, `packages/fluxiq/src/runtime/llm/tests/completion-processing.test.ts`.

Edited:
- `runtime/llm/evidence-loop-decision.ts`
- `runtime/llm/evidence-loop/decision.ts`
- `runtime/llm/evidence-loop/completion-attempt.ts`
- `runtime/llm/evidence-loop.ts`
- `runtime/llm/loop-configuration.ts`
- `runtime/llm/decision-handlers/completion.ts`
- `runtime/llm/harness/provider-result.ts`
- `runtime/llm/provider-task/preflight.ts` (accepts the processing variants when rebuilding the schema)
- `runtime/answer-first/guidance/guidance.ts`
- `.../guidance/tests/guidance.test.ts`
- `runtime/llm/deepseek/tests/system-prompt.test.ts`
- `runtime/llm/deepseek/tests/system-prompt-pins.json`
- `runtime/llm/provider-task/tests/__snapshots__` (the `default-wording` snapshots)
- `.../answer-first/attempt/round.ts`
- `.../answer-first/result-feed/stage.ts` (message)
- `.../answer-first/result-processing/index.ts`

No `packages/contracts` change, and none to baseline, versions, sdk, gateway, docs/fluxnodes or scripts.

## Commands and results (all through the heavy gate, in `packages/fluxiq`)
- `vitest-groups --groups=parallel,real-sql src/runtime/llm src/runtime/answer-first src/framework/automation-service/service/answer-first` (g-gate): 506 files passed, 1 failed (4,296 tests passed, 2 failed). The 2 failures were the `default-wording` snapshots, which I then updated and re-ran: 6/6 passed.
- `vitest-groups` on `declare-in-complete`, `processing.test.ts` (the existing action-only lane) and `completion-processing`: 7 lane tests and 3 schema tests passed. A final run of `declare-in-complete` with the new (b) passed 3/3.
- `system-prompt.test.ts` with the update flag: 45/45 passed.
- tsc `--noEmit -p tsconfig.json` (need-gb 9): the log has no error lines (0 `error TS`).

## Not verified
- No live or real-provider run; the `completionProcessing` schema member on Anthropic or DeepSeek wire formats (strict-fit grammar for `type: ["object","null"]` is the same form the tool already uses) was not exercised through those providers.
- The gate run (g-gate) preceded the `default-wording` snapshot update and the final test edits, so the broader directories were not re-run afterwards; the changed files were re-run individually as above.
- Dirs other than the three owned were not run.

## Open questions
- Other uncommitted prose in this tree changed four prompt pins (see above); the lead should confirm that is expected.
- The decision schema still describes `processing` as optional (not required) when the task is legacy (`processingDeclaration()` undefined). A model there may omit it, as before.
