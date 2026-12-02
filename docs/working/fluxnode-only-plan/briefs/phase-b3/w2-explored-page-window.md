# Brief: the explored-page window counts packets, not pages

**Goal.** `domain/src/runtime/llm-evidence/tests/recovery-selector-hints.test.ts`, the case "an exploration of more than twenty-four pages never evicts the failure page, and drops the oldest explored page first", fails. A worker traced the cause: each recovery navigation keeps two packets (`harness-options/execute.ts`), so the 24-packet window in `tools.ts` holds only 12 pages.

Decide the fix under the user's rules, and fix it at its root.

**Worktree.** `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension`, branch `task/t1114-fluxnode-only`. Its Core worktree is read-only. Core's libraries are being rebuilt by another worker; wait for `packages/fluxiq/dist` to be current before running domain tests, and never touch mtimes.

**The rules** (read the "Automated Testing Facility Boundary" section of `AGENTS.md`):
- "No arbitrary limit ends or resets a run";
- "Preview limits never limit captured data";
- "Fix the root cause, never cap the symptom".

**Decide first:**
- **What the window is for.** Find out what the explored-packet window protects (memory, or handle reuse across pages) and where its number came from (`git log -S`).
- **If it only bounds memory:** replace the count with retention that follows the build: a page re-visited replaces its own older packet, and nothing a repair may still name is dropped. Then the test's intent ("the failure page is never evicted") holds without a count.
- **If a bound is genuinely needed:** it counts pages, not packets, so a recovery's two packets for one page count once.

Explain the choice in the report. Change the test only to assert the new rule, never to weaken it.

**Owned:** `domain/src/runtime/llm-evidence/{harness-options/execute.ts,tools.ts}` and whatever module holds the window, `.../tests/recovery-selector-hints.test.ts`, and tests beside the files you change.

**Must not touch:**
- the files another worker has: `domain/src/tests/**`, `output-nodes/tests/trial-close-handler`, `runtime/failure/tests/codes`, `llm-evidence/{harness-options/tests/options,script-examples/tests,script-guidance/tests,target/tests,tests/control-intent,tests/repair-proposal,tests/tools}`;
- Core;
- git;
- working docs except your report.

Write files with the file tools only.

**Acceptance** (quote each command and its output):
- `DOMAIN_TEST_BUILD_LABEL=t1114-w2 node domain/scripts/test-domain.mjs runtime/llm-evidence` shows `# fail 0` and no load failure;
- `pnpm --filter @fluxiq-web-extension/domain check` exits 0, or names only the other worker's files;
- `node scripts/structure-audit.mjs` passes.

**Report** to `docs/working/fluxnode-only-plan/reports/phase-b3/w2-explored-page-window.md`. End with the return contract.
