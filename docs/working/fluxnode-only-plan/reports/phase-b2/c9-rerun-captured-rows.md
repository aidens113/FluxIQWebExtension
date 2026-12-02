# c9: re-run row comparisons read the captured rows (t1114 phase B2)

## Outcome

Done for the owned paths. One open gap sits outside them (see last section).

## What changed and why

Since t1106 a read's complete rows are private (the capture on the result, selected rows under `outputs.records`) and never in evidence, so every Core row comparison that read the evidence compared nothing. All of them now read the whole result through one shared reader; the evidence path stays as the fallback for answers recorded before t1106.

Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ/packages/fluxiq/src/`:

- New `runtime/llm/kept-rows/kept-rows.ts` (+ `index.ts`): `automationStudioLlmKeptRows(execution, readRowsKey)`. Order: captured selected rows (`automationStudioDatasetCaptureData.of(execution)`, then `outputs.records`, else the capture's `records`), then `readRows.rows`, then `holder.member`. Also `automationStudioLlmEvidenceKeptRows(evidence, key)` (the fallback alone). Not added to the public `runtime/llm/index.ts`.
- `runtime/llm/node-tools/rerun-checked-rows.ts`: takes the execution, not the evidence; its private `keptRecords` is gone.
- `runtime/llm/evidence-loop.ts`: passes `execution` (line ~443); keeps a `callId -> execution` map and hands it to the read tests as `executionOf`.
- `runtime/llm/evidence-loop/framework-draft/read-tests.ts`: rows come from the shared reader via `executionOf`, else the call's evidence entry as a result with no capture; private `keptRows` gone.
- `runtime/llm/repeat-guard/loop-detection/row-digests.ts`: `automationStudioLlmLoopRowDigests(execution, key)` over the shared reader.
- `runtime/llm/decision-handlers/loop-check.ts`: digests are taken from `execution` (its `Pick` now includes `evidence` and `outputs`).
- Tests: `evidence-loop/tests/rerun/tests/rerun-place.test.ts` (3 new, captured rows), `evidence-loop/tests/framework-draft.test.ts` (1 new), `repeat-guard/loop-detection/tests/detector.test.ts` (existing digest calls now pass `{ evidence }`, 1 new for captured rows), new `kept-rows/tests/kept-rows.test.ts` (5). Old-recording fallback is covered by the existing evidence-path tests (first three tests of the R3-3 describe, the read-tests evidence cases) plus kept-rows tests.

Answer-first readers (`framework/automation-service/service/answer-first/**`), each checked, none edited:
- `rows/found-rows.ts` `automationStudioAnswerFirstReadRows`: already reads the capture first (`outputs.records`, else `data.records`), evidence only after. Correct as is.
- `rows/row-sink.ts`: uses `data?.records` first, then the above. Correct.
- `result-feed/read-of.ts`, `rows/read-evidence.ts`, `attempt/call-chain.ts`, `earlier-rounds/earlier-rounds.ts`, `result-feed/feed.ts`: use `readRowsKey` only for the read's address/place/looked-at value or to hide the key from earlier-round summaries, not to compare rows. No change needed.

## Commands run and observed results

- Before the fix, `npx vitest run src/runtime/llm/evidence-loop/tests/rerun/tests/rerun-place.test.ts` (new tests only failing): `FAIL ... a rerun of a read whose rows are captured privately > catches a rerun whose captured rows now keep every row the check named`: `expect(answered?.checkedRowsNow?.kept).toEqual(NAMED)` received `undefined`; `FAIL ... > names the row the captured rows still leave out`: `expected undefined to deeply equal [ 'Trevio T5' ]`. (Third failure was a bad assertion of mine, since fixed.)
- `npx vitest run src/runtime/llm src/framework/automation-service/service/answer-first` (packages/fluxiq), after the fix: `Test Files 502 passed (502)  Tests 4169 passed (4169)`.
- Structure audit then failed on `as never` in my four test files; replaced with `captureFixture(["{}"]).ref`. Re-ran those files: `Test Files 10 passed (10)  Tests 124 passed (124)` (kept-rows, framework-draft, rerun-place, loop-detection).
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` -> no output (no errors), run after the final edits.
- `node scripts/structure-audit.mjs` (Core root), after the final edits -> `structure-audit: passed (443 warning(s), 1325 baselined)`; it notes 17 baseline entries can be lowered (not touched, per brief).

## Not verified

- The full 502-file suite ran before the `as never` test-cast fix; only the four edited test files were re-run after it (all pass).
- No live or downstream (web domain) run; the capture is built by hand in tests with `automationStudioDatasetCaptureData.attach`.

## Open questions or contradictions found

- `runtime/answer-first/act-record/gate/read-answer.ts` (`automationStudioAttemptActAnswerRead`, not in my owned paths) reads a read's rows from evidence at `readRowsKey` and from `Object.values(result.outputs)`. `outputs.records` is non-enumerable, so a captured read's rows are missed there too (used by `call-chain.ts` `lookOf`, `act-gate.ts`). It should use the shared reader (`automationStudioLlmKeptRows`); flagging for the lead.
- A call stored in the new `executions` map holds its whole result for the loop's life; evidence entries were already retained, so growth is the captured rows only.
