# t1117 node-registry report

Outcome: Done.

## Cause 1: registry.test.ts (built-in node configuration)
- Introduced by e5b289429 "Execute pure result data graphs on the canonical engine with complete sources" (result-graph nodes, t1110/t1108 lineage).
- Verdict: product. The three result-graph nodes (`source.ts`, `step.ts`, `expression.ts`) declared parameters with no person-facing description, and `source` (a string) also had no editor control. Both are required of every built-in parameter.
- Fix: plain descriptions (no em dashes) on `source`, `step`, `expression`; `ui: { control: "text", placeholder: "Read output name" }` on `source`. Files under components/automation/data/result-graph/nodes/.
- The test first failed on the description, then (after that fix) on the string editor; both fixed in product.

## Cause 2: record-process.test.ts (22 names vs 20)
- Introduced by bc7be576c "Preserve complete captured sources through computation and replay": `record-process.ts` re-exports `parseAutomationStudioRecordSelection` and `selectAutomationStudioRecordRows` from `@fluxiq/contracts/records`.
- Verdict: test stale. The export is a deliberate, browser-safe surface (same contracts subpath; the sibling test confirming only relative imports in the process folder passes). Test's expected list updated with the two names, assertion strength unchanged.

## Results
- Before: 2 failed files (registry, record-process).
- After: `pnpm exec vitest run src/components/automation` -> Test Files 29 passed (29), Tests 222 passed (222).
- Targeted tsc grep for result-graph showed no errors.
