# Brief: t1118 five domain tests that fail on dev

**Goal.** Five domain tests fail on downstream `dev` (3c16fe6c7, shared Core da86f5928). Find what changed the behaviour each one checks, decide whether the product or the test is wrong, and fix the cause, so all five pass.

**Worktree.** `C:/Users/osrs_/FluxStuff/fxwork/t1118-domain-dev-red`, branch `task/t1118-domain-dev-red`. The shared Core beside it (`C:/Users/osrs_/FluxStuff/fxwork/!FluxIQ`) is read-only for you.

**The failures** (`cd domain && DOMAIN_TEST_BUILD_LABEL=t1118 node scripts/test-domain.mjs client/tests/structure-detection-wire io/tests/gateway-output-dispatcher` gives `# tests 60, # pass 55, # fail 5`):
- `client/tests/structure-detection-wire`: "the client declares detection as a snapshot capability that makes nothing new executable", expected 20, actual 21 (a count of web action types; an action type was added around 2026-11-28).
- `io/tests/gateway-output-dispatcher-cleared-layers`: "a playback close resolves through the bound domain without exploration or a model look", expected `resolved`, actual `refused`.
- `io/tests/gateway-output-dispatcher-definition`: "canonical dispatch gates projected and predicate-only anchors and sends supported reads normally", "an ordinary read reaches an old client without the definition column it only retains", "ordinary reads, excluded columns and other actions do not require the new feature": each expected true, actual false.

**How.**
- For each, find the commit that changed the behaviour (`git log -S`, `git log -p` on the source the test exercises), and read its message and plan entry.
- Decide by the user's rules in `AGENTS.md` (read only its "Automated Testing Facility Boundary" and "Engineering Structure And Modularity" sections). A test that encodes behaviour a rule removed changes to assert the new behaviour; a product regression gets fixed in the product.
- Never weaken an assertion, raise a timeout or skip a test.
- If the cause lies in Core or in a path below, stop and report the cause; do not fix it.

**You own** the five test files and the `domain/src` source where a cause lies, outside the paths below.

**Must not touch:**
- **t1113:** `domain/src/client/interrupted-action/**`, `apps/extension/src/background/connection/**`.
- **t1114:** `domain/src/host.ts`, `domain/src/tests/**`, `apps/extension/src/background/{automation-relay,panel}/**`, `apps/extension/src/panel/**`, `apps/extension/src/shared/{constants,protocol}.ts`, `apps/extension/e2e/**`, `packages/test-runner/**`.
- **Also:** anything in Core, working documents other than your report, baselines, versions, and git. Write files with the file tools only, never shell redirects.

**Acceptance** (run each one and quote its output):
1. The command above gives `# fail 0`.
2. The domain tests in every directory you changed pass.
3. `pnpm --filter @fluxiq-web-extension/domain check` exits 0.
4. `node scripts/structure-audit.mjs` passes, with no baseline growth.

**Report** to `docs/working/fluxnode-only-plan/reports/t1118-domain-dev-red.md` in the worktree. For each failure give the cause, its introducing commit, product or test and why, the fix, and before and after results. End with the return contract.
