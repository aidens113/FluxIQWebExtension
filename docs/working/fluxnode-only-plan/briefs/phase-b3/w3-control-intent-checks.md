# Brief: control-intent consent and forged-field checks on the FluxNode path

**Goal.** t1114 removed the old engine entry points. Worker w1 then deleted tests that covered two safety checks on a control-intent submission, along with the path they ran on:
- the intent must belong to what the person consented to (consent membership);
- forged intent fields are refused.

The deleted tests were `domain/src/runtime/llm-evidence/tests/control-intent/tests/{host.ts,paired.test.ts}`, recoverable with `git show HEAD~5:<path>` or from `dev`.

Prove that both checks still hold on the path that runs today (a FluxNode run). If either is not enforced there, restore it.

**Worktree.** `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension`, branch `task/t1114-fluxnode-only`. Core beside it, `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ`, may be edited only if the check lives there. Never touch mtimes.

**Do:**
1. **Read.** Read the deleted tests from `dev` (`git -C <worktree> show dev:domain/src/runtime/llm-evidence/tests/control-intent/tests/paired.test.ts`, and `host.ts`) and the product code they exercised. Find where consent membership and the forged-field refusal are enforced today, and whether a FluxNode run's submissions pass through that code.
2. **Test the FluxNode path.** Write tests on the FluxNode path (the shared fixture is `domain/src/tests/web-fluxnode/`). Each must fail if the check is absent: a submission outside the consented set is refused, and a submission with forged intent fields is refused.
3. **Restore if missing.** If a check is missing on that path, restore it where the other submission checks live, and show the test failing without it.
4. **Two folder-dependent tests.** The matcher "browser safe" test and the read-vocabulary test pass only when run from `domain/`. Make them resolve paths from their own file, so they pass from the repository root as well.

**Owned:**
- the new tests;
- the product file where a check must be restored (name it in your report);
- those two folder-dependent tests.

**Must not touch:**
- `domain/src/runtime/llm-evidence/{harness-options/execute.ts,tools.ts}` and `.../tests/recovery-selector-hints.test.ts` (worker w2);
- git;
- working docs except your report.

Write files with the file tools only.

**Acceptance** (quote each command and its output):
- the new tests passing, and failing with the check removed;
- `DOMAIN_TEST_BUILD_LABEL=t1114-w3 node domain/scripts/test-domain.mjs <changed>` run from the repository root;
- the domain check;
- `node scripts/structure-audit.mjs`;
- Core's checks, if Core changed.

Both repositories are public: describe current behaviour only, with no exploit steps.

**Report** to `docs/working/fluxnode-only-plan/reports/phase-b3/w3-control-intent-checks.md`. End with the return contract.
