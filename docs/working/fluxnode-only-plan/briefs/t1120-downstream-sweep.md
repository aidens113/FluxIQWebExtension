# Brief: downstream dev sweep and fix forward

**Goal.** Downstream `dev` has many real failing tests, left by merges gated only on narrow checks. In the domain's `runtime/llm-evidence`, `io` and `client` tests alone, 89 of 2,057 fail on `dev` `9b7b2207f` (since then t1113 and t1117 merged; re-measure); the list is in `C:/Users/osrs_/FluxStuff/fxwork/t1120/dev-domain-wide-fails.txt (test names, one per line)`. Run the downstream full test sweep once (today's first downstream sweep, 2026-12-01), then fix every failure at its cause, outside the paths below, so downstream `dev` is green.

**Worktree.** `C:/Users/osrs_/FluxStuff/fxwork/t1120/!FluxIQWebExtension`, branch `task/t1120-downstream-sweep`. Its Core worktree beside it (`C:/Users/osrs_/FluxStuff/fxwork/t1120/!FluxIQ`, Core dev with t1113 and t1117) is read-only for you.

**How.**
- **Sweep.** Run `pnpm test` once in the worktree, in the background, and record every failing test and file. After that, re-run only failing files (`DOMAIN_TEST_BUILD_LABEL=t1120-<worker> node domain/scripts/test-domain.mjs <fragments>`, `EXTENSION_TEST_BUILD_LABEL=t1120-<worker> node apps/extension/scripts/test-extension.mjs <fragments>`, or the owning package's narrow command). Never run the whole sweep again.
- **Causes.** Group the failures by cause. For each group, find the commit that changed the behaviour (`git log -S`, `git log -p`), then decide whether the product or the test is wrong. The user's rules in `AGENTS.md` decide it. Many failures are likely tests that still expect what the 2026-11-28 page-input rules removed: no look action, the whole page to the model, explicit handle publication (t1103), complete capture for every read (t1106).
- **Fixes.**
  - A test that encodes removed behaviour changes to assert the new behaviour. A product regression gets fixed in the product.
  - Never weaken an assertion, raise a timeout or skip a test.
  - A test that only exercises behaviour a rule deleted, and has no new behaviour to assert, is removed with its reason in the report.
- **Out of reach.** A cause in Core or in a path below is reported with the cause, not fixed.

**Must not touch:**
- **t1114, which removes the old engine entry points:**
  - `domain/src/host.ts`, `domain/src/tests/**`;
  - `domain/src/runtime/llm-evidence/{runtime-contract/runtime.ts,target/override.ts,tests/recovery-selector-hints.test.ts}`;
  - `domain/src/io/tests/{gateway-output-dispatcher-definition.test.ts,gateway-output-dispatcher-durable-reconcile.test.ts,required-context.ts}`;
  - `domain/src/runtime/tests/{carried-row-service-repair.test.ts,carried-service-repair.test.ts,paging-progress/tests/playback.test.ts}`;
  - `apps/extension/src/background/{automation-relay,panel}/**`, `apps/extension/src/panel/**`, `apps/extension/src/shared/{constants,protocol}.ts`, `apps/extension/src/tests/**`, `apps/extension/e2e/**`;
  - `packages/test-runner/**`, `scripts/lab/**`, `scripts/*demo-llm*`.

  A failing test in those files is reported with its cause and left alone: t1114 rewrites them to run FluxNodes.
- **t1119 (reconcile follow-up):** `apps/extension/src/background/connection/**`, `domain/src/client/interrupted-action/**`.
- **Also:** Core, working documents other than reports, baselines, versions, and git.

**Acceptance** (run each one and quote its output in the report):
- Every failing file found passes when re-run, except those reported as owned elsewhere.
- `pnpm --filter <pkg> check` passes for every package you changed.
- `node scripts/structure-audit.mjs` passes, with no baseline growth.

**Tiers.** Sonnet workers for groups with a clear cause; worker-heavy where the cause is unknown or the rule is unclear. Partition by file, about four to six workers.

**Report** to `docs/working/fluxnode-only-plan/reports/t1120-downstream-sweep.md`, with each cause, its introducing commit, the fix, and before and after results. Workers write `reports/t1120/t1120-<worker>.md`. Do not commit. End with the return contract.
