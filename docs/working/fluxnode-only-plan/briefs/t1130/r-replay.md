# Brief r-replay (worker-heavy): a replay of a Flow whose work is already done returns its result with zero model calls

**Read first:** `briefs/t1130/_rules.md` (this folder), then `reports/t1125/c-toggle-engine.md` "Open questions" 2 and 3.

**Goal.** In downstream `domain/src/runtime/offline-reads/state-domain/tests/toggle-offline-proof.test.ts` phase 3, a saved Flow (an action-only task: save a job; spec `hasCheck: true`, `judge: "off"`) is replayed on a page where the job is already saved. The client rightly answers the stated press with `skipped: "already_in_state"`. The run then takes `core.attempt_look`, asks the model, and ends `stopped` after 1 call (diagnostic `alreadySavedReplay: {status: "stopped", path: "replayed", modelCalls: 1}`). It must return the task's result with zero model calls: the state the task asks for holds, so the replay is done. Trace Core's replay ending path (`framework/automation-service/service/answer-first/attempt`, `completion`, `flow-run`) to the exact point where a Flow that ran to its end, with its only act skipped as already in state, is not taken as a result, and fix that cause. A wrong state must still not read as a result (a skipped press is not a landed act unless the state it states is shown).

**Owned (Core):** `framework/automation-service/service/answer-first/{attempt,completion,flow-run,result,route,run-again,recorded-data,result-processing}/**`; new proof `framework/automation-service/service/fluxnode/tests/already-done/**` (new directory). You may import `service/fluxnode/tests/library-lane.ts` but not edit it (worker p1 owns it); build your client or page locally in your test if the lane lacks a stated-toggle press.

**Must not touch:** everything in `_rules.md`'s list (notably the downstream offline-reads test above: run it, do not edit it; and the offline walker and `webTraceStateReadAnswer`, which environment phase 2 owns). Also `answer-first/{witnesses,interrupted,carry-on,person-waits}/**`, `service/end-view/**`, `service/fluxnode/*.ts` and `service/fluxnode/{run-store,carry-on,secrets}/**` (other workers). If the fix needs one, stop and report the exact change.

**Acceptance (quote each command and output):**
1. New provider-free Core proof in `fluxnode/tests/already-done/`: a FluxNode run builds a Flow with one lasting stated act; a replay on a target already in that state ends with its result (`achieved` or the status the replay path gives a confirmed result) and `modelCalls === 0`; a second case where the state does NOT hold after a skipped press does not end achieved. Shown failing before the fix.
2. `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql <every Core dir you changed> src/framework/automation-service/service/fluxnode/tests` in `packages/fluxiq`.
3. Core typecheck (8 GB) and Core structure audit: no new violation in your files.
4. Rebuild Core libraries, then downstream `DOMAIN_TEST_BUILD_LABEL=t1130-r node domain/scripts/test-domain.mjs state-domain/tests/toggle-offline-proof state-domain/tests/ten-scenario-offline-proof`: quote the printed diagnostics; `alreadySavedReplay.modelCalls` must be 0 and every other count unchanged or lower (baseline: exploring 4, engine 0, replay 0).
5. In the report, a short section "For environment phase 2": what you found about a skipped `already_in_state` press read as `succeeded` offline and the walker's `act()` filter (Core `client-gateway/trace-state/walker.ts` or wherever it now lives), with the exact change you would make. Do not make it.

**Report:** `docs/working/fluxnode-only-plan/reports/t1130/r-replay.md`.
