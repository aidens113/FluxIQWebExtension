# t1142 final check: recorded lost answers in the offline state engine and situation verification

## Outcome

Partial (all owned tasks, unit tests, Core builds, `typecheck-changed`, structure audits, `engine-restart-during-run`, and Run 1 of `lost-answer-not-twice` passed with 0 failures on our causes; `lost-answer-not-twice` exited 1 solely on Run 5 (`13 passed, 1 failed, 0 pending`) due to a pre-existing unowned issue in `scripts/any-environment/worlds/orders/tasks.mjs` during exploration repair, and full `@fluxiq-web-extension/domain` `domain:check` failed only on 8 pre-existing `@fluxiq/contracts` resolution errors because `domain/node_modules/@fluxiq/contracts` is not linked in the `t1142` WebExt worktree).

## What changed and why

Worktrees: `C:/Users/osrs_/FluxStuff/fxwork/t1142/!FluxIQ` (Core) and `C:/Users/osrs_/FluxStuff/fxwork/t1142/!FluxIQWebExtension` (WebExt).

1. **Shared lost-answer predicate (`client-gateway`)**
   - `packages/fluxiq/src/client-gateway/service/action-result-reading.ts`: Extracted `clientGatewayActionResultIsLost(input)` matching `readClientGatewayActionResult` (`interrupted` status or `payload.status === "interrupted"`, `unknown`, or `timed_out`, when `status` is neither `person_needed` nor `succeeded`) and re-exported it from `packages/fluxiq/src/client-gateway/index.ts` via `./service/index.ts`.

2. **Offline state-engine answer reading contract and environment/WebExt implementations**
   - `packages/fluxiq/src/client-gateway/trace-state/types.ts`: Added required `readonly lost: boolean` to `ClientGatewayTraceStateAnswerReading` (keeping `timedOut` for Rule 7 read timeouts).
   - `packages/fluxiq/src/framework/environments/offline/trace-state/answer-reading.ts`: `environmentAnswerReading` computes `lost = clientGatewayActionResultIsLost(answer)`, forces `outcome: "failed"` whenever `lost` holds, and returns `lost` (`UNREAD` sets `lost: false`).
   - `!FluxIQWebExtension/domain/src/runtime/offline-reads/state-domain/answer-reading.ts`: `webTraceStateReadAnswer` computes `lost = clientGatewayActionResultIsLost(answer)`, treats `lost` as `"failed"`, preserves `timedOut` (including `web.action.timeout` failures where `lost` is `false`), and returns `lost`.
   - Updated all `ClientGatewayTraceStateAnswerReading` test fixtures in `client-gateway/trace-state/tests/fake-domain.ts`, `answer-first/offline-engine/tests/offline-fixture.ts`, `offline-trial/state/tests/run.test.ts`, and `offline-trial/state/tests/secret-inputs.test.ts`.

3. **Walker gap `act_answer_lost` and trial/offline-engine coverage stopping**
   - `packages/fluxiq/src/client-gateway/trace-state/gap-codes.ts`: Added `"act_answer_lost"` (domain-neutral description, no web words).
   - `packages/fluxiq/src/client-gateway/trace-state/walker.ts`: Documented Rule 9 and updated `answerGap` so `entry.kind === "act" && entry.reading.lost` returns `"act_answer_lost"` before the `waitMs` timing checks (stopping coverage via `this.leave("act_answer_lost", ...)` instead of returning `act_recorded_failure` or `wait_*` gaps; later succeeded retries in the same recording still answer via `entry.reading.outcome === "succeeded"`).
   - `packages/fluxiq/src/flows/authoring/model/offline-trial/vocabulary.ts` & `packages/fluxiq/src/framework/automation-service/service/offline-trial/tests/gap-vocabulary.test.ts`: Added `"act_answer_lost"` to `AUTOMATION_STUDIO_TRIAL_EVIDENCE_REASON_CODES` and `STATE_RULE_ONLY`.
   - `packages/fluxiq/src/framework/automation-service/service/offline-trial/state/covered-gaps.ts` & `evidence-result.ts`: `automationStudioStateTrialCoveredGaps` now stops coverage on both `"client_view_not_recorded"` and `"act_answer_lost"`.
   - `packages/fluxiq/src/framework/automation-service/service/answer-first/offline-engine/recording-result.ts`: Generalized `uncoveredWords` (`client_view_not_recorded` message preserved; `act_answer_lost` reads `"the client lost its answer to this step when it ran in this recording, so the recording does not hold whether it took effect"`), used for both step status `not_covered` and recording summary `not_covered`.

