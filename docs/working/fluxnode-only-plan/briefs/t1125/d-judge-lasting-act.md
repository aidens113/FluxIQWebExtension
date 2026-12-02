# Brief d-judge-lasting-act (t1125 item 4)

Tier: worker-heavy (Opus). Read `briefs/t1125/_rules.md` (this folder) first; it holds the trees, rules and commands.

**Goal.** In the web FluxNode fixture, a judged run that made a lasting act (it changed the site: saved, added, sent) got a judge's yes that Core then held unconfirmed because the run had no before and after states of the page for that act. Find whether production web runs miss those states too, and fix the cause either way: if production misses them, make the web run record them where Core's judge reads them; if only the fixture misses them, make the fixture produce them the way production does, so the fixture proves the real path.

**User rules** (downstream `AGENTS.md`): "Reset as rarely as possible; judge the change, not the absolute state", "A task ends only with its final result or with its budget gone".

**Context.** Phase B2's p2 lane: downstream `docs/working/fluxnode-only-plan/reports/phase-b2/p2-*.md` (the judge part only). Core: `runtime/result-verification/flow-less/held-yes.ts`, `flow-less/judge.ts`, `site-change/`, `contracts/read-account.ts`, `result-summary.ts`, `runtime/answer-first/act-record/**`. Domain: where a press's page before and after reaches Core (`domain/src/runtime/act-landing/`, `domain/src/actions/action-effect/`, the web runtime adapter `domain/src/runtime/adapter.ts`).

**Steps.**
1. Name exactly which states the hold wants, which Core code reads them, and which domain or Core code is meant to supply them on a FluxNode run.
2. Trace a production web FluxNode run (the extension's path: domain runtime adapter, the environment hand-over, Core's run) and state whether it supplies them. Cite file and line.
3. Test first: a FluxNode run on the web fixture with a lasting act whose result is right: the judge's yes is confirmed, not held. Show it fail, fix the cause, show it pass. Also prove a wrong result is still refused.

**Owned:** Core `runtime/result-verification/**`, `runtime/answer-first/act-record/**`, `service/answer-first/witnesses/**`; downstream the existing files of `domain/src/tests/web-fluxnode/` (lane c adds its own new test files there), `domain/src/runtime/act-landing/**`, `domain/src/actions/action-effect/**`, `domain/src/runtime/adapter.ts`, `domain/src/runtime/llm-evidence/tests/` only for a new test file of your own.

**Must not touch:** `framework/automation-service/service.ts`, `service/answer-first/{attempt,draft-assembly,offline-engine,flow-run,result,setup,attempt-in-flight}/**`, `service/fluxnode/**`, `runtime/flow-authoring/**`, `runtime/llm/**`, `framework/environments/**`, `domain/src/runtime/llm-evidence/**` source, `domain/src/runtime/offline-reads/**`, `domain/src/cleared-way-outs/**`, versions, baselines. Report the exact change if the cause is there.

**Acceptance (quote command and output):**
- the new test fails before and passes after;
- Core `npx vitest run src/runtime/result-verification src/runtime/answer-first` -> all pass; Core typecheck -> no errors in your files;
- after rebuilding Core libraries: `DOMAIN_TEST_BUILD_LABEL=t1125-d node domain/scripts/test-domain.mjs src/tests/web-fluxnode <your test dirs>` -> all pass;
- domain check -> exit 0; both structure audits -> no new violation.

**Report:** `docs/working/fluxnode-only-plan/reports/t1125/d-judge-lasting-act.md`, starting with the answer: does production miss the states, yes or no, with the evidence.
