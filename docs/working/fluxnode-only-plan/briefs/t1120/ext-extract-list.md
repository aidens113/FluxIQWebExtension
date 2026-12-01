# t1120 lane ext-extract-list (worker, Sonnet)

Read `docs/working/fluxnode-only-plan/briefs/t1120/common.md` first. Its goal, fix rules, editing rules, report format and must-not-touch list bind this lane, with these changes: this lane works in `apps/extension`, not `domain`; you may edit product files under `apps/extension/src/content/**` (same "unmodified per `git diff --stat`" guard); `domain/src/**` product files are read-only for you (report a domain change you need). Additional must-not-touch: `apps/extension/src/background/{automation-relay,panel,connection}/**`, `apps/extension/src/panel/**`, `apps/extension/src/shared/{constants,protocol}.ts`, `apps/extension/src/tests/**`, `apps/extension/e2e/**`. Label: `ext-extract-list`.

**Failing tests (owned files, under `apps/extension/src/content/actions/tests/`):**
- `extract-list-kept-answer.test.ts` (3), `extract-list-list-continues.test.ts` (1), `extract-list-paging-account.test.ts` (10), `extract-list-refused-page.test.ts` (3), `extract-list-rejected-samples.test.ts` (7 or more)
- `execute.test.ts` (1: "a target the page had not drawn yet is waited for, and the verb then reads it")

**Context.** Likely causes: `27c500aa6` (complete loaded element hierarchies with explicit coverage), `ed147b910` (complete browser captures wired into read execution), `62042abc4`, `4eab11a3a` (token-bounded list ranges without limiting source reads). The user's 2026-11-28 rule "preview limits never limit captured data": a read captures the full target collection, and any unavailable or incomplete coverage must be explicit. So a test asserting that a read stops at a row bound or offers a larger bound may encode removed behaviour (rewrite it to assert complete capture and explicit coverage), while a truncation caused by a real paging fault or server refusal must still be said explicitly (if the product stopped saying it, that is a product regression). Per test, read the failure, find the commit, decide by the rules.

**Running tests.** From the worktree root: `EXTENSION_TEST_BUILD_LABEL=t1120-ext-extract-list node apps/extension/scripts/test-extension.mjs <fragments>` with fragments like `content/actions/tests/extract-list`. Never run `pnpm test` or the whole suite. Acceptance step 3 becomes `pnpm --filter @fluxiq-web-extension/extension check` (plus the domain check only if you changed domain, which you may not).

**Fragments:** `content/actions/tests/extract-list content/actions/tests/execute`
