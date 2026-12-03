# Brief j-judge-before (worker-heavy): the judge gets the page as it was just before the lasting act

**Read first:** `briefs/t1130/_rules.md` (this folder), then `reports/t1125/d-judge-lasting-act.md` (all of it; "Not verified" names the gap).

**Goal.** User rule (downstream `AGENTS.md`, "Reset as rarely as possible; judge the change, not the absolute state"): a judged run is judged against the state recorded just before it and the change the task asks for. In downstream `domain/src/runtime/llm-evidence/tests/judged-lasting-act.test.ts`, the judge got `witnesses.before` only as the domain's projected state, plus `trail.3` and `endView`, and no separate before page (`pageViews["witnesses.before"]`). Find out why, from the code and a run, not by guessing (t1125's guess: the before look's answer carried no `pageView` because the page channel leaves out a page unchanged since the last result). If the before page is missing where the judge needs it, fix the cause so the judge's request holds the page as it stood just before the first lasting act, alongside the page after. If it is present in another form that fully serves the rule, show that from the judge's actual request and change nothing.

**Owned (Core):** `framework/automation-service/service/answer-first/witnesses/**`, `framework/automation-service/service/end-view/**`, `runtime/result-verification/**`, `runtime/automation-parking/person-needed-tool-calls.ts` (t1125's open question 1 there: Core's own look after a person's Continue is not run as Core's move; fix it with a test if it is the same defect), Core-side tests for these.

**Must not touch:** `_rules.md`'s list. Notably downstream `domain/src/runtime/llm-evidence/**` (another lane owns it, including the test above and the page channel if it lives there): run its tests, do not edit them. Also `answer-first/attempt/**` (worker r owns it; if the fix belongs in `attempt/call-chain.ts` or `run-attempt.ts`, stop and report the exact change), `answer-first/{interrupted,carry-on}/**`, `service/fluxnode/**`.

**Acceptance (quote each command and output):**
1. The cause, with the evidence that confirms it (the judge request's `pageViews` keys before and after your fix, from a run).
2. If you change Core: a Core test shown failing first, then passing, that a judged lasting act's judge request holds the before page and the after page.
3. `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql <every Core dir you changed>` in `packages/fluxiq`; Core typecheck (8 GB); Core structure audit, no new violation in your files.
4. Rebuild Core libraries if you changed Core, then downstream `DOMAIN_TEST_BUILD_LABEL=t1130-j node domain/scripts/test-domain.mjs src/runtime/llm-evidence/tests/judged-lasting-act`: both cases pass; quote the judge's `pageViews` keys (add a temporary console line only in a scratch copy, never in that file).
5. If the cause is in a path you must not touch, the report says exactly where and the change needed; that counts as Done for this brief.

**Report:** `docs/working/fluxnode-only-plan/reports/t1130/j-judge-before.md`.
