# t1099 core-emitters report

## Outcome
Partial. Every emitter in the brief is built and tested. Two existing answer-first tests fail and I could not attribute them (see Open questions). `vitest related` was not usable (it ran out of heap).

## What changed and why
Paths are under `!FluxIQ/packages/fluxiq/src`.
- `runtime/automation-activity/observer.ts`: the "Deciding the next step" start row now carries `thinking/next_step`; "Checking the proposed Flow" carries `thinking/plan_check`. The next row ends each (decision result row, failure row, verdict note).
- NEW `runtime/automation-activity/thinking-status.ts` (+ barrel export): `automationStudioWhileThinking({role,label,phase}, call)` announces a status-only thinking wait and ends it with `status: null` in a `finally`. It sits outside the listed paths because three owned files share it; the only other edit outside them is that barrel line.
- `runtime/adaptation/recovery/annotation/annotate.ts`: the diagnosis call runs under `thinking/diagnosis` and the patch call under `thinking/repair`. The rows after each call are unchanged. I hoisted `const { context } = input` because the closures lost the null narrowing.
- `runtime/result-verification/verify.ts`: the start row carries `thinking/result_check`; the verdict row ends it. Re-asks stay inside it.
- `runtime/result-verification/flow-less/judge.ts`: each judge call runs under `thinking/result_check` (status-only). It ends after every call, so a re-ask restarts it.
- NEW `engine/automation/pacing/announced-wait.ts` (+ barrel): `automationStudioAnnouncedWait(options, ms, {kind,label,text})`. It is silent under 400 ms, status-only before the wait, `status: null` after it, and carries `seconds`.
- `engine/automation/step-loop/arrival.ts`: the arrival pause is `humanness`; the pace-keeper wait is `site_pace` with text "spacing its steps on this site".
- NEW `engine/automation/step-loop/retry-wait.ts` (+ barrel), used by `failed-attempt.ts`: a retry wait is `site_pace` (text "the site asked FluxIQ to slow down", seconds = the wait) when the site asked, else `retrying` with a plain reason by rung. The status ends with the wait.
- `framework/.../answer-first/attempt/say.ts`: new `automationStudioAnswerFirstModelServiceWait`. It emits the "Waiting for the model service" note with `status: {kind:"model_service", seconds}`, takes the wait, and ends the status in a `finally`. `decide.ts` and `rounds.ts` use it. keep-going is untouched. It lives in `say.ts` because a new file would push `attempt/` past the 25-file limit.

Tests added, all passing: `runtime/automation-activity/tests/live-status.test.ts` (next_step, plan_check, helper); `runtime/adaptation/recovery/annotation/tests/live-status.test.ts` (diagnosis, repair); `runtime/result-verification/flow-less/tests/live-status.test.ts` (judge result_check); a result_check case in `runtime/result-verification/tests/check-card.test.ts`; `engine/automation/step-loop/tests/live-status.test.ts` (humanness incl. under-400 ms, site_pace, retrying, site-asked retry); model_service cases appended to `attempt/tests/person-wait.test.ts` (the tests dir was at the 25-file limit). Each asserts the status and that the wait is ended.

Design notes:
- The decision wait has no explicit `status: null` event. Its next event always ends it, and an extra event per decision would have disturbed many tests.
- A status-only event needs a phase. The engine events use the unit's last phase (the helper's default), so they say nothing before the unit's first event.
- The first retry backoff (250 ms) is under 400 ms and is not announced.

## Commands run and observed results
- `vitest run` (heavy slot) on the six new/changed live-status test files: passed.
- `vitest run` on `pacing`, `step-loop`, `automation-activity/tests`, `annotation`, `check-card`, `flow-less`, and `attempt` (108 files): 105 passed and 3 failed. `run-budget.test.ts` was a 15 s timeout that passed on re-run. The other two failures remain (below).
- Re-run after the `annotate.ts` fix: annotate, annotation live-status and person-wait, 37/37 passed.
- `vitest related` on the changed files: JS heap out of memory, so I ran the directory tests instead.
- `tsc --noEmit -p tsconfig.json` in `packages/fluxiq`: the only error left is `src/ui/activity-status/tests/pacer-status.test.ts(59,24)` TS2379, which belongs to core-display and is not mine. My first run had flagged `annotate.ts` (null narrowing); that is fixed.
- `pnpm structure:check`: "passed (586 warning(s), 895 baselined)". My first run flagged my new test and source files; I fixed them. The other workers' failures that showed then were gone by the final run.
- `node scripts/check/model-text.mjs` was not run (downstream tree).

## Not verified
- The model-text check.
- A live run (no browser).
- `engine/automation` tests outside `pacing` and `step-loop`.

## Open questions or contradictions found
- Two attempt tests fail: `attempt/tests/caller-seams.test.ts` "a raised budget is honoured" (got `stopped_by_person`, expected `achieved`) and `attempt/tests/keep.test.ts` "serves from its result's dataset..." ("The attempt never asked"). Neither exercises the model-service wait path. I did not run them against a clean `dev` checkout, so I could not tell whether they are pre-existing or caused by another worker's edits to `runtime/activity/{emit,bounded,limits,contracts}.ts`. Please check on `dev`.
- The brief's flow-less judge start is announced per call, not once per check.
