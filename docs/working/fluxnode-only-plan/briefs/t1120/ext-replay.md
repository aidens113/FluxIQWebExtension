# t1120 lane ext-replay (worker, Sonnet)

Read `docs/working/fluxnode-only-plan/briefs/t1120/common.md` first. Its goal, fix rules, editing rules, report format and must-not-touch list bind this lane, with these changes: this lane works in `apps/extension`, not `domain`; you may edit product files under `apps/extension/src/content/action-runtime/**` and `apps/extension/src/background/activity/**` (same "unmodified per `git diff --stat`" guard); `domain/src/**` and `apps/extension/src/content/actions/**` product files are read-only for you (another lane works there; report a change you need). Additional must-not-touch: `apps/extension/src/background/{automation-relay,panel,connection}/**`, `apps/extension/src/panel/**`, `apps/extension/src/shared/{constants,protocol}.ts`, `apps/extension/src/tests/**`, `apps/extension/e2e/**`. Label: `ext-replay`.

**Failing tests (owned files):**
- `apps/extension/src/content/action-runtime/tests/store-chooser-replay.test.ts` (7): store chooser steps 7 and 8 on a fresh page, cards in another order, the dry run's page, the stable part of a name, what the draft kept.
- `apps/extension/src/background/activity/tests/activity-replay.test.ts` (1): "every event of the real build reads in a person's words, and the whole build in a few sentences".

**Context.** Read each failure first. Candidates: the t1113 environment-definition merge (`4968d5f29`, Core-owned node identity and scoring, `61736bc11` "Prove Core's environment identity engine picks the web scorer's candidates", `8a6d365cc` "web identity agrees with Core's hardened ids"), the t1106 capture commits (`27c500aa6`, `ed147b910`, `62042abc4`), and for activity wording the user's 2026-11-28 rule "every chat message is written for the person ... (NO EM DASHES)". Per test, find the commit and decide by the user's rules whether the product regressed or the test encodes removed behaviour. A matching or identity change that now picks the wrong control on a replay is a product regression, not a test to rewrite. A cause in Core is reported, not fixed.

**Running tests.** From the worktree root: `EXTENSION_TEST_BUILD_LABEL=t1120-ext-replay node apps/extension/scripts/test-extension.mjs <fragments>`. Never run `pnpm test` or the whole suite. Acceptance step 3 becomes `pnpm --filter @fluxiq-web-extension/extension check`.

**Fragments:** `content/action-runtime/tests/store-chooser-replay background/activity/tests/activity-replay`