4. **`flow-recordings/carried-on.ts`**
   - `packages/fluxiq/src/framework/automation-service/service/flow-recordings/carried-on.ts`: `unansweredActs` now checks `domain.readAnswer(call.answer, call).lost` instead of `.timedOut` so acts recorded as `interrupted` or `unknown` also count as unanswered.

5. **Unit tests and situation cleanup**
   - Added unit tests for the new behavior in:
     - `packages/fluxiq/src/framework/environments/offline/trace-state/tests/domain.test.ts`
     - `packages/fluxiq/src/client-gateway/trace-state/tests/refused-acts.test.ts`
     - `packages/fluxiq/src/framework/automation-service/service/offline-trial/state/tests/run.test.ts`
     - `packages/fluxiq/src/framework/automation-service/service/answer-first/offline-engine/tests/recording-result.test.ts`
     - `packages/fluxiq/src/framework/automation-service/service/flow-recordings/tests/carried-on.test.ts`
     - `!FluxIQWebExtension/domain/src/runtime/offline-reads/state-domain/tests/web-trace-state-domain.test.ts`
   - Updated two existing tests that previously expected lost recorded acts to proceed through `act_recorded_failure`:
     - `packages/fluxiq/src/framework/environments/offline/tests/recorded-reconnect.test.ts` (`stops covering a run at a lost act nobody could vouch for, never answering as a failure of the Flow`)
     - `packages/fluxiq/src/framework/environments/offline/tests/recorded-views.test.ts` (`stops covering the run with act_answer_lost instead of acting as a recorded failure, even when the recording then shows another view`; live `unknown`-with-next-view settlement remains directly tested by `framework/environments/evidence/run-node/tests/settled-dispatch.test.ts`).
   - `scripts/any-environment/situations/lost-answer-not-twice.mjs`: Removed `LOST_IN_RECORDING` and both `pendingOn: LOST_IN_RECORDING` markers on runs 1 and 5.

## Without-fix proofs

- Core targeted probe (`t1142-without-fix`: reverted the `walker.ts` `act_answer_lost` line, `answer-reading.ts` `clientGatewayActionResultIsLost` call, `covered-gaps.ts` `act_answer_lost`, and ran parallel vitest across the 7 Core test files): `Test Files 6 failed | 1 passed (7)`, `Tests 7 failed | 58 passed (65)`:
  - `refused-acts.test.ts`: failed (1 failed: returned `answered` instead of `gap` `"act_answer_lost"`).
  - `domain.test.ts`: failed (1 failed: `interrupted` returned `lost: false`).
  - `run.test.ts`: failed (1 failed: `act_answer_lost` did not stop coverage before `after_unrecorded_act`).
  - `recording-result.test.ts`: failed (2 failed: `act_answer_lost` reported `status: "failed"` instead of `not_covered`).
  - `recorded-reconnect.test.ts`: failed (1 failed: `report.gaps` was `[]`).
  - `recorded-views.test.ts`: failed (1 failed: returned `["succeeded"]` instead of `["failed"]`).
- `carried-on.test.ts` probe (`t1142-carried-probe`: temporarily set `carried-on.ts` back to `.timedOut` after fixing `lostAnswer` to use `{ encoding: "text", text: JSON.stringify({ payload: ... }) }`): `Test Files 1 failed (1)`, `Tests 2 failed | 4 passed (6)` (`interrupted` and `unknown` cases both failed `expected false to be true`). All fixes were immediately restored after the probes.
- WebExt `web-trace-state-domain.test.ts` probe (temporarily set `lost = answer.status === TIMED_OUT_STATUS` in WebExt `answer-reading.ts`): `not ok 8 - reads an answer: outcome, position, rows and whether it gave up waiting` (`1..9`, `pass 8`, `fail 1`), then restored and re-run to `pass 9, fail 0`.

