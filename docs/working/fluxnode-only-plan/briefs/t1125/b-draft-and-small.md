# Brief b-draft-and-small (t1125 items 2, 11, 12)

Tier: worker (Sonnet). Read `briefs/t1125/_rules.md` (this folder) first; it holds the trees, rules and commands.

**1. Explore-mode drafts pay twice (Core).** When a run explores again on top of a saved Flow, its draft starts with the saved Flow's steps and appends the new exploration's, so run as one Flow it does the work twice; today the offline engine catches it and repair removes it. Fix the cause in Core's answer-first draft code (`framework/automation-service/service/answer-first/draft-assembly/**`) so the draft carries each step once. Confirm the cause first (a test that drafts after an explore-mode run and counts the steps), show it fail, fix, show it pass. If the cause is in `runtime/flow-authoring/draft/**`, you own those files too except `sometimes-present.ts`.

**2. `judgeMayBeAsked` (Core).** `service/answer-first/attempt/run-attempt.ts` `judgeMayBeAsked` duplicates the inverse of `automationStudioAnswerFirstEndsWithoutModel` (`service/answer-first/setup/no-model.ts`). Use the one owner; keep behaviour identical; the tests beside both pass.

**3. Options doc (Core).** `docs/fluxnodes/reference/options.md` gains `recordings` and `offlineEngine`: what each does, that both are on by default, that a person may turn either off, and what a run says when it is off (read `service/fluxnode/**` for the real option names and shapes; quote them exactly).

**4. `standing` principal (Core).** Find whether the `standing` principal kind is still produced or read anywhere (`apps/web/src/server/connect/key-principal-authority.ts:9` and its readers). If dead, remove it and its branch; if live, leave it and say who uses it.

**5. Orphaned Lab code (downstream).** Delete `packages/test-runner/src/recovery-matrix/` (whole directory) and `packages/test-runner/src/recorded-attempt-replay/removed-commands.ts` with its barrel export; remove `modelResetOnly` from `run-scenario.ts` and the comment about it in `coordinator.ts` (find both with grep under `packages/test-runner/src`). Fix every import the deletions break, including `commands.ts` line 4 (`./recovery-matrix/index.js`). Another lane (t1109) holds uncommitted edits to `commands.ts`, `cli.ts` and `attempt-lane/**`: change only the lines the deletion needs there.

**Owned:** Core `service/answer-first/draft-assembly/**`, `runtime/flow-authoring/draft/**` except `sometimes-present.ts`, `service/answer-first/attempt/run-attempt.ts`, `service/answer-first/setup/**`, `docs/fluxnodes/reference/options.md`, `apps/web/src/server/connect/**`; downstream `packages/test-runner/src/**` for item 5 only.

**Must not touch:** `framework/automation-service/service.ts` (report a needed line instead), `service/answer-first/{offline-engine,flow-run,result,attempt-in-flight}/**`, `service/fluxnode/**`, `runtime/llm/**`, `runtime/result-verification/**`, `framework/environments/**`, `packages/contracts`, anything under `domain/`, versions, baselines.

**Acceptance (quote command and output):**
- Core `npx vitest run src/framework/automation-service/service/answer-first src/runtime/flow-authoring/draft` -> all pass;
- apps/web: `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/server/connect` -> all pass; `npx tsc --noEmit -p .` -> no errors in your files;
- Core typecheck (fluxiq) -> no errors in your files; Core structure audit -> no new violation;
- downstream: `pnpm --filter @fluxiq-web-extension/test-runner build` (or that package's `check`) -> exit 0; `grep -rn "recovery-matrix\|removed-commands\|modelResetOnly" packages/test-runner/src scripts` -> no hits; downstream structure audit -> passes.

**Report:** `docs/working/fluxnode-only-plan/reports/t1125/b-draft-and-small.md`, one section per item.
