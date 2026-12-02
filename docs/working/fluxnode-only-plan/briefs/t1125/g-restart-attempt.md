# Brief g-restart-attempt (t1125 item 10)

Tier: worker-heavy (Opus). Read `briefs/t1125/_rules.md` (this folder) first; it holds the trees, rules and commands.

**Goal.** Core's `AutomationStudioService.close()` (`framework/automation-service/service.ts`, ~line 465) does not wait for an answer-first attempt that is still running. A Core restart must never leave a lasting act's outcome unrecorded: on close, either wait for the running attempt to reach a durable point, or stop it safely with what it did recorded, so the next run neither repeats an act that landed nor loses its result. Choose by what the code can guarantee; say why.

**User rules** (downstream `AGENTS.md`): "A task ends only with its final result or with its budget gone" (a person pressing Stop still stops it; a restart is not a new way to fail a task), "Every node retries automatically" (never repeat a lasting act whose effect is uncertain), "Fix the root cause" (no timeout as the fix).

**Context.** t1124's durability work: downstream `docs/working/full-page-model-input-plan/reports/` (the `t1124-*durab*` or `done-mark` report: what an attempt does at close today, and the durable done mark). Core: `service/answer-first/{attempt,attempt-in-flight,attempt-store,interrupted,run-acts,act-record}/**`, `service/fluxnode/run-store/**` (lane a set a restarted, unresumable run with withheld secrets to `failed`/`run_failed` in `run-store/restore.ts`; keep or revise that with reason).

**Steps.**
1. Trace what happens today when `close()` runs mid-attempt, at each point: before an act is sent, while a lasting act is in flight, after it landed but before its record is written, during a model call. Cite file and line.
2. Test first, with a held write (a store or client whose write you hold open): close during a lasting act in flight; then a new service on the same storage root; prove the act is not repeated and its outcome (landed or uncertain, said plainly) is recorded and reaches the next run. Show it fail, fix, show it pass. Also: close with no attempt running still returns promptly.
3. Fix. Close must still finish (no hang on a dead client): stopping safely is allowed where waiting cannot finish; the stopped attempt records what it did.

**Owned:** Core `service.ts` `close()` and what it calls, `service/answer-first/{attempt,attempt-in-flight,attempt-store,interrupted,run-acts}/**`, `service/fluxnode/run-store/**`, Core docs that describe close or restart (name them).

**Must not touch:** `service/answer-first/{draft-assembly,offline-engine,witnesses,result}/**`, `service/end-view/**`, `framework/environments/**`, `runtime/llm/**`, `runtime/flow-authoring/**`, `packages/sdk`, `packages/client-gateway-websocket`, anything under `domain/`, versions, baselines. Report the exact change if needed there.

**Acceptance (quote command and output):**
- the new test fails before and passes after;
- Core `npx vitest run src/framework/automation-service/service/answer-first src/framework/automation-service/service/fluxnode/run-store` -> all pass; Core typecheck -> no errors in your files;
- Core structure audit -> no new violation.

**Report:** `docs/working/fluxnode-only-plan/reports/t1125/g-restart-attempt.md`, starting with the trace of step 1.
