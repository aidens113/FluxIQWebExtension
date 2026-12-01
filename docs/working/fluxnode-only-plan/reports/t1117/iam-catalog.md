# t1117 iam-catalog report

## Outcome
Done. Only a catalog regeneration was needed; no endpoint definition and no test changed.

## Cause
Introducing commit: t1111 capture-review-api (merge c07da86d1) added the `get-dataset-capture-page` and `list-dataset-captures` endpoints (automation-studio) without regenerating the IAM catalog. Verdict: generated files stale (product-side drift, not a test error). Both endpoints are already marked read-only at their definition (the generator classified them Read/List), so no marking was missing.

## Fix
Ran `FLUXIQ_REGENERATE_IAM_CATALOG=1 pnpm exec vitest run src/platform/iam/catalog` in packages/fluxiq (owning env var, no hand edits). Diff is exactly 3 added lines in each of 2 files:
- packages/contracts/src/iam/actions.generated.ts: `studio:GetDatasetCapturePage` (Read), `studio:ListDatasetCaptures` (List)
- packages/fluxiq/src/platform/iam/catalog/generated/read-only-actions.generated.ts: the same two actions
- destructive-actions.generated.ts was rewritten but has no content diff (line endings only).
Other modified files in the worktree (result-graph nodes, grammar/schema.ts, response-envelope tests, etc.) are other teams' edits, not mine.

## Results
- Regeneration run: `Test Files 3 passed (3) / Tests 12 passed (12)`.
- Acceptance, without the env var: `pnpm exec vitest run src/platform/iam` -> `Test Files 29 passed (29), Tests 286 passed (286)`. This includes live-registry and live-role-parity (viewer now 125 allows / 158 denies, 0 mismatches).

## Assistant tools drift (not edited)
`programs/_shared/assistant/tests/generated-module.test.ts` still fails with `assistant-tools.generated.json drifted`. Same cause: the expected JSON lacks the "never offered" entries for `automation-studio__get-dataset-capture-page` and `automation-studio__list-dataset-captures` (reason "Original capture bytes/inventory are available only to authenticated review clients, never assistant tools"). Regenerate with FLUXIQ_REGENERATE_ASSISTANT_TOOLS=1 (owner of programs/_shared/assistant). I did not regenerate it.

## Not verified
Whole-package suite not run (per rules).
