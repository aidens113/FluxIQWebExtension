# r2-f-act-only: a task that asks for no data completes without `core.set_result_processing`

Paths under `C/framework/automation-service/service/` unless said otherwise.

## Outcome
Done for the part the two allowed files can express safely: a FluxNode whose spec returns nothing (closed, empty `outputs`) and grants a lasting act is declared action-only before its first model call, and its kiosk run completes with no `set_result_processing` call. A FluxNode that declares **no** outputs (the plain `kioskSpec`, the chat, the toggle proof) is not covered: nothing known before the run proves it wants no data. The change that would cover it is in "Exact change needed elsewhere".

## What changed and why
- `fluxnode/run-context/attempt-request.ts`: with no `context.processing`, `taskProcessing: null` is sent when all of these hold:
  1. `spec.outputs` admits only `{}` (`type: "object"`, no properties, `additionalProperties: false`; in zod, `z.object({}).strict()`). Core's output mapper can then return no row.
  2. `spec.scope.acts` is not empty. With none, only a question is left.
  3. `automationStudioFlowBootstrapInstructionAsk(spec.goal).records` is false. The result feed reads the filled goal again, so rows an input value asks for still refuse N/A.
  4. The task is not words-keyed. A words-keyed task's memory is shared with the chat, which declares no outputs, and a kept `null` would be used for the chat's question too. A spec-keyed task's key holds the outputs (spec hash), so it cannot leak.
- `answer-first/result-processing/task.ts` needed no change: it already stores a declared `null`.
- Tests: `fluxnode/run-context/tests/attempt-request.test.ts` (each condition, both ways) and new `fluxnode/run-context/tests/act-only.test.ts` (real FluxNode runs on the kiosk).

**Why the other candidates are not proof.**
- Undeclared outputs: `outputs/shaped-outputs.ts` (`undeclared`) returns every row read as `records`, so leaving outputs out is a supported way to ask for rows.
- Words: the records reader is deliberately one-sided (`bootstrap/answerability/instruction-ask.ts` header: a missed ask "is simply not judged"). "Tell me every ticket the kiosk sells" and "List my loans" both read `records: false`.
- Act classes: permission, not intent. "Buy one and tell me the price" has both.
- Together they still pass a buy-then-report task as "no data", so I did not use them.

## Commands run and observed results
- Red, before the change: `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/framework/automation-service/service/fluxnode/run-context` -> `act-only.test.ts (8 tests | 4 failed)`. The acceptance run failed `expected "achieved", received "stopped"` (the model was asked past its script). Three "returns nothing" cases failed for want of the change; the fourth failure was my script (it tapped with no grant and waited for a person), since fixed.
- Green: `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/framework/automation-service/service/answer-first/result-processing src/framework/automation-service/service/fluxnode/run-context src/framework/automation-service/service/fluxnode/tests/processing` -> parallel `7 passed (7)`, `51 passed (51)`; real-sql `2 passed (2)`, `12 passed (12)`; `all groups passed: parallel, real-sql`. The acceptance case asserts: 4 decisions and 1 judge call; 2 replays with `calls: 0`.
- After that run I only raised `act-only.test.ts`'s own `testTimeout` from 300 s to 600 s (its longest case took 263 s on the overloaded machine). Not re-run.
- `node scripts/structure-audit.mjs` -> 9 violations, none in my files (`framework/environments/{data,host-runtime,offline,targets,views}/**`, other workers' edits in progress).
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit` -> exit 2 with 3 errors, none in my files: `contracts/src/environment-nodes/definition/trace/type.ts(3,38)` TS2307, `framework/environments/evidence/run-node/tests/row-targets.test.ts(90,52)` TS2322, `framework/environments/register/tests/host-runtime.test.ts(44,187)` TS2322 (other workers, in progress).

**Both directions, as tested.** Returns nothing: completes, judged, replays at 0 calls; a completion that did nothing is refused (`answer_first.nothing_to_judge`) even with the judge off; an answer in words with no act is refused by the judge's no and the run goes on to act. Still made to declare (`answer_first.processing_declaration_missing`, no judge call): no outputs, `outputs: {}`, `outputs: {type: "object"}`, nothing back with a goal asking for rows, nothing back with no act granted.

## Exact change needed elsewhere (undeclared outputs)
Only what the run did can settle it. While no read has answered, the only declaration Core accepts is `null` (`result-feed/stage.ts`, `amend` refuses a process with no captured schema), so the forced call carries no data information; its one value is to prompt the model to read. A confirming judge can hold that instead:
1. `result-feed/readiness.ts`, `result-feed/stage.ts` (the `processing_declaration_missing` line): mark that readiness `undeclared: true`, only when `requiresData` is false.
2. `answer-first/completion/check.ts`, at `readiness?.state === "missing-evidence"`: for `undeclared`, do not refuse when `!asks.records`, `!input.readsRan()`, `rows.totalRows === 0`, at least one act on the record is `landed`, and the judge is not `off`. Then go on, and require the judge's own yes even after a passing caller check. Otherwise refuse as today.
3. `answer-first/attempt/run-attempt.ts` with `result-feed/feed.ts`: on that accepted completion set the declaration to `task: null` (revision + 1) so it is kept and a replay asks nothing.

Two limits: a run that read anything still declares, and so does an already-done task whose act was skipped (no act landed), which is the toggle proof's imported-Flow phase. t1130 edits `answer-first/completion`, so this is a lane for it or after it. A spec field saying "returns nothing" would be the other way, in `K/fluxnode/spec` (t1131/lead).

## Not verified
- The web toggle proof (`alreadySavedReplay`): its spec declares no outputs, so this does not change it. Not run.
- `attempt-request.test.ts`'s new cases were not run before the change.
- A resumed or carried-on run was not exercised; it reads the kept declaration as any other.

## Open questions or contradictions found
1. **Type check with nothing to check.** With closed empty outputs and the judge `off`, an answer in words and no act passes the type check and ends `achieved`, "confirmed by type" (`fluxnode/events/check-bridge.ts`). True before this change too, but then one N/A call was needed first. Read from the code, not run. Fix: a type that admits only `{}` should not count as a confirmation in the check bridge.
2. `outputs: {type: "null"}` can never be achieved: the mapper treats it as a row-consuming scalar (`requiresDataOutput`) and shapes nothing. It should either mean "returns nothing" or be refused.
3. `z.object({})` without `.strict()` is an open object and is treated as "may want data" on purpose; developers need `.strict()` for this. No document says so yet.