## Commands run and observed results

All commands ran in `C:/Users/osrs_/FluxStuff/fxwork/t1142` after final edits (except where noted as intermediate probes):

1. **Core `typecheck-changed`** (direct):
   - `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1142/!FluxIQ`
   - Observed: exit `0`; `typecheck-changed: 98 file(s) in 1 project(s), 0 error(s), 26.1 s`.

2. **Core changed-directory vitest** (gated `t1142-vitest`):
   - `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/client-gateway src/flows/authoring/model/offline-trial src/framework/automation-service/service/offline-trial src/framework/automation-service/service/answer-first/offline-engine src/framework/automation-service/service/flow-recordings src/framework/environments/offline` (in `packages/fluxiq`)
   - Observed: exit `0`; `parallel`: `Test Files 119 passed (119), Tests 985 passed (985)`; `real-sql`: `Test Files 10 passed (10), Tests 71 passed (71)`; `[vitest-groups] all groups passed: parallel, real-sql`.

3. **Core harness unit test** (direct):
   - `node --test scripts/any-environment/lib/tests/look-move.test.mjs` (in `!FluxIQ`)
   - Observed: exit `0`; `1..3`, `tests 3`, `pass 3`, `fail 0`.

4. **Core builds** (gated `t1142-build` + `t1142-ui-build`):
   - `node scripts/build-cache/cli.mjs contracts:build sdk:build fluxiq:build client-gateway-websocket:build` (in `!FluxIQ`): exit `0` (`contracts:build`, `sdk:build`, `client-gateway-websocket:build` reused from stamp; `fluxiq:build` built `21607 file(s)`).
   - `node scripts/build-cache/cli.mjs contracts:build sdk:build fluxiq:build client-gateway-websocket:build ui-components:build` (needed so WebExt `scripts/check/core-build.mjs` sees current `ui-components` dist): exit `0` (`ui-components:build` built `1333 file(s)`).

5. **Harness situations** (gated, simulated, in-repo `--out`):
   - `node scripts/any-environment/run.mjs --situation engine-restart-during-run --model simulated --out scripts/any-environment/runs/t1142-restart` (`t1142-restart`):
     - Observed: exit `0`; `12 row(s): 12 passed, 0 failed, 0 pending.` (including `2 engine stopped mid-run`, `3 engine killed mid-run`, and `run 4 replay`).
   - `node scripts/any-environment/run.mjs --situation lost-answer-not-twice --model simulated --out scripts/any-environment/runs/t1142-lost` (`t1142-lost`):
     - Observed: exit `1`; `14 row(s): 13 passed, 1 failed, 0 pending.`
     - `run 1 explored, answer lost`: **pass** (`ended achieved, explored, confirmed by check`; `offline: {"ran":true,"verdict":"inconclusive","passed":0,"failed":0,"notCovered":1}` with `act_answer_lost`).
     - Runs `2`, `3` (`replay, answer held back`), `4`, `6`, ledger/client checks, and `5 made once`: **pass**.
     - `run 5 replay, answer lost`: **FAIL** (`ended stopped, explored, unverified by undefined`; `Core refused the simulated model's "refund" as a repeat 5 times, each time after the model was told it could go on ("continue"), and its plan has no other move.`). See Open questions item 1.

6. **WebExt `@fluxiq-web-extension/domain` checks and tests**:
   - `node ../scripts/check/core-build.mjs` (in `domain`): exit `0` (`core-build: FluxIQ Core's build at C:\Users\osrs_\FluxStuff\fxwork\t1142\!FluxIQ is current with its source.`).
   - `node scripts/test-domain.mjs web-trace-state-domain` (in `domain`): exit `0`; `1..9`, `pass 9, fail 0`.
   - `node ./node_modules/typescript/bin/tsc -p tsconfig.json --noEmit` and `tsconfig.test.json --noEmit` (in `domain`): `0` errors in `src/runtime/offline-reads/`; 8 pre-existing errors in `src/environment/` (`TS2307: Cannot find module '@fluxiq/contracts/environment-nodes'` and `'@fluxiq/contracts/fluxnode'`) and 3 cascading `TS18046`/`TS2345` errors in `src/environment/tests/web-environment.test.ts` because `domain/node_modules/@fluxiq/contracts` is not linked in this worktree.

