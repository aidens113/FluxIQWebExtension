# Brief c9: re-run row comparisons read the captured rows (t1114 phase B2, lead's item)

Tier: worker. Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ`, package `packages/fluxiq` (paths under its `src/`).

**Cause (the lead's analysis, item 3 of `C:/Users/osrs_/FluxStuff/fxwork/t1122/!FluxIQWebExtension/docs/working/full-page-model-input-plan/reports/t1122-page-input-gaps.md`; read item 3 only).** Since t1106 a read's complete rows are private: they are never in the evidence the model sees. Core's re-run row comparison still reads rows from that evidence through the domain's `readRowsKey`, so it compares nothing and a re-run whose rows changed is never caught. The readers: `rerun-checked-rows.ts` `keptRecords` (called from `runtime/llm/evidence-loop.ts` around line 444 with `execution.evidence`), `keptRows`, `read-tests.ts`, the loop-check digests (`runtime/llm/decision-handlers/loop-check.ts`), and the answer-first readers that do the same (find them with a search for `readRowsKey`).

**Goal.** Each of those readers takes the whole execution result and reads the captured selected rows (`automationStudioDatasetCaptureData.of(execution)`, then `outputs.records`), keeping the evidence path only as the fallback for recordings made before t1106. Call sites pass `execution`, not `execution.evidence`. One shared reader, not one per caller. Tests:
- a re-run whose captured rows changed is caught (write it first and confirm it fails before your fix; quote that failure);
- an old recording (rows only in evidence) still compares through the fallback;
- the loop-check digest changes when captured rows change.

**Owned:** `runtime/llm/**` (source and tests) and the answer-first readers you find under `framework/automation-service/service/answer-first/**` (name each).

**Must not touch:** `programs/**`, `framework/environments/**`, `service/fluxnode/**`, `client-gateway/**` (t1119), downstream files, versions, baselines, git (never run mutating git), working docs other than your report. Another worker edits `programs/_shared/**` now.

**Rules:** file tools only for writes (no shell redirects, no `sed -i`). Both repositories are public: write no exploit steps or descriptions of past weaknesses. Model-view shortening never limits captured data (repository `AGENTS.md`): read all captured rows.

**Acceptance (quote each command and its output):**
- `npx vitest run src/runtime/llm src/framework/automation-service/service/answer-first` in `packages/fluxiq` -> all pass;
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` -> no errors in your files;
- `node scripts/structure-audit.mjs` at the Core root -> passed.

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/phase-b2/c9-rerun-captured-rows.md`. End with the return contract.
