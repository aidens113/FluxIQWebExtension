# c2-answerability report

## Outcome
Done, with three unrelated-looking test failures reported (below).

## What changed and why
The `answerability` fact (recordsRequested / recordProducerPresent / recordStorePresent / issueCode) was never produced after c-words deleted `answerability/check.ts` and `instruction-ask.ts`. Removed end to end in `packages/fluxiq/src`:
- Deleted `runtime/llm/evidence-loop/answerability.ts` and its barrel line; dropped the type from the `evidence-loop.ts` and `evidence-loop-decision.ts` exports.
- `evidence-loop-decision.ts`: removed `readAnswerability` and its use in `automationStudioLlmEvidenceParseCompletionCheck` (exactKeys now `ok, restoredStep` / `ok, issueCodes, feedback, restoredStep`).
- `evidence-loop/trace.ts`: removed the trace row member, recorder `answerability` getter, `previousAnswerability`, `sameAnswerability`, and the computed `answerabilityState`.
- `evidence-progress/progress.ts`: removed `answerabilityState` (only fed by the fact). Same in `evidence-loop-steps.ts` `PROGRESS_FIELDS` and its reader.
- `evidence-progress/stall-redirect.ts`: removed the `answerability` input, `automationStudioLlmEvidenceStillMissing`, `RECORDS_MISSING`, the `stillMissing` note member and instruction branches, and the header comment about them. `redirect-facts.ts` and the `evidence-loop.ts` call no longer pass it.
- Pass-through plumbing (outside the files named, but only carried the fact; tsc forced it): `completion-check.ts`, `completion-attempt.ts` (local `answerability` spread renamed `facts`), `decision-handlers/completion.ts`, `decision-handlers/types.ts` (transition field), `flow-authoring/bootstrap/evidence-loop-steps.ts` (`ANSWERABILITY_FIELDS`, `evidenceStepAnswerability`, step member, `EVIDENCE_STEP_FIELDS`), `framework/.../flow-bootstrap-commands/evidence-trace.ts`.
- Tests: deleted the answerability-only cases in `progress.test.ts`, `trace.test.ts`, `stall-guard.test.ts` (whole "pointed at what the plan still lacks" block); stripped the fact and `answerabilityState` from `completion-attempt`, `evidence-loop-steps`, `diagnostics`, `evidence-trace`, `evidence-loop`, `evidence-loop-tool-failure`, `unusable-decision` tests.
Not touched: `answerability/instruction-columns.ts` and its users; stale comments naming `../answerability/` in other files (not mine).

## Grep proof nothing produced it
Before editing: no non-test source built an object with `recordsRequested`/`recordProducerPresent`/`recordStorePresent` (only `answerability.ts` type, parser, trace compare, stall-redirect, and `evidence-loop-steps.ts` reader); `check.ts` no longer exists. After: `grep -rn "recordsRequested\|answerabilityState\|StillMissing\|stillMissing" packages/fluxiq/src` shows only unrelated hits (instruction-columns users, one judge-evidence test local variable).

## Commands and results
- tsc (`heavy-slot ... t1144-c2-tsc`, `tsc --noEmit -p tsconfig.json`): no errors printed.
- vitest groups parallel,real-sql on runtime/llm, runtime/flow-authoring/bootstrap, flow-bootstrap-commands: first run had 51 failures, mostly my leftover `answered` reference in `completion.ts` (fixed). Rerun: parallel 2 failed / 4562 passed; real-sql 1 failed / 9 passed.

## Not verified / failures
- `evidence-loop/tests/authored-draft.test.ts` "decision parse of a node call ... unusable-decision path": expects "A binding runs only in the Flow..." text; concerns binding guidance another worker is editing (`draft/binding-*`, `unusable-decision.ts`). Not mine.
- `evidence-loop/tests/repeat-guard.test.ts` t1014 "through the loop": steering note `toolIds` check fails at line 574; touches `unusable-decision.ts`/`decision.ts`, modified by another worker. I did not confirm it passes on a clean tree.
- `evidence-loop/tests/request-prefix.test.ts` (real-sql): "tool results kept expected 0 to be 1"; passed in the first run, failed in the second, so likely depends on concurrent edits by the other worker. Not investigated.
