# Brief r1-c (worker-heavy): the offline act guard for a skipped already-in-state press

**Goal.** t1125 found that a skipped `already_in_state` press reads as `succeeded` offline: `webTraceStateReadAnswer` (`D/domain/src/runtime/offline-reads/state-domain/answer-reading.ts:20-27`) never reads `payload.skipped`, and Core's walker `act()` (`C/client-gateway/trace-state/walker.ts:193-243`) never asks `recordedAnswerFits`, while `read()` does (`:130`). Trace with the provider-free toggle lane whether this lets the offline engine treat a recorded no-op as a landed act, and fix it at the cause. Expected direction (verify, do not assume): the walker's `act()` filters recorded answers by `domain.recordedAnswerFits` as `read()` does, and a misfit gives a gap (`argument_mismatch`), not `act_recorded_failure`; the web's `recordedAnswerFits` learns acts (a `skipped` answer fits only a command that stated the state it found, `ensureState`; compare `stated-toggle.ts`, `row-computer.ts:54`). Core's environment domain (`C/framework/environments/offline/trace-state-domain.ts:41`) returns `true` and must stay correct.

**Out of scope.** The replay of a Flow already in its end state that ends `stopped` with 1 call: its cause is Core's act-only completion (`service/answer-first`), another lane's. Do not change that; report what you see of it.

**Trees.** Downstream `C:/Users/osrs_/FluxStuff/fxwork/t1134/!FluxIQWebExtension` (`D/`), Core `C:/Users/osrs_/FluxStuff/fxwork/t1134/!FluxIQ` (`C/` = `packages/fluxiq/src/`).
**Owned.** `C/client-gateway/trace-state/**` and its tests; `D/domain/src/runtime/offline-reads/**`.
**Must not touch.** Every other file; git; working documents except your report.

**Context.** `D/docs/working/fluxnode-only-plan/reports/t1125-supervisor.md` "Ready-to-brief lane, replay of a Flow already in its end state" and the lane report it cites (`c-toggle-engine.md`); `D/docs/working/environment-definition-plan/reports/t1134/map-items.md` item 4.

**Building Core.** Other workers edit other Core files at the same time. Validate Core with vitest (source). To run the downstream lanes against your Core change you need Core's `dist`: build only `packages/fluxiq` (`pnpm --filter fluxiq build` from Core root) and only if `tsc` shows no errors in other workers' files; if it does, run the downstream lanes against the current build and say so, and the supervisor re-runs them at integration.

**Acceptance** (quote commands and output):
- A failing test first that shows the misread, then the fix: Core `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/client-gateway/trace-state` (from `packages/fluxiq`).
- Downstream: `DOMAIN_TEST_BUILD_LABEL=t1134c node domain/scripts/test-domain.mjs ten-scenario-offline-proof toggle-offline-proof judged-lasting-act runtime/offline-reads/` with model calls unchanged or lower (quote the diagnostics lines).
- `node scripts/structure-audit.mjs` in both trees.

**Report** to `D/docs/working/environment-definition-plan/reports/t1134/r1-c-offline-act-guard.md`: the trace, the cause, the fix, before/after calls. End with the return contract.