7. **Structure audits and diff checks** (direct, after final edits):
   - `node --max-old-space-size=8192 scripts/structure-audit.mjs` (in `!FluxIQ`): exit `0`; `structure-audit: passed (479 warning(s), 1277 baselined).`
   - `node scripts/structure-audit.mjs` (in `!FluxIQWebExtension`): exit `0`; `structure-audit: passed (243 warning(s), 524 baselined).`
   - Core diff web-word check (`git diff -U0 -- packages/ scripts/any-environment/situations/`): 0 added lines matching web words (`web|page|site|browser|tab|url|dom|selector|click|scroll`).

## Not verified

- Full `@fluxiq-web-extension/domain` `pnpm check` / `pnpm test` across all domain entries (blocked by missing `domain/node_modules/@fluxiq/contracts` link in the `t1142` WebExt worktree after commit `8b29dcd7`), and `apps/extension` build/typecheck (`git grep` showed 0 references to `ClientGatewayTraceStateAnswerReading` or `webTraceStateReadAnswer` in `apps/`).
- Full Core `vitest` across untouched packages or `run.mjs --all`.
- Any live model or live browser runs (excluded by brief).

## Open questions or contradictions found

1. **`lost-answer-not-twice` Run 5 fails during exploration repair (pre-existing unowned harness issue, never reaching the offline state engine).**
   - `t1142-client-reconnect.md` marked both Run 1 and Run 5 `pendingOn: LOST_IN_RECORDING` assuming Run 5 failed for Open Question 1 as Run 1 did.
   - Inspecting `scripts/any-environment/runs/t1142-lost/situation.lost-answer-not-twice/run-5/events.jsonl` and `calls.jsonl` (matching `t1142d-lost-answer-not-twice/run-5` before our edits) shows `offline.ran: false`:
     - In Run 5, replay step `orders.refund` runs, the client exits and restarts, and replay fails with `client_gateway.answer_lost` (`outcome uncertain`), opening exploration repair with `refunded=52.6` and `Last refund: 9.75 from A-1041` already on the desk and `step 2` (`orders.refund`) already kept in `core.flow_draft`.
     - During repair, the simulated model in `scripts/any-environment/worlds/orders/tasks.mjs` (not in this brief's owned paths) calls `refund`, which `actGate` refuses with `attempt.act_effect_unknown`. Because `code.endsWith("unknown") && !looked`, `tasks.mjs` sends `refund-look` (`orders.list`, changing nothing on the desk). Next, `tasks.mjs` (`if (looked && !madeSince(request, "refund-look", "refund.")) return "again"`) resends `orders.refund` (`refund.4`).
     - Unlike Run 1 (where the view changed between `refund` and `refund-look` from `refunded=0` to `refunded=12.5`), in Run 5 the view is identical across `refund` (`attempt.act_effect_unknown`, `changed: "no"`), `refund-look`, and `refund.4`, so Core's `repeat-guard` refuses `refund.4` as `llm_evidence_loop.repeat_refused` (`core.repeat_check.4`: `sameAsCall: "refund"`, `then: { outcome: "failed", resultCode: "attempt.act_effect_unknown" }`) and writes `[4, "unusable", null, null, null, "llm_evidence_loop.repeat_refused"]` (`callId: null`) to `core.evidence_history`.
     - Because `callId` is `null`, `madeSince(request, "refund-look", "refund.")` keeps returning `false`, and `worlds/orders/walk.mjs` sends `core.loop_decision: "continue"` 5 times until `Stuck`. Note also that if Run 5 got past `refund`, `tasks.mjs`'s `dropLook(request, "refund-look", ...)` uses `draftOf(request).find(...)` without skipping `disposition === "dropped"` steps, so it would match carried step 3 (`dropped`) instead of Run 5's kept `refund-look` step 7. Core itself protected the desk (`5 made once: pass`).
2. **`t1142` WebExt worktree dependency link:** `domain/node_modules/@fluxiq/contracts` is missing (added to `domain/package.json` in `8b29dcd7` on `2026-12-03`), causing `domain:check` to fail on `src/environment/*` imports of `@fluxiq/contracts/*`.
