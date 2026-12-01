# Brief: what the model sees, five gaps the downstream sweep found

**Goal.** t1120's sweep found five places where what the web domain gives the model may break the user's rules. For each one, find what is true today and the commit that made it so (`git log -S` / `git log -p`). Decide whether it breaks a rule. Then fix it at its root, from a failing test.

**Worktree.** `C:/Users/osrs_/FluxStuff/fxwork/t1122/!FluxIQWebExtension`, branch `task/t1122-page-input-gaps`. The Core worktree beside it is read-only.

**Read first:**
- In `AGENTS.md`, the user's rules from 2026-11-28 in "Automated Testing Facility Boundary": "The model gets the entire page, no exceptions", "Preview limits never limit captured data", "Extraction takes an element's whole hierarchy as data", "Data processing is node-based".
- The `Current State` of `docs/working/full-page-model-input-plan.md`.

**The five:**
1. **Rejected-row samples no longer reach the exploring model.** The domain still consumes them, but nothing sends them. Either the code is dead, or the model and judge lost the "why rows were rejected" view the repair needs. Restore it if a rule or a plan entry wants it; otherwise remove the dead consumer.
2. **The model is never shown a read's rows (since t1106).** It cannot follow an address only a row holds. The user wants a token-bounded preview: "we can cap it by tokens before collapsing a list ... show a full list while it fits", and "testing flows first, then seeing the output to see if it matches what user wants". Capture stays complete and only the model's view is bounded. Token counts are named as estimates.
3. **A restarted host forgets which handles it printed,** so the first press after a restart costs a refusal. A restarted host already keeps what earlier briefs were shown (t728, t743), so keep this with that state.
4. **The page view prints nothing for an element that is not a control and has only an accessible name.** "The entire page, no exceptions" says it must reach the model.
5. **Dead code:** `page-find/run-description.ts`, and stale comments in `vocabulary.ts` and `schema-version.ts`. Remove it and fix them (never extract-and-drop).

**Never:**
- teach to the test: guidance and examples stay generic, never a realistic scenario's site, task or answer;
- weaken an assertion or raise a timeout.

**Must not touch:**
- **t1114:** `domain/src/runtime/llm-evidence/{runtime-contract/runtime.ts,target/override.ts,tests/recovery-selector-hints.test.ts}`, `domain/src/host.ts`, `domain/src/tests/**`, `domain/src/io/tests/{gateway-output-dispatcher-durable-reconcile.test.ts,required-context.ts}`, `domain/src/runtime/tests/{carried-row-service-repair.test.ts,carried-service-repair.test.ts,paging-progress/tests/playback.test.ts}`, `apps/extension/src/{panel,background/panel,background/automation-relay}/**`, `packages/test-runner/**`.
- **t1119:** `apps/extension/src/background/connection/**`, `domain/src/client/interrupted-action/**`.
- **Also:** Core, versions, baselines, working docs except reports, git.

**Acceptance** (quote each command and its output):
- the tests in every changed directory (`DOMAIN_TEST_BUILD_LABEL=t1122-gaps node domain/scripts/test-domain.mjs <dirs>`, and the extension's equivalent);
- `pnpm --filter @fluxiq-web-extension/domain check`;
- the extension check if extension files changed;
- `node scripts/structure-audit.mjs`.

**Report** to `docs/working/full-page-model-input-plan/reports/t1122-page-input-gaps.md`. For each item give what was true, its introducing commit, the rule, the fix, and before and after. End with the return contract.
